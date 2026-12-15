import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type {
  ApiResponse,
  StaffResumeDetail,
  StaffResumeList,
} from '@bluerise/shared-types';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { API_BASE_URL } from './api.tokens';
import { NotLoggedInError } from './saved-resume.service';

export interface StaffResumeQuery {
  q?: string;
  category?: string;
  limit?: number;
  offset?: number;
}

/** Staff only: every saved resume (`/api/v1/staff/resumes`). */
@Injectable({ providedIn: 'root' })
export class StaffResumeService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly url = `${inject(API_BASE_URL)}/staff/resumes`;

  async list(query: StaffResumeQuery): Promise<StaffResumeList> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== '') params = params.set(key, String(value));
    }
    const headers = await this.headers();
    const response = await firstValueFrom(
      this.http.get<ApiResponse<StaffResumeList>>(this.url, { headers, params }),
    );
    return response.data;
  }

  async get(id: string): Promise<StaffResumeDetail> {
    const headers = await this.headers();
    const response = await firstValueFrom(
      this.http.get<ApiResponse<StaffResumeDetail>>(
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

  private async headers(): Promise<HttpHeaders> {
    const token = await this.auth.accessToken();
    if (!token) throw new NotLoggedInError();
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }
}
