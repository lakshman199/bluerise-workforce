import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type {
  ApiResponse,
  AdminCandidateRequest,
  AdminCandidateRequestList,
  AdminCompany,
  AdminCompanyFilter,
  AdminResumeDetail,
  AdminResumeList,
  CandidateRequestStatus,
} from '@bluerise/shared-types';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { API_BASE_URL } from './api.tokens';
import { NotLoggedInError } from './saved-resume.service';

export interface AdminResumeQuery {
  q?: string;
  category?: string;
  company?: AdminCompanyFilter | '';
  limit?: number;
  offset?: number;
}

/** Admin only: saved resumes, companies and candidate requests (`/api/v1/admin`). */
@Injectable({ providedIn: 'root' })
export class AdminResumeService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly admin = `${inject(API_BASE_URL)}/admin`;
  private readonly url = `${this.admin}/resumes`;

  async list(query: AdminResumeQuery): Promise<AdminResumeList> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== '') params = params.set(key, String(value));
    }
    const headers = await this.headers();
    const response = await firstValueFrom(
      this.http.get<ApiResponse<AdminResumeList>>(this.url, { headers, params }),
    );
    return response.data;
  }

  async get(id: string): Promise<AdminResumeDetail> {
    const headers = await this.headers();
    const response = await firstValueFrom(
      this.http.get<ApiResponse<AdminResumeDetail>>(
        `${this.url}/${encodeURIComponent(id)}`,
        { headers },
      ),
    );
    return response.data;
  }

  async photo(id: string): Promise<Blob> {
    const headers = await this.headers();
    return firstValueFrom(
      this.http.get(`${this.url}/${encodeURIComponent(id)}/photo`, {
        headers,
        responseType: 'blob',
      }),
    );
  }

  /** Every employer company, for the company filter. */
  async companies(): Promise<AdminCompany[]> {
    const headers = await this.headers();
    const response = await firstValueFrom(
      this.http.get<ApiResponse<AdminCompany[]>>(`${this.admin}/companies`, { headers }),
    );
    return response.data;
  }

  async candidateRequests(query: {
    status?: CandidateRequestStatus | '';
    limit?: number;
    offset?: number;
  }): Promise<AdminCandidateRequestList> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== '') params = params.set(key, String(value));
    }
    const headers = await this.headers();
    const response = await firstValueFrom(
      this.http.get<ApiResponse<AdminCandidateRequestList>>(
        `${this.admin}/candidate-requests`,
        { headers, params },
      ),
    );
    return response.data;
  }

  async setRequestStatus(
    id: string,
    status: CandidateRequestStatus,
  ): Promise<AdminCandidateRequest> {
    const headers = await this.headers();
    const response = await firstValueFrom(
      this.http.patch<ApiResponse<AdminCandidateRequest>>(
        `${this.admin}/candidate-requests/${encodeURIComponent(id)}`,
        { status },
        { headers },
      ),
    );
    return response.data;
  }

  private async headers(): Promise<HttpHeaders> {
    const token = await this.auth.accessToken();
    if (!token) throw new NotLoggedInError();
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }
}
