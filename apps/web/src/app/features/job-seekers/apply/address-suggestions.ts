import { Injectable, signal } from '@angular/core';
import { PHONE_COUNTRIES } from '../../../core/phone/phone-countries';
import { environment } from '../../../../environments/environment';

export interface AddressSuggestion {
  addressLine1: string;
  city: string;
  stateProvince: string;
  postalCode: string;
  country: string;
}

const resultLimit = 5;

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function mapAddress(value: unknown): AddressSuggestion | undefined {
  if (!value || typeof value !== 'object') return;
  const row = value as Record<string, unknown>;
  if (row.result_type && !['building', 'street'].includes(text(row.result_type))) return;
  const street = text(row.street);
  const addressLine1 =
    text(row.address_line1) ||
    (street && [text(row.housenumber), street].filter(Boolean).join(' '));
  const city = text(row.city);
  const stateProvince = text(row.state) || text(row.state_code);
  const postalCode = text(row.postcode);
  const iso = text(row.country_code).toUpperCase();
  const country =
    PHONE_COUNTRIES.find((item) => item.code === iso)?.name || text(row.country);
  if (!addressLine1 || !city || !stateProvince || !postalCode || !country) return;
  return { addressLine1, city, stateProvince, postalCode, country };
}

@Injectable()
export class AddressSuggestions {
  readonly items = signal<AddressSuggestion[]>([]);
  readonly active = signal(-1);
  private request?: AbortController;
  private timer?: ReturnType<typeof setTimeout>;
  private apiKey?: string;

  clear(): void {
    clearTimeout(this.timer);
    this.request?.abort();
    this.items.set([]);
    this.active.set(-1);
  }

  search(value: string): void {
    this.clear();
    const query = value.trim();
    if (query.length < 4) return;
    const request = new AbortController();
    this.request = request;
    this.timer = setTimeout(() => void this.lookup(query, request.signal), 350);
  }

  private async lookup(query: string, signal: AbortSignal): Promise<void> {
    try {
      if (this.apiKey === undefined) {
        const response = await fetch(environment.addressConfigUrl, {
          cache: 'no-store',
          signal,
        });
        if (!response.ok || signal.aborted) return;
        const config = (await response.json()) as { apiKey?: unknown };
        if (signal.aborted) return;
        this.apiKey = text(config.apiKey);
      }
      if (signal.aborted || !this.apiKey) return;
      const params = new URLSearchParams({
        text: query,
        format: 'json',
        limit: String(resultLimit),
        lang: 'en',
        apiKey: this.apiKey,
      });
      const response = await fetch(
        'https://api.geoapify.com/v1/geocode/autocomplete?' + params,
        { signal, cache: 'no-store' },
      );
      if (!response.ok || signal.aborted) return;
      const data = (await response.json()) as { results?: unknown };
      if (signal.aborted || !Array.isArray(data?.results)) return;
      const suggestions: AddressSuggestion[] = [];
      for (const row of data.results) {
        const suggestion = mapAddress(row);
        if (suggestion) suggestions.push(suggestion);
        if (suggestions.length === resultLimit) break;
      }
      this.items.set(suggestions);
    } catch {
      // Cancellation, missing configuration and network errors leave manual entry available.
    }
  }
}
