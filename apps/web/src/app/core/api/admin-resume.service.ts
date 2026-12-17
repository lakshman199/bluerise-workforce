import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type {
  ApiResponse,
  AdminResumeDetail,
  AdminResumeList,
  AdminStateCounts,
} from '@bluerise/shared-types';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { API_BASE_URL } from './api.tokens';
import { NotLoggedInError } from './saved-resume.service';

export interface AdminResumeQuery {
  q?: string;
  category?: string;
  /** A state code, OUTSIDE_US, or NONE for resumes with no state. */
  state?: string;
  limit?: number;
  offset?: number;
}

/** Admin only: every saved resume (`/api/v1/admin/resumes`). */
@Injectable({ providedIn: 'root' })
export class AdminResumeService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly url = `${inject(API_BASE_URL)}/admin/resumes`;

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

  /** How many saved resumes there are per state (in one category, if given), for the map. */
  async stateCounts(category = ''): Promise<AdminStateCounts> {
    const headers = await this.headers();
    const params = category ? new HttpParams().set('category', category) : undefined;
    const response = await firstValueFrom(
      this.http.get<ApiResponse<AdminStateCounts>>(`${this.url}/states`, {
        headers,
        params,
      }),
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

  private async headers(): Promise<HttpHeaders> {
    const token = await this.auth.accessToken();
    if (!token) throw new NotLoggedInError();
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }
}
