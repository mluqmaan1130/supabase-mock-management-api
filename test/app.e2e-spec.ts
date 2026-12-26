import { INestApplication, VersioningType } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';

const sha = (v: string, enc: 'hex' | 'base64url' = 'hex') => createHash('sha256').update(v).digest(enc);
const verifier = 'v'.repeat(43);
const redirect_uri = 'http://localhost:4000/callback';

describe('Supabase Mock Management API', () => {
  let app: INestApplication;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await db.connect();
    await db.query('drop schema public cascade; create schema public;');
    await db.query(readFileSync('schema.sql', 'utf8'));
    await db.query("insert into organizations (name) values ('Other')");
    await db.query('insert into api_keys (organization_id, key_hash) values (1, $1), (2, $2)', [sha('key-a'), sha('key-b')]);
    await db.end();

    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    app.enableVersioning({ type: VersioningType.URI });
    await app.init();
  });

  afterAll(() => app.close());

  const create = (name: string, key = 'key-a') =>
    http().post('/v1/projects').set('x-api-key', key).send({ name });

  const authorize = async () => {
    const res = await http().post('/oauth/authorize').set('x-api-key', 'key-a').send({
      client_id: 'demo-client', redirect_uri,
      code_challenge: sha(verifier, 'base64url'), code_challenge_method: 'S256',
    }).expect(201);
    return new URL(res.body.redirect_to).searchParams.get('code');
  };

  const exchange = (code: string | null, code_verifier = verifier) =>
    http().post('/oauth/token').send({
      grant_type: 'authorization_code', client_id: 'demo-client', redirect_uri, code, code_verifier,
    });

  it('rejects missing and wrong keys', async () => {
    await http().get('/v1/projects').expect(401);
    await http().get('/v1/projects').set('x-api-key', 'nope').expect(401);
  });

  it('validates input', async () => {
    await create('ab').expect(400);
    await http().get('/v1/projects/abc').set('x-api-key', 'key-a').expect(400);
  });

  it('paginates without repeating rows', async () => {
    for (const name of ['one', 'two', 'three']) await create(name).expect(201);
    const first = await http().get('/v1/projects?limit=2').set('x-api-key', 'key-a').expect(200);
    const second = await http().get(`/v1/projects?limit=2&cursor=${first.body.nextCursor}`).set('x-api-key', 'key-a').expect(200);
    const names = [...first.body.data, ...second.body.data].map((p) => p.name);
    expect(names).toEqual(['one', 'two', 'three']);
    expect(second.body.nextCursor).toBeNull();
  });

  it('hides another organization’s project', async () => {
    const { body } = await create('secret', 'key-b').expect(201);
    await http().get(`/v1/projects/${body.id}`).set('x-api-key', 'key-a').expect(404);
  });

  it('completes OAuth with PKCE and allows a code only once', async () => {
    const code = await authorize();
    const { body } = await exchange(code).expect(200);
    await http().get('/v1/projects').set('Authorization', `Bearer ${body.access_token}`).expect(200);
    await exchange(code).expect(400);
  });

  it('rejects a wrong PKCE verifier', async () => {
    await exchange(await authorize(), 'x'.repeat(43)).expect(400);
  });

  it('rate limits the token endpoint', async () => {
    let status = 0;
    for (let i = 0; i < 11; i++) status = (await exchange('bad')).status;
    expect(status).toBe(429);
  });
});
