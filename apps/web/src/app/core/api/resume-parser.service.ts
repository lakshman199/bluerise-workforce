import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { ApiResponse, ParsedResume } from '@bluerise/shared-types';
import { firstValueFrom, fromEvent, map, takeUntil, timeout, catchError, of } from 'rxjs';
import { API_BASE_URL } from './api.tokens';

@Injectable({ providedIn: 'root' })
export class ResumeParserService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  parse(text: string, signal: AbortSignal): Promise<Partial<ParsedResume> | null> {
    if (signal.aborted || text.length > 40000) return Promise.resolve(null);
    return firstValueFrom(
      this.http
        .post<ApiResponse<ParsedResume>>(this.baseUrl + '/resume-parser', { text })
        .pipe(
          timeout(50000),
          takeUntil(fromEvent(signal, 'abort')),
          map((response) => response.data ?? null),
          catchError(() => of(null)),
        ),
      { defaultValue: null },
    );
  }
}
