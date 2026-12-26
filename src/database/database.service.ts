import { Injectable, OnModuleDestroy } from '@nestjs/common';
import pg from 'pg';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL ?? 'postgres://postgres:dev@localhost:5432/mini',
  });

  query(text: string, params?: unknown[]) {
    return this.pool.query(text, params);
  }

  async onModuleDestroy() {
    await this.pool.end();
  }
}
