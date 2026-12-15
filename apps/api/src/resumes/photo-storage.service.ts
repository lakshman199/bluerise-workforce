import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';

import { AppConfigService } from '../config/app-config.service';

/** Private Supabase Storage bucket for resume photos (create it once in the dashboard). */
export const PHOTO_BUCKET = 'resume-photos';

const TIMEOUT_MS = 15_000;
const NOT_ON = 'Saving photos is not switched on yet.';
const FAILED = 'The photo could not be stored right now. Please try again.';

export interface StoredPhoto {
  contentType: string;
  data: Buffer;
}

/**
 * Reads and writes resume photos in Supabase Storage over its REST API, with the project's
 * secret key. Only the API holds that key; the browser never talks to Storage directly.
 */
@Injectable()
export class PhotoStorageService {
  private readonly logger = new Logger(PhotoStorageService.name);

  constructor(private readonly config: AppConfigService) {}

  get enabled(): boolean {
    const { supabaseUrl, supabaseSecretKey } = this.config.auth;
    return !!supabaseUrl && !!supabaseSecretKey;
  }

  /** One file per person, so saving again replaces the old photo. */
  pathFor(userId: string): string {
    return `${userId}/photo`;
  }

  async put(path: string, photo: StoredPhoto): Promise<void> {
    const response = await this.call(path, {
      method: 'POST',
      headers: { 'Content-Type': photo.contentType, 'x-upsert': 'true' },
      body: new Uint8Array(photo.data),
    });
    if (!response.ok) {
      this.logger.warn(`Storage upload answered ${response.status}`);
      throw new ServiceUnavailableException(FAILED);
    }
  }

  /** The stored photo, or null when there is none. */
  async get(path: string): Promise<StoredPhoto | null> {
    const response = await this.call(path, { method: 'GET' });
    if (response.status === 400 || response.status === 404) return null;
    if (!response.ok) {
      this.logger.warn(`Storage download answered ${response.status}`);
      throw new ServiceUnavailableException(FAILED);
    }
    return {
      contentType: response.headers.get('content-type') ?? 'image/jpeg',
      data: Buffer.from(await response.arrayBuffer()),
    };
  }

  /** Deleting a photo that is already gone is not an error. */
  async remove(path: string): Promise<void> {
    const response = await this.call(path, { method: 'DELETE' });
    if (!response.ok && response.status !== 400 && response.status !== 404) {
      this.logger.warn(`Storage delete answered ${response.status}`);
      throw new ServiceUnavailableException(FAILED);
    }
  }

  private async call(path: string, init: RequestInit): Promise<Response> {
    const { supabaseUrl, supabaseSecretKey } = this.config.auth;
    if (!supabaseUrl || !supabaseSecretKey) {
      throw new ServiceUnavailableException(NOT_ON);
    }
    const url = `${supabaseUrl}/storage/v1/object/${PHOTO_BUCKET}/${path}`;
    try {
      return await fetch(url, {
        ...init,
        headers: { ...keyHeaders(supabaseSecretKey), ...(init.headers ?? {}) },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      this.logger.warn(`Storage request failed: ${(error as Error).name}`);
      throw new ServiceUnavailableException(FAILED);
    }
  }
}

/**
 * New-format keys (`sb_secret_…`) are not JWTs and belong only in the `apikey` header;
 * legacy JWT keys are also sent as the Bearer token (the same rule as supabase-js).
 */
export function keyHeaders(key: string): Record<string, string> {
  return key.startsWith('sb_')
    ? { apikey: key }
    : { apikey: key, Authorization: `Bearer ${key}` };
}

const JPEG = Buffer.from([0xff, 0xd8, 0xff]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** The photo's real type from its first bytes (the browser's label is ignored), or null. */
export function photoType(data: Buffer): 'image/jpeg' | 'image/png' | null {
  if (data.subarray(0, JPEG.length).equals(JPEG)) return 'image/jpeg';
  if (data.subarray(0, PNG.length).equals(PNG)) return 'image/png';
  return null;
}
