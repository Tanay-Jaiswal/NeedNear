-- Security rule tests. Run against a LOCAL test database that has:
--   1. a stand-in auth schema (supabase/tests/auth_stub.sql)
--   2. the migration, 3. seed.sql
-- Each check prints PASS or stops with an error. Never run this on the real project:
-- it creates fake users.

\set ON_ERROR_STOP 1

-- Fake users (fictional)
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'helper@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'coord1@example.com'),
  ('00000000-0000-0000-0000-00000000000c', 'coord2@example.com'),
  ('00000000-0000-0000-0000-00000000000d', 'mod@example.com');
update profiles set role = 'coordinator' where id in ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000c');
update profiles set role = 'moderator' where id = '00000000-0000-0000-0000-00000000000d';
update organizations set coordinator_id = '00000000-0000-0000-0000-00000000000b' where id = 'org-1';
update organizations set coordinator_id = '00000000-0000-0000-0000-00000000000c' where id = 'org-2';

-- Runs `sql` and checks it FAILS with a message matching `pattern`.
create function pg_temp.expect_error(label text, sql text, pattern text) returns text language plpgsql as $$
begin
  execute sql;
  raise exception 'FAIL: % (expected an error, got success)', label;
exception when others then
  if sqlerrm like 'FAIL:%' then raise; end if;
  if sqlerrm !~* pattern then raise exception 'FAIL: % (wrong error: %)', label, sqlerrm; end if;
  return 'PASS: ' || label;
end;
$$;

-- Runs an UPDATE and returns how many rows it changed (RLS hides rows silently).
create function pg_temp.rows_changed(sql text) returns integer language plpgsql as $$
declare n integer;
begin
  execute sql;
  get diagnostics n = row_count;
  return n;
end;
$$;

create function pg_temp.check(label text, ok boolean) returns text language plpgsql as $$
begin
  if not coalesce(ok, false) then raise exception 'FAIL: %', label; end if;
  return 'PASS: ' || label;
end;
$$;

-- ===== Anonymous visitor =====
set role anon;
select pg_temp.check('anon can read open needs', (select count(*) from needs) = 22);
select pg_temp.expect_error('anon cannot read pledges', 'select * from pledges', 'permission denied');
select pg_temp.expect_error('anon cannot pledge', $q$select create_pledge('need-1-item-1', 1)$q$, 'permission denied');
reset role;

-- ===== Helper =====
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select pg_temp.check('helper can pledge', (select (create_pledge('need-1-item-1', 5)).status) = 'pledged');
select pg_temp.check('pledge shows as on the way, not confirmed',
  (select qty_on_the_way = 5 and qty_confirmed = 6 from need_items where id = 'need-1-item-1'));
select pg_temp.expect_error('helper cannot over-pledge', $q$select create_pledge('need-1-item-1', 20)$q$, 'Only 19 pcs still needed');
select pg_temp.expect_error('helper cannot pledge 0', $q$select create_pledge('need-1-item-1', 0)$q$, 'whole number');
select pg_temp.expect_error('helper cannot confirm own pledge',
  $q$select confirm_pledge((select id from pledges limit 1))$q$, 'coordinator can confirm');
select pg_temp.expect_error('helper cannot edit qty_confirmed',
  $q$update need_items set qty_confirmed = 30 where id = 'need-1-item-1'$q$, 'permission denied');
select pg_temp.check('helper cannot edit another org''s need (0 rows changed)',
  pg_temp.rows_changed($q$update needs set title = 'hacked' where id = 'need-1'$q$) = 0);
select pg_temp.expect_error('helper cannot give themselves points',
  $q$update profiles set points = 9999 where id = auth.uid()$q$, 'permission denied');
select pg_temp.expect_error('helper cannot make themselves moderator',
  $q$update profiles set role = 'moderator' where id = auth.uid()$q$, 'permission denied');
select pg_temp.check('helper can rename themselves',
  pg_temp.rows_changed($q$update profiles set name = 'Asha' where id = auth.uid()$q$) = 1);
select pg_temp.check('helper sees only own pledges', (select count(*) from pledges) = 1);
select pg_temp.check('helper cannot change verification (0 rows)',
  pg_temp.rows_changed($q$update organizations set verification_status = 'rejected' where id = 'org-1'$q$) = 0);
reset role;

-- ===== Coordinator of a DIFFERENT organisation =====
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select pg_temp.check('other org coordinator cannot see the pledge', (select count(*) from pledges) = 0);
reset role;
select id as pledge_id from pledges limit 1 \gset
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select pg_temp.expect_error('other org coordinator cannot confirm a real pledge',
  format('select confirm_pledge(%L)', :'pledge_id'), 'coordinator can confirm');
select pg_temp.check('other org coordinator cannot edit org-1 need (0 rows)',
  pg_temp.rows_changed($q$update needs set title = 'x' where id = 'need-1'$q$) = 0);
