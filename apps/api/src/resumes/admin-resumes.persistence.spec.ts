import { Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DataSource, In } from 'typeorm';

import { resumeCountryCode, resumeStateCode } from '@bluerise/shared-types';

import type { PhotoStorageService } from './photo-storage.service';
import { SavedResumeRow } from './saved-resume.entity';
import { AdminResumesService, escapeLike } from './admin-resumes.service';

/** Loads DATABASE_URL from the nearest .env, like the other persistence tests. */
function loadEnvironment(): void {
  let directory = __dirname;
  for (let depth = 0; depth < 8; depth += 1) {
    const candidate = resolve(directory, '.env');
    if (existsSync(candidate)) {
      for (const line of readFileSync(candidate, 'utf8').split(/\r?\n/)) {
        const trimmed = line.trim();
        const separator = trimmed.indexOf('=');
        if (!trimmed || trimmed.startsWith('#') || separator <= 0) continue;
        const key = trimmed.slice(0, separator);
        if (!process.env[key]) {
          process.env[key] = trimmed.slice(separator + 1).replace(/^['"]|['"]$/g, '');
        }
      }
      return;
    }
    directory = resolve(directory, '..');
  }
}
loadEnvironment();

describe('AdminResumesService persistence', () => {
  let dataSource: DataSource;
  let service: AdminResumesService;
  const ids: string[] = [];
  const tag = `persist-${randomUUID().slice(0, 8)}`;

  beforeAll(async () => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    dataSource = new DataSource({
      type: 'postgres',
      url: process.env.DATABASE_URL,
      ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
      entities: [SavedResumeRow],
      synchronize: false,
      logging: false,
    });
    await dataSource.initialize();
    const repo = dataSource.getRepository(SavedResumeRow);
    service = new AdminResumesService(repo, {} as PhotoStorageService);

    const people = [
      {
        first: 'Maria',
        last: `Lopez ${tag}`,
        title: 'Line Cook',
        category: 'Restaurant & Food Service',
        positionType: 'Line Cook',
        city: 'Newark',
        state: 'NJ',
      },
      {
        first: 'Daniel',
        last: `Reyes ${tag}`,
        title: 'Forklift Operator',
        category: 'Warehouse & Logistics',
        positionType: 'Forklift Operator',
        location: 'Austin, Texas',
      },
      {
        first: '100%',
        last: `Ready ${tag}`,
        title: 'Picker',
        category: 'Warehouse & Logistics',
        positionType: 'Picker',
      },
      {
        first: 'Priya',
        last: `Shah ${tag}`,
        title: 'Cook',
        category: 'Restaurant & Food Service',
        positionType: 'Line Cook',
        country: 'IN',
        city: 'Pune',
      },
      {
        first: 'Arjun',
        last: `Rao ${tag}`,
        title: 'Packer',
        category: 'Warehouse & Logistics',
        positionType: 'Packer',
        country: 'IN',
        city: ' pune',
      },
    ];
    for (const [i, p] of people.entries()) {
      const row = await repo.save(
        repo.create({
          userId: randomUUID(),
          data: { ...p, email: `${p.first.toLowerCase()}@example.com`, videoLink: '' },
          category: p.category,
          positionType: p.positionType,
          country: resumeCountryCode(p),
          state: resumeStateCode(p),
          photoPath: i === 0 ? 'user/photo' : null,
          updatedAt: new Date(Date.UTC(2026, 0, i + 1)),
        }),
      );
      ids.push(row.id);
    }
  });

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      await dataSource.getRepository(SavedResumeRow).delete({ id: In(ids) });
      await dataSource.destroy();
    }
    jest.restoreAllMocks();
  });

  it('finds people by full name, newest first, with a summary for the list', async () => {
    const { items, total } = await service.list({ q: tag });
    expect(total).toBe(5);
    expect(items.map((i) => i.name)).toEqual([
      `Arjun Rao ${tag}`,
      `Priya Shah ${tag}`,
      `100% Ready ${tag}`,
      `Daniel Reyes ${tag}`,
      `Maria Lopez ${tag}`,
    ]);
    expect(items[4]).toEqual(
      expect.objectContaining({
        email: 'maria@example.com',
        title: 'Line Cook',
        positionType: 'Line Cook',
        hasPhoto: true,
        location: 'Newark, NJ',
        country: 'US',
        state: 'NJ',
      }),
    );
    // Saved before City and State were separate: the old text is shown as it was.
    expect(items[3]).toEqual(
      expect.objectContaining({ location: 'Austin, Texas', country: 'US', state: 'TX' }),
    );
    expect(items[1]).toEqual(
      expect.objectContaining({ location: 'Pune, India', country: 'IN', state: null }),
    );
    expect(items[2]).toEqual(expect.objectContaining({ country: null, state: null }));
  });

  it('narrows by country, state and city', async () => {
    const names = async (query: Parameters<typeof service.list>[0]) =>
      (await service.list({ q: tag, ...query })).items.map((i) => i.name);

    expect(await names({ country: 'US', state: 'NJ' })).toEqual([`Maria Lopez ${tag}`]);
    expect(await names({ country: 'NONE' })).toEqual([`100% Ready ${tag}`]);
    expect(await names({ country: 'IN' })).toEqual([
      `Arjun Rao ${tag}`,
      `Priya Shah ${tag}`,
    ]);
    // Upper and lower case, and spaces around the city, don't matter.
    expect(await names({ country: 'IN', city: 'PUNE' })).toEqual([
      `Arjun Rao ${tag}`,
      `Priya Shah ${tag}`,
    ]);
    expect(await names({ country: 'IN', city: 'Mumbai' })).toEqual([]);
  });

  it('counts resumes per country', async () => {
    const counts = await service.countryCounts();
    const count = (code: string) =>
      counts.countries.find((c) => c.country === code)?.count ?? 0;
    // Other rows may be in the test database, so check these are included.
    expect(count('US')).toBeGreaterThanOrEqual(2);
    expect(count('IN')).toBeGreaterThanOrEqual(2);
    expect(counts.noCountry).toBeGreaterThanOrEqual(1);
    const sum = counts.countries.reduce((n, c) => n + c.count, 0);
    expect(sum + counts.noCountry).toBe(counts.total);
    const sorted = [...counts.countries].sort((a, b) => b.count - a.count);
    expect(counts.countries.map((c) => c.count)).toEqual(sorted.map((c) => c.count));
  });

  it('counts US resumes per state', async () => {
    const counts = await service.stateCounts();
    const count = (code: string) =>
      counts.states.find((s) => s.state === code)?.count ?? 0;
    expect(count('NJ')).toBeGreaterThanOrEqual(1);
    expect(count('TX')).toBeGreaterThanOrEqual(1);
    const sum = counts.states.reduce((n, s) => n + s.count, 0);
    expect(sum + counts.noState).toBe(counts.total);
    // Only US resumes: the total matches the globe's US number.
    const world = await service.countryCounts();
    expect(counts.total).toBe(world.countries.find((c) => c.country === 'US')?.count);
  });

  it('counts per state within one job category', async () => {
    const all = await service.stateCounts();
    const food = await service.stateCounts('Restaurant & Food Service');
    const tx = (c: typeof all) => c.states.find((s) => s.state === 'TX')?.count ?? 0;
    // The Texas test person works in Warehouse & Logistics, so is not counted for food.
    expect(tx(food)).toBeLessThan(tx(all));
    expect(food.total).toBeLessThan(all.total);
    expect(food.states.find((s) => s.state === 'NJ')?.count ?? 0).toBeGreaterThanOrEqual(
      1,
    );
  });

  it("counts one country's resumes per city, in any job category", async () => {
    const pune = (c: { cities: { city: string; count: number }[] }) =>
      c.cities.find((x) => x.city.toLowerCase() === 'pune')?.count ?? 0;
    const all = await service.cityCounts('IN');
    expect(pune(all)).toBeGreaterThanOrEqual(2);
    const sum = all.cities.reduce((n, c) => n + c.count, 0);
    expect(sum + all.noCity).toBe(all.total);

    const food = await service.cityCounts('IN', 'Restaurant & Food Service');
    expect(pune(food)).toBe(pune(all) - 1);
  });

  it('narrows by category and pages through results', async () => {
    const warehouse = await service.list({ q: tag, category: 'Warehouse & Logistics' });
    expect(warehouse.total).toBe(3);

    const page = await service.list({ q: tag, limit: 1, offset: 1 });
    expect(page.total).toBe(5);
    expect(page.items.map((i) => i.name)).toEqual([`Priya Shah ${tag}`]);
  });

  it('treats % in a search as a plain character', async () => {
    const { items } = await service.list({ q: `100% Ready ${tag}` });
    expect(items).toHaveLength(1);
    expect(escapeLike('50%_off\\')).toBe('50\\%\\_off\\\\');
  });

  it('opens one resume by ID', async () => {
    const detail = await service.find(ids[1]!, 'admin-1');
    expect(detail.resume['first']).toBe('Daniel');
    expect(detail.hasPhoto).toBe(false);
  });
});
