import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type {
  ApiResponse,
  EmployerUploadDetail,
  EmployerUploadList,
  UploadResumeResult,
} from '@bluerise/shared-types';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { API_BASE_URL } from './api.tokens';
import { NotLoggedInError } from './saved-resume.service';

export interface UploadQuery {
  q?: string;
  limit?: number;
  offset?: number;
}

/** The logged-in employer's uploaded resumes (`/api/v1/employer/uploads`). */
@Injectable({ providedIn: 'root' })
export class EmployerUploadsService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly url = `${inject(API_BASE_URL)}/employer/uploads`;

  /** Sends one resume's text; the API has Gemini read it and saves the result. */
  async upload(fileName: string, text: string): Promise<UploadResumeResult> {
    const headers = await this.headers();
    const response = await firstValueFrom(
      this.http.post<ApiResponse<UploadResumeResult>>(
        this.url,
        { fileName, text },
        { headers },
      ),
    );
    return response.data;
  }

  async list(query: UploadQuery): Promise<EmployerUploadList> {
    const headers = await this.headers();
    const response = await firstValueFrom(
      this.http.get<ApiResponse<EmployerUploadList>>(this.url, {
        headers,
        params: toParams(query),
      }),
    );
    return response.data;
  }

  async get(id: string): Promise<EmployerUploadDetail> {
    const headers = await this.headers();
    const response = await firstValueFrom(
      this.http.get<ApiResponse<EmployerUploadDetail>>(
        `${this.url}/${encodeURIComponent(id)}`,
        { headers },
      ),
    );
    return response.data;
  }

  /** The photo on the person's own saved BlueRise resume. */
  async photo(id: string): Promise<Blob> {
    const headers = await this.headers();
    return firstValueFrom(
      this.http.get(`${this.url}/${encodeURIComponent(id)}/photo`, {
        headers,
        responseType: 'blob',
      }),
    );
  }

  async remove(id: string): Promise<void> {
    const headers = await this.headers();
    await firstValueFrom(
      this.http.delete<void>(`${this.url}/${encodeURIComponent(id)}`, { headers }),
    );
  }

  private async headers(): Promise<HttpHeaders> {
    const token = await this.auth.accessToken();
    if (!token) throw new NotLoggedInError();
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }
}

export function toParams(query: object): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params = params.set(key, String(value));
  }
  return params;
}
