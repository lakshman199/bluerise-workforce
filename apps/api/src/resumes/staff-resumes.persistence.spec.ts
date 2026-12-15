import { Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DataSource, In } from 'typeorm';

import type { PhotoStorageService } from './photo-storage.service';
import { SavedResumeRow } from './saved-resume.entity';
import { StaffResumesService, escapeLike } from './staff-resumes.service';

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

describe('StaffResumesService persistence', () => {
  let dataSource: DataSource;
  let service: StaffResumesService;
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
    service = new StaffResumesService(repo, {} as PhotoStorageService);

    const people = [
      {
        first: 'Maria',
        last: `Lopez ${tag}`,
        title: 'Line Cook',
        category: 'Restaurant & Food Service',
        positionType: 'Line Cook',
      },
      {
        first: 'Daniel',
        last: `Reyes ${tag}`,
        title: 'Forklift Operator',
        category: 'Warehouse & Logistics',
        positionType: 'Forklift Operator',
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
      }),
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
    const detail = await service.find(ids[1]!, 'staff-1');
    expect(detail.resume['first']).toBe('Daniel');
    expect(detail.hasPhoto).toBe(false);
  });
});
