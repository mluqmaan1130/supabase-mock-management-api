create table organizations (id serial primary key, name text not null);
create table projects (id serial primary key, name text not null,
  organization_id int not null references organizations(id));
create table api_keys (id serial primary key,
  organization_id int not null references organizations(id), key_hash text not null unique);
create table oauth_clients (id text primary key, redirect_uri text not null);
create table oauth_codes (code_hash text primary key, client_id text not null references oauth_clients(id),
  organization_id int not null references organizations(id), code_challenge text not null,
  expires_at timestamptz not null);
create table access_tokens (token_hash text primary key,
  organization_id int not null references organizations(id), expires_at timestamptz not null);
insert into organizations (name) values ('Acme');
insert into oauth_clients values ('demo-client', 'http://localhost:4000/callback');
