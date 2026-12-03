#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/474fef933f2aa16b44842a6485cbd75748c85e6296acd6ac33da7cddb63168a3/contract';
import endContract from '../../snapshots/474fef933f2aa16b44842a6485cbd75748c85e6296acd6ac33da7cddb63168a3/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/91998c3f90e339b0331688fdf9e297680143768aeef7ec3436d9e9dddebc8d7b/contract';
import startContract from '../../snapshots/91998c3f90e339b0331688fdf9e297680143768aeef7ec3436d9e9dddebc8d7b/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'User',
        column: col('bio', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'User',
        column: col('homeLocation', 'json', { codecRef: { codecId: 'pg/json@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'User',
        column: col('onboardingCompleted', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'User',
        column: col('preferredSports', 'text[]', {
          notNull: true,
          default: lit([]),
          codecRef: { codecId: 'pg/text@1', many: true },
        }),
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'User',
        constraint: 'User_preferredSports_elem_not_null_7afc8b96',
        expression: sql`array_position("preferredSports", NULL) IS NULL`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