reset role;

-- ===== Coordinator of the right organisation =====
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check('coordinator sees own org pledge', (select count(*) from pledges) = 1);
select pg_temp.check('coordinator confirms, 5 pcs = 50 points',
  (select (confirm_pledge(:'pledge_id')).points_awarded) = 50);
select pg_temp.check('progress moved: 11 confirmed, 0 on the way',
  (select qty_confirmed = 11 and qty_on_the_way = 0 from need_items where id = 'need-1-item-1'));
select pg_temp.expect_error('cannot confirm twice', format('select confirm_pledge(%L)', :'pledge_id'), 'not waiting');
select pg_temp.check('coordinator can edit own org need',
  pg_temp.rows_changed($q$update needs set title = 'Blankets for cold nights' where id = 'need-1'$q$) = 1);
reset role;
select pg_temp.check('helper got 50 points', (select points from profiles where id = '00000000-0000-0000-0000-00000000000a') = 50);

-- ===== Reject flow + auto-fulfil (need-22: chart paper 90/100, crayons 55/60) =====
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select (create_pledge('need-1-item-2', 3)).id as reject_id \gset
select (create_pledge('need-22-item-1', 10)).id as f1 \gset
select (create_pledge('need-22-item-2', 5)).id as f2 \gset
reset role;
update organizations set coordinator_id = '00000000-0000-0000-0000-00000000000b' where id = 'org-3';
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check('reject gives 0 points', (select (reject_pledge(:'reject_id')).points_awarded) = 0);
select pg_temp.check('reject frees the on-the-way amount',
  (select qty_on_the_way = 0 and qty_confirmed = 12 from need_items where id = 'need-1-item-2'));
select confirm_pledge(:'f1') is not null as confirmed_first \gset
select pg_temp.check('need not fulfilled after first item', (select status from needs where id = 'need-22') = 'open');
select confirm_pledge(:'f2') is not null as confirmed_second \gset
select pg_temp.check('need auto-fulfils after last item', (select status from needs where id = 'need-22') = 'fulfilled');
reset role;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select pg_temp.expect_error('cannot pledge to a fulfilled need', $q$select create_pledge('need-22-item-1', 1)$q$, 'no longer open');
reset role;

-- ===== Moderator =====
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select pg_temp.check('moderator can change verification',
  pg_temp.rows_changed($q$update organizations set verification_status = 'pending' where id = 'org-5'$q$) = 1);
select pg_temp.check('moderator sees all pledges', (select count(*) from pledges) = 4);
reset role;

-- ===== Flags (M5) =====
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select pg_temp.expect_error('helper cannot add flags',
  $q$insert into flags (need_id, reason) values ('need-1', 'x')$q$, 'row-level security');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check('coordinator can post a flagged need for own org',
  pg_temp.rows_changed($q$insert into needs (id, org_id, title, category, status) values ('need-new', 'org-1', 'Kambal', 'clothing', 'flagged')$q$) = 1);
select pg_temp.check('coordinator can flag own org need',
  pg_temp.rows_changed($q$insert into flags (need_id, reason) values ('need-new', 'Looks like a duplicate')$q$) = 1);
select pg_temp.expect_error('coordinator cannot flag another org need',
  $q$insert into flags (need_id, reason) values ('need-3', 'x')$q$, 'row-level security');
select pg_temp.check('coordinator cannot resolve flags (0 rows)',
  pg_temp.rows_changed($q$update flags set resolved = true$q$) = 0);
reset role;
reset request.jwt.claim.sub;
set role anon;
select pg_temp.check('public cannot see the flagged need', (select count(*) from needs where id = 'need-new') = 0);
reset role;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select pg_temp.check('moderator sees the flag', (select count(*) from flags where need_id = 'need-new') = 1);
select pg_temp.check('moderator approves flagged need',
  pg_temp.rows_changed($q$update needs set status = 'open' where id = 'need-new'$q$) = 1);
select pg_temp.check('moderator resolves flags',
  pg_temp.rows_changed($q$update flags set resolved = true where need_id = 'need-new'$q$) = 1);
reset role;

-- ===== Points function matches src/lib/points.js =====
select pg_temp.check('points: 12 kg = 30', points_for_delivery('goods', 12, 'kg', false) = 30);
select pg_temp.check('points: 25 sheets = 30', points_for_delivery('goods', 25, 'sheets', false) = 30);
select pg_temp.check('points: 3 hours = 150', points_for_delivery('hours', 3, 'hours', false) = 150);
select pg_temp.check('points: SOS doubles', points_for_delivery('goods', 5, 'pcs', true) = 100);
select pg_temp.check('points: 0 qty = 0', points_for_delivery('goods', 0, 'pcs', false) = 0);
