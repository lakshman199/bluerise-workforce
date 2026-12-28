import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type {
  AdminResumeDetail,
  AdminResumeList,
  ApiResponse,
  TalentPoolDetail,
  TalentPoolList,
} from '@bluerise/shared-types';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { API_BASE_URL } from './api.tokens';
import { toParams } from './employer-uploads.service';
import { NotLoggedInError } from './saved-resume.service';

/** Who is looking: the routes differ, the answers are the same. */
export type Audience = 'admin' | 'employer';

export interface TalentPoolQuery {
  q?: string;
  limit?: number;
  offset?: number;
}

export interface JobSeekerQuery extends TalentPoolQuery {
  category?: string;
}

/**
 * Talent pool sign-ups (`/admin/talent-pool`, `/employer/talent-pool`) and, for employers,
 * saved job seeker resumes (`/employer/job-seekers`).
 */
@Injectable({ providedIn: 'root' })
export class TalentPoolService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly base = inject(API_BASE_URL);

  async list(audience: Audience, query: TalentPoolQuery): Promise<TalentPoolList> {
    return this.get<TalentPoolList>(`${audience}/talent-pool`, query);
  }

  async find(audience: Audience, id: string): Promise<TalentPoolDetail> {
    return this.get<TalentPoolDetail>(
      `${audience}/talent-pool/${encodeURIComponent(id)}`,
    );
  }

  /** The resume file sent with the talent pool form. */
  async resume(audience: Audience, id: string): Promise<Blob> {
    return this.blob(`${audience}/talent-pool/${encodeURIComponent(id)}/resume`);
  }

  /** Employers: saved job seeker resumes. */
  async jobSeekers(query: JobSeekerQuery): Promise<AdminResumeList> {
    return this.get<AdminResumeList>('employer/job-seekers', query);
  }

  async jobSeeker(id: string): Promise<AdminResumeDetail> {
    return this.get<AdminResumeDetail>(`employer/job-seekers/${encodeURIComponent(id)}`);
  }

  async jobSeekerPhoto(id: string): Promise<Blob> {
    return this.blob(`employer/job-seekers/${encodeURIComponent(id)}/photo`);
  }

  private async get<T>(path: string, query: object = {}): Promise<T> {
    const headers = await this.headers();
    const response = await firstValueFrom(
      this.http.get<ApiResponse<T>>(`${this.base}/${path}`, {
        headers,
        params: toParams(query),
      }),
    );
    return response.data;
  }

  private async blob(path: string): Promise<Blob> {
    const headers = await this.headers();
    return firstValueFrom(
      this.http.get(`${this.base}/${path}`, { headers, responseType: 'blob' }),
    );
  }

  private async headers(): Promise<HttpHeaders> {
    const token = await this.auth.accessToken();
    if (!token) throw new NotLoggedInError();
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }
}
