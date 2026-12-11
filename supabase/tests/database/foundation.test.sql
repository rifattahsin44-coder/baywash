begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(3);
select has_schema('auth'::name, 'Auth schema is available');
select has_table('auth'::name, 'users'::name, 'Auth users table exists');
select is_empty(
  $$select relname from pg_class where relnamespace = 'public'::regnamespace
    and relkind in ('r', 'p') and not relrowsecurity$$,
  'All public application tables have RLS enabled'
);
select * from finish();
rollback;
