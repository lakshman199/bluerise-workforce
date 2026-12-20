import { randomUUID } from 'node:crypto';
import { FindOperator, QueryFailedError } from 'typeorm';

type Row = { id: string };
type Where = Record<string, unknown>;

/**
 * A small in-memory stand-in for a TypeORM repository, for tests only. It supports just
 * the calls the employer services make, so tests run without a database.
 */
export class FakeRepository<T extends Row> {
  rows: T[] = [];

  /** `unique` maps a field to its UNIQUE constraint name, as in the migration. */
  constructor(private readonly unique: Partial<Record<keyof T, string>> = {}) {}

  create(values: Partial<T>): T {
    return { ...values } as T;
  }

  async save(values: Partial<T>): Promise<T> {
    const now = new Date();
    const row = {
      createdAt: now,
      updatedAt: now,
      ...values,
      id: values.id ?? randomUUID(),
    } as unknown as T;
    this.checkUnique(row);
    this.rows.push(row);
    return { ...row };
  }

  async findOne(options: { where: Where; order?: Record<string, 'ASC' | 'DESC'> }) {
    return (await this.find(options))[0] ?? null;
  }

  async findOneOrFail(options: { where: Where }): Promise<T> {
    const row = await this.findOne(options);
    if (!row) throw new Error('Not found');
    return row;
  }

  async find(options: { where?: Where; order?: Record<string, 'ASC' | 'DESC'> }) {
    const found = this.rows.filter((row) => matches(row, options.where ?? {}));
    for (const [key, direction] of Object.entries(options.order ?? {}).reverse()) {
      found.sort((a, b) => {
        const x = field(a, key) as string | Date;
        const y = field(b, key) as string | Date;
        const order = x < y ? -1 : x > y ? 1 : 0;
        return direction === 'DESC' ? -order : order;
      });
    }
    return found.map((row) => ({ ...row }));
  }

  async findAndCount(options: {
    where?: Where;
    order?: Record<string, 'ASC' | 'DESC'>;
    skip?: number;
    take?: number;
  }): Promise<[T[], number]> {
    const all = await this.find(options);
    const start = options.skip ?? 0;
    return [all.slice(start, start + (options.take ?? all.length)), all.length];
  }

  async update(where: Where, patch: Partial<T>) {
    const found = this.rows.filter((row) => matches(row, where));
    for (const row of found) Object.assign(row, patch, { updatedAt: new Date() });
    return { affected: found.length };
  }

  async delete(where: Where) {
    const before = this.rows.length;
    this.rows = this.rows.filter((row) => !matches(row, where));
    return { affected: before - this.rows.length };
  }

  async upsert(values: Partial<T>, options: { conflictPaths: (keyof T)[] }) {
    const existing = this.rows.find((row) =>
      options.conflictPaths.every((key) => row[key] === values[key]),
    );
    if (existing) {
      Object.assign(existing, values, { updatedAt: new Date() });
    } else {
      await this.save(values);
    }
  }

  private checkUnique(row: T): void {
    for (const [key, constraint] of Object.entries(this.unique) as [keyof T, string][]) {
      if (row[key] != null && this.rows.some((other) => other[key] === row[key])) {
        // The same error PostgreSQL gives through TypeORM.
        throw new QueryFailedError(
          'INSERT',
          [],
          Object.assign(new Error('duplicate key'), {
            code: '23505',
            constraint,
          }),
        );
      }
    }
  }
}

function field(row: Row, key: string): unknown {
  return (row as unknown as Record<string, unknown>)[key];
}

function matches(row: Row, where: Where): boolean {
  return Object.entries(where).every(([key, expected]) => {
    const actual = field(row, key);
    if (expected instanceof FindOperator) {
      if (expected.type === 'moreThan')
        return (actual as Date) > (expected.value as Date);
      if (expected.type === 'in') return (expected.value as unknown[]).includes(actual);
      throw new Error(`FakeRepository does not support ${expected.type}`);
    }
    return actual === expected;
  });
}
