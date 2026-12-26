import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';

@Injectable()
export class ProjectsService {
  constructor(private readonly db: DatabaseService) {}

  async create(name: string, organizationId: number) {
    const { rows } = await this.db.query(
      'insert into projects (name, organization_id) values ($1, $2) returning *',
      [name, organizationId]);
    return rows[0];
  }

  async findAll(organizationId: number, cursor: number, limit: number) {
    const { rows } = await this.db.query(
      'select * from projects where organization_id = $1 and id > $2 order by id limit $3',
      [organizationId, cursor, limit + 1]);
    const data = rows.slice(0, limit);
    const nextCursor = rows.length > limit ? data[data.length - 1].id : null;
    return { data, nextCursor };
  }

  async findOne(organizationId: number, id: number) {
    const { rows } = await this.db.query(
      'select * from projects where id = $1 and organization_id = $2',
      [id, organizationId]);
    if (!rows[0]) throw new NotFoundException(`Project ${id} not found`);
    return rows[0];
  }
}
