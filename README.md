# Supabase Mock Management API

A learning project inspired by Supabase’s Management API. Not an official or complete copy.

**Stack:** NestJS, TypeScript, PostgreSQL, Zod, Vitest

**Features:** organization-scoped projects, `/v1` versioning, cursor pagination, hashed API keys, OAuth authorization code flow with PKCE (single-use codes, expiring tokens), rate limiting, end-to-end tests.

## Run (PowerShell)

```powershell
npm install
docker run --name mini-pg -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=mini -p 5432:5432 -d postgres:17
Start-Sleep -Seconds 10
Get-Content schema.sql | docker exec -i mini-pg psql -U postgres -d mini
npm run start:dev
```

## Create an API key

```powershell
$out = node -e "const c=require('crypto'); const k='mk_'+c.randomBytes(32).toString('hex'); console.log(k); console.log(c.createHash('sha256').update(k).digest('hex'))"
$key = $out[0]
docker exec mini-pg psql -U postgres -d mini -c "insert into api_keys (organization_id, key_hash) values (1, '$($out[1])');"
```

## Test

The tests wipe the `mini_test` database on every run.

```powershell
docker exec mini-pg createdb -U postgres mini_test
npm run test:e2e
```

## Endpoints

| Method | Path | Auth |
|---|---|---|
| GET | `/health` | none |
| POST, GET | `/v1/projects` | API key or Bearer token |
| GET | `/v1/projects/:id` | API key or Bearer token |
| POST | `/oauth/authorize` | API key (stands in for user consent) |
| POST | `/oauth/token` | PKCE verifier |

## Limitations

No consent screen, refresh tokens or scopes. Rate limit counts are in memory. No migrations or CI yet.
