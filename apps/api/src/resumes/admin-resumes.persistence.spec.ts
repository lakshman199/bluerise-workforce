import { Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DataSource, In } from 'typeorm';

import type { AuthUser } from '../auth/supabase-auth.service';
import { CandidateRequestRow } from '../employers/candidate-request.entity';
import { EmployerTalentService } from '../employers/employer-talent.service';
import { EmployerMemberRow } from '../employers/employer-member.entity';
import { EmployerRow } from '../employers/employer.entity';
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
  let talent: EmployerTalentService;
  let employerId = '';
  const boss = { id: randomUUID() } as AuthUser;
  const ids: string[] = [];
  const userIds: string[] = [];
  const tag = `persist-${randomUUID().slice(0, 8)}`;

  beforeAll(async () => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    dataSource = new DataSource({
      type: 'postgres',
      url: process.env.DATABASE_URL,
      ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
      entities: [SavedResumeRow, EmployerMemberRow, EmployerRow, CandidateRequestRow],
      synchronize: false,
      logging: false,
    });
    await dataSource.initialize();
    const repo = dataSource.getRepository(SavedResumeRow);
    service = new AdminResumesService(
      repo,
      {} as PhotoStorageService,
      dataSource.getRepository(EmployerMemberRow),
      dataSource.getRepository(EmployerRow),
    );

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
      userIds.push(row.userId);
    }

    // Daniel is an approved worker of a test company; Maria only asked to join.
    const employer = await dataSource.getRepository(EmployerRow).save({
      ownerUserId: boss.id,
      companyCode: `BR-${tag.slice(-6).toUpperCase()}`,
      companyName: `Test Co ${tag}`,
    });
    employerId = employer.id;
    const members = dataSource.getRepository(EmployerMemberRow);
    await members.save([
      { employerId, userId: userIds[1]!, status: 'active', method: 'employer_approval' },
      { employerId, userId: userIds[0]!, status: 'pending', method: 'employer_approval' },
    ]);
    talent = new EmployerTalentService(
      dataSource.getRepository(EmployerRow),
      members,
      repo,
      {} as PhotoStorageService,
      dataSource.getRepository(CandidateRequestRow),
    );
  });

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      // Deleting the company deletes its member rows too (ON DELETE CASCADE).
      if (employerId)
        await dataSource.getRepository(EmployerRow).delete({ id: employerId });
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
    const detail = await service.find(ids[1]!, 'admin-1');
    expect(detail.resume['first']).toBe('Daniel');
    expect(detail.hasPhoto).toBe(false);
  });

  it('shows the company of approved workers and filters by it', async () => {
    const all = await service.list({ q: tag });
    expect(all.items.map((i) => i.company)).toEqual([null, `Test Co ${tag}`, null]);

    const withCompany = await service.list({ q: tag, company: 'any' });
    expect(withCompany.items.map((i) => i.name)).toEqual([`Daniel Reyes ${tag}`]);

    const none = await service.list({ q: tag, company: 'none' });
    expect(none.total).toBe(2);

    const oneCompany = await service.list({ q: tag, company: employerId });
    expect(oneCompany.items.map((i) => i.name)).toEqual([`Daniel Reyes ${tag}`]);
    const otherCompany = await service.list({ q: tag, company: randomUUID() });
    expect(otherCompany.total).toBe(0);
  });

  it('lists job seekers for employers without approved workers or personal details', async () => {
    const warehouse = 'Warehouse & Logistics';
    const { items } = await talent.listJobSeekers(boss, {
      category: warehouse,
      limit: 50,
    });
    const ours = items.map((i) => i.id);
    // Daniel is a company's own person, so he is never in the job seeker list.
    expect(ours).toContain(ids[2]);
    expect(ours).not.toContain(ids[1]);
    // Maria only asked to join, so she still counts as a job seeker.
    const food = await talent.listJobSeekers(boss, {
      category: 'Restaurant & Food Service',
    });
    expect(food.items.map((i) => i.id)).toContain(ids[0]);
    expect(JSON.stringify([...items, ...food.items])).not.toContain(tag);
  });

  it('searches job seekers by work fields only, never by name', async () => {
    const byTitle = await talent.listJobSeekers(boss, { q: 'Line Cook', limit: 50 });
    expect(byTitle.items.some((i) => i.id === ids[0])).toBe(true);

    const byName = await talent.listJobSeekers(boss, { q: tag });
    expect(byName.total).toBe(0);
  });
});
