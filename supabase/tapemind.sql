-- One-time bootstrap on an empty Supabase project, run by the project administrator.
-- Deliberately fail if names already exist, including a previously granted role.
-- Then set a unique role password out-of-band with psql: \password tapemind_app
-- Keep tapemind_private out of PostgREST's exposed schemas and Realtime publications.
begin;

create role tapemind_app login noinherit nocreatedb nocreaterole;
alter role tapemind_app set search_path = pg_catalog;
create schema tapemind_private;
create table tapemind_private.records (
  namespace text collate "C" not null
    check (namespace in ('tm-auth-v1', 'tm-account-v1', 'tm-exchange-v1', 'tm-migration-v1')),
  record_key text collate "C" not null check (octet_length(record_key) between 1 and 1024),
  etag uuid not null,
  payload bytea not null check (octet_length(payload) > 0),
  primary key (namespace, record_key)
);

revoke all on schema tapemind_private from public;
revoke all on tapemind_private.records from public;
-- Supabase projects may have default privilege grants. Also support a vanilla
-- PostgreSQL rehearsal cluster where Supabase's API roles do not exist.
do $$
declare api_role text;
begin
  for api_role in select rolname from pg_roles where rolname in ('anon', 'authenticated', 'service_role')
  loop
    execute format('revoke all on schema tapemind_private from %I', api_role);
    execute format('revoke all on tapemind_private.records from %I', api_role);
  end loop;
end
$$;

alter table tapemind_private.records enable row level security;
alter table tapemind_private.records force row level security;
-- TapeMind validates the session and selects its account on the server.
-- This role is for that trusted backend only and has no DDL or TRUNCATE grant.
create policy backend_only on tapemind_private.records
  for all to tapemind_app using (true) with check (true);
grant usage on schema tapemind_private to tapemind_app;
grant select, insert, delete, update (etag, payload) on tapemind_private.records to tapemind_app;

commit;
