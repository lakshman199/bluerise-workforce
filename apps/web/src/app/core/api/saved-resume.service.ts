import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { ApiResponse, SavedResume } from '@bluerise/shared-types';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { API_BASE_URL } from './api.tokens';

/** Thrown when the visitor is not logged in, so nothing was sent. */
export class NotLoggedInError extends Error {
  constructor() {
    super('Please log in first.');
  }
}

/** Loads, saves and deletes the logged-in job seeker's resume (`/api/v1/resumes/me`). */
@Injectable({ providedIn: 'root' })
export class SavedResumeService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly url = `${inject(API_BASE_URL)}/resumes/me`;

  /** The saved resume, or null when nothing has been saved yet. */
  async load(): Promise<SavedResume | null> {
    const headers = await this.headers();
    const response = await firstValueFrom(
      this.http.get<ApiResponse<SavedResume | null>>(this.url, { headers }),
    );
    return response.data;
  }

  async save(resume: object): Promise<SavedResume> {
    const headers = await this.headers();
    const response = await firstValueFrom(
      this.http.put<ApiResponse<SavedResume>>(this.url, { resume }, { headers }),
    );
    return response.data;
  }

  async remove(): Promise<void> {
    const headers = await this.headers();
    await firstValueFrom(this.http.delete<void>(this.url, { headers }));
  }

  private async headers(): Promise<HttpHeaders> {
    const token = await this.auth.accessToken();
    if (!token) throw new NotLoggedInError();
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }
}
