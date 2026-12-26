import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { DatabaseService } from '../database/database.service.js';

export const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

// Accepts an API key (x-api-key) or an OAuth access token (Authorization: Bearer)
@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(private readonly db: DatabaseService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest();
    const key = request.headers['x-api-key'];
    const token = request.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    if (!key && !token) throw new UnauthorizedException('Missing credentials');

    const { rows } = key
      ? await this.db.query('select organization_id from api_keys where key_hash = $1', [sha256(String(key))])
      : await this.db.query(
          'select organization_id from access_tokens where token_hash = $1 and expires_at > now()',
          [sha256(token)]);
    if (!rows[0]) throw new UnauthorizedException('Invalid credentials');

    request.organizationId = rows[0].organization_id;
    return true;
  }
}
