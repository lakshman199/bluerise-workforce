import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AddressSuggestions } from './address-suggestions';

describe('AddressSuggestions', () => {
  const fetchMock = vi.fn<typeof fetch>();
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    fetchMock.mockReset();
  });

  const row = {
    address_line1: '123 Main Street',
    city: 'Boston',
    state: 'Massachusetts',
    postcode: '02108',
    country_code: 'us',
    result_type: 'building',
  };
  const config = () => Response.json({ apiKey: 'test-only' });
  const tick = () => vi.advanceTimersByTimeAsync(350);
  it('leaves manual entry available without a key', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ apiKey: ' ' }));
    const service = new AddressSuggestions();
    service.search('123 Main');
    await tick();
    service.search('123 Main St');
    await tick();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(service.items()).toEqual([]);
  });
  it('waits for four trimmed characters and debounces Geoapify queries', async () => {
    fetchMock
      .mockResolvedValueOnce(config())
      .mockResolvedValueOnce(Response.json({ results: [row] }))
      .mockResolvedValueOnce(new Response(null, { status: 403 }));
    const service = new AddressSuggestions();
    service.search(' 123 ');
    await tick();
    service.search('123 M');
    await vi.advanceTimersByTimeAsync(200);
    service.search(' 123 Main & 1st ');
    await vi.advanceTimersByTimeAsync(349);
    expect(fetchMock).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const url = new URL(String(fetchMock.mock.calls[1][0]));
    expect(url.origin + url.pathname).toBe(
      'https://api.geoapify.com/v1/geocode/autocomplete',
    );
    expect(Object.fromEntries(url.searchParams)).toEqual({
      text: '123 Main & 1st',
      format: 'json',
      limit: '5',
      lang: 'en',
      apiKey: 'test-only',
    });
    expect(service.items()).toEqual([
      {
        addressLine1: '123 Main Street',
        city: 'Boston',
        stateProvince: 'Massachusetts',
        postalCode: '02108',
        country: 'United States',
      },
    ]);
    service.search('123 Main St');
    await tick();
    expect(service.items()).toEqual([]);
  });
  it('ignores incomplete or malformed results and uses structured fields for up to five addresses', async () => {
    const valid = Array.from({ length: 6 }, (_, i) => ({
      ...row,
      address_line1: null,
      housenumber: String(i + 1),
      street: 'High St',
      state: null,
      state_code: 'MA',
    }));
    fetchMock
      .mockResolvedValueOnce(config())
      .mockResolvedValueOnce(
        Response.json({
          results: [
            null,
            {},
            { ...row, postcode: 123 },
            { ...row, city: '' },
            { ...row, result_type: 'city' },
            ...valid,
          ],
        }),
      )
      .mockResolvedValueOnce(Response.json({ results: {} }));
    const service = new AddressSuggestions();
    service.search('High St');
    await tick();
    expect(service.items().map((item) => item.addressLine1)).toEqual(
      valid.slice(0, 5).map((item) => item.housenumber + ' High St'),
    );
    expect(service.items()[0].stateProvince).toBe('MA');
    service.search('High Street');
    await tick();
    expect(service.items()).toEqual([]);
  });
  it('aborts previous searches and ignores late responses even if fetch ignores cancellation', async () => {
    let finish!: (res: Response) => void;
    fetchMock
      .mockResolvedValueOnce(config())
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            finish = resolve;
          }),
      )
      .mockResolvedValueOnce(Response.json({ results: [row] }));
    const service = new AddressSuggestions();
    service.search('High St');
    await tick();
    service.search('123 Main');
    expect(fetchMock.mock.calls[1][1]?.signal?.aborted).toBe(true);
    await tick();
    finish(Response.json({ results: [] }));
    await vi.advanceTimersByTimeAsync(0);
    expect(service.items()[0].addressLine1).toBe(row.address_line1);
  });
});
