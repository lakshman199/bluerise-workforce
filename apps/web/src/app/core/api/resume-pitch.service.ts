import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type {
  ApiResponse,
  ResumePitch,
  ResumePitchRequest,
} from '@bluerise/shared-types';
import { type Observable, map } from 'rxjs';

import { API_BASE_URL } from './api.tokens';

/** Asks the API to write a 90-second video pitch with AI. Nothing is stored. */
@Injectable({ providedIn: 'root' })
export class ResumePitchService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  write(payload: ResumePitchRequest): Observable<ResumePitch> {
    return this.http
      .post<ApiResponse<ResumePitch>>(`${this.baseUrl}/resume-pitch`, payload)
      .pipe(map((response) => response.data));
  }
}
