import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type {
  ApiResponse,
  CreateJobSeekerRequest,
  JobSeekerSubmissionReceipt,
} from '@bluerise/shared-types';
import { type Observable, map } from 'rxjs';

import { API_BASE_URL } from './api.tokens';

@Injectable({ providedIn: 'root' })
export class JobSeekerService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  /**
   * Sends the application as multipart/form-data: the answers as JSON in `application`,
   * and the optional resume file in `resume`. The browser sets the multipart boundary.
   */
  submit(
    application: CreateJobSeekerRequest,
    resume: File | null,
  ): Observable<JobSeekerSubmissionReceipt> {
    const body = new FormData();
    body.append('application', JSON.stringify(application));
    if (resume) {
      body.append('resume', resume, resume.name);
    }

    return this.http
      .post<ApiResponse<JobSeekerSubmissionReceipt>>(`${this.baseUrl}/job-seekers`, body)
      .pipe(map((response) => response.data));
  }
}
