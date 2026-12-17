import { Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DataSource, In } from 'typeorm';

import { resumeStateCode } from '@bluerise/shared-types';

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
    ];
    for (const [i, p] of people.entries()) {
      const row = await repo.save(
        repo.create({
          userId: randomUUID(),
          data: { ...p, email: `${p.first.toLowerCase()}@example.com`, videoLink: '' },
          category: p.category,
          positionType: p.positionType,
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
    expect(total).toBe(3);
    expect(items.map((i) => i.name)).toEqual([
      `100% Ready ${tag}`,
      `Daniel Reyes ${tag}`,
      `Maria Lopez ${tag}`,
    ]);
    expect(items[2]).toEqual(
      expect.objectContaining({
        email: 'maria@example.com',
        title: 'Line Cook',
        positionType: 'Line Cook',
        hasPhoto: true,
        location: 'Newark, NJ',
        state: 'NJ',
      }),
    );
    // Saved before City and State were separate: the old text is shown as it was.
    expect(items[1]).toEqual(
      expect.objectContaining({ location: 'Austin, Texas', state: 'TX' }),
    );
  });

  it('narrows by state, including resumes with no state', async () => {
    const nj = await service.list({ q: tag, state: 'NJ' });
    expect(nj.items.map((i) => i.name)).toEqual([`Maria Lopez ${tag}`]);

    const none = await service.list({ q: tag, state: 'NONE' });
    expect(none.items.map((i) => i.name)).toEqual([`100% Ready ${tag}`]);
  });

  it('counts resumes per state', async () => {
    const counts = await service.stateCounts();
    const count = (code: string) =>
      counts.states.find((s) => s.state === code)?.count ?? 0;
    // Other rows may be in the test database, so check these three are included.
    expect(count('NJ')).toBeGreaterThanOrEqual(1);
    expect(count('TX')).toBeGreaterThanOrEqual(1);
    expect(counts.noState).toBeGreaterThanOrEqual(1);
    const sum = counts.states.reduce((n, s) => n + s.count, 0);
    expect(sum + counts.outsideUs + counts.noState).toBe(counts.total);
    const sorted = [...counts.states].sort((a, b) => b.count - a.count);
    expect(counts.states.map((s) => s.count)).toEqual(sorted.map((s) => s.count));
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

  it('narrows by category and pages through results', async () => {
    const warehouse = await service.list({ q: tag, category: 'Warehouse & Logistics' });
    expect(warehouse.total).toBe(2);

    const page = await service.list({ q: tag, limit: 1, offset: 1 });
    expect(page.total).toBe(3);
    expect(page.items.map((i) => i.name)).toEqual([`Daniel Reyes ${tag}`]);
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
