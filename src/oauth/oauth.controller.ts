import { BadRequestException, Body, Controller, HttpCode, Post, Req, UnauthorizedException, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { DatabaseService } from '../database/database.service.js';
import { ApiKeyGuard, sha256 } from '../projects/api-key.guard.js';
import { ZodPipe } from '../projects/zod.pipe.js';

const authorizeSchema = z.object({
  client_id: z.string(),
  redirect_uri: z.url(),
  code_challenge: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  code_challenge_method: z.literal('S256'),
  state: z.string().optional(),
});
const tokenSchema = z.object({
  grant_type: z.literal('authorization_code'),
  client_id: z.string(),
  redirect_uri: z.url(),
  code: z.string(),
  code_verifier: z.string().min(43).max(128),
});

@Controller('oauth')
export class OauthController {
  constructor(private readonly db: DatabaseService) {}

  // The API key stands in for a logged-in user approving the app
  @Post('authorize')
  @UseGuards(ApiKeyGuard)
  async authorize(@Req() req: any, @Body(new ZodPipe(authorizeSchema)) body: z.infer<typeof authorizeSchema>) {
    if (!req.headers['x-api-key']) throw new UnauthorizedException('An API key is required');

    const client = await this.db.query(
      'select 1 from oauth_clients where id = $1 and redirect_uri = $2',
      [body.client_id, body.redirect_uri]);
    if (!client.rows[0]) throw new BadRequestException('Unknown client or redirect URI');

    const code = randomBytes(32).toString('base64url');
    await this.db.query(
      `insert into oauth_codes (code_hash, client_id, organization_id, code_challenge, expires_at)
       values ($1, $2, $3, $4, now() + interval '5 minutes')`,
      [sha256(code), body.client_id, req.organizationId, body.code_challenge]);

    const url = new URL(body.redirect_uri);
    url.searchParams.set('code', code);
    if (body.state) url.searchParams.set('state', body.state);
    return { redirect_to: url.toString() };
  }

  @Post('token')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async token(@Body(new ZodPipe(tokenSchema)) body: z.infer<typeof tokenSchema>) {
    // delete ... returning makes each code single-use
    const { rows } = await this.db.query(
      `delete from oauth_codes c using oauth_clients a
       where c.code_hash = $1 and c.client_id = $2 and a.id = c.client_id and a.redirect_uri = $3
       returning c.*`,
      [sha256(body.code), body.client_id, body.redirect_uri]);
    const grant = rows[0];
    const challenge = Buffer.from(sha256(body.code_verifier), 'hex').toString('base64url');
    if (!grant || grant.expires_at < new Date() || grant.code_challenge !== challenge) {
      throw new BadRequestException('invalid_grant');
    }

    const accessToken = randomBytes(32).toString('base64url');
    await this.db.query(
      `insert into access_tokens (token_hash, organization_id, expires_at)
       values ($1, $2, now() + interval '1 hour')`,
      [sha256(accessToken), grant.organization_id]);
    return { access_token: accessToken, token_type: 'Bearer', expires_in: 3600 };
  }
}
