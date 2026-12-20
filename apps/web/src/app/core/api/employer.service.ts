import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type {
  ApiResponse,
  CompanyLookup,
  EmployerCompany,
  EmployerMember,
  MyEmployerLink,
  SaveCompanyRequest,
} from '@bluerise/shared-types';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { API_BASE_URL } from './api.tokens';
import { NotLoggedInError } from './saved-resume.service';

/** Sends the login token with every request, or throws when nobody is logged in. */
abstract class LoggedInApi {
  protected readonly http = inject(HttpClient);
  protected readonly base = inject(API_BASE_URL);
  private readonly auth = inject(AuthService);

  protected async headers(): Promise<HttpHeaders> {
    const token = await this.auth.accessToken();
    if (!token) throw new NotLoggedInError();
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }

  protected async get<T>(path: string): Promise<T> {
    const headers = await this.headers();
    const response = await firstValueFrom(
      this.http.get<ApiResponse<T>>(`${this.base}${path}`, { headers }),
    );
    return response.data;
  }

  protected async send<T>(
    method: 'POST' | 'PUT',
    path: string,
    body: object,
  ): Promise<T> {
    const headers = await this.headers();
    const response = await firstValueFrom(
      this.http.request<ApiResponse<T>>(method, `${this.base}${path}`, { headers, body }),
    );
    return response.data;
  }

  protected async remove(path: string): Promise<void> {
    const headers = await this.headers();
    await firstValueFrom(this.http.delete<void>(`${this.base}${path}`, { headers }));
  }
}

/** The logged-in employer's company profile and people (`/api/v1/employer`). */
@Injectable({ providedIn: 'root' })
export class EmployerCompanyService extends LoggedInApi {
  /** The company profile, or null before it is created. */
  company(): Promise<EmployerCompany | null> {
    return this.get('/employer/company');
  }

  saveCompany(company: SaveCompanyRequest): Promise<EmployerCompany> {
    return this.send('PUT', '/employer/company', company);
  }

  members(): Promise<EmployerMember[]> {
    return this.get('/employer/members');
  }

  approve(memberId: string): Promise<EmployerMember> {
    return this.send(
      'POST',
      `/employer/members/${encodeURIComponent(memberId)}/approve`,
      {},
    );
  }

  /** Declines a request, or removes someone from the company. */
  removeMember(memberId: string): Promise<void> {
    return this.remove(`/employer/members/${encodeURIComponent(memberId)}`);
  }
}

/** The logged-in worker's link to their employer (`/api/v1/employer-link`). */
@Injectable({ providedIn: 'root' })
export class EmployerLinkService extends LoggedInApi {
  mine(): Promise<MyEmployerLink | null> {
    return this.get('/employer-link/me');
  }

  lookup(companyCode: string): Promise<CompanyLookup> {
    return this.send('POST', '/employer-link/lookup', { companyCode });
  }

  /**
   * Emails a code to the company email. Null means "code sent"; a link means they were
   * linked straight away (their verified login email is the company email).
   */
  sendWorkEmailCode(
    companyCode: string,
    workEmail: string,
  ): Promise<MyEmployerLink | null> {
    return this.send('POST', '/employer-link/work-email', { companyCode, workEmail });
  }

  confirmWorkEmail(
    companyCode: string,
    workEmail: string,
    code: string,
  ): Promise<MyEmployerLink> {
    return this.send('POST', '/employer-link/work-email/confirm', {
      companyCode,
      workEmail,
      code,
    });
  }

  requestApproval(companyCode: string): Promise<MyEmployerLink> {
    return this.send('POST', '/employer-link/request', { companyCode });
  }

  leave(): Promise<void> {
    return this.remove('/employer-link/me');
  }
}
