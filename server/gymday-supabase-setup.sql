-- GymDay: the whole server for a Supabase project, as of GymDay 1.79 (server v1.29): tables, rules, functions and who may call them.
-- Run it once in the SQL Editor of your own project. It is safe to run again, and it brings a server set up with an older copy of this file up to date.
-- The app never reads a table directly: row level security is on everywhere, and people can only call the functions listed at the end.
-- After it: put your own account in gd_admins (it reads the reports), and see README.md for the email texts, the AI function and its secret.
-- gd_wk_links starts empty: a row (platform android or ios, the address of your own app, shown true) tells friends on an older version where the update is.
set check_function_bodies = false;

-- ======== functions (177)
-- an older version of a function that answered with another type has to go first
do $$ declare r record; begin
  for r in select p.oid::regprocedure as f from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname ~ '^gd[xs]?_' loop execute 'drop function if exists ' || r.f || ' cascade'; end loop;
end $$;

CREATE OR REPLACE FUNCTION public.gd_ai_free_me()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select gdx_ai_free(gd_uid())
$function$;

CREATE OR REPLACE FUNCTION public.gd_ai_use()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_day date := (now() at time zone 'utc')::date; v_n integer;
begin
  delete from gd_ai_use where user_id = v_uid and day < v_day - 30;
  -- v1.18: an account with no daily limit is counted, never stopped, and not added to the overall limit
  if gdx_ai_free(v_uid) then
    insert into gd_ai_use (user_id, day, n) values (v_uid, v_day, 1)
      on conflict (user_id, day) do update set n = gd_ai_use.n + 1 returning n into v_n;
    return v_n;
  end if;
  -- v1.16: checked and added in one statement, and counted in the overall daily limit
  insert into gd_ai_use (user_id, day, n) values (v_uid, v_day, 1)
    on conflict (user_id, day) do update set n = gd_ai_use.n + 1 where gd_ai_use.n < 40 returning n into v_n;
  if v_n is null then raise exception 'That is enough photos for today. Type the calories for this one.'; end if;
  perform gdx_ai_all(1);
  return v_n;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_ai_use(p_units integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_day date := (now() at time zone 'utc')::date; v_u integer := greatest(1, least(3, coalesce(p_units, 1))); v_n integer;
begin
  delete from gd_ai_use where user_id = v_uid and day < v_day - 30;
  -- v1.18: an account with no daily limit is counted, never stopped, and not added to the overall limit
  if gdx_ai_free(v_uid) then
    insert into gd_ai_use (user_id, day, n) values (v_uid, v_day, v_u)
      on conflict (user_id, day) do update set n = gd_ai_use.n + v_u returning n into v_n;
    return v_n;
  end if;
  insert into gd_ai_use (user_id, day, n) values (v_uid, v_day, v_u)
    on conflict (user_id, day) do update set n = gd_ai_use.n + v_u where gd_ai_use.n + v_u <= 40 returning n into v_n;
  if v_n is null then raise exception 'That is enough photos for today. Type the calories for this one.'; end if;
  perform gdx_ai_all(v_u);
  return v_n;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_ask_more()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_day date := (now() at time zone 'utc')::date; v_n integer;
begin
  delete from gd_ask_more where user_id = v_uid and day < v_day - 30;
  -- v1.18: an account with no daily limit is counted, never stopped, and not added to the overall limit
  if gdx_ai_free(v_uid) then
    insert into gd_ask_more (user_id, day, n) values (v_uid, v_day, 1)
      on conflict (user_id, day) do update set n = gd_ask_more.n + 1 returning n into v_n;
    return v_n;
  end if;
  insert into gd_ask_more (user_id, day, n) values (v_uid, v_day, 1)
    on conflict (user_id, day) do update set n = gd_ask_more.n + 1 where gd_ask_more.n < 30 returning n into v_n;
  if v_n is null then raise exception 'That is all the lookups in your log for today. Ask again tomorrow.'; end if;
  perform gdx_ai_all(1);
  return v_n;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_ask_use()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_day date := (now() at time zone 'utc')::date; v_n integer;
begin
  delete from gd_ask_use where user_id = v_uid and day < v_day - 30;
  -- v1.18: an account with no daily limit is counted, never stopped, and not added to the overall limit
  if gdx_ai_free(v_uid) then
    insert into gd_ask_use (user_id, day, n) values (v_uid, v_day, 1)
      on conflict (user_id, day) do update set n = gd_ask_use.n + 1 returning n into v_n;
    return v_n;
  end if;
  -- v1.16: checked and added in one statement, and counted in the overall daily limit
  insert into gd_ask_use (user_id, day, n) values (v_uid, v_day, 1)
    on conflict (user_id, day) do update set n = gd_ask_use.n + 1 where gd_ask_use.n < 30 returning n into v_n;
  if v_n is null then raise exception 'That is all 30 questions for today. Ask again tomorrow.'; end if;
  perform gdx_ai_all(1);
  return v_n;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_barcode_get(p_codes text[])
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce((
    select jsonb_build_object('code', b.code, 'name', b.name, 'brand', b.brand, 'per', b.per, 'g', b.g, 'kcal', b.kcal,
                              'p', b.p, 'c', b.c, 'f', b.f, 'fib', b.fib, 'src', b.src, 'at', b.updated_at)
    from public.gd_barcodes b
    where b.code = any ((coalesce(p_codes, '{}'::text[]))[1:6]) and b.reports < 3
    order by array_position(p_codes, b.code)
    limit 1), 'null'::jsonb)
$function$;

CREATE OR REPLACE FUNCTION public.gd_barcode_put(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  uid uuid := auth.uid();
  v_code text := regexp_replace(coalesce(p->>'code', ''), '[^0-9]', '', 'g');
  v_name text := gdx_bc_text(p->>'name', 80);
  v_brand text := gdx_bc_text(p->>'brand', 60);
  v_per text := gdx_bc_text(p->>'per', 30);
  v_g numeric := gdx_bc_num(p->>'g', 0.1, 3000);
  v_kcal numeric := gdx_bc_num(p->>'kcal', 0, 3000);
  v_p numeric := coalesce(gdx_bc_num(p->>'p', 0, 300), 0);
  v_c numeric := coalesce(gdx_bc_num(p->>'c', 0, 600), 0);
  v_f numeric := coalesce(gdx_bc_num(p->>'f', 0, 300), 0);
  v_fib numeric := coalesce(gdx_bc_num(p->>'fib', 0, 200), 0);
  v_src text := case when p->>'src' = 'typed' then 'typed' else 'label' end;
  cur public.gd_barcodes;
  n integer;
begin
  if uid is null then raise exception 'Sign in first.' using errcode = 'P0001'; end if;
  if not gdx_bc_ok(v_code) then raise exception 'That barcode number isn''t right.' using errcode = 'P0001'; end if;
  if v_name = '' then raise exception 'Give the product a name.' using errcode = 'P0001'; end if;
  if v_per = '' then v_per := case when v_g is not null then v_g::text || ' g' else '1 serving' end; end if;
  if v_kcal is null then raise exception 'The calories are missing or not right.' using errcode = 'P0001'; end if;
  if v_g is not null and v_p + v_c + v_f > v_g * 1.05 + 1 then
    raise exception 'Protein, carbs and fat come to more than the serving weighs. Check the numbers.' using errcode = 'P0001';
  end if;
  -- v1.16: the calories have to match protein, carbs and fat (when all three are given), within a quarter
  if p ? 'p' and p ? 'c' and p ? 'f' and v_p + v_c + v_f > 0
     and abs(v_kcal - (4 * v_p + 4 * v_c + 9 * v_f)) > greatest(v_kcal, 4 * v_p + 4 * v_c + 9 * v_f) * 0.25 + 15 then
    raise exception 'The calories don''t match the protein, carbs and fat. Check the numbers.' using errcode = 'P0001';
  end if;
  select * into cur from public.gd_barcodes where code = v_code;
  if found and cur.added_by = uid and cur.reports >= 3 then          -- v1.16: taken down after reports: not by its own adder
    raise exception 'This product was taken down after reports, so it can''t be put back by the same person.' using errcode = 'P0001';
  end if;
  if found and cur.added_by is distinct from uid and cur.reports < 3 then
    return jsonb_build_object('kept', true, 'saved', false);
  end if;
  if not found then
    select count(*) into n from public.gd_barcodes where added_by = uid and created_at > now() - interval '1 day';
    if n >= 30 then raise exception 'You have shared 30 products today. Thank you! More tomorrow.' using errcode = 'P0001'; end if;
    insert into public.gd_barcodes (code, name, brand, per, g, kcal, p, c, f, fib, src, added_by)
    values (v_code, v_name, v_brand, v_per, v_g, v_kcal, v_p, v_c, v_f, v_fib, v_src, uid);
  else
    -- your own entry put right, or one taken down by reports replaced: its old reports go with it
    update public.gd_barcodes set name = v_name, brand = v_brand, per = v_per, g = v_g, kcal = v_kcal, p = v_p, c = v_c, f = v_f,
      fib = v_fib, src = v_src, added_by = uid, updated_at = now(), reports = 0
    where code = v_code;
    delete from public.gd_barcode_reports where code = v_code;
  end if;
  return jsonb_build_object('kept', false, 'saved', true);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_barcode_report(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid := auth.uid(); v_code text := regexp_replace(coalesce(p_code, ''), '[^0-9]', '', 'g'); n integer;
begin
  if uid is null then raise exception 'Sign in first.' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.gd_barcodes where code = v_code) then return jsonb_build_object('reports', 0); end if;
  if exists (select 1 from public.gd_barcodes where code = v_code and added_by = uid) then
    raise exception 'You added this one: read its label again to put it right.' using errcode = 'P0001';
  end if;
  insert into public.gd_barcode_reports (code, user_id) values (v_code, uid) on conflict do nothing;
  select count(*) into n from public.gd_barcode_reports where code = v_code;
  update public.gd_barcodes set reports = n where code = v_code;
  return jsonb_build_object('reports', n);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_barcode_takedown(p_code text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_code text := regexp_replace(coalesce(p_code, ''), '[^0-9]', '', 'g');
begin
  if not gd_is_admin() then raise exception 'Only the person who looks after GymDay can do this'; end if;
  delete from gd_barcode_reports where code = v_code;
  delete from gd_barcodes where code = v_code;
  return found;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_block(p_user uuid, p_on boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_name text;
begin
  if p_user is null or p_user = v_uid then raise exception 'You can''t block yourself'; end if;
  if p_on then
    if (select count(*) from gd_blocks where user_id = v_uid) >= 500 then raise exception 'That is a lot of people blocked already'; end if;
    if gdx_knows(v_uid, p_user) then select p.name into v_name from gd_profiles p where p.user_id = p_user; end if;
    insert into gd_blocks (user_id, blocked, name) values (v_uid, p_user, v_name)
    on conflict (user_id, blocked) do update set name = coalesce(excluded.name, gd_blocks.name);
  else
    delete from gd_blocks where user_id = v_uid and blocked = p_user;
  end if;
  return gd_blocks();
end $function$;

CREATE OR REPLACE FUNCTION public.gd_blocks()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('user_id', b.blocked, 'name', coalesce(b.name, 'Someone')) order by b.created_at), '[]'::jsonb)
    from gd_blocks b
   where b.user_id = gd_uid()
$function$;

CREATE OR REPLACE FUNCTION public.gd_bot()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select site_key from gd_bot_key where id = 1 and site_key ~ '^[0-9A-Za-z_-]{10,80}$'
$function$;

CREATE OR REPLACE FUNCTION public.gd_bot_set(p_key text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if not gd_is_admin() then raise exception 'Only the person who looks after GymDay can change this'; end if;
  if p_key is not null and p_key !~ '^[0-9A-Za-z_-]{10,80}$' then raise exception 'That is not a Turnstile site key'; end if;
  insert into gd_bot_key (id, site_key) values (1, p_key) on conflict (id) do update set site_key = excluded.site_key;
  return true;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_chat(p_club uuid, p_before timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_owner uuid;
begin
select owner into v_owner from gd_clubs where id = p_club;
if v_owner is null or not gd_is_member(p_club, v_uid) then raise exception 'You are not in this club'; end if;
return jsonb_build_object(
'messages', coalesce((select jsonb_agg(x.j order by x.created_at, x.id) from (
select m.created_at, m.id, jsonb_build_object('id', m.id, 'user_id', m.user_id, 'name', coalesce(p.name, 'Someone'),
'avatar_at', case when p.avatar is null then 0 else p.avatar_at end, 'me', m.user_id = v_uid,
'body', m.body, 'at', m.created_at, 'can_delete', m.user_id = v_uid or v_owner = v_uid) as j
from gd_messages m left join gd_profiles p on p.user_id = m.user_id
where m.club_id = p_club and (p_before is null or m.created_at < p_before) and not gdx_blocked(v_uid, m.user_id)
order by m.created_at desc, m.id desc limit 50) x), '[]'::jsonb),
'more', (select count(*) > 50 from gd_messages m where m.club_id = p_club and (p_before is null or m.created_at < p_before) and not gdx_blocked(v_uid, m.user_id)));
end $function$;

CREATE OR REPLACE FUNCTION public.gd_chat_delete(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_club uuid;
begin
delete from gd_messages m where m.id = p_id
and (m.user_id = v_uid or exists (select 1 from gd_clubs c where c.id = m.club_id and c.owner = v_uid))
returning m.club_id into v_club;
if v_club is null then raise exception 'That message is not yours to delete'; end if;
if not gd_is_member(v_club, v_uid) then return jsonb_build_object('messages', '[]'::jsonb, 'more', false); end if;          -- v1.16: left the club
return gd_chat(v_club);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_chat_send(p_club uuid, p_body text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_body text := btrim(coalesce(p_body, ''));
begin
if not gd_is_member(p_club, v_uid) then raise exception 'You are not in this club'; end if;
if char_length(v_body) < 1 then raise exception 'Write something first'; end if;
if char_length(v_body) > 500 then raise exception 'That message is too long (500 characters at most)'; end if;
if (select count(*) from gd_messages where user_id = v_uid and created_at > now() - interval '1 hour') >= 120 then raise exception 'That is a lot of messages. Try again in a while.'; end if;
insert into gd_messages (club_id, user_id, body) values (p_club, v_uid, v_body);
-- v1.16: the newest 5,000 messages a club are kept
delete from gd_messages m using (select id from gd_messages where club_id = p_club order by created_at desc, id desc offset 5000) old where m.id = old.id;
return gd_chat(p_club);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_cheer(p_owner uuid, p_workout text, p_on boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid();
begin
  if not gd_shares_club(v_uid, p_owner) then raise exception 'You are not in a club with this person'; end if;
  if not exists (select 1 from gd_workouts where user_id = p_owner and id = p_workout) then raise exception 'That workout is no longer shared'; end if;
  if p_on then
    insert into gd_cheers (owner_id, workout_id, user_id) values (p_owner, p_workout, v_uid) on conflict do nothing;
  else
    delete from gd_cheers where owner_id = p_owner and workout_id = p_workout and user_id = v_uid;
  end if;
  return jsonb_build_object(
    'cheers', (select count(*) from gd_cheers where owner_id = p_owner and workout_id = p_workout),
    'cheered', exists (select 1 from gd_cheers where owner_id = p_owner and workout_id = p_workout and user_id = v_uid));
end $function$;

CREATE OR REPLACE FUNCTION public.gd_club(p_club uuid, p_week timestamp with time zone, p_now timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); c gd_clubs%rowtype; v_now timestamptz := coalesce(p_now, p_week);
        v_members jsonb; v_board jsonb; v_feed jsonb; v_ch jsonb; v_winners jsonb; v_days jsonb; v_plans jsonb; v_records jsonb;
begin
  select * into c from gd_clubs where id = p_club;
  if not found or not gd_is_member(p_club, v_uid) then raise exception 'You are not in this club'; end if;

  -- who won each of the last 12 finished weeks: most workouts, then most gym time
  select coalesce(jsonb_agg(jsonb_build_object('week', v_now - (t.k * interval '7 days'), 'user_id', t.user_id, 'name', t.name,
           'me', t.user_id = v_uid, 'workouts', t.n, 'ms', t.ms) order by t.k), '[]'::jsonb)
    into v_winners
    from (select g.k, m.user_id, coalesce(p.name, 'Someone') as name, count(w.id) as n, coalesce(sum(w.gym_ms), 0)::bigint as ms,
                 row_number() over (partition by g.k order by count(w.id) desc, coalesce(sum(w.gym_ms), 0) desc, m.joined_at, m.user_id) as rk
            from generate_series(1, 12) as g(k)
            cross join gd_club_members m
            left join gd_profiles p on p.user_id = m.user_id
            left join gd_workouts w on w.user_id = m.user_id
                 and w.started_at >= v_now - (g.k * interval '7 days') and w.started_at < v_now - ((g.k - 1) * interval '7 days')
           where m.club_id = p_club and v_now - ((g.k - 1) * interval '7 days') > c.created_at and not gdx_blocked(v_uid, m.user_id)
           group by g.k, m.user_id, p.name, m.joined_at) t
   where t.rk = 1 and t.n > 0;

  select coalesce(jsonb_agg(jsonb_build_object('user_id', m.user_id, 'name', coalesce(p.name, 'Someone'),
           'avatar_at', case when p.avatar is null then 0 else p.avatar_at end,
           'is_owner', m.user_id = c.owner, 'me', m.user_id = v_uid, 'joined_at', m.joined_at,
           'total', t.n, 'volume_all', t.vol, 'lifted_all', t.lift, 'prs_all', t.prs, 'streak', case when gdx_blocked(v_uid, m.user_id) then 0 else gdx_streak(m.user_id, v_now) end,
           'wins', (select count(*) from jsonb_array_elements(v_winners) e where e->>'user_id' = m.user_id::text)) order by m.joined_at), '[]'::jsonb)
    into v_members
    from gd_club_members m
    left join gd_profiles p on p.user_id = m.user_id
    left join lateral (select count(*) as n, coalesce(sum(w.volume), 0) as vol, coalesce(sum(w.prs), 0)::bigint as prs, coalesce(sum(w.lifted), 0) as lift
                         from gd_workouts w where w.user_id = m.user_id and not gdx_blocked(v_uid, m.user_id)) t on true          -- v1.22: across a block only the name
   where m.club_id = p_club;

  select coalesce(jsonb_agg(jsonb_build_object('user_id', t.user_id, 'name', t.name, 'avatar_at', t.av, 'me', t.user_id = v_uid,
           'workouts', t.n, 'ms', t.ms, 'volume', t.vol, 'lifted', t.lift, 'prs', t.prs, 'streak', gdx_streak(t.user_id, v_now),
           'base_lifted', coalesce(bx.bl, 0), 'base_weeks', coalesce(bx.wk, 0)) order by t.n desc, t.ms desc, t.name), '[]'::jsonb)
    into v_board
    from (select m.user_id, coalesce(p.name, 'Someone') as name, max(case when p.avatar is null then 0 else p.avatar_at end) as av,
                 count(w.id) as n, coalesce(sum(w.gym_ms), 0)::bigint as ms, coalesce(sum(w.volume), 0) as vol, coalesce(sum(w.prs), 0)::bigint as prs,
                 coalesce(sum(w.lifted), 0) as lift, max(coalesce(p.share, 'none')) as sh
            from gd_club_members m
            left join gd_profiles p on p.user_id = m.user_id
            left join gd_workouts w on w.user_id = m.user_id and coalesce(p.share, 'none') <> 'none' and w.started_at >= p_week and w.started_at < p_week + interval '7 days'
           where m.club_id = p_club and not gdx_blocked(v_uid, m.user_id) group by m.user_id, p.name) t
    -- v1.17 (spec 13): each person's usual: the average weight lifted a week, over the weeks with a workout among the 4 weeks before
    -- p_week (base_weeks: how many such weeks, 0 to 4). Only for someone who shares their workouts, like the rest of the row.
    left join lateral (select count(*)::int as wk, round(avg(s.l)::numeric, 1) as bl
                         from (select least(3, floor(extract(epoch from (p_week - w2.started_at)) / 604800))::int as k, sum(coalesce(w2.lifted, 0)) as l
                                 from gd_workouts w2
                                where w2.user_id = t.user_id and t.sh <> 'none' and w2.started_at >= p_week - interval '28 days' and w2.started_at < p_week
                                group by 1) s) bx on true;

  select coalesce(jsonb_agg(f.j order by f.started_at desc), '[]'::jsonb) into v_feed
    from (select w.started_at, jsonb_build_object('owner_id', w.user_id, 'id', w.id, 'name', coalesce(p.name, 'Someone'),
                   'avatar_at', case when p.avatar is null then 0 else p.avatar_at end,
                   'me', w.user_id = v_uid, 'started_at', w.started_at, 'gym_ms', w.gym_ms, 'day_name', w.day_name,
                   'ex_count', w.ex_count, 'set_count', w.set_count, 'detail', case when p.share = 'all' then w.detail else null end, 'volume', w.volume, 'lifted', w.lifted, 'prs', w.prs,
                   'comments', (select count(*) from gd_comments cm where cm.owner_id = w.user_id and cm.workout_id = w.id
                                   and (cm.user_id = v_uid or gd_shares_club(v_uid, cm.user_id) or (w.user_id = v_uid and not gdx_blocked(v_uid, cm.user_id)))))
                 || gdx_reactions(w.user_id, w.id, v_uid) as j
            from gd_workouts w
            join gd_club_members m on m.user_id = w.user_id and m.club_id = p_club
            join gd_profiles p on p.user_id = w.user_id and p.share <> 'none'
           where not gdx_blocked(v_uid, w.user_id)
           order by w.started_at desc limit 40) f;

  if c.ch_title is not null then
    select jsonb_build_object('title', c.ch_title, 'metric', c.ch_metric, 'target', c.ch_target, 'start', c.ch_start, 'end', c.ch_end,
             'total', coalesce(sum(t.v), 0),
             'by', coalesce(jsonb_agg(jsonb_build_object('user_id', t.user_id, 'name', t.name, 'me', t.user_id = v_uid, 'value', t.v)
                                      order by t.v desc, t.name), '[]'::jsonb))
      into v_ch
      from (select m.user_id, coalesce(p.name, 'Someone') as name,
                   case when c.ch_metric = 'minutes' then floor(coalesce(sum(w.gym_ms), 0) / 60000)::bigint else count(w.id) end as v
              from gd_club_members m
              left join gd_profiles p on p.user_id = m.user_id
              left join gd_workouts w on w.user_id = m.user_id and coalesce(p.share, 'none') <> 'none' and w.started_at >= c.ch_start and w.started_at < c.ch_end
             where m.club_id = p_club and not gdx_blocked(v_uid, m.user_id) group by m.user_id, p.name) t;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'name', d.name, 'items', d.items, 'user_id', d.user_id,
           'by', coalesce(p.name, 'Someone'), 'me', d.user_id = v_uid, 'at', d.created_at) order by d.created_at desc), '[]'::jsonb)
    into v_days
    from gd_shared_days d join gd_club_members dm on dm.club_id = d.club_id and dm.user_id = d.user_id
         left join gd_profiles p on p.user_id = d.user_id where d.club_id = p_club and not gdx_blocked(v_uid, d.user_id);

  select coalesce(jsonb_agg(jsonb_build_object('id', pl.id, 'at', pl.at, 'note', pl.note, 'user_id', pl.user_id,
           'name', coalesce(p.name, 'Someone'), 'avatar_at', case when p.avatar is null then 0 else p.avatar_at end, 'me', pl.user_id = v_uid,
           'going', (select coalesce(jsonb_agg(jsonb_build_object('user_id', j.user_id, 'name', coalesce(pj.name, 'Someone'), 'me', j.user_id = v_uid) order by j.joined_at), '[]'::jsonb)
                       from gd_plan_joins j left join gd_profiles pj on pj.user_id = j.user_id where j.plan_id = pl.id and not gdx_blocked(v_uid, j.user_id)),
           'in', exists (select 1 from gd_plan_joins j where j.plan_id = pl.id and j.user_id = v_uid)) order by pl.at), '[]'::jsonb)
    into v_plans
    from gd_plans pl join gd_club_members pm on pm.club_id = pl.club_id and pm.user_id = pl.user_id
         left join gd_profiles p on p.user_id = pl.user_id
   where pl.club_id = p_club and pl.at > now() - interval '3 hours' and not gdx_blocked(v_uid, pl.user_id);

  -- club records: per exercise, members' best lifts (only people who share "everything" have any)
  select coalesce(jsonb_agg(r.j order by r.cnt desc, r.name), '[]'::jsonb) into v_records
    from (select count(*) as cnt, min(x.name) as name,
                 jsonb_build_object('ex', x.ex_id, 'name', min(x.name),
                   'top', jsonb_agg(jsonb_build_object('user_id', x.user_id, 'name', x.pname, 'me', x.user_id = v_uid,
                                                       'w', x.w, 'reps', x.reps, 'at', x.at) order by x.w desc, x.reps desc, x.at)) as j
            from (select b.user_id, b.ex_id, b.name, b.w, b.reps, b.at, coalesce(p.name, 'Someone') as pname
                    from gd_bests b
                    join gd_club_members m on m.user_id = b.user_id and m.club_id = p_club
                    join gd_profiles p on p.user_id = b.user_id and p.share = 'all'
                   where not gdx_blocked(v_uid, b.user_id)) x
           group by x.ex_id order by count(*) desc, min(x.name) limit 80) r;

  return jsonb_build_object(
    'club', jsonb_build_object('id', c.id, 'name', c.name, 'code', c.code, 'is_owner', c.owner = v_uid,
                               'descr', c.descr, 'logo_at', case when c.logo is null then 0 else c.logo_at end, 'created_at', c.created_at),
    'members', v_members, 'board', v_board, 'feed', v_feed, 'challenge', v_ch,
    'winners', v_winners, 'days', v_days, 'plans', v_plans, 'records', v_records);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_club_banned(p_club uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid();
begin
  if not exists (select 1 from gd_clubs where id = p_club and owner = v_uid) then raise exception 'Only the person who runs the club can see this'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('user_id', b.user_id, 'name', coalesce(p.name, 'Someone'), 'at', b.at) order by b.at desc)
                     from gd_club_bans b left join gd_profiles p on p.user_id = b.user_id where b.club_id = p_club), '[]'::jsonb);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_club_food(p_club uuid, p_day date, p_week date, p_today date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_today date := coalesce(p_today, current_date); v_me text; v_since date;
        v_people jsonb; v_board jsonb; v_ch jsonb; v_posts jsonb; v_owner uuid;
begin
  select owner into v_owner from gd_clubs where id = p_club;
  if v_owner is null or not gd_is_member(p_club, v_uid) then raise exception 'You are not in this club'; end if;
  select food_share, food_since into v_me, v_since from gd_profiles where user_id = v_uid;

  select coalesce(jsonb_agg(jsonb_build_object('user_id', m.user_id, 'name', coalesce(p.name, 'Someone'),
           'avatar_at', case when p.avatar is null then 0 else p.avatar_at end, 'me', m.user_id = v_uid,
           'n', coalesce(f.n, 0), 'kcal', coalesce(f.kcal, 0), 'protein', coalesce(f.protein, 0), 'carbs', coalesce(f.carbs, 0),
           'fat', coalesce(f.fat, 0), 'fibre', coalesce(f.fibre, 0), 'meals', coalesce(f.meals, '[]'::jsonb))
           order by (coalesce(f.n, 0) > 0) desc, (m.user_id = v_uid) desc, coalesce(p.name, 'Someone'), m.user_id), '[]'::jsonb)
    into v_people
    from gd_club_members m
    join gd_profiles p on p.user_id = m.user_id and p.food_share = 'all'
    left join gd_food_days f on f.user_id = m.user_id and f.day = p_day
   where m.club_id = p_club and not gdx_blocked(v_uid, m.user_id);

  select coalesce(jsonb_agg(jsonb_build_object('user_id', t.user_id, 'name', t.name, 'avatar_at', t.av, 'me', t.user_id = v_uid,
           'days', t.d, 'protein_days', t.pd, 'healthy_days', t.hd) order by t.d desc, t.pd desc, t.hd desc, t.name, t.user_id), '[]'::jsonb)
    into v_board
    from (select m.user_id, coalesce(p.name, 'Someone') as name, max(case when p.avatar is null then 0 else p.avatar_at end) as av,
                 count(f.day) filter (where f.n > 0) as d,
                 count(f.day) filter (where gdx_food_ok('protein', f.n, f.p_goal, f.hg, f.ha, f.hr)) as pd,
                 count(f.day) filter (where gdx_food_ok('healthy', f.n, f.p_goal, f.hg, f.ha, f.hr)) as hd
            from gd_club_members m
            join gd_profiles p on p.user_id = m.user_id and p.food_share = 'all'
            left join gd_food_days f on f.user_id = m.user_id and f.day >= p_week and f.day < p_week + 7
           where m.club_id = p_club and not gdx_blocked(v_uid, m.user_id) group by m.user_id, p.name) t;

  -- challenges still running, about to start, or finished in the last three days
  select coalesce(jsonb_agg(c.j order by c.start_day desc, c.created_at desc), '[]'::jsonb) into v_ch
    from (select ch.start_day, ch.created_at,
                 jsonb_build_object('id', ch.id, 'title', ch.title, 'rule', ch.rule, 'days', ch.days, 'start', ch.start_day, 'end', ch.start_day + ch.days - 1,
                   'by', coalesce(pb.name, 'Someone'), 'mine', ch.user_id = v_uid, 'can_end', ch.user_id = v_uid or v_owner = v_uid,
                   'ticked', case when ch.rule = 'own' then coalesce((select jsonb_agg(t.day order by t.day) from gd_food_ticks t
                                                                        where t.challenge_id = ch.id and t.user_id = v_uid), '[]'::jsonb) else null end,
                   'people', coalesce((select jsonb_agg(jsonb_build_object('user_id', x.user_id, 'name', x.name, 'me', x.user_id = v_uid, 'value', x.v) order by x.v desc, x.name, x.user_id)
                     from (select m.user_id, coalesce(p.name, 'Someone') as name,
                                  case when ch.rule = 'own'
                                       then (select count(*) from gd_food_ticks t where t.challenge_id = ch.id and t.user_id = m.user_id and t.day >= ch.start_day and t.day < ch.start_day + ch.days)
                                       else (select count(*) from gd_food_days f where f.user_id = m.user_id and f.day >= ch.start_day and f.day < ch.start_day + ch.days
                                                and gdx_food_ok(ch.rule, f.n, f.p_goal, f.hg, f.ha, f.hr)) end as v
                             from gd_club_members m join gd_profiles p on p.user_id = m.user_id and p.food_share = 'all'
                            where m.club_id = p_club and not gdx_blocked(v_uid, m.user_id)) x), '[]'::jsonb)) as j
            from gd_food_challenges ch join gd_club_members cm2 on cm2.club_id = ch.club_id and cm2.user_id = ch.user_id
                 left join gd_profiles pb on pb.user_id = ch.user_id
           where ch.club_id = p_club and ch.start_day + ch.days + 3 > v_today and not gdx_blocked(v_uid, ch.user_id)
           order by ch.start_day desc, ch.created_at desc limit 6) c;

  select coalesce(jsonb_agg(f.j order by f.created_at desc), '[]'::jsonb) into v_posts
    from (select mp.created_at, jsonb_build_object('id', mp.id, 'owner_id', mp.user_id, 'name', coalesce(p.name, 'Someone'),
                   'avatar_at', case when p.avatar is null then 0 else p.avatar_at end, 'me', mp.user_id = v_uid,
                   'at', mp.created_at, 'day', mp.day, 'meal', mp.meal, 'note', mp.note, 'items', mp.items,
                   'kcal', mp.kcal, 'protein', mp.protein, 'carbs', mp.carbs, 'fat', mp.fat,
                   'photo_at', case when mp.photo is null then 0 else mp.photo_at end,
                   'comments', (select count(*) from gd_meal_comments cm where cm.post_id = mp.id
                                   and (cm.user_id = v_uid or gd_shares_club(v_uid, cm.user_id) or (mp.user_id = v_uid and not gdx_blocked(v_uid, cm.user_id)))))
                 || gdx_meal_reactions(mp.id, v_uid) as j
            from gd_meal_posts mp
            join gd_club_members m on m.user_id = mp.user_id and m.club_id = p_club
            join gd_profiles p on p.user_id = mp.user_id and p.food_share = 'all'
           where not gdx_blocked(v_uid, mp.user_id) and (p.food_since is null or mp.day >= p.food_since)
           order by mp.created_at desc limit 30) f;

  return jsonb_build_object('me', jsonb_build_object('food', coalesce(v_me, 'none'), 'since', v_since), 'day', p_day, 'week', p_week,
    'sharing', jsonb_array_length(v_people), 'people', v_people, 'board', v_board, 'challenges', v_ch, 'posts', v_posts);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_club_lifted(p_club uuid, p_week timestamp with time zone, p_month timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_week timestamptz := coalesce(p_week, date_trunc('week', now())); v_month timestamptz := coalesce(p_month, date_trunc('month', now())); v jsonb;
begin
  if not gd_is_member(p_club, v_uid) then raise exception 'You are not in this club'; end if;
  select jsonb_build_object(
           'members', coalesce(jsonb_agg(jsonb_build_object('user_id', t.user_id, 'name', t.name, 'me', t.user_id = v_uid,
                        'avatar_at', t.av, 'week', t.wk, 'month', t.mo, 'all', t.al, 'old', t.old) order by t.wk desc, t.mo desc, t.name) filter (where not gdx_blocked(v_uid, t.user_id)), '[]'::jsonb),          -- v1.22: not across a block; the club's total stays the club's
           'total', jsonb_build_object('week', coalesce(sum(t.wk), 0), 'month', coalesce(sum(t.mo), 0), 'all', coalesce(sum(t.al), 0),
                                       'people', count(*), 'old', coalesce(sum(t.old), 0)))
    into v
    from (select m.user_id, coalesce(p.name, 'Someone') as name, case when p.avatar is null then 0 else p.avatar_at end as av,
                 coalesce(sum(w.lifted) filter (where w.started_at >= v_week and w.started_at < v_week + interval '7 days'), 0) as wk,
                 coalesce(sum(w.lifted) filter (where w.started_at >= v_month), 0) as mo,
                 coalesce(sum(w.lifted), 0) as al,
                 count(w.id) filter (where w.lifted is null) as old
            from gd_club_members m
            left join gd_profiles p on p.user_id = m.user_id
            left join gd_workouts w on w.user_id = m.user_id
           where m.club_id = p_club
           group by m.user_id, p.name, p.avatar, p.avatar_at) t;
  return v;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_club_new_code(p_club uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_code text; v_try integer := 0;
begin
  if not exists (select 1 from gd_clubs where id = p_club and owner = v_uid) then raise exception 'Only the person who runs the club can change its code'; end if;
  loop
    v_try := v_try + 1; v_code := gdx_club_code();
    exit when not exists (select 1 from gd_clubs where code = v_code);
    if v_try > 8 then raise exception 'Could not make a new code. Try again.'; end if;
  end loop;
  update gd_clubs set code = v_code where id = p_club and owner = v_uid;
  return jsonb_build_object('code', v_code);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_club_unban(p_club uuid, p_user uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid();
begin
  if not exists (select 1 from gd_clubs where id = p_club and owner = v_uid) then raise exception 'Only the person who runs the club can let someone back in'; end if;
  delete from gd_club_bans where club_id = p_club and user_id = p_user;
  return found;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_comment(p_owner uuid, p_workout text, p_body text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_body text := btrim(coalesce(p_body, ''));
begin
if not gd_shares_club(v_uid, p_owner) then raise exception 'You are not in a club with this person'; end if;
if not exists (select 1 from gd_workouts where user_id = p_owner and id = p_workout) then raise exception 'That workout is no longer shared'; end if;
if char_length(v_body) < 1 then raise exception 'Write something first'; end if;
if char_length(v_body) > 300 then raise exception 'That comment is too long (300 characters at most)'; end if;
if (select count(*) from gd_comments where user_id = v_uid and created_at > now() - interval '1 hour') >= 60 then raise exception 'That is a lot of comments. Try again in a while.'; end if;
if (select count(*) from gd_comments where owner_id = p_owner and workout_id = p_workout) >= 200 then raise exception 'This workout has all the comments it can hold'; end if;
insert into gd_comments (owner_id, workout_id, user_id, body) values (p_owner, p_workout, v_uid, v_body);
-- v1.16: the newest 5,000 comments on one person's workouts are kept
delete from gd_comments c using (select id from gd_comments where owner_id = p_owner order by created_at desc, id desc offset 5000) old where c.id = old.id;
return gd_comments(p_owner, p_workout);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_comments(p_owner uuid, p_workout text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid();
begin
if not gd_shares_club(v_uid, p_owner) then raise exception 'You are not in a club with this person'; end if;
return coalesce((
select jsonb_agg(jsonb_build_object('id', c.id, 'user_id', c.user_id, 'name', coalesce(p.name, 'Someone'),
'avatar_at', case when p.avatar is null then 0 else p.avatar_at end, 'me', c.user_id = v_uid,
'body', c.body, 'at', c.created_at, 'can_delete', c.user_id = v_uid or p_owner = v_uid) order by c.created_at)
from gd_comments c left join gd_profiles p on p.user_id = c.user_id
where c.owner_id = p_owner and c.workout_id = p_workout
and (c.user_id = v_uid or gd_shares_club(v_uid, c.user_id) or (p_owner = v_uid and not gdx_blocked(v_uid, c.user_id)))), '[]'::jsonb);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_create_club(p_name text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_name text := btrim(coalesce(p_name, '')); v_code text; v_id uuid; i integer;
  v_abc constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if not exists (select 1 from gd_profiles where user_id = v_uid) then raise exception 'Choose a name first'; end if;
  if char_length(v_name) < 1 or char_length(v_name) > 40 then raise exception 'A club name needs 1 to 40 characters'; end if;
  if (select count(*) from gd_clubs where owner = v_uid) >= 10 then raise exception 'You already own 10 clubs'; end if;
  loop
    v_code := gdx_club_code();   -- v1.15: from the operating system's random numbers
    exit when not exists (select 1 from gd_clubs where code = v_code);
  end loop;
  insert into gd_clubs (name, code, owner) values (v_name, v_code, v_uid) returning id into v_id;
  insert into gd_club_members (club_id, user_id) values (v_id, v_uid);
  return jsonb_build_object('id', v_id, 'name', v_name, 'code', v_code);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_days_get(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_code text := left(upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')), 12); r record;
begin
  select s.code, s.days, s.n, s.created_at, s.stopped_at, s.expires_at, s.user_id, coalesce(p.name, 'Someone') as who
    into r from gd_day_shares s left join gd_profiles p on p.user_id = s.user_id where s.code = v_code;
  if not found or r.stopped_at is not null then raise exception 'This link has been stopped or does not exist'; end if;          -- a plain raise: the app shows the words
  if r.expires_at is not null and r.expires_at <= now() then raise exception 'This link has ended. Ask for a new one.'; end if;   -- v1.15
  return jsonb_build_object('code', r.code, 'days', r.days, 'n', r.n, 'by', r.who, 'at', r.created_at, 'ends', r.expires_at, 'mine', coalesce(r.user_id = auth.uid(), false));
end $function$;

CREATE OR REPLACE FUNCTION public.gd_days_go(c text)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v text := left(upper(regexp_replace(coalesce(c, ''), '[^A-Za-z0-9]', '', 'g')), 12);
begin
  perform set_config('response.status', '302', true);
  perform set_config('response.headers', json_build_array(json_build_object('Location', 'gymday://days/' || v))::text, true);
  return 'Opening GymDay. If nothing happens: install or open GymDay, tap Add shared days below your days, and type ' || v;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_days_inbox()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(jsonb_agg(x.j order by x.at), '[]'::jsonb) from (
    select i.created_at as at, jsonb_build_object('id', i.id, 'code', s.code, 'from', i.from_user, 'by', coalesce(p.name, 'Someone'),
                                                  'at', i.created_at, 'days', s.days, 'n', s.n) as j
      from gd_day_inbox i join gd_day_shares s on s.id = i.share_id left join gd_profiles p on p.user_id = i.from_user
     where i.to_user = gd_uid() and i.done_at is null and s.stopped_at is null and (s.expires_at is null or s.expires_at > now()) and i.created_at > now() - interval '60 days'
       and gd_shares_club(i.to_user, i.from_user)          -- v1.16: still in a club together, and not blocked either way
     order by i.created_at desc limit 20) x
$function$;

CREATE OR REPLACE FUNCTION public.gd_days_inbox_done(p_id uuid, p_added boolean DEFAULT false)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  update gd_day_inbox set done_at = now(), added = coalesce(p_added, false) where id = p_id and to_user = gd_uid() and done_at is null;
  return found;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_days_mine()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object(
           'code', s.code, 'at', s.created_at, 'n', s.n, 'stopped', s.stopped_at is not null,
           'ends', s.expires_at, 'ended', s.expires_at is not null and s.expires_at <= now(),
           'names', (select jsonb_agg(d->>'name') from jsonb_array_elements(s.days) d),
           'to', (select count(*) from gd_day_inbox i where i.share_id = s.id),
           'added', (select count(*) from gd_day_inbox i where i.share_id = s.id and i.added)) order by s.created_at desc), '[]'::jsonb)
    from (select * from gd_day_shares where user_id = gd_uid() order by created_at desc limit 50) s
$function$;

CREATE OR REPLACE FUNCTION public.gd_days_people()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', q.user_id, 'name', q.name, 'clubs', q.clubs, 'wk', q.wk) order by lower(q.name), q.user_id), '[]'::jsonb) from (
    select b.user_id, coalesce(min(p.name), 'Club mate') as name, jsonb_agg(distinct c.name) as clubs,
           exists (select 1 from gd_wk_apps k where k.user_id = b.user_id) as wk
      from gd_club_members a
      join gd_club_members b on b.club_id = a.club_id and b.user_id <> a.user_id
      join gd_clubs c on c.id = a.club_id
      left join gd_profiles p on p.user_id = b.user_id
     where a.user_id = gd_uid()
       and not exists (select 1 from gd_blocks x where x.user_id = a.user_id and x.blocked = b.user_id)
     group by b.user_id) q
$function$;

CREATE OR REPLACE FUNCTION public.gd_days_share(p_days jsonb, p_to uuid[] DEFAULT '{}'::uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_days jsonb; v_code text; v_id uuid; v_to uuid; v_sent integer := 0; v_skip integer := 0; v_try integer := 0;
begin
  if (select count(*) from gd_day_shares where user_id = v_uid and created_at > now() - interval '1 day') >= 60 then
    raise exception 'You have shared a lot today. Try again tomorrow.';
  end if;
  if coalesce(array_length(p_to, 1), 0) > 50 then raise exception 'Pick at most 50 people at once'; end if;
  -- v1.16: links that ended or were stopped more than 30 days ago go (the days sent with them too); 20 open links a person
  delete from gd_day_shares where (stopped_at is not null and stopped_at < now() - interval '30 days')
                               or (expires_at is not null and expires_at < now() - interval '30 days');
  if (select count(*) from gd_day_shares where user_id = v_uid and stopped_at is null and (expires_at is null or expires_at > now())) >= 20 then
    raise exception 'You have 20 links open. Stop one in Share days first.';
  end if;
  v_days := gdx_days_clean(p_days);
  loop
    v_try := v_try + 1; v_code := gdx_days_code();
    exit when not exists (select 1 from gd_day_shares where code = v_code);
    if v_try > 8 then raise exception 'Could not make a link. Try again.'; end if;
  end loop;
  insert into gd_day_shares (code, user_id, days, n) values (v_code, v_uid, v_days, jsonb_array_length(v_days)) returning id into v_id;
  foreach v_to in array coalesce(p_to, '{}'::uuid[]) loop
    if v_to is null or v_to = v_uid or not gdx_club_mates(v_uid, v_to) then
      v_skip := v_skip + 1; continue;
    end if;
    if gdx_blocked(v_uid, v_to) then v_sent := v_sent + 1; continue; end if;          -- v1.16 (9): looks the same as sent
    insert into gd_day_inbox (share_id, to_user, from_user) values (v_id, v_to, v_uid) on conflict do nothing;
    if found then v_sent := v_sent + 1; end if;
  end loop;
  return jsonb_build_object('id', v_id, 'code', v_code, 'n', jsonb_array_length(v_days), 'sent', v_sent, 'skipped', v_skip);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_days_stop(p_code text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_code text := left(upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')), 12);
begin
  update gd_day_shares set stopped_at = now() where code = v_code and user_id = gd_uid() and stopped_at is null;
  if not found then raise exception 'That link is not yours, or it is already stopped'; end if;
  return true;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_delete_account()
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); r record;
begin
  for r in select club_id from gd_club_members where user_id = v_uid loop
    perform gd_leave_club(r.club_id);
  end loop;
  delete from auth.users where id = v_uid;
  return true;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_delete_club(p_club uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid();
begin
  delete from gd_clubs where id = p_club and owner = v_uid;
  if not found then raise exception 'Only the person who runs the club can delete it'; end if;
  return true;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_delete_comment(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_owner uuid; v_workout text;
begin
delete from gd_comments where id = p_id and (user_id = v_uid or owner_id = v_uid) returning owner_id, workout_id into v_owner, v_workout;
if v_owner is null then raise exception 'That comment is not yours to delete'; end if;
if not gd_shares_club(v_uid, v_owner) then return '[]'::jsonb; end if;          -- v1.16: no longer in a club together
return gd_comments(v_owner, v_workout);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_delete_plan(p_plan uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid();
begin
delete from gd_plans pl where pl.id = p_plan
and (pl.user_id = v_uid or exists (select 1 from gd_clubs c where c.id = pl.club_id and c.owner = v_uid));
if not found then raise exception 'That is not yours to take down'; end if;
return true;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_feedback_list(p_before bigint DEFAULT NULL::bigint, p_limit integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_lim integer := least(greatest(coalesce(p_limit, 30), 1), 60); v_items jsonb; v_n integer;
begin
  if not gd_is_admin() then raise exception 'Only the person who looks after GymDay can see this'; end if;
  with pg as (select f.*, row_number() over (order by f.id desc) as rn from gd_feedback f where p_before is null or f.id < p_before order by f.id desc limit v_lim + 1)
  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'face', g.face, 'say', g.say, 'app', g.app, 'os', g.os, 'at', g.created_at) order by g.rn) filter (where g.rn <= v_lim), '[]'::jsonb), count(*)
    into v_items, v_n from pg g;
  return jsonb_build_object('items', v_items, 'more', v_n > v_lim,
    'n', (select jsonb_build_object('good', count(*) filter (where face = 3), 'okay', count(*) filter (where face = 2), 'bad', count(*) filter (where face = 1)) from gd_feedback));
end $function$;

CREATE OR REPLACE FUNCTION public.gd_feedback_send(p_face integer, p_say text DEFAULT ''::text, p_app text DEFAULT ''::text, p_os text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_say text := nullif(btrim(left(btrim(regexp_replace(coalesce(p_say, ''), '[[:cntrl:]]+', ' ', 'g')), 300)), '');
begin
  if p_face is null or p_face not between 1 and 3 then raise exception 'Choose one of the three answers'; end if;
  if (select count(*) from gd_feedback where user_id = v_uid and created_at > now() - interval '1 day') >= 3 then raise exception 'That is enough for one day. Thank you.'; end if;
  insert into gd_feedback (user_id, face, say, app, os)
  values (v_uid, p_face, v_say, left(regexp_replace(coalesce(p_app, ''), '[^0-9A-Za-z. ()-]', '', 'g'), 20), case when p_os in ('android', 'iphone', 'web') then p_os else '' end);
  return jsonb_build_object('ok', true);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_food_challenge_end(p_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid();
begin
  delete from gd_food_challenges ch where ch.id = p_id
     and (ch.user_id = v_uid or gd_is_admin() or exists (select 1 from gd_clubs c where c.id = ch.club_id and c.owner = v_uid));
  if not found then raise exception 'That challenge is not yours to end'; end if;
  return true;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_food_challenge_new(p_club uuid, p_title text, p_rule text, p_days integer, p_start date)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_title text := btrim(regexp_replace(coalesce(p_title, ''), '\s+', ' ', 'g')); v_id uuid;
begin
perform 1 from gd_clubs where id = p_club for share;          -- v1.16: a removal in progress finishes first
  if not gd_is_member(p_club, v_uid) then raise exception 'You are not in this club'; end if;
  if not exists (select 1 from gd_profiles where user_id = v_uid and food_share = 'all') then raise exception 'Share your food with your clubs first: food challenges count only people who do'; end if;
  if char_length(v_title) < 1 then raise exception 'Give the challenge a name'; end if;
  if char_length(v_title) > 60 then raise exception 'That name is too long (60 characters at most)'; end if;
  if v_title ~* '(\mfast(s|ing|ed)?\M(?! ?-?food)|starv|\mskip(s|ping|ped)? (a |the |my |your )?(meals?|breakfast|lunch|dinner|food|eating)|water only|only water|\mpurg|detox|cleanse|\mlos(e|ing)\M|weight ?loss|eat(ing)? (less|nothing)|one meal a day|\momad\M|\mno (food|meals?|dinner|lunch|breakfast)\M|kcal|calorie|\d ?kgs?\M|\d ?lbs?\M)' then
    raise exception 'Food challenges are about eating well, not eating less. Word it another way, or pick a ready-made one.';
  end if;
  if p_rule is null or p_rule not in ('log', 'protein', 'healthy', 'nored', 'own') then raise exception 'Unknown kind of challenge'; end if;
  if p_days is null or p_days < 1 or p_days > 60 then raise exception 'A challenge runs for 1 to 60 days'; end if;
  if p_start is null or p_start < current_date - 1 or p_start > current_date + 15 then raise exception 'That start day won''t work'; end if;
  if (select count(*) from gd_food_challenges where club_id = p_club and start_day + days > current_date - 1) >= 3 then
    raise exception 'This club has 3 food challenges already. End one first.';
  end if;
  insert into gd_food_challenges (club_id, user_id, title, rule, days, start_day) values (p_club, v_uid, v_title, p_rule, p_days, p_start) returning id into v_id;
  delete from gd_food_challenges where club_id = p_club and start_day + days < current_date - 120;
  return v_id;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_food_tick(p_id uuid, p_day date, p_on boolean DEFAULT true)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); ch gd_food_challenges%rowtype;
begin
  select * into ch from gd_food_challenges where id = p_id;
  if ch.id is null or not gd_is_member(ch.club_id, v_uid) then raise exception 'That challenge is gone'; end if;
  if ch.rule <> 'own' then raise exception 'GymDay counts this challenge from your food'; end if;
  if not exists (select 1 from gd_profiles where user_id = v_uid and food_share = 'all') then raise exception 'Share your food with your clubs first: food challenges count only people who do'; end if;
  if p_day is null or p_day < ch.start_day or p_day >= ch.start_day + ch.days or p_day > current_date + 1 or p_day < current_date - 3 then raise exception 'That day can''t be ticked'; end if;
  if coalesce(p_on, true) then insert into gd_food_ticks (challenge_id, user_id, day) values (p_id, v_uid, p_day) on conflict do nothing;
  else delete from gd_food_ticks where challenge_id = p_id and user_id = v_uid and day = p_day; end if;
  return true;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_go(c text)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v text := left(upper(regexp_replace(coalesce(c, ''), '[^A-Za-z0-9]', '', 'g')), 12);
begin
perform set_config('response.status', '302', true);
perform set_config('response.headers', json_build_array(json_build_object('Location', 'gymday://join/' || v))::text, true);
return 'Opening GymDay. If nothing happens: open GymDay, tap Clubs, then Join with a code, and type ' || v;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_hidden()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid();
begin
  return coalesce((select jsonb_agg(q.item_id order by q.last desc) from (
    select r.item_id, max(r.created_at) as last
      from gd_reports r
     where r.done_at is null and r.item_id is not null and r.kind in ('message', 'comment', 'meal', 'post')
       and r.target_user is not null and r.target_user <> v_uid and gdx_club_mates(v_uid, r.target_user)
     group by r.item_id
    having count(distinct r.reporter) >= 2 or bool_or(r.reason in ('Sexual or violent', 'Someone in it did not agree'))
     order by max(r.created_at) desc limit 500) q), '[]'::jsonb);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_idno(p text)
 RETURNS bigint
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select (ascii(right(p, 1)) + case when length(p) > 1 then 128 * ascii(right(left(p, -1), 1)) else 0 end + case when length(p) > 2 then 16384 * ascii(right(left(p, -2), 1)) else 0 end)::bigint
$function$;

CREATE OR REPLACE FUNCTION public.gd_is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
select auth.uid() is not null and (
exists (select 1 from public.gd_admins where user_id = auth.uid()))
$function$;

CREATE OR REPLACE FUNCTION public.gd_is_member(p_club uuid, p_user uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select exists (select 1 from gd_club_members where club_id = p_club and user_id = p_user)
$function$;

CREATE OR REPLACE FUNCTION public.gd_join_club(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')); v_club gd_clubs%rowtype;
begin
  if not exists (select 1 from gd_profiles where user_id = v_uid) then raise exception 'Choose a name first'; end if;
  delete from gd_join_tries where at < now() - interval '1 hour';
  if (select count(*) from gd_join_tries where user_id = v_uid) >= 10 then
    raise exception 'Too many wrong codes. Try again in an hour.';
  end if;
  select * into v_club from gd_clubs where code = v_code;
  if not found then
    insert into gd_join_tries (user_id) values (v_uid);
    return jsonb_build_object('ok', false, 'error', 'No club has that code. Check it and try again.');
  end if;
  if exists (select 1 from gd_club_bans where club_id = v_club.id and user_id = v_uid) then          -- v1.16
    return jsonb_build_object('ok', false, 'error', 'You were removed from this club. Ask the person who runs it to let you back in.');
  end if;
  if (select count(*) from gd_club_members where club_id = v_club.id) >= 200 then raise exception 'That club is full'; end if;
  insert into gd_club_members (club_id, user_id) values (v_club.id, v_uid) on conflict do nothing;
  return jsonb_build_object('ok', true, 'id', v_club.id, 'name', v_club.name);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_join_plan(p_plan uuid, p_on boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_club uuid;
begin
select club_id into v_club from gd_plans where id = p_plan;
if v_club is null or not gd_is_member(v_club, v_uid) then raise exception 'That post is gone'; end if;
if p_on then insert into gd_plan_joins (plan_id, user_id) values (p_plan, v_uid) on conflict do nothing;
else delete from gd_plan_joins where plan_id = p_plan and user_id = v_uid; end if;
return true;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_latest()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
select jsonb_build_object('code', code, 'name', name, 'url', url, 'notes', notes, 'at', updated_at) from gd_app where id = 1
$function$;

CREATE OR REPLACE FUNCTION public.gd_leave_club(p_club uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_owner uuid; v_next uuid;
begin
select owner into v_owner from gd_clubs where id = p_club for update;
if not found or not gd_is_member(p_club, v_uid) then return false; end if;
delete from gd_club_members where club_id = p_club and user_id = v_uid;
perform gdx_out_of_club(p_club, v_uid);
if v_owner = v_uid then
select user_id into v_next from gd_club_members where club_id = p_club order by joined_at, user_id limit 1;
if v_next is null then delete from gd_clubs where id = p_club;
else update gd_clubs set owner = v_next where id = p_club; end if;
end if;
return true;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_live(p_on boolean, p_day text DEFAULT ''::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid();
begin
  if p_on then
    update gd_profiles
       set live_since = case when live_at is null or live_at < now() - interval '20 minutes' then now() else coalesce(live_since, now()) end,
           live_at = now(), live_day = nullif(left(btrim(coalesce(p_day, '')), 60), '')
     where user_id = v_uid;
  else
    update gd_profiles set live_at = null, live_since = null, live_day = null where user_id = v_uid;
  end if;
  return found;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_live_all()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('club_id', m.club_id, 'user_id', m.user_id, 'name', coalesce(p.name, 'Someone'),
           'me', m.user_id = gd_uid(), 'day', p.live_day, 'since', p.live_since) order by p.live_since, m.user_id), '[]'::jsonb)
    from gd_club_members mine
    join gd_club_members m on m.club_id = mine.club_id
    join gd_profiles p on p.user_id = m.user_id
   where mine.user_id = gd_uid() and p.live_at > now() - interval '20 minutes' and p.share <> 'none' and not gdx_blocked(gd_uid(), m.user_id);
$function$;

CREATE OR REPLACE FUNCTION public.gd_load()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v jsonb;
begin
  select jsonb_build_object('rev', rev, 'data', data, 'updated_at', updated_at) into v from gd_user_data where user_id = v_uid;
  return v;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_lookup_use()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_day date := (now() at time zone 'utc')::date; v_n integer;
begin
  delete from gd_lookup_use where user_id = v_uid and day < v_day - 30;
  -- v1.18: an account with no daily limit is counted, never stopped, and not added to the overall limit
  if gdx_ai_free(v_uid) then
    insert into gd_lookup_use (user_id, day, n) values (v_uid, v_day, 1)
      on conflict (user_id, day) do update set n = gd_lookup_use.n + 1 returning n into v_n;
    return v_n;
  end if;
  insert into gd_lookup_use (user_id, day, n) values (v_uid, v_day, 1)
    on conflict (user_id, day) do update set n = gd_lookup_use.n + 1 where gd_lookup_use.n < 60 returning n into v_n;
  if v_n is null then raise exception 'That is all the barcode lookups for today. Type what the packet says.'; end if;
  return v_n;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_meal_ate(p_post uuid, p_owner uuid, p_day date, p_meal text, p_on boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_owner uuid; v_meal text := left(btrim(coalesce(p_meal, '')), 20);
begin
  if v_uid is null then raise exception 'Sign in first'; end if;
  if p_post is not null then
    if not gdx_meal_seen(p_post, v_uid) then raise exception 'That meal is no longer shared'; end if;
    select user_id into v_owner from gd_meal_posts where id = p_post;
    if v_owner = v_uid then raise exception 'That is your own meal'; end if;
    if coalesce(p_on, true) then
      perform gdx_rate('meal_ate', 120);
      insert into gd_meal_ate (post_id, owner_id, user_id) values (p_post, v_owner, v_uid)
        on conflict (post_id, user_id) where post_id is not null do nothing;
    else
      delete from gd_meal_ate where post_id = p_post and user_id = v_uid;
    end if;
    return gdx_meal_reactions(p_post, v_uid);
  end if;
  if p_owner is null or p_day is null or v_meal = '' then raise exception 'Which meal?'; end if;
  if p_owner = v_uid then raise exception 'That is your own meal'; end if;
  if not (gd_shares_club(v_uid, p_owner)
          and exists (select 1 from gd_profiles p where p.user_id = p_owner and p.food_share = 'all')
          and exists (select 1 from gd_food_days f where f.user_id = p_owner and f.day = p_day)) then
    raise exception 'That meal is no longer shared';
  end if;
  if coalesce(p_on, true) then
    perform gdx_rate('meal_ate', 120);
    insert into gd_meal_ate (owner_id, day, meal, user_id) values (p_owner, p_day, v_meal, v_uid)
      on conflict (owner_id, day, meal, user_id) where post_id is null do nothing;
  else
    delete from gd_meal_ate where post_id is null and owner_id = p_owner and day = p_day and meal = v_meal and user_id = v_uid;
  end if;
  return jsonb_build_object('owner_id', p_owner, 'day', p_day, 'meal', v_meal) || gdx_meal_ate_faces(null, p_owner, p_day, v_meal, v_uid);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_meal_ate_day(p_club uuid, p_day date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid();
begin
  if v_uid is null or not gd_is_member(p_club, v_uid) then raise exception 'You are not in this club'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('owner_id', k.owner_id, 'meal', k.meal) || gdx_meal_ate_faces(null, k.owner_id, p_day, k.meal, v_uid)
                                    order by k.owner_id, k.meal)
                     from (select distinct a.owner_id, a.meal
                             from gd_meal_ate a
                             join gd_club_members m on m.club_id = p_club and m.user_id = a.owner_id
                             join gd_profiles p on p.user_id = a.owner_id and p.food_share = 'all'
                            where a.post_id is null and a.day = p_day and not gdx_blocked(v_uid, a.owner_id)) k), '[]'::jsonb);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_meal_comment(p_post uuid, p_body text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_body text := btrim(coalesce(p_body, ''));
begin
  if not gdx_meal_seen(p_post, v_uid) then raise exception 'That meal is no longer shared'; end if;
  if char_length(v_body) < 1 then raise exception 'Write something first'; end if;
  if char_length(v_body) > 300 then raise exception 'That comment is too long (300 characters at most)'; end if;
  if (select count(*) from gd_meal_comments where user_id = v_uid and created_at > now() - interval '1 hour')
     + (select count(*) from gd_comments where user_id = v_uid and created_at > now() - interval '1 hour') >= 60 then raise exception 'That is a lot of comments. Try again in a while.'; end if;
  if (select count(*) from gd_meal_comments where post_id = p_post) >= 200 then raise exception 'This meal has all the comments it can hold'; end if;
  insert into gd_meal_comments (post_id, user_id, body) values (p_post, v_uid, v_body);
  return gd_meal_comments(p_post);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_meal_comment_delete(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_post uuid;
begin
  delete from gd_meal_comments c where c.id = p_id
     and (c.user_id = v_uid or exists (select 1 from gd_meal_posts mp where mp.id = c.post_id and mp.user_id = v_uid))
  returning c.post_id into v_post;
  if v_post is null then raise exception 'That comment is not yours to delete'; end if;
  if not gdx_meal_seen(v_post, v_uid) then return '[]'::jsonb; end if;          -- v1.16: the meal is no longer shared with them
  return gd_meal_comments(v_post);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_meal_comments(p_post uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_owner uuid;
begin
  if not gdx_meal_seen(p_post, v_uid) then raise exception 'That meal is no longer shared'; end if;
  select user_id into v_owner from gd_meal_posts where id = p_post;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', c.id, 'user_id', c.user_id, 'name', coalesce(p.name, 'Someone'),
             'avatar_at', case when p.avatar is null then 0 else p.avatar_at end, 'me', c.user_id = v_uid,
             'body', c.body, 'at', c.created_at, 'can_delete', c.user_id = v_uid or v_owner = v_uid) order by c.created_at)
      from gd_meal_comments c left join gd_profiles p on p.user_id = c.user_id
     where c.post_id = p_post and (c.user_id = v_uid or gd_shares_club(v_uid, c.user_id) or (v_owner = v_uid and not gdx_blocked(v_uid, c.user_id)))), '[]'::jsonb);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_meal_photos(p_ids uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid();
begin
  if coalesce(array_length(p_ids, 1), 0) > 8 then raise exception 'Too many at once'; end if;
  return coalesce((select jsonb_object_agg(mp.id, mp.photo) from gd_meal_posts mp
                    where mp.id = any (coalesce(p_ids, '{}')) and mp.photo is not null and gdx_meal_seen(mp.id, v_uid)), '{}'::jsonb);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_meal_post(p_day date, p_meal text, p_items jsonb, p_note text DEFAULT ''::text, p_photo text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_id uuid; v_k numeric; v_p numeric; v_c numeric; v_f numeric; v_items jsonb;
begin
  perform 1 from gd_profiles where user_id = v_uid for share;          -- v1.16: a sharing change in progress finishes first
  if not exists (select 1 from gd_profiles where user_id = v_uid and food_share = 'all') then raise exception 'Switch on sharing your food with your clubs first'; end if;
  if p_day is null or p_day > current_date + 1 or p_day < current_date - 62 then raise exception 'That day can''t be shared'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 then raise exception 'There is nothing in that meal'; end if;
  if jsonb_array_length(p_items) > 40 or char_length(p_items::text) > 12000 then raise exception 'That meal is too long to share'; end if;
  if p_photo is not null and char_length(p_photo) > 140000 then raise exception 'That picture is too big'; end if;
  if not gdx_pic_ok(p_photo) then raise exception 'That has to be a photo (JPEG, PNG or WebP)'; end if;
  if char_length(btrim(coalesce(p_note, ''))) > 140 then raise exception 'That note is too long (140 characters at most)'; end if;
  if (select count(*) from gd_meal_posts where user_id = v_uid and created_at > now() - interval '1 day') >= 12 then raise exception 'That is a lot of meals for one day. Try again tomorrow.'; end if;
  -- v1.16 (12): each food is rebuilt from the fields the app sends (name, amount, kcal, protein, carbs, fat, fibre), with sensible limits
  select coalesce(jsonb_agg(jsonb_build_object(
           'n', coalesce(nullif(left(btrim(regexp_replace(coalesce(i->>'n', ''), '\s+', ' ', 'g')), 60), ''), 'Food'),
           'a', left(btrim(coalesce(i->>'a', '')), 30),
           'k', round(gdx_num(i->>'k', 10000)), 'p', round(gdx_num(i->>'p', 1000), 1), 'c', round(gdx_num(i->>'c', 1500), 1),
           'f', round(gdx_num(i->>'f', 1000), 1), 'fib', round(gdx_num(i->>'fib', 300), 1))), '[]'::jsonb)
    into v_items from jsonb_array_elements(p_items) i where jsonb_typeof(i) = 'object';
  if jsonb_array_length(v_items) < 1 then raise exception 'There is nothing in that meal'; end if;
  select coalesce(sum(gdx_num(i->>'k', 99999)), 0), coalesce(sum(gdx_num(i->>'p', 9999)), 0), coalesce(sum(gdx_num(i->>'c', 9999)), 0), coalesce(sum(gdx_num(i->>'f', 9999)), 0)
    into v_k, v_p, v_c, v_f from jsonb_array_elements(v_items) i;
  v_k := least(v_k, 10000); v_p := least(v_p, 1000); v_c := least(v_c, 1500); v_f := least(v_f, 1000);   -- v1.15: a meal's real limits
  insert into gd_meal_posts (user_id, day, meal, note, items, kcal, protein, carbs, fat, photo, photo_at)
  values (v_uid, p_day, left(btrim(coalesce(p_meal, '')), 24), btrim(coalesce(p_note, '')), v_items, least(round(v_k), 99999)::integer, round(v_p, 1), round(v_c, 1), round(v_f, 1),
          p_photo, case when p_photo is null then 0 else gdx_now_ms() end)
  returning id into v_id;
  delete from gd_meal_posts where user_id = v_uid and created_at < now() - interval '62 days';
  return jsonb_build_object('id', v_id);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_meal_react(p_post uuid, p_kind text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid();
begin
  if not gdx_meal_seen(p_post, v_uid) then raise exception 'That meal is no longer shared'; end if;
  if coalesce(p_kind, '') = '' then
    delete from gd_meal_reacts where post_id = p_post and user_id = v_uid;
  else
    if p_kind not in ('clap', 'fire', 'strong', 'wow', 'heart') then raise exception 'Unknown reaction'; end if;
    insert into gd_meal_reacts (post_id, user_id, kind) values (p_post, v_uid, p_kind)
    on conflict (post_id, user_id) do update set kind = excluded.kind;
  end if;
  return gdx_meal_reactions(p_post, v_uid);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_meal_unpost(p_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid();
begin
  delete from gd_meal_posts where id = p_id and (user_id = v_uid or gd_is_admin());
  if not found then raise exception 'That meal is not yours to take down'; end if;
  return true;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_member(p_user uuid, p_week timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); p gd_profiles%rowtype;
begin
  if not gd_shares_club(v_uid, p_user) then raise exception 'You are not in a club with this person'; end if;
  select * into p from gd_profiles where user_id = p_user;
  if not found then raise exception 'That person is no longer here'; end if;
  return jsonb_build_object('user_id', p_user, 'name', p.name, 'me', p_user = v_uid, 'share', p.share, 'since', p.created_at,
    'avatar_at', case when p.avatar is null then 0 else p.avatar_at end,
    'streak', gdx_streak(p_user, p_week),
    'all', (select jsonb_build_object('workouts', count(*), 'ms', coalesce(sum(gym_ms), 0)::bigint, 'volume', coalesce(sum(volume), 0), 'prs', coalesce(sum(prs), 0)::bigint,
                                'lifted', coalesce(sum(lifted), 0), 'old', count(*) filter (where lifted is null))
              from gd_workouts where user_id = p_user),
    'week', (select jsonb_build_object('workouts', count(*), 'ms', coalesce(sum(gym_ms), 0)::bigint, 'volume', coalesce(sum(volume), 0), 'prs', coalesce(sum(prs), 0)::bigint,
                                'lifted', coalesce(sum(lifted), 0), 'old', count(*) filter (where lifted is null))
               from gd_workouts where user_id = p_user and started_at >= p_week and started_at < p_week + interval '7 days'),
    'four', (select jsonb_build_object('workouts', count(*), 'ms', coalesce(sum(gym_ms), 0)::bigint, 'volume', coalesce(sum(volume), 0), 'prs', coalesce(sum(prs), 0)::bigint,
                                'lifted', coalesce(sum(lifted), 0), 'old', count(*) filter (where lifted is null))
               from gd_workouts where user_id = p_user and started_at >= p_week - interval '21 days' and started_at < p_week + interval '7 days'),
    'recent', coalesce((select jsonb_agg(r.j order by r.started_at desc)
                          from (select w.started_at, jsonb_build_object('id', w.id, 'started_at', w.started_at, 'gym_ms', w.gym_ms, 'day_name', w.day_name,
                                         'ex_count', w.ex_count, 'set_count', w.set_count, 'volume', w.volume, 'lifted', w.lifted, 'prs', w.prs, 'detail', w.detail) as j
                                  from gd_workouts w where w.user_id = p_user order by w.started_at desc limit 10) r), '[]'::jsonb),
    'bests', coalesce((select jsonb_agg(jsonb_build_object('ex', b.ex_id, 'name', b.name, 'w', b.w, 'reps', b.reps, 'at', b.at) order by b.w desc, b.name)
                         from gd_bests b where b.user_id = p_user), '[]'::jsonb),
    'clubs', coalesce((select jsonb_agg(c.name order by c.name) from gd_clubs c
                        where gd_is_member(c.id, v_uid) and gd_is_member(c.id, p_user)), '[]'::jsonb));
end $function$;

CREATE OR REPLACE FUNCTION public.gd_my_clubs()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid();
begin
return coalesce((
select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'code', c.code, 'is_owner', c.owner = v_uid,
'members', (select count(*) from gd_club_members x where x.club_id = c.id),
'challenge', c.ch_title, 'descr', c.descr, 'logo_at', case when c.logo is null then 0 else c.logo_at end) order by m.joined_at)
from gd_club_members m join gd_clubs c on c.id = m.club_id where m.user_id = v_uid), '[]'::jsonb);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_news(p_since timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_from timestamptz := greatest(coalesce(p_since, now() - interval '7 days'), now() - interval '14 days');
begin
return coalesce((select jsonb_agg(e.j order by e.ts desc) from (
select u.ts, u.j from (
select ch.created_at as ts, jsonb_build_object('type', 'react', 'kind', ch.kind, 'name', coalesce(p.name, 'Someone'), 'user_id', ch.user_id,
'day_name', w.day_name, 'owner_id', ch.owner_id, 'workout_id', ch.workout_id, 'at', ch.created_at) as j
from gd_cheers ch
join gd_workouts w on w.user_id = ch.owner_id and w.id = ch.workout_id
left join gd_profiles p on p.user_id = ch.user_id
where ch.owner_id = v_uid and ch.user_id <> v_uid and ch.created_at > v_from
union all
select cm.created_at, jsonb_build_object('type', 'comment', 'name', coalesce(p.name, 'Someone'), 'user_id', cm.user_id, 'body', left(cm.body, 120),
'day_name', w.day_name, 'owner_id', cm.owner_id, 'workout_id', cm.workout_id, 'at', cm.created_at)
from gd_comments cm
join gd_workouts w on w.user_id = cm.owner_id and w.id = cm.workout_id
left join gd_profiles p on p.user_id = cm.user_id
where cm.owner_id = v_uid and cm.user_id <> v_uid and cm.created_at > v_from
union all
select greatest(w.created_at, x.created_at), jsonb_build_object('type', 'workout', 'name', coalesce(p.name, 'Someone'), 'user_id', w.user_id,
'day_name', w.day_name, 'gym_ms', w.gym_ms, 'prs', w.prs, 'at', greatest(w.created_at, x.created_at),
'owner_id', w.user_id, 'workout_id', w.id, 'posted', x.id is not null, 'words', left(coalesce(x.words, ''), 120), 'photos', coalesce((select count(*) from gd_post_photos f where f.post_id = x.id), 0))
from gd_workouts w left join gd_profiles p on p.user_id = w.user_id
left join gd_posts x on x.user_id = w.user_id and x.workout_id = w.id and gdx_post_seen(x.id, v_uid)          -- v1.21
where w.user_id <> v_uid and greatest(w.created_at, x.created_at) > v_from and (w.started_at > v_from - interval '1 day' or x.created_at > v_from) and gd_shares_club(v_uid, w.user_id)
union all
select pl.created_at, jsonb_build_object('type', 'plan', 'name', coalesce(p.name, 'Someone'), 'user_id', pl.user_id,
'club', c.name, 'club_id', c.id, 'when', pl.at, 'note', pl.note, 'at', pl.created_at)
from gd_plans pl join gd_clubs c on c.id = pl.club_id left join gd_profiles p on p.user_id = pl.user_id
where pl.user_id <> v_uid and pl.created_at > v_from and gd_is_member(pl.club_id, v_uid)
union all
select j.joined_at, jsonb_build_object('type', 'join', 'name', coalesce(p.name, 'Someone'), 'user_id', j.user_id,
'club', c.name, 'club_id', c.id, 'when', pl.at, 'at', j.joined_at)
from gd_plan_joins j join gd_plans pl on pl.id = j.plan_id join gd_clubs c on c.id = pl.club_id left join gd_profiles p on p.user_id = j.user_id
where pl.user_id = v_uid and j.user_id <> v_uid and j.joined_at > v_from
union all
select cm.created_at, jsonb_build_object('type', 'chat', 'name', coalesce(p.name, 'Someone'), 'user_id', cm.user_id, 'body', left(cm.body, 120),
'club', c.name, 'club_id', c.id, 'at', cm.created_at)
from gd_messages cm join gd_clubs c on c.id = cm.club_id left join gd_profiles p on p.user_id = cm.user_id
where cm.user_id <> v_uid and cm.created_at > v_from and gd_is_member(cm.club_id, v_uid)
union all
select m.joined_at, jsonb_build_object('type', 'member', 'name', coalesce(p.name, 'Someone'), 'user_id', m.user_id,
'club', c.name, 'club_id', c.id, 'at', m.joined_at)
from gd_club_members m join gd_clubs c on c.id = m.club_id left join gd_profiles p on p.user_id = m.user_id
where m.user_id <> v_uid and m.joined_at > v_from and gd_is_member(m.club_id, v_uid)
) u order by u.ts desc limit 60) e), '[]'::jsonb);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_notice_admin()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if not gd_is_admin() then raise exception 'Only the person who looks after GymDay can do this'; end if;
  return (select jsonb_build_object('on', n.shown, 'level', n.level, 'title', n.title, 'body', n.body, 'url', n.url, 'at', n.updated_at)
            from gd_notice n where n.id = 1);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_notice_now()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select case when n.shown then jsonb_build_object('level', n.level, 'title', n.title, 'body', n.body, 'url', n.url, 'at', n.updated_at) end
    from gd_notice n where n.id = 1
$function$;

CREATE OR REPLACE FUNCTION public.gd_notice_set(p_on boolean, p_title text DEFAULT ''::text, p_body text DEFAULT ''::text, p_level text DEFAULT 'info'::text, p_url text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_t text := left(btrim(coalesce(p_title, '')), 80); v_b text := left(btrim(coalesce(p_body, '')), 600);
        v_l text := coalesce(nullif(btrim(coalesce(p_level, '')), ''), 'info'); v_u text := btrim(coalesce(p_url, ''));
begin
  if not gd_is_admin() then raise exception 'Only the person who looks after GymDay can do this'; end if;
  if v_l not in ('info', 'warn', 'urgent') then raise exception 'Unknown kind of notice'; end if;
  if v_u <> '' and (v_u !~* '^https://[^[:space:]]+$' or char_length(v_u) > 300) then raise exception 'The link has to start with https://'; end if;
  if coalesce(p_on, false) and char_length(v_t) < 1 then raise exception 'Give the notice a title'; end if;
  insert into gd_notice (id, shown, level, title, body, url) values (1, coalesce(p_on, false), v_l, v_t, v_b, v_u)
  on conflict (id) do update set shown = excluded.shown, level = excluded.level, title = excluded.title, body = excluded.body,
                                 url = excluded.url, updated_at = now();
  return coalesce(gd_notice_now(), jsonb_build_object('off', true, 'level', v_l, 'title', v_t, 'body', v_b, 'url', v_u));
end $function$;

CREATE OR REPLACE FUNCTION public.gd_pics(p_users uuid[] DEFAULT NULL::uuid[], p_clubs uuid[] DEFAULT NULL::uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid();
begin
if coalesce(array_length(p_users, 1), 0) > 80 or coalesce(array_length(p_clubs, 1), 0) > 80 then raise exception 'Too many at once'; end if;
return jsonb_build_object(
'users', coalesce((select jsonb_object_agg(p.user_id, p.avatar) from gd_profiles p
where p.user_id = any (coalesce(p_users, '{}')) and p.avatar is not null and gd_shares_club(v_uid, p.user_id)), '{}'::jsonb),
'clubs', coalesce((select jsonb_object_agg(c.id, c.logo) from gd_clubs c
where c.id = any (coalesce(p_clubs, '{}')) and c.logo is not null and gd_is_member(c.id, v_uid)), '{}'::jsonb));
end $function$;

CREATE OR REPLACE FUNCTION public.gd_post_get(p_owner uuid, p_workout text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v jsonb;
begin
  if not gd_shares_club(v_uid, p_owner) then raise exception 'You are not in a club with this person'; end if;
  if p_owner <> v_uid and not exists (select 1 from gd_profiles where user_id = p_owner and share <> 'none') then return null; end if;
  v := gdx_post_item(p_owner, p_workout, v_uid, null);
  if v is null then return null; end if;
  return v || jsonb_build_object('at', coalesce(v->'post'->'at', v->'started_at'));
end $function$;

CREATE OR REPLACE FUNCTION public.gd_post_photo_put(p_photo text, p_w integer, p_h integer, p_tiny text DEFAULT ''::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_id uuid; v_tiny text := coalesce(p_tiny, ''); v_kind text; v_data bytea;
begin
  if not exists (select 1 from gd_profiles where user_id = v_uid and share <> 'none') then raise exception 'Choose what your club mates see first'; end if;
  if p_photo is null or char_length(p_photo) > 440100 then raise exception 'That picture is too big'; end if;
  if not gdx_pic_ok(p_photo) then raise exception 'That has to be a photo (JPEG, PNG or WebP)'; end if;
  if p_w is null or p_h is null or p_w not between 40 and 4000 or p_h not between 40 and 4000 then raise exception 'That picture has an odd size'; end if;
  if v_tiny <> '' and (char_length(v_tiny) > 2400 or not gdx_pic_ok(v_tiny)) then v_tiny := ''; end if;
  delete from gd_post_photos where post_id is null and created_at < now() - interval '1 day';          -- sent, never posted
  if (select count(*) from gd_post_photos where user_id = v_uid and created_at > now() - interval '1 day') >= 40 then raise exception 'That is a lot of photos for one day. Try again tomorrow.'; end if;
  if (select count(*) from gd_post_photos where user_id = v_uid) >= 500 then raise exception 'You have 500 photos in your posts. Take some down to add more.'; end if;
  if pg_total_relation_size('public.gd_post_photos') > 367001600 then raise exception 'There is no room for more photos right now. You can still post your words.'; end if;          -- 350 MB
  v_kind := substring(p_photo from '^data:image/([a-z]+);'); v_data := decode(substring(p_photo from position(',' in p_photo) + 1), 'base64');
  if octet_length(v_data) < 100 or octet_length(v_data) > 330000 then raise exception 'That picture is too big'; end if;
  insert into gd_post_photos (user_id, kind, w, h, tiny, data) values (v_uid, v_kind, p_w, p_h, v_tiny, v_data) returning id into v_id;
  return v_id;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_post_photos(p_ids uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_admin boolean := gd_is_admin();
begin
  if coalesce(array_length(p_ids, 1), 0) > 6 then raise exception 'Too many at once'; end if;
  return coalesce((
    select jsonb_object_agg(f.id, 'data:image/' || f.kind || ';base64,' || translate(encode(f.data, 'base64'), E'\n', ''))
      from gd_post_photos f
     where f.id = any (coalesce(p_ids, '{}'))
       and (f.user_id = v_uid or (f.post_id is not null and gdx_post_seen(f.post_id, v_uid))
            or (v_admin and f.post_id is not null and exists (select 1 from gd_reports r where r.kind = 'post' and r.item_id = f.post_id)))), '{}'::jsonb);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_post_plan(p_club uuid, p_at timestamp with time zone, p_note text DEFAULT ''::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_id uuid; v_note text := left(btrim(coalesce(p_note, '')), 120);
begin
perform 1 from gd_clubs where id = p_club for share;          -- v1.16: a removal in progress finishes first
if not gd_is_member(p_club, v_uid) then raise exception 'You are not in this club'; end if;
if p_at is null or p_at < now() - interval '1 hour' or p_at > now() + interval '14 days' then raise exception 'Pick a time in the next two weeks'; end if;
if (select count(*) from gd_plans where club_id = p_club and user_id = v_uid and at > now() - interval '3 hours') >= 10 then raise exception 'You have 10 posts up already'; end if;
insert into gd_plans (club_id, user_id, at, note) values (p_club, v_uid, p_at, v_note) returning id into v_id;
insert into gd_plan_joins (plan_id, user_id) values (v_id, v_uid);
return v_id;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_post_remove(p_workout text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid();
begin
  delete from gd_posts where user_id = v_uid and workout_id = p_workout;
  return found;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_post_save(p_workout text, p_words text DEFAULT ''::text, p_photos uuid[] DEFAULT '{}'::uuid[], p_club uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_words text := left(coalesce(p_words, ''), 2000); v_ph uuid[] := coalesce(p_photos, '{}'); v_id uuid; v_n integer;
begin
  perform 1 from gd_profiles where user_id = v_uid and share <> 'none' for share;          -- a sharing change in progress finishes first
  if not found then raise exception 'Choose what your club mates see first'; end if;
  -- the words as they are kept: no blank stretches, nothing that cannot be seen
  v_words := regexp_replace(replace(replace(v_words, E'\r\n', E'\n'), E'\r', E'\n'), E'\t', ' ', 'g');
  v_words := regexp_replace(v_words, U&'[\0001-\0008\000B-\001F\007F\200B\202A-\202E\2060-\2064\FEFF]', '', 'g');
  v_words := btrim(regexp_replace(regexp_replace(v_words, E' *\n *', E'\n', 'g'), E'\n{3,}', E'\n\n', 'g'), E' \n');
  if char_length(v_words) > 300 then raise exception 'That is too long (300 characters at most)'; end if;
  if coalesce(array_length(v_ph, 1), 0) > 3 then raise exception 'Up to 3 photos in a post'; end if;
  if v_words = '' and coalesce(array_length(v_ph, 1), 0) = 0 then raise exception 'Add a photo or a few words'; end if;
  perform 1 from gd_workouts where user_id = v_uid and id = p_workout for share;
  if not found then raise exception 'That workout is not with your clubs yet. Try again in a moment.'; end if;
  if p_club is not null and not gd_is_member(p_club, v_uid) then raise exception 'You are not in this club'; end if;
  if not exists (select 1 from gd_club_members where user_id = v_uid) then raise exception 'Join a club first'; end if;
  select id into v_id from gd_posts where user_id = v_uid and workout_id = p_workout for update;
  if (select count(distinct f.id) from gd_post_photos f where f.id = any (v_ph) and f.user_id = v_uid and (f.post_id is null or f.post_id = v_id)) <> coalesce(array_length(v_ph, 1), 0) then
    raise exception 'One of those photos is gone. Add it again.';
  end if;
  if v_id is null then
    if (select count(*) from gd_posts where user_id = v_uid and created_at > now() - interval '1 day') >= 20 then raise exception 'That is a lot of posts for one day. Try again tomorrow.'; end if;
    insert into gd_posts (user_id, workout_id, words) values (v_uid, p_workout, v_words)
      on conflict (user_id, workout_id) do update set words = excluded.words, edited_at = now() returning id into v_id;
  else
    update gd_posts set words = v_words, edited_at = now() where id = v_id;
  end if;
  insert into gd_post_clubs (post_id, club_id)
    select v_id, m.club_id from gd_club_members m where m.user_id = v_uid and (p_club is null or m.club_id = p_club) on conflict do nothing;
  if p_club is not null then delete from gd_post_clubs where post_id = v_id and club_id <> p_club; end if;
  delete from gd_post_photos where post_id = v_id and not (id = any (v_ph));
  update gd_post_photos f set post_id = v_id, n = o.i from unnest(v_ph) with ordinality as o(pid, i) where f.id = o.pid;
  return gdx_post_item(v_uid, p_workout, v_uid, null) || jsonb_build_object('at', (select created_at from gd_posts where id = v_id));
end $function$;

CREATE OR REPLACE FUNCTION public.gd_posts(p_before timestamp with time zone DEFAULT NULL::timestamp with time zone, p_limit integer DEFAULT 12, p_club uuid DEFAULT NULL::uuid, p_user uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_lim integer := least(greatest(coalesce(p_limit, 12), 1), 30); v_items jsonb; v_n integer;
begin
  if p_club is not null and not gd_is_member(p_club, v_uid) then raise exception 'You are not in this club'; end if;
  with mates as (
    select distinct b.user_id from gd_club_members a join gd_club_members b on b.club_id = a.club_id
     where a.user_id = v_uid and (p_club is null or a.club_id = p_club) and (p_user is null or b.user_id = p_user) and not gdx_blocked(v_uid, b.user_id)),
  every as (
    select w.user_id, w.id, least(coalesce(x.created_at, w.started_at + w.gym_ms * interval '1 millisecond'), now()) as at
      from mates m
      join gd_profiles p on p.user_id = m.user_id and p.share <> 'none'
      join gd_workouts w on w.user_id = m.user_id
      left join gd_posts x on x.user_id = w.user_id and x.workout_id = w.id and gdx_post_seen(x.id, v_uid)
             and (p_club is null or exists (select 1 from gd_post_clubs pc where pc.post_id = x.id and pc.club_id = p_club))
     where x.id is not null or w.started_at > now() - interval '120 days' or p_user is not null),
  pg as (select e.*, row_number() over (order by e.at desc, e.user_id, e.id) as rn from every e where p_before is null or e.at < p_before
          order by e.at desc, e.user_id, e.id limit v_lim + 1)
  select coalesce(jsonb_agg(gdx_post_item(g.user_id, g.id, v_uid, p_club) || jsonb_build_object('at', g.at) order by g.rn) filter (where g.rn <= v_lim), '[]'::jsonb), count(*)
    into v_items, v_n from pg g;
  return jsonb_build_object('items', v_items, 'more', v_n > v_lim);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_problem(p_list jsonb, p_os text DEFAULT ''::text, p_osv text DEFAULT ''::text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_day date := (now() at time zone 'utc')::date; v_ok integer; x jsonb; v_msg text;
begin
  if jsonb_typeof(p_list) is distinct from 'array' then raise exception 'A list is needed'; end if;
  if char_length(p_list::text) > 20000 then raise exception 'Too long'; end if;
  delete from gd_problems where day < v_day - 90;
  v_ok := gdx_better_take(v_uid, 'problem', least(jsonb_array_length(p_list), 10), 20);
  for x in select e from jsonb_array_elements(p_list) with ordinality t(e, i) where jsonb_typeof(e) = 'object' order by i limit v_ok loop
    v_msg := gdx_better_text(x->>'m', 160); if v_msg = '' then continue; end if;
    insert into gd_problems (day, app, os, osv, page, kind, msg, place, trace, n)
    values (v_day, case when x->>'v' ~ '^[0-9]{1,6}$' then (x->>'v')::integer else 0 end, case when p_os in ('android', 'iphone', 'web') then p_os else '' end, left(regexp_replace(coalesce(p_osv, ''), '[^0-9A-Za-z. ]', '', 'g'), 16),
      left(regexp_replace(coalesce(x->>'p', ''), '[^0-9A-Za-z_-]', '', 'g'), 24), case when x->>'k' in ('error', 'promise', 'load') then x->>'k' else 'error' end, v_msg, gdx_better_text(x->>'w', 60), gdx_better_text(x->>'s', 200),
      case when x->>'n' ~ '^[0-9]{1,4}$' then greatest(1, (x->>'n')::integer) else 1 end)
    on conflict (day, app, os, osv, page, kind, msg, place) do update set n = least(1000000, gd_problems.n + excluded.n), phones = gd_problems.phones + 1;
  end loop;
  return v_ok;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_problem_done(p_msg text, p_place text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v integer;
begin
  if not gd_is_admin() then raise exception 'Only the person who looks after GymDay can do this'; end if;
  delete from gd_problems where msg = p_msg and place = coalesce(p_place, ''); get diagnostics v = row_count; return v;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_problem_list()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if not gd_is_admin() then raise exception 'Only the person who looks after GymDay can see this'; end if;
  return jsonb_build_object('items', coalesce((select jsonb_agg(to_jsonb(q) order by q.last desc, q.phones desc) from (
    select msg, place, sum(n)::bigint as n, sum(phones)::bigint as phones, min(day) as since, max(day) as last, min(app) as app0, max(app) as app1, array_agg(distinct nullif(os || case when osv <> '' then ' ' || osv else '' end, '')) as os,
           array_agg(distinct nullif(page, '')) as pages, (array_agg(trace order by day desc, id desc))[1] as trace
      from gd_problems group by msg, place order by max(day) desc, sum(phones) desc limit 60) q), '[]'::jsonb), 'all', (select count(distinct (msg, place)) from gd_problems));
end $function$;

CREATE OR REPLACE FUNCTION public.gd_profile()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v jsonb;
begin
  select jsonb_build_object('name', name, 'share', share, 'food', food_share, 'food_since', food_since,
           'avatar_at', case when avatar is null then 0 else avatar_at end, 'admin', gd_is_admin())
    into v from gd_profiles where user_id = v_uid;
  return v;   -- null when the person has not chosen a name yet
end $function$;

CREATE OR REPLACE FUNCTION public.gd_pulse(p_since timestamp with time zone DEFAULT NULL::timestamp with time zone, p_parts text[] DEFAULT NULL::text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); r jsonb := jsonb_build_object('v', 1); k text; v jsonb;
begin
  foreach k in array coalesce(p_parts[1:8], array[]::text[]) loop
    begin
      if k = 'rev' then v := to_jsonb(gd_rev());
      elsif k = 'news' then v := gd_news(p_since);
      elsif k = 'feed' then v := gd_workin_feed();
      elsif k = 'live' then v := gd_live_all();
      elsif k = 'inbox' then v := gd_days_inbox();
      else continue; end if;
      r := r || jsonb_build_object(k, v);
    exception when others then null;
    end;
  end loop;
  return r;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_push_config()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select case when c.is_on then jsonb_build_object('on', true, 'android', c.android, 'ios', c.ios) else jsonb_build_object('on', false) end from gd_push_cfg c where c.id = 1 and gd_uid() is not null
$function$;

CREATE OR REPLACE FUNCTION public.gd_push_done(p_dead text[] DEFAULT '{}'::text[], p_again bigint[] DEFAULT '{}'::bigint[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  delete from gd_push_tokens where token = any(coalesce(p_dead, '{}'));
  update gd_push_out set sent_at = null, due = now() + make_interval(mins => 2 * tries) where id = any(coalesce(p_again, '{}'));
end $function$;

CREATE OR REPLACE FUNCTION public.gd_push_register(p_token text, p_kind text, p_tz integer DEFAULT 0, p_prefs jsonb DEFAULT '{}'::jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid();
begin
  if not coalesce((select is_on from gd_push_cfg where id = 1), false) then return false; end if;
  if p_token is null or char_length(p_token) not between 20 and 600 or p_token !~ '^[A-Za-z0-9_:.-]+$' or p_kind is null or p_kind not in ('android', 'ios') then raise exception 'That phone could not be registered'; end if;
  insert into gd_push_tokens (token, user_id, kind, tz, prefs) values (p_token, v_uid, p_kind, greatest(-840, least(840, coalesce(p_tz, 0))), gdx_push_prefs(coalesce(p_prefs, '{}'::jsonb)))
  on conflict (token) do update set user_id = excluded.user_id, kind = excluded.kind, tz = excluded.tz, prefs = excluded.prefs, updated_at = now();          -- the same phone, another account: the last one
  delete from gd_push_tokens t where t.user_id = v_uid and t.token not in (select token from gd_push_tokens where user_id = v_uid order by updated_at desc limit 10);
  return true;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_push_take(p_max integer DEFAULT 50)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v jsonb;
begin
  if not gdx_push_on() then return '[]'::jsonb; end if;
  delete from gd_push_out where at < now() - interval '3 days' or (sent_at is null and kind = 'workin' and at < now() - interval '45 minutes' and due <= at) or (sent_at is null and tries >= 5);          -- an asking to work in is about now
  with d as (select id from gd_push_out where sent_at is null and due <= now() order by due limit greatest(1, least(200, coalesce(p_max, 50))) for update skip locked),
       s as (update gd_push_out o set sent_at = now(), tries = o.tries + 1 from d where o.id = d.id returning o.*)
  select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'to', t.token, 'os', t.kind, 'kind', s.kind, 'title', s.title, 'body', case when s.kind = 'chat' and s.n > 1 then s.n || ' new messages' else s.body end, 'go', s.go,
           'tag', case when s.kind = 'chat' then 'chat:' || s.club_id else s.kind || ':' || s.id end) order by s.id), '[]'::jsonb) into v
    from s join gd_push_tokens t on t.user_id = s.user_id and not (t.prefs ? s.kind) and not (s.club_id is not null and coalesce(t.prefs->'mute', '[]'::jsonb) ? s.club_id::text);
  return v;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_push_unregister(p_token text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid();
begin
  delete from gd_push_tokens where user_id = v_uid and (token = p_token or p_token is null); return found;          -- no token named: every phone of this account (signed out everywhere)
end $function$;

CREATE OR REPLACE FUNCTION public.gd_react(p_owner uuid, p_workout text, p_kind text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid();
begin
if not gd_shares_club(v_uid, p_owner) then raise exception 'You are not in a club with this person'; end if;
if not exists (select 1 from gd_workouts where user_id = p_owner and id = p_workout) then raise exception 'That workout is no longer shared'; end if;
if coalesce(p_kind, '') = '' then
delete from gd_cheers where owner_id = p_owner and workout_id = p_workout and user_id = v_uid;
else
if p_kind not in ('clap', 'fire', 'strong', 'wow', 'heart') then raise exception 'Unknown reaction'; end if;
insert into gd_cheers (owner_id, workout_id, user_id, kind) values (p_owner, p_workout, v_uid, p_kind)
on conflict (owner_id, workout_id, user_id) do update set kind = excluded.kind;
end if;
return gdx_reactions(p_owner, p_workout, v_uid);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_read_fix(p_list jsonb, p_src text DEFAULT 'photo'::text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_day date := (now() at time zone 'utc')::date; v_ok integer; x jsonb; v_was text; v_now text; v_g0 numeric; v_g1 numeric;
begin
  if jsonb_typeof(p_list) is distinct from 'array' then raise exception 'A list is needed'; end if;
  if char_length(p_list::text) > 8000 then raise exception 'Too long'; end if;
  v_ok := gdx_better_take(v_uid, 'fix', least(jsonb_array_length(p_list), 12), 40);
  for x in select e from jsonb_array_elements(p_list) with ordinality t(e, i) where jsonb_typeof(e) = 'object' and e->>'k' in ('name', 'amount', 'added', 'gone') order by i limit v_ok loop
    v_was := lower(gdx_better_text(x->>'was', 60)); v_now := lower(gdx_better_text(x->>'now', 60));
    if (x->>'k' in ('name', 'amount', 'gone') and v_was = '') or (x->>'k' in ('name', 'added') and v_now = '') then continue; end if;
    if x->>'k' = 'name' and v_was = v_now then continue; end if; if x->>'k' = 'amount' then v_now := ''; elsif x->>'k' = 'gone' then v_now := ''; elsif x->>'k' = 'added' then v_was := ''; end if;
    v_g0 := case when x->>'g0' ~ '^[0-9]{1,5}([.][0-9]{1,2})?$' then least(5000, (x->>'g0')::numeric) else 0 end; v_g1 := case when x->>'g1' ~ '^[0-9]{1,5}([.][0-9]{1,2})?$' then least(5000, (x->>'g1')::numeric) else 0 end;
    insert into gd_read_fixes (kind, src, was, now, g0, g1, day) values (x->>'k', case when p_src = 'typed' then 'typed' else 'photo' end, v_was, v_now, v_g0, v_g1, v_day)
    on conflict (kind, src, was, now) do update set n = gd_read_fixes.n + 1, g0 = gd_read_fixes.g0 + excluded.g0, g1 = gd_read_fixes.g1 + excluded.g1, day = excluded.day;
  end loop;
  -- a list that only grows is no use: the rare ones that nobody has made for half a year go
  if random() < 0.02 then delete from gd_read_fixes where day < v_day - 180 and n < 3; end if;
  return v_ok;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_read_fix_list(p_limit integer DEFAULT 60)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if not gd_is_admin() then raise exception 'Only the person who looks after GymDay can see this'; end if;
  return jsonb_build_object('items', coalesce((select jsonb_agg(to_jsonb(q) order by q.n desc, q.last desc) from (
    select kind, was, now, sum(n)::bigint as n, round(sum(g0) / sum(n)) as g0, round(sum(g1) / sum(n)) as g1, max(day) as last from gd_read_fixes group by kind, was, now order by sum(n) desc, max(day) desc limit least(200, greatest(1, coalesce(p_limit, 60)))) q), '[]'::jsonb),
    'all', (select coalesce(sum(n), 0) from gd_read_fixes));
end $function$;

CREATE OR REPLACE FUNCTION public.gd_remove_member(p_club uuid, p_user uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid();
begin
perform 1 from gd_clubs where id = p_club for update;          -- v1.16: posts to the club wait for this, and this for them
if not exists (select 1 from gd_clubs where id = p_club and owner = v_uid) then raise exception 'Only the person who runs the club can remove someone'; end if;
if p_user = v_uid then raise exception 'Use Leave club for yourself'; end if;
delete from gd_club_members where club_id = p_club and user_id = p_user;
if not found then return false; end if;
perform gdx_out_of_club(p_club, p_user);
insert into gd_club_bans (club_id, user_id, by_user) values (p_club, p_user, v_uid)
  on conflict (club_id, user_id) do update set at = now(), by_user = excluded.by_user;          -- v1.16: stays out until let back in
return true;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_rename_club(p_club uuid, p_name text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_name text := btrim(coalesce(p_name, ''));
begin
  if char_length(v_name) < 1 or char_length(v_name) > 40 then raise exception 'A club name needs 1 to 40 characters'; end if;
  update gd_clubs set name = v_name where id = p_club and owner = v_uid;
  if not found then raise exception 'Only the person who runs the club can rename it'; end if;
  return true;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_report(p_kind text, p_club uuid DEFAULT NULL::uuid, p_user uuid DEFAULT NULL::uuid, p_item uuid DEFAULT NULL::uuid, p_reason text DEFAULT NULL::text, p_note text DEFAULT ''::text, p_body text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_body text := left(btrim(coalesce(p_body, '')), 600); v_club uuid := p_club; v_user uuid := p_user;
        v_b text; v_c uuid; v_u uuid;
begin
  if p_kind not in ('message', 'comment', 'user', 'club', 'ai', 'meal', 'post') then raise exception 'Unknown kind of report'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 1 then raise exception 'Choose what is wrong'; end if;
  if (select count(*) from gd_reports where reporter = v_uid and done_at is null) >= 10 then          -- v1.16
    raise exception 'You have 10 reports waiting. GymDay will look at those first.';
  end if;
  if p_kind in ('message', 'comment', 'meal', 'user', 'club', 'post') then v_body := null; v_user := null; v_club := null; end if;          -- v1.16: only what is stored
  if p_kind = 'ai' then v_user := null; v_club := null; end if;
  if (select count(*) from gd_reports where reporter = v_uid and created_at > now() - interval '1 day') >= 30 then
    raise exception 'That is a lot of reports for one day. Try again tomorrow.';
  end if;
  -- what was reported is kept as it is now, so a deleted message can still be looked at
  if p_kind = 'message' and p_item is not null then
    select m.body, m.club_id, m.user_id into v_b, v_c, v_u from gd_messages m where m.id = p_item;
    if v_c is not null then
      if not gd_is_member(v_c, v_uid) then raise exception 'You are not in this club'; end if;
      v_body := v_b; v_club := v_c; v_user := v_u;
    end if;
  elsif p_kind = 'comment' and p_item is not null then
    select c.body, c.user_id into v_b, v_u from gd_comments c where c.id = p_item;
    if v_u is null then select c.body, c.user_id into v_b, v_u from gd_meal_comments c where c.id = p_item; end if;
    if v_u is not null then v_body := v_b; v_user := v_u; end if;
  elsif p_kind = 'meal' and p_item is not null then
    select left(coalesce(nullif(mp.meal, '') || ': ', '') || coalesce(nullif(mp.note, '') || ' · ', '')
                || coalesce((select string_agg(i->>'n', ', ') from jsonb_array_elements(mp.items) i), '')
                || case when mp.photo is null then '' else ' · with a photo' end, 600), mp.user_id
      into v_b, v_u from gd_meal_posts mp where mp.id = p_item and gdx_meal_seen(mp.id, v_uid);
    if v_u is not null then v_body := v_b; v_user := v_u; end if;
  elsif p_kind = 'post' and p_item is not null then          -- v1.21: a workout post, as it is now
    select left(coalesce(nullif(w.day_name, ''), 'Workout') || coalesce(': ' || nullif(x.words, ''), '')
                || case (select count(*) from gd_post_photos f where f.post_id = x.id) when 0 then '' when 1 then ' · with a photo' else ' · with photos' end, 600), x.user_id
      into v_b, v_u from gd_posts x join gd_workouts w on w.user_id = x.user_id and w.id = x.workout_id where x.id = p_item and x.user_id <> v_uid and gdx_post_seen(x.id, v_uid);
    if v_u is null then raise exception 'That post is no longer there'; end if;
    v_body := v_b; v_user := v_u;
    select c.club_id into v_club from gd_post_clubs c where c.post_id = p_item and gd_is_member(c.club_id, v_uid) and gd_is_member(c.club_id, v_u) order by (c.club_id = p_club) desc nulls last, c.club_id limit 1;
  elsif p_kind = 'club' and p_club is not null then
    if not gd_is_member(p_club, v_uid) then raise exception 'You are not in this club'; end if;
    select left(c.name || coalesce(' · ' || nullif(c.descr, ''), ''), 600) into v_body from gd_clubs c where c.id = p_club;
    v_club := p_club;
  elsif p_kind = 'user' then          -- v1.16: someone you are in a club with (blocked or not); their name as it is stored
    if p_user is null or not gdx_club_mates(v_uid, p_user) then raise exception 'You are not in a club with this person'; end if;
    v_user := p_user;
    if p_club is not null and gd_is_member(p_club, v_uid) and gd_is_member(p_club, p_user) then v_club := p_club; end if;
    select left(coalesce(name, ''), 600) into v_body from gd_profiles where user_id = p_user;
  end if;
  if p_kind <> 'ai' and exists (select 1 from gd_reports r where r.reporter = v_uid and r.done_at is null and r.kind = p_kind
       and coalesce(r.item_id::text, r.target_user::text, r.club_id::text, '') = coalesce(p_item::text, v_user::text, v_club::text, '-')) then
    return jsonb_build_object('ok', true, 'already', true);          -- v1.16: one open report a person per thing
  end if;
  insert into gd_reports (reporter, kind, club_id, target_user, item_id, body, reason, note)
  values (v_uid, p_kind, v_club, v_user, p_item, nullif(left(coalesce(v_body, ''), 600), ''), left(btrim(p_reason), 40),
          nullif(left(btrim(coalesce(p_note, '')), 500), ''));
  return jsonb_build_object('ok', true);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_report_done(p_id uuid, p_action text DEFAULT 'none'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare r gd_reports%rowtype; v_out text := 'nothing';
begin
  if not gd_is_admin() then raise exception 'Only the person who looks after GymDay can deal with reports'; end if;
  select * into r from gd_reports where id = p_id;
  if r.id is null then raise exception 'That report is gone'; end if;
  if p_action not in ('none', 'delete', 'remove', 'both') then raise exception 'Unknown action'; end if;
  if p_action in ('delete', 'both') and r.item_id is not null then
    if r.kind = 'message' then delete from gd_messages where id = r.item_id; end if;
    if r.kind = 'comment' then delete from gd_comments where id = r.item_id; delete from gd_meal_comments where id = r.item_id; end if;
    if r.kind = 'meal' then delete from gd_meal_posts where id = r.item_id; end if;
    if r.kind = 'post' then delete from gd_posts where id = r.item_id; end if;          -- v1.21
    v_out := 'deleted';
  end if;
  if p_action in ('remove', 'both') and r.club_id is not null and r.target_user is not null then
    if exists (select 1 from gd_clubs where id = r.club_id and owner = r.target_user) then
      v_out := v_out || ', runs the club so not removed';
    else
      perform 1 from gd_clubs where id = r.club_id for update;          -- v1.16
      delete from gd_club_members where club_id = r.club_id and user_id = r.target_user;
      perform gdx_out_of_club(r.club_id, r.target_user);
      insert into gd_club_bans (club_id, user_id, by_user) values (r.club_id, r.target_user, gd_uid())
        on conflict (club_id, user_id) do update set at = now(), by_user = excluded.by_user;
      v_out := case when v_out = 'nothing' then 'removed' else v_out || ', removed' end;
    end if;
  end if;
  update gd_reports set done_at = now(), done_by = gd_uid(), outcome = v_out where id = p_id;
  return gd_reports_open();
end $function$;

CREATE OR REPLACE FUNCTION public.gd_report_mail_back(p_ids uuid[])
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  update gd_reports set mailed_at = null where id = any(p_ids) and done_at is null
$function$;

CREATE OR REPLACE FUNCTION public.gd_report_mail_take()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v jsonb;
begin
  perform pg_advisory_xact_lock(hashtext('gd_report_mail'));
  if (select count(distinct mailed_at) from gd_reports where mailed_at > now() - interval '1 day') >= 30 then return '[]'::jsonb; end if;
  with t as (update gd_reports set mailed_at = now() where done_at is null and mailed_at is null and created_at > now() - interval '30 days' returning id, kind, reason, created_at)
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'reason', reason) order by created_at), '[]'::jsonb) into v from t;
  return v;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_report_picture(p_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare r gd_reports%rowtype;
begin
  if not gd_is_admin() then raise exception 'Only the person who looks after GymDay can deal with reports'; end if;
  select * into r from gd_reports where id = p_id;
  if r.id is null then raise exception 'That report is gone'; end if;
  if r.kind = 'user' and r.target_user is not null then
    update gd_profiles set avatar = null, avatar_at = 0 where user_id = r.target_user;
  elsif r.kind = 'club' and r.club_id is not null then
    update gd_clubs set logo = null, logo_at = 0 where id = r.club_id;
  else
    raise exception 'That report is not about a picture';
  end if;
  update gd_reports set done_at = now(), done_by = gd_uid(), outcome = 'picture removed' where id = p_id;
  return true;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_reports_n()
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select case when gd_is_admin() then (select count(*)::integer from gd_reports where done_at is null) else 0 end
$function$;

CREATE OR REPLACE FUNCTION public.gd_reports_open()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if not gd_is_admin() then raise exception 'Only the person who looks after GymDay can see reports'; end if;
  return coalesce((select jsonb_agg(x.j order by x.created_at desc) from (
    select r.created_at, jsonb_build_object('id', r.id, 'kind', r.kind, 'reason', r.reason, 'note', r.note, 'body', r.body, 'at', r.created_at,
             'club_id', r.club_id, 'club', c.name, 'item_id', r.item_id,
             'user_id', r.target_user, 'user', coalesce(pu.name, case when r.target_user is null then null else 'Someone' end),
             'by', coalesce(pr.name, 'Someone'),
             'photos', case when r.kind = 'post' then coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'w', f.w, 'h', f.h, 't', f.tiny) order by f.n) from gd_post_photos f where f.post_id = r.item_id), '[]'::jsonb) else null end,
             'gone', case when r.kind = 'message' then not exists (select 1 from gd_messages m where m.id = r.item_id)
                          when r.kind = 'comment' then not exists (select 1 from gd_comments m where m.id = r.item_id)
                                                       and not exists (select 1 from gd_meal_comments m where m.id = r.item_id)
                          when r.kind = 'meal' then not exists (select 1 from gd_meal_posts m where m.id = r.item_id)
                          when r.kind = 'post' then not exists (select 1 from gd_posts m where m.id = r.item_id) else false end) as j
      from gd_reports r left join gd_clubs c on c.id = r.club_id left join gd_profiles pu on pu.user_id = r.target_user
           left join gd_profiles pr on pr.user_id = r.reporter
     where r.done_at is null
     order by r.created_at desc limit 100) x), '[]'::jsonb);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_reports_page(p_after timestamp with time zone DEFAULT NULL::timestamp with time zone, p_limit integer DEFAULT 20)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_lim integer := least(greatest(coalesce(p_limit, 20), 1), 100); v_items jsonb; v_last timestamptz;
begin
  if not gd_is_admin() then raise exception 'Only the person who looks after GymDay can see reports'; end if;
  select coalesce(jsonb_agg(x.j order by x.created_at), '[]'::jsonb), max(x.created_at) into v_items, v_last from (
    select r.created_at, jsonb_build_object('id', r.id, 'kind', r.kind, 'reason', r.reason, 'note', r.note, 'body', r.body, 'at', r.created_at,
             'club_id', r.club_id, 'club', c.name, 'item_id', r.item_id,
             'user_id', r.target_user, 'user', coalesce(pu.name, case when r.target_user is null then null else 'Someone' end),
             'by', coalesce(pr.name, 'Someone'),
             'photos', case when r.kind = 'post' then coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'w', f.w, 'h', f.h, 't', f.tiny) order by f.n) from gd_post_photos f where f.post_id = r.item_id), '[]'::jsonb) else null end,
             'gone', case when r.kind = 'message' then not exists (select 1 from gd_messages m where m.id = r.item_id)
                          when r.kind = 'comment' then not exists (select 1 from gd_comments m where m.id = r.item_id)
                                                       and not exists (select 1 from gd_meal_comments m where m.id = r.item_id)
                          when r.kind = 'meal' then not exists (select 1 from gd_meal_posts m where m.id = r.item_id)
                          when r.kind = 'post' then not exists (select 1 from gd_posts m where m.id = r.item_id) else false end) as j
      from gd_reports r left join gd_clubs c on c.id = r.club_id left join gd_profiles pu on pu.user_id = r.target_user
           left join gd_profiles pr on pr.user_id = r.reporter
     where r.done_at is null and (p_after is null or r.created_at > p_after)
     order by r.created_at limit v_lim) x;
  return jsonb_build_object('items', v_items,
    'more', v_last is not null and exists (select 1 from gd_reports r where r.done_at is null and r.created_at > v_last));
end $function$;

CREATE OR REPLACE FUNCTION public.gd_rev()
 RETURNS bigint
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v bigint;
begin
  select rev into v from gd_user_data where user_id = v_uid;
  return coalesce(v, 0);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_save(p_data jsonb, p_base bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_rev bigint; v_data jsonb;
begin
  if p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'Nothing to save'; end if;
  if pg_column_size(p_data) > 8000000 then raise exception 'Too much data to save'; end if;
  select rev, data into v_rev, v_data from gd_user_data where user_id = v_uid for update;
  if not found then
    insert into gd_user_data (user_id, data, rev) values (v_uid, p_data, 1);
    return jsonb_build_object('ok', true, 'rev', 1);
  elsif v_rev = coalesce(p_base, 0) then
    update gd_user_data set data = p_data, rev = v_rev + 1, updated_at = now() where user_id = v_uid;
    return jsonb_build_object('ok', true, 'rev', v_rev + 1);
  else
    return jsonb_build_object('ok', false, 'rev', v_rev, 'data', v_data);
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_save2(p_base bigint, p_patch jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := gd_uid(); v_rev bigint; d jsonb; g jsonb; c jsonb; a jsonb; x jsonb; l text; i int; v_out text[]; v_keys text[] := '{}';
  c_lists constant text[] := array['days', 'sessions', 'customEx', 'body', 'meas', 'food', 'myFoods', 'recipes', 'supps', 'splans', 'slog', 'places', 'acts', 'checks', 'sports'];
  c_pre constant text[] := array['d:', 's:', 'c:', 'b:', 'm:', 'f:', 'y:', 'r:', 'n:', 'q:', 'l:', 'w:', 'a:', 'z:', 'p:'];
begin
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' or jsonb_typeof(p_patch->'chk') is distinct from 'object' then raise exception 'Nothing to save'; end if;
  if pg_column_size(p_patch) > 2000000 then raise exception 'Too much data to save'; end if;
  select rev, data into v_rev, d from gd_user_data where user_id = v_uid for update;
  if not found or jsonb_typeof(d) <> 'object' then return jsonb_build_object('ok', false, 'why', 'none'); end if;
  if v_rev <> coalesce(p_base, 0) then return jsonb_build_object('ok', false, 'rev', v_rev, 'data', d); end if;
  -- the lists: the unchanged records keep their order, the changed and new ones go to the places they are said to have
  for i in 1 .. array_length(c_lists, 1) loop
    l := c_lists[i]; c := p_patch->'lists'->l; continue when jsonb_typeof(c) is distinct from 'object';
    a := case when jsonb_typeof(d->l) = 'array' then d->l else '[]'::jsonb end;
    if jsonb_typeof(c->'set') = 'array' or jsonb_typeof(c->'del') = 'array' then
      select coalesce(array_agg(s->1->>'id'), '{}') into v_out from jsonb_array_elements(case when jsonb_typeof(c->'set') = 'array' then c->'set' else '[]'::jsonb end) s;
      select v_keys || coalesce(array_agg(c_pre[i] || k), '{}') into v_keys from unnest(v_out) k;
      select v_out || coalesce(array_agg(k), '{}') into v_out from jsonb_array_elements_text(case when jsonb_typeof(c->'del') = 'array' then c->'del' else '[]'::jsonb end) k;
      with kept as (select r, row_number() over (order by o) as k from jsonb_array_elements(a) with ordinality t(r, o) where not coalesce(r->>'id' = any(v_out), false)),
        put as (select (s->>0)::int as p, s->1 as r from jsonb_array_elements(case when jsonb_typeof(c->'set') = 'array' then c->'set' else '[]'::jsonb end) s),
        free as (select f as p, row_number() over (order by f) as k from generate_series(0, (select count(*) from kept) + (select count(*) from put) - 1) f where not exists (select 1 from put where put.p = f))
      select coalesce(jsonb_agg(q.r order by q.p), '[]'::jsonb) into a from (select kept.r, free.p from kept join free using (k) union all select put.r, put.p from put) q;
    end if;
    if jsonb_typeof(c->'ids') = 'array' then
      select coalesce(jsonb_agg(t.r order by coalesce(w.o, 1000000000), t.o), '[]'::jsonb) into a from jsonb_array_elements(a) with ordinality t(r, o)
        left join (select id, min(o) as o from jsonb_array_elements_text(c->'ids') with ordinality z(id, o) group by id) w on w.id = t.r->>'id';
    end if;
    d := jsonb_set(d, array[l], a, true);
  end loop;
  -- the notes on exercises, the settings, the permissions, what was deleted
  c := p_patch->'ex';
  if jsonb_typeof(c) = 'object' then
    a := case when jsonb_typeof(d->'ex') = 'object' then d->'ex' else '{}'::jsonb end;
    if jsonb_typeof(c->'del') = 'array' then select a - coalesce(array_agg(k), '{}') into a from jsonb_array_elements_text(c->'del') k; end if;
    if jsonb_typeof(c->'set') = 'object' then a := a || (c->'set'); select v_keys || coalesce(array_agg('x:' || k), '{}') into v_keys from jsonb_object_keys(c->'set') k; end if;
    d := jsonb_set(d, '{ex}', a, true);
  end if;
  if jsonb_typeof(p_patch->'settings') = 'object' then d := jsonb_set(d, '{settings}', p_patch->'settings', true); end if;
  if jsonb_typeof(p_patch->'perm') = 'object' then d := jsonb_set(d, '{perm}', p_patch->'perm', true); end if;
  g := (case when jsonb_typeof(d->'gone') = 'object' then d->'gone' else '{}'::jsonb end) - v_keys;          -- a record that is there is not among the deleted ones
  if jsonb_typeof(p_patch->'drop') = 'array' then select g - coalesce(array_agg(k), '{}') into g from jsonb_array_elements_text(p_patch->'drop') k; end if;          -- (notes of deletes over a year old)
  if jsonb_typeof(p_patch->'gone') = 'object' then g := g || (p_patch->'gone'); end if;
  d := jsonb_set(d, '{gone}', g, true);
  -- does it add up? If not, nothing is saved and the app sends the whole log
  c := p_patch->'chk';
  foreach l in array c_lists loop if gd_sums(d->l) is distinct from c->l then return jsonb_build_object('ok', false, 'why', 'check', 'at', l); end if; end loop;
  select jsonb_build_array(count(*), coalesce(sum(mod(u, 999983)), 0), coalesce(sum(gd_idno(k) * (mod(u, 1009) + 1)), 0)) into x
    from (select key as k, case when jsonb_typeof(value->'u') = 'number' then floor((value->>'u')::numeric) else 0 end as u from jsonb_each(case when jsonb_typeof(d->'ex') = 'object' then d->'ex' else '{}'::jsonb end)) q;
  if x is distinct from c->'ex' then return jsonb_build_object('ok', false, 'why', 'check', 'at', 'ex'); end if;
  select jsonb_build_array(count(*), coalesce(sum(mod(case when jsonb_typeof(value) = 'number' then floor((value #>> '{}')::numeric) else 0 end, 999983)), 0)) into x from jsonb_each(g);
  if x is distinct from c->'gone' then return jsonb_build_object('ok', false, 'why', 'check', 'at', 'gone'); end if;
  if to_jsonb(case when jsonb_typeof(d->'settings'->'u') = 'number' then floor((d->'settings'->>'u')::numeric) else 0 end) is distinct from c->'set' then return jsonb_build_object('ok', false, 'why', 'check', 'at', 'set'); end if;
  if pg_column_size(d) > 8000000 then raise exception 'Too much data to save'; end if;
  update gd_user_data set data = d, rev = v_rev + 1, updated_at = now() where user_id = v_uid;
  return jsonb_build_object('ok', true, 'rev', v_rev + 1);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_set_avatar(p_avatar text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid();
begin
if p_avatar is not null and char_length(p_avatar) > 40000 then raise exception 'That picture is too big'; end if;
  if not gdx_pic_ok(p_avatar) then raise exception 'That has to be a photo (JPEG, PNG or WebP)'; end if;
update gd_profiles set avatar = p_avatar, avatar_at = case when p_avatar is null then 0 else gdx_now_ms() end where user_id = v_uid;
if not found then raise exception 'Choose a name first'; end if;
return gd_profile();
end $function$;

CREATE OR REPLACE FUNCTION public.gd_set_challenge(p_club uuid, p_title text, p_metric text, p_target integer, p_start timestamp with time zone, p_end timestamp with time zone)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_title text := nullif(btrim(coalesce(p_title, '')), '');
begin
  if not exists (select 1 from gd_clubs where id = p_club and owner = v_uid) then raise exception 'Only the person who runs the club can set its challenge'; end if;
  if v_title is null then
    update gd_clubs set ch_title = null, ch_metric = null, ch_target = null, ch_start = null, ch_end = null where id = p_club;
    return true;
  end if;
  if char_length(v_title) > 60 then raise exception 'That title is too long (60 characters at most)'; end if;
  if p_metric not in ('workouts', 'minutes') then raise exception 'Unknown challenge type'; end if;
  if p_target is null or p_target < 1 or p_target > 1000000 then raise exception 'Give the challenge a target'; end if;
  if p_start is null or p_end is null or p_end <= p_start then raise exception 'The end has to be after the start'; end if;
  update gd_clubs set ch_title = v_title, ch_metric = p_metric, ch_target = p_target, ch_start = p_start, ch_end = p_end where id = p_club;
  return true;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_set_club_info(p_club uuid, p_descr text, p_logo text DEFAULT NULL::text, p_set_logo boolean DEFAULT false)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_descr text := nullif(btrim(coalesce(p_descr, '')), '');
begin
if v_descr is not null and char_length(v_descr) > 200 then raise exception 'That description is too long (200 characters at most)'; end if;
if p_set_logo and p_logo is not null and char_length(p_logo) > 40000 then raise exception 'That picture is too big'; end if;
  if p_set_logo and not gdx_pic_ok(p_logo) then raise exception 'That has to be a photo (JPEG, PNG or WebP)'; end if;
update gd_clubs set descr = v_descr,
logo = case when p_set_logo then p_logo else logo end,
logo_at = case when not p_set_logo then logo_at when p_logo is null then 0 else gdx_now_ms() end
where id = p_club and owner = v_uid;
if not found then raise exception 'Only the person who runs the club can change this'; end if;
return true;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_set_food_share(p_on boolean, p_since date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_on boolean := coalesce(p_on, false);
        v_since date := least(greatest(coalesce(p_since, current_date), current_date - 1), current_date + 1);
begin
  update gd_profiles set food_since = case when not v_on then null when food_share = 'all' and food_since is not null then food_since else v_since end,
                         food_share = case when v_on then 'all' else 'none' end
   where user_id = v_uid;
  if not found then raise exception 'Choose a name first'; end if;
  if not v_on then
    delete from gd_food_days where user_id = v_uid;
    delete from gd_meal_posts where user_id = v_uid;
    delete from gd_food_ticks where user_id = v_uid;
  end if;
  return gd_profile();
end $function$;

CREATE OR REPLACE FUNCTION public.gd_set_latest(p_code integer, p_name text, p_url text, p_notes text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_url text := btrim(coalesce(p_url, ''));
begin
if not gd_is_admin() then raise exception 'Only the person who looks after GymDay can do this'; end if;
if p_code is null or p_code < 1 then raise exception 'Bad version number'; end if;
if v_url !~* '^https://[^[:space:]]+$' or char_length(v_url) > 500 then raise exception 'The download link has to start with https://'; end if;
insert into gd_app (id, code, name, url, notes) values (1, p_code, left(btrim(coalesce(p_name, '')), 20), v_url, left(btrim(coalesce(p_notes, '')), 400))
on conflict (id) do update set code = excluded.code, name = excluded.name, url = excluded.url, notes = excluded.notes, updated_at = now();
return gd_latest();
end $function$;

CREATE OR REPLACE FUNCTION public.gd_set_profile(p_name text DEFAULT NULL::text, p_share text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_name text := nullif(btrim(coalesce(p_name, '')), '');
begin
if v_name is not null and char_length(v_name) > 40 then raise exception 'That name is too long (40 characters at most)'; end if;
if p_share is not null and p_share not in ('summary', 'all', 'none') then raise exception 'Unknown sharing choice'; end if;
if exists (select 1 from gd_profiles where user_id = v_uid) then
update gd_profiles set name = coalesce(v_name, name), share = coalesce(p_share, share) where user_id = v_uid;
else
if v_name is null then raise exception 'Choose a name first'; end if;
insert into gd_profiles (user_id, name, share) values (v_uid, v_name, coalesce(p_share, 'summary'));
end if;
if p_share = 'none' then delete from gd_workouts where user_id = v_uid; end if;
if p_share = 'summary' then update gd_workouts set detail = null where user_id = v_uid and detail is not null; end if;
if p_share in ('none', 'summary') then delete from gd_bests where user_id = v_uid; end if;
return gd_profile();
end $function$;

CREATE OR REPLACE FUNCTION public.gd_share_bests(p_items jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_share text; it jsonb; v_ids text[] := '{}'; v_id text;
begin
select share into v_share from gd_profiles where user_id = v_uid for share;          -- v1.16: waits for a sharing change in progress
if v_share is distinct from 'all' then delete from gd_bests where user_id = v_uid; return 0; end if;
if p_items is null or jsonb_typeof(p_items) <> 'array' then raise exception 'Bad list'; end if;
if jsonb_array_length(p_items) > 400 then raise exception 'Too many exercises at once'; end if;
for it in select * from jsonb_array_elements(p_items) loop
v_id := left(coalesce(it->>'ex', ''), 64);
continue when v_id = '' or coalesce((it->>'w')::numeric, 0) <= 0;
insert into gd_bests (user_id, ex_id, name, w, reps, at)
values (v_uid, v_id, left(coalesce(it->>'name', ''), 60), least((it->>'w')::numeric, 1500),
least(greatest(0, coalesce((it->>'reps')::numeric, 0)), 1000), coalesce((it->>'at')::timestamptz, now()))
on conflict (user_id, ex_id) do update set name = excluded.name, w = excluded.w, reps = excluded.reps, at = excluded.at;
v_ids := v_ids || v_id;
end loop;
delete from gd_bests where user_id = v_uid and not (ex_id = any (v_ids));
return coalesce(array_length(v_ids, 1), 0);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_share_day(p_club uuid, p_name text, p_items jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_name text := btrim(coalesce(p_name, '')); v_id uuid;
begin
perform 1 from gd_clubs where id = p_club for share;          -- v1.16: a removal in progress finishes first
if not gd_is_member(p_club, v_uid) then raise exception 'You are not in this club'; end if;
if char_length(v_name) < 1 or char_length(v_name) > 40 then raise exception 'A day name needs 1 to 40 characters'; end if;
if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 then raise exception 'That day has no exercises'; end if;
if jsonb_array_length(p_items) > 40 or pg_column_size(p_items) > 20000 then raise exception 'That day is too long to share'; end if;
if (select count(*) from gd_shared_days where club_id = p_club and user_id = v_uid) >= 20 then raise exception 'You have shared 20 days here already. Take one down first.'; end if;
delete from gd_shared_days where club_id = p_club and user_id = v_uid and name = v_name;
insert into gd_shared_days (club_id, user_id, name, items) values (p_club, v_uid, v_name, p_items) returning id into v_id;
return v_id;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_share_food(p_days jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); d jsonb; v_day date; v_meals jsonb; v_n integer := 0; v_since date;
begin
  select coalesce(food_since, current_date - 1) into v_since from gd_profiles where user_id = v_uid and food_share = 'all' for share;          -- v1.16
  if not found then return 0; end if;
  if p_days is null or jsonb_typeof(p_days) <> 'array' then return 0; end if;
  if jsonb_array_length(p_days) > 40 then raise exception 'Too many days at once'; end if;
  for d in select * from jsonb_array_elements(p_days) loop
    begin v_day := (d->>'day')::date; exception when others then v_day := null; end;
    if v_day is null or v_day > current_date + 1 or v_day < current_date - 62 or v_day < v_since then continue; end if;
    if gdx_num(d->>'n', 500) < 1 then delete from gd_food_days where user_id = v_uid and day = v_day; continue; end if;
    v_meals := coalesce(d->'meals', '[]'::jsonb);
    if jsonb_typeof(v_meals) <> 'array' or char_length(v_meals::text) > 30000 then v_meals := '[]'::jsonb; end if;
    insert into gd_food_days (user_id, day, meals, kcal, protein, carbs, fat, fibre, n, p_goal, hg, ha, hr, updated_at)
    values (v_uid, v_day, v_meals, gdx_num(d->>'kcal', 20000)::integer, gdx_num(d->>'p', 1000), gdx_num(d->>'c', 2500), gdx_num(d->>'f', 1000), gdx_num(d->>'fib', 300),
            gdx_num(d->>'n', 500)::integer, coalesce(d->>'pg', '') in ('true', '1'), gdx_num(d->>'hg', 500)::integer, gdx_num(d->>'ha', 500)::integer, gdx_num(d->>'hr', 500)::integer, now())
    on conflict (user_id, day) do update set meals = excluded.meals, kcal = excluded.kcal, protein = excluded.protein, carbs = excluded.carbs, fat = excluded.fat,
      fibre = excluded.fibre, n = excluded.n, p_goal = excluded.p_goal, hg = excluded.hg, ha = excluded.ha, hr = excluded.hr, updated_at = now();
    v_n := v_n + 1;
  end loop;
  delete from gd_food_days where user_id = v_uid and day < current_date - 62;
  return v_n;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_share_workouts(p_items jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_share text; v_n integer := 0; it jsonb;
begin
  select share into v_share from gd_profiles where user_id = v_uid for share;          -- v1.16: waits for a sharing change in progress
  if v_share is null or v_share = 'none' then return 0; end if;
  perform gdx_rate('share_workouts', 120);
  if p_items is null or jsonb_typeof(p_items) <> 'array' then raise exception 'Bad list'; end if;
  if jsonb_array_length(p_items) > 300 then raise exception 'Too many workouts at once'; end if;
  for it in select * from jsonb_array_elements(p_items) loop
    continue when (it->>'started_at') is null or (it->>'started_at')::timestamptz > now() + interval '2 days' or (it->>'started_at')::timestamptz < '2015-01-01'::timestamptz;   -- v1.15
    insert into gd_workouts (user_id, id, started_at, gym_ms, day_name, ex_count, set_count, detail, volume, prs, lifted)
    values (v_uid, left(it->>'id', 64), (it->>'started_at')::timestamptz,
            least(greatest(0, coalesce((it->>'gym_ms')::bigint, 0)), 43200000), left(coalesce(it->>'day_name', ''), 60),
            least(greatest(0, coalesce((it->>'ex_count')::integer, 0)), 100), least(greatest(0, coalesce((it->>'set_count')::integer, 0)), 500),
            case when v_share = 'all' and pg_column_size(it->'detail') < 30000 then nullif(it->'detail', 'null'::jsonb) else null end,
            least(greatest(0, coalesce((it->>'volume')::numeric, 0)), 150000), least(greatest(0, coalesce((it->>'prs')::integer, 0)), 100),
            case when it ? 'lifted' then least(greatest(0, coalesce((it->>'lifted')::numeric, 0)), 150000) else null end)
    on conflict (user_id, id) do update set started_at = excluded.started_at, gym_ms = excluded.gym_ms,
      day_name = excluded.day_name, ex_count = excluded.ex_count, set_count = excluded.set_count, detail = excluded.detail,
      volume = excluded.volume, prs = excluded.prs, lifted = coalesce(excluded.lifted, gd_workouts.lifted);
    v_n := v_n + 1;
  end loop;
  -- v1.16: the newest 3,000 a person are kept
  delete from gd_workouts w using (select id from gd_workouts where user_id = v_uid order by started_at desc, id offset 3000) old
   where w.user_id = v_uid and w.id = old.id;
  return v_n;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_shares_club(p_a uuid, p_b uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select p_a = p_b or (gdx_club_mates(p_a, p_b) and not gdx_blocked(p_a, p_b))          -- v1.16: blocked either way, not shared
$function$;

CREATE OR REPLACE FUNCTION public.gd_start(p_since timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid();
begin
  return jsonb_build_object('v', 1, 'rev', gd_rev(), 'latest', gd_latest(), 'notice', coalesce(gd_notice_now(), gdx_workin_notice()), 'profile', gd_profile(),
    'inbox', gd_days_inbox(), 'news', gd_news(p_since), 'blocks', gd_blocks());
end $function$;

CREATE OR REPLACE FUNCTION public.gd_sums(p jsonb)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select jsonb_build_array(count(*), coalesce(sum(mod(u, 999983)), 0), coalesce(sum(i * mod(u, 1000003)), 0), coalesce(sum(i * gd_idno(n)), 0))
  from (select ord as i, case when jsonb_typeof(r->'u') = 'number' then floor((r->>'u')::numeric) else 0 end as u, coalesce(r->>'id', 'undefined') as n
        from jsonb_array_elements(case when jsonb_typeof(p) = 'array' then p else '[]'::jsonb end) with ordinality t(r, ord)) q
$function$;

CREATE OR REPLACE FUNCTION public.gd_uid()
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v uuid := auth.uid();
begin
  if v is null then raise exception 'Not signed in' using errcode = '28000'; end if;
  return v;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_unshare(p_ids text[])
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_n integer;
begin
  delete from gd_workouts where user_id = v_uid and id = any (coalesce(p_ids, '{}'));
  get diagnostics v_n = row_count;
  return v_n;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_unshare_day(p_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid();
begin
delete from gd_shared_days d where d.id = p_id
and (d.user_id = v_uid or exists (select 1 from gd_clubs c where c.id = d.club_id and c.owner = v_uid));
if not found then raise exception 'That is not yours to take down'; end if;
return true;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_wk_go()
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  perform set_config('response.status', '302', true);
  perform set_config('response.headers', json_build_array(json_build_object('Location', 'gymday://workin'))::text, true);
  return 'Opening GymDay. If nothing happens: open GymDay yourself. The question is on its first page.';
end $function$;

CREATE OR REPLACE FUNCTION public.gd_workin_add(p_id uuid, p_item jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); r gd_workins%rowtype; v_it jsonb; v_by text; v_n integer;
begin
  select * into r from gd_workins where id = p_id and (from_user = v_uid or to_user = v_uid) for update;
  if not found or r.yes is not true or r.about_at is not null or r.asked_at < now() - interval '12 hours'
     or not gdx_club_mates(r.from_user, r.to_user) or gdx_blocked(r.from_user, r.to_user) then
    raise exception 'That is no longer open';
  end if;
  if p_item is null or jsonb_typeof(p_item) <> 'object' or pg_column_size(p_item) > 8000 then raise exception 'That exercise could not be read'; end if;
  begin
    v_it := gdx_days_clean(jsonb_build_array(jsonb_build_object('name', 'Workout', 'items', jsonb_build_array(p_item))))->0->'items'->0;
  exception when others then raise exception 'That exercise could not be read';
  end;
  if v_it is null then raise exception 'That exercise could not be read'; end if;
  v_by := case when r.from_user = v_uid then 'f' else 't' end;
  if exists (select 1 from jsonb_array_elements(r.adds) e where e->>'by' = v_by and e->'item'->>'ex' = v_it->>'ex') then return jsonb_build_object('ok', true, 'n', 0); end if;          -- said already
  if jsonb_array_length(r.adds) >= 30 then raise exception 'That is a lot of exercises for one workout'; end if;
  v_n := jsonb_array_length(r.adds) + 1;
  update gd_workins set adds = adds || jsonb_build_array(jsonb_build_object('n', v_n, 'by', v_by, 'at', now(), 'item', v_it)) where id = p_id;
  return jsonb_build_object('ok', true, 'n', v_n);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_workin_after(p_to uuid, p_workout text, p_day jsonb, p_at timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_w text := left(btrim(coalesce(p_workout, '')), 80); v_day jsonb; v_id uuid;
begin
  if v_w = '' then raise exception 'That workout could not be read'; end if;
  if p_at is null or p_at > now() + interval '1 hour' or p_at < now() - interval '30 days' then raise exception 'That workout is too long ago to add someone'; end if;
  if p_to is null or p_to = v_uid or not gdx_club_mates(v_uid, p_to) or exists (select 1 from gd_blocks b where b.user_id = v_uid and b.blocked = p_to) then
    raise exception 'You can work in with people from your clubs';
  end if;
  v_day := gdx_workin_day(p_day);
  if not exists (select 1 from gd_workins where from_user = v_uid and workout = v_w and to_user = p_to)
     and (select count(*) from gd_workins where from_user = v_uid and created_at > now() - interval '1 day') >= 60 then
    raise exception 'You have asked a lot of people today. Try again tomorrow.';
  end if;
  if exists (select 1 from gd_blocks b where b.user_id = p_to and b.blocked = v_uid) then return jsonb_build_object('id', gen_random_uuid(), 'sent', true); end if;
  insert into gd_workins (from_user, to_user, workout, day, about_at) values (v_uid, p_to, v_w, v_day, p_at)
  on conflict (from_user, workout, to_user) do update set day = excluded.day, about_at = excluded.about_at, asked_at = now() where gd_workins.yes is null
  returning id into v_id;
  if v_id is null then select id into v_id from gd_workins where from_user = v_uid and workout = v_w and to_user = p_to; end if;          -- answered already: as it is
  return jsonb_build_object('id', v_id, 'sent', true);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_workin_answer(p_id uuid, p_yes boolean, p_workout text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_w text := nullif(left(btrim(coalesce(p_workout, '')), 80), ''); r gd_workins%rowtype;
begin
  select * into r from gd_workins where id = p_id and to_user = v_uid for update;
  if not found or r.asked_at < now() - (case when r.about_at is null then interval '24 hours' else interval '7 days' end)
     or not gdx_club_mates(v_uid, r.from_user) or gdx_blocked(v_uid, r.from_user) then
    raise exception 'That is no longer open';
  end if;
  if r.yes is not null and r.yes is distinct from coalesce(p_yes, false) and not coalesce(p_yes, false) then raise exception 'That is no longer open'; end if;          -- a yes is taken back with gd_workin_drop
  update gd_workins set yes = coalesce(p_yes, false), answered_at = now(), to_workout = case when coalesce(p_yes, false) then coalesce(v_w, to_workout) end where id = p_id;
  return jsonb_build_object('ok', true, 'yes', coalesce(p_yes, false), 'from', r.from_user, 'day', r.day);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_workin_ask(p_to uuid, p_workout text, p_day jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_w text := left(btrim(coalesce(p_workout, '')), 80); v_day jsonb; v_id uuid;
begin
  if v_w = '' then raise exception 'That workout could not be read'; end if;
  if p_to is null or p_to = v_uid or not gdx_club_mates(v_uid, p_to) or exists (select 1 from gd_blocks b where b.user_id = v_uid and b.blocked = p_to) then
    raise exception 'You can work in with people from your clubs';
  end if;
  v_day := gdx_workin_day(p_day);
  if not exists (select 1 from gd_workins where from_user = v_uid and workout = v_w and to_user = p_to)
     and (select count(*) from gd_workins where from_user = v_uid and created_at > now() - interval '1 day') >= 60 then
    raise exception 'You have asked a lot of people today. Try again tomorrow.';
  end if;
  -- someone who has blocked me is never asked, and I am not told
  if exists (select 1 from gd_blocks b where b.user_id = p_to and b.blocked = v_uid) then return jsonb_build_object('id', gen_random_uuid(), 'sent', true); end if;
  insert into gd_workins (from_user, to_user, workout, day) values (v_uid, p_to, v_w, v_day)
  on conflict (from_user, workout, to_user) do update set day = excluded.day, asked_at = case when gd_workins.yes is null then now() else gd_workins.asked_at end
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'sent', true);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_workin_drop(p_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid();
begin
  delete from gd_workins where id = p_id and (from_user = v_uid or to_user = v_uid);
  return found;
end $function$;

CREATE OR REPLACE FUNCTION public.gd_workin_feed()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid();
begin
  perform gdx_wk_here();
  return jsonb_build_object('v', 1,
    'in', (select coalesce(jsonb_agg(x.j order by x.at), '[]'::jsonb) from (
             select w.asked_at as at, jsonb_build_object('id', w.id, 'from', w.from_user, 'by', coalesce(p.name, 'Someone'),
                      'avatar_at', case when p.avatar is null then 0 else p.avatar_at end, 'at', w.asked_at, 'day', w.day)
                    || case when w.about_at is null then '{}'::jsonb else jsonb_build_object('about', w.about_at) end as j
               from gd_workins w left join gd_profiles p on p.user_id = w.from_user
              where w.to_user = v_uid and w.yes is null
                and w.asked_at > now() - (case when w.about_at is null then interval '12 hours' else interval '7 days' end)
                and gdx_club_mates(w.to_user, w.from_user) and not gdx_blocked(w.to_user, w.from_user)
              order by w.asked_at desc limit 12) x),
    'out', (select coalesce(jsonb_agg(x.j order by x.at), '[]'::jsonb) from (
             select w.asked_at as at, jsonb_build_object('id', w.id, 'to', w.to_user, 'name', coalesce(p.name, 'Club mate'), 'workout', w.workout,
                      'at', w.asked_at, 'yes', w.yes, 'answered', w.answered_at, 'shows', w.from_shows, 'allowed', w.to_allows)
                    || case when w.about_at is null then '{}'::jsonb else jsonb_build_object('about', w.about_at) end as j
               from gd_workins w left join gd_profiles p on p.user_id = w.to_user
              where w.from_user = v_uid
                and w.asked_at > now() - (case when w.about_at is null then interval '1 day' else interval '7 days' end)
              order by w.asked_at desc limit 40) x),
    'adds', (select coalesce(jsonb_agg(jsonb_build_object('wi', w.id, 'from', o.u, 'by', coalesce(p.name, 'Someone'), 'n', (e->>'n')::integer, 'at', e->'at', 'item', e->'item')
                                       order by e->>'at', (e->>'n')::integer), '[]'::jsonb)
               from gd_workins w
               cross join lateral (select case when w.from_user = v_uid then w.to_user else w.from_user end as u,
                                          case when w.from_user = v_uid then 't' else 'f' end as side) o
               cross join lateral jsonb_array_elements(w.adds) e
               left join gd_profiles p on p.user_id = o.u
              where (w.from_user = v_uid or w.to_user = v_uid) and w.yes and w.about_at is null and w.asked_at > now() - interval '12 hours'
                and e->>'by' = o.side and gdx_club_mates(v_uid, o.u) and not gdx_blocked(v_uid, o.u)),
    'up', (select coalesce(jsonb_object_agg(l.platform, l.url), '{}'::jsonb) from gd_wk_links l where l.shown));
end $function$;

CREATE OR REPLACE FUNCTION public.gd_workin_inbox()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid();
begin
  perform gdx_wk_here();
  return (select coalesce(jsonb_agg(x.j order by x.at), '[]'::jsonb) from (
    select w.asked_at as at, jsonb_build_object('id', w.id, 'from', w.from_user, 'by', coalesce(p.name, 'Someone'),
             'avatar_at', case when p.avatar is null then 0 else p.avatar_at end, 'at', w.asked_at, 'day', w.day) as j
      from gd_workins w left join gd_profiles p on p.user_id = w.from_user
     where w.to_user = v_uid and w.yes is null and w.about_at is null and w.asked_at > now() - interval '12 hours'
       and gdx_club_mates(w.to_user, w.from_user) and not gdx_blocked(w.to_user, w.from_user)
     order by w.asked_at desc limit 10) x);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_workin_nudge(p_to uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid();
begin
  if p_to is null or p_to = v_uid or not gdx_club_mates(v_uid, p_to) or exists (select 1 from gd_blocks b where b.user_id = v_uid and b.blocked = p_to) then
    raise exception 'You can work in with people from your clubs';
  end if;
  if exists (select 1 from gd_wk_apps where user_id = p_to) then return jsonb_build_object('ok', true, 'here', true); end if;          -- they can be asked by now
  -- someone who has blocked me is never told, and I am not told
  if exists (select 1 from gd_blocks b where b.user_id = p_to and b.blocked = v_uid) then return jsonb_build_object('ok', true, 'here', false); end if;
  if not exists (select 1 from gd_wk_nudges where from_user = v_uid and to_user = p_to)
     and (select count(*) from gd_wk_nudges where from_user = v_uid and at > now() - interval '1 day') >= 30 then
    raise exception 'You have told a lot of people today. Try again tomorrow.';
  end if;
  insert into gd_wk_nudges (from_user, to_user) values (v_uid, p_to) on conflict (from_user, to_user) do update set at = now();
  return jsonb_build_object('ok', true, 'here', false);
end $function$;

CREATE OR REPLACE FUNCTION public.gd_workin_sent()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(jsonb_agg(x.j order by x.at), '[]'::jsonb) from (
    select w.asked_at as at, jsonb_build_object('id', w.id, 'to', w.to_user, 'name', coalesce(p.name, 'Club mate'), 'workout', w.workout,
             'at', w.asked_at, 'yes', w.yes, 'answered', w.answered_at, 'shows', w.from_shows, 'allowed', w.to_allows) as j
      from gd_workins w left join gd_profiles p on p.user_id = w.to_user
     where w.from_user = gd_uid() and w.asked_at > now() - interval '1 day'
     order by w.asked_at desc limit 40) x
$function$;

CREATE OR REPLACE FUNCTION public.gd_workin_set(p_id uuid, p_show boolean DEFAULT NULL::boolean, p_name boolean DEFAULT NULL::boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid();
begin
  update gd_workins set
    from_shows  = case when from_user = v_uid and p_show is not null then p_show else from_shows end,
    to_shows    = case when to_user = v_uid and p_show is not null then p_show else to_shows end,
    to_allows   = case when to_user = v_uid and p_name is not null then p_name else to_allows end,
    from_allows = case when from_user = v_uid and p_name is not null then p_name else from_allows end
   where id = p_id and (from_user = v_uid or to_user = v_uid);
  return found;
end $function$;

CREATE OR REPLACE FUNCTION public.gds_ai_use(p_uid uuid, p_units integer DEFAULT 1)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gdx_ai_who(p_uid); v_day date := (now() at time zone 'utc')::date; v_u integer := greatest(1, least(3, coalesce(p_units, 1))); v_n integer;
begin
  delete from gd_ai_use where user_id = v_uid and day < v_day - 30;
  if gdx_ai_free(v_uid) then
    insert into gd_ai_use (user_id, day, n) values (v_uid, v_day, v_u)
      on conflict (user_id, day) do update set n = gd_ai_use.n + v_u returning n into v_n;
    return v_n;
  end if;
  insert into gd_ai_use (user_id, day, n) values (v_uid, v_day, v_u)
    on conflict (user_id, day) do update set n = gd_ai_use.n + v_u where gd_ai_use.n + v_u <= 40 returning n into v_n;
  if v_n is null then raise exception 'That is enough photos for today. Type the calories for this one.'; end if;
  perform gdx_ai_all(v_u);
  return v_n;
end $function$;

CREATE OR REPLACE FUNCTION public.gds_ask_look(p_uid uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gdx_ai_who(p_uid); v_day date := (now() at time zone 'utc')::date; v_n integer;
begin
  delete from gd_ask_looks where user_id = v_uid and day < v_day - 30;
  insert into gd_ask_looks (user_id, day, n) values (v_uid, v_day, 1)
    on conflict (user_id, day) do update set n = gd_ask_looks.n + 1 where gd_ask_looks.n < 100 returning n into v_n;
  return coalesce(v_n, 100);
end $function$;

CREATE OR REPLACE FUNCTION public.gds_ask_more(p_uid uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gdx_ai_who(p_uid); v_day date := (now() at time zone 'utc')::date; v_n integer;
begin
  delete from gd_ask_more where user_id = v_uid and day < v_day - 30;
  if gdx_ai_free(v_uid) then
    insert into gd_ask_more (user_id, day, n) values (v_uid, v_day, 1)
      on conflict (user_id, day) do update set n = gd_ask_more.n + 1 returning n into v_n;
    return v_n;
  end if;
  insert into gd_ask_more (user_id, day, n) values (v_uid, v_day, 1)
    on conflict (user_id, day) do update set n = gd_ask_more.n + 1 where gd_ask_more.n < 30 returning n into v_n;
  if v_n is null then raise exception 'That is all the lookups in your log for today. Ask again tomorrow.'; end if;
  perform gdx_ai_all(1);
  return v_n;
end $function$;

CREATE OR REPLACE FUNCTION public.gds_ask_more2(p_uid uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gdx_ai_who(p_uid); v_day date := (now() at time zone 'utc')::date; v_iss integer; v_used integer;
begin
  if not gdx_ai_free(v_uid) then
    select n into v_iss from gd_ask_looks where user_id = v_uid and day = v_day;
    select n into v_used from gd_ask_more where user_id = v_uid and day = v_day;
    if coalesce(v_iss, 0) <= coalesce(v_used, 0) then raise exception 'Ask that again, please.'; end if;
  end if;
  return gds_ask_more(v_uid);
end $function$;

CREATE OR REPLACE FUNCTION public.gds_ask_use(p_uid uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gdx_ai_who(p_uid); v_day date := (now() at time zone 'utc')::date; v_n integer;
begin
  delete from gd_ask_use where user_id = v_uid and day < v_day - 30;
  if gdx_ai_free(v_uid) then
    insert into gd_ask_use (user_id, day, n) values (v_uid, v_day, 1)
      on conflict (user_id, day) do update set n = gd_ask_use.n + 1 returning n into v_n;
    return v_n;
  end if;
  insert into gd_ask_use (user_id, day, n) values (v_uid, v_day, 1)
    on conflict (user_id, day) do update set n = gd_ask_use.n + 1 where gd_ask_use.n < 30 returning n into v_n;
  if v_n is null then raise exception 'That is all 30 questions for today. Ask again tomorrow.'; end if;
  perform gdx_ai_all(1);
  return v_n;
end $function$;

CREATE OR REPLACE FUNCTION public.gds_lookup_use(p_uid uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gdx_ai_who(p_uid); v_day date := (now() at time zone 'utc')::date; v_n integer;
begin
  delete from gd_lookup_use where user_id = v_uid and day < v_day - 30;
  if gdx_ai_free(v_uid) then
    insert into gd_lookup_use (user_id, day, n) values (v_uid, v_day, 1)
      on conflict (user_id, day) do update set n = gd_lookup_use.n + 1 returning n into v_n;
    return v_n;
  end if;
  insert into gd_lookup_use (user_id, day, n) values (v_uid, v_day, 1)
    on conflict (user_id, day) do update set n = gd_lookup_use.n + 1 where gd_lookup_use.n < 60 returning n into v_n;
  if v_n is null then raise exception 'That is all the barcode lookups for today. Type what the packet says.'; end if;
  return v_n;
end $function$;

CREATE OR REPLACE FUNCTION public.gdt_push()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_club text; v_who text; m uuid; v_name text;
begin
  if not gdx_push_on() then return null; end if;
  if tg_table_name = 'gd_messages' then
    v_who := gdx_push_name(new.user_id); select name into v_club from gd_clubs where id = new.club_id;
    for m in select user_id from gd_club_members where club_id = new.club_id and user_id <> new.user_id limit 200 loop perform gdx_push_note(m, 'chat', new.club_id, new.user_id, v_club, v_who || ' wrote a message', 'chat:' || new.club_id); end loop;
  elsif tg_table_name = 'gd_plans' then
    v_who := gdx_push_name(new.user_id); select name into v_club from gd_clubs where id = new.club_id;
    for m in select user_id from gd_club_members where club_id = new.club_id and user_id <> new.user_id limit 200 loop perform gdx_push_note(m, 'plan', new.club_id, new.user_id, v_club, v_who || ' plans a workout. Tap to see when.', 'club:' || new.club_id); end loop;
  elsif tg_table_name = 'gd_comments' then
    select left(day_name, 40) into v_name from gd_workouts where user_id = new.owner_id and id = new.workout_id;
    perform gdx_push_note(new.owner_id, 'comment', null, new.user_id, gdx_push_name(new.user_id) || ' commented on your workout', coalesce(nullif(v_name, '') || '. ', '') || 'Tap to read it.', 'bell');
  elsif tg_table_name = 'gd_day_inbox' then
    perform gdx_push_note(new.to_user, 'days', null, new.from_user, gdx_push_name(new.from_user) || ' sent you a workout day', 'Tap to look at it.', 'days');
  elsif tg_table_name = 'gd_workins' then
    v_name := nullif(left(coalesce(new.day->>'name', ''), 40), '');
    if new.yes is null and (tg_op = 'INSERT' or new.asked_at > old.asked_at + interval '1 minute') then
      if new.about_at is null then perform gdx_push_note(new.to_user, 'workin', null, new.from_user, gdx_push_name(new.from_user) || ' wants to work in', coalesce(v_name || '. ', '') || 'Tap to answer.', 'workin', true);
      else perform gdx_push_note(new.to_user, 'workin', null, new.from_user, 'Did you train with ' || gdx_push_name(new.from_user) || '?', coalesce(v_name || '. ', '') || 'Tap to answer.', 'workin'); end if;
    elsif tg_op = 'UPDATE' and new.yes and old.yes is distinct from true then
      perform gdx_push_note(new.from_user, 'workin', null, new.to_user, gdx_push_name(new.to_user) || ' said yes', coalesce(v_name || '. ', '') || 'You train together.', 'workin', new.about_at is null);
    end if;
  end if;
  return null;
exception when others then return null;          -- a note that fails never stops the thing itself
end $function$;

CREATE OR REPLACE FUNCTION public.gdx_ai_all(p_units integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_day date := (now() at time zone 'utc')::date; v_n integer;
begin
  insert into gd_ai_total (day, n) values (v_day, p_units)
    on conflict (day) do update set n = gd_ai_total.n + p_units where gd_ai_total.n + p_units <= 1500 returning n into v_n;
  if v_n is null then raise exception 'GymDay''s AI has done all it can for today. Try again tomorrow.'; end if;
  delete from gd_ai_total where day < v_day - 30;
  return v_n;
end $function$;

CREATE OR REPLACE FUNCTION public.gdx_ai_free(p_uid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select p_uid is not null and exists (select 1 from gd_ai_free f where f.user_id = p_uid)
$function$;

CREATE OR REPLACE FUNCTION public.gdx_ai_who(p_uid uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if p_uid is null or not exists (select 1 from auth.users u where u.id = p_uid) then
    raise exception 'Sign in again, then try once more.' using errcode = '28000';
  end if;
  return p_uid;
end $function$;

CREATE OR REPLACE FUNCTION public.gdx_bc_num(p text, lo numeric, hi numeric)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select case when btrim(coalesce(p, '')) ~ '^[0-9]{1,5}(\.[0-9]+)?$' and btrim(p)::numeric between lo and hi
              then round(btrim(p)::numeric, 1) end
$function$;

CREATE OR REPLACE FUNCTION public.gdx_bc_ok(p text)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare s integer := 0; i integer; k integer := 0; n integer;
begin
  if p is null or p !~ '^([0-9]{8}|[0-9]{12,14})$' then return false; end if;
  n := char_length(p);
  for i in reverse (n - 1)..1 loop
    s := s + substr(p, i, 1)::integer * (case when k % 2 = 0 then 3 else 1 end);
    k := k + 1;
  end loop;
  return (10 - s % 10) % 10 = substr(p, n, 1)::integer;
end $function$;

CREATE OR REPLACE FUNCTION public.gdx_bc_text(p text, n integer)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select left(btrim(regexp_replace(coalesce(p, ''), '\s+', ' ', 'g')), n)
$function$;

CREATE OR REPLACE FUNCTION public.gdx_better_take(p_uid uuid, p_kind text, p_n integer, p_max integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_day date := (now() at time zone 'utc')::date; v_old integer; v_ok integer;
begin
  delete from gd_better_days where day < v_day - 1;
  insert into gd_better_days (user_id, day, kind, n) values (p_uid, v_day, p_kind, 0) on conflict do nothing;
  select n into v_old from gd_better_days where user_id = p_uid and day = v_day and kind = p_kind for update;
  v_ok := greatest(0, least(coalesce(p_n, 0), p_max - v_old));
  update gd_better_days set n = n + v_ok where user_id = p_uid and day = v_day and kind = p_kind;
  return v_ok;
end $function$;

CREATE OR REPLACE FUNCTION public.gdx_better_text(t text, p_max integer)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select btrim(left(btrim(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(left(coalesce(t, ''), 1000), '[[:cntrl:][:space:]]+', ' ', 'g'), 'eyJ[A-Za-z0-9_-]{8,}[A-Za-z0-9_.-]*', '(token)', 'g'),
    '[[:alnum:]_.+-]+@[[:alnum:]_-]+[.][[:alnum:]_.-]+', '(email)', 'g'), '[?][^[:space:]''")]+', '?', 'g'), '[0-9]{6,}', '#', 'g')), p_max))
$function$;

CREATE OR REPLACE FUNCTION public.gdx_blocked(p_a uuid, p_b uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select p_a is not null and p_b is not null and p_a <> p_b and exists (
    select 1 from gd_blocks b where (b.user_id = p_a and b.blocked = p_b) or (b.user_id = p_b and b.blocked = p_a))
$function$;

CREATE OR REPLACE FUNCTION public.gdx_club_code()
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_abc constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; h text := replace(gen_random_uuid()::text, '-', ''); v text := ''; i integer;
begin
  for i in 0..5 loop v := v || substr(v_abc, 1 + (('x' || substr(h, 2 * i + 1, 2))::bit(8)::integer % 32), 1); end loop;   -- 6 random bytes
  return v;
end $function$;

CREATE OR REPLACE FUNCTION public.gdx_club_mates(p_a uuid, p_b uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select p_a = p_b or exists (
    select 1 from gd_club_members a join gd_club_members b on a.club_id = b.club_id
    where a.user_id = p_a and b.user_id = p_b)
$function$;

CREATE OR REPLACE FUNCTION public.gdx_days_clean(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare d jsonb; it jsonb; c jsonb; v_days jsonb := '[]'::jsonb; v_items jsonb; v_name text; v_cx jsonb; v_secs integer;
begin
  if p is null or jsonb_typeof(p) <> 'array' or jsonb_array_length(p) < 1 then raise exception 'Pick at least one day to share'; end if;
  if jsonb_array_length(p) > 30 then raise exception 'You can share at most 30 days at once'; end if;
  if pg_column_size(p) > 300000 then raise exception 'Those days are too long to share'; end if;
  for d in select value from jsonb_array_elements(p) loop
    if jsonb_typeof(d) <> 'object' then raise exception 'A day could not be read'; end if;
    v_name := btrim(coalesce(d->>'name', ''));
    if char_length(v_name) < 1 or char_length(v_name) > 40 then raise exception 'A day name needs 1 to 40 characters'; end if;
    if jsonb_typeof(d->'items') is distinct from 'array' or jsonb_array_length(d->'items') < 1 then raise exception '% has no exercises', v_name; end if;
    if jsonb_array_length(d->'items') > 40 then raise exception '% has more than 40 exercises', v_name; end if;
    v_items := '[]'::jsonb;
    for it in select value from jsonb_array_elements(d->'items') loop
      if jsonb_typeof(it) <> 'object' or btrim(coalesce(it->>'ex', '')) = '' then raise exception 'An exercise in % could not be read', v_name; end if;
      v_cx := null;
      c := it->'cx';
      if jsonb_typeof(c) = 'object' and btrim(coalesce(c->>'name', '')) <> '' then
        v_cx := jsonb_strip_nulls(jsonb_build_object(
          'name',  left(btrim(c->>'name'), 60),
          'group', nullif(left(btrim(coalesce(c->>'group', '')), 30), ''),
          'equip', nullif(left(btrim(coalesce(c->>'equip', '')), 30), ''),
          'track', case when c->>'track' in ('weight', 'bw', 'time') then c->>'track' end,
          'primary',   case when jsonb_typeof(c->'primary') = 'array' then (select jsonb_agg(left(x, 30)) from (select jsonb_array_elements_text(c->'primary') x limit 8) q) end,
          'secondary', case when jsonb_typeof(c->'secondary') = 'array' then (select jsonb_agg(left(x, 30)) from (select jsonb_array_elements_text(c->'secondary') x limit 8) q) end));
      end if;
      v_secs := gdx_days_int(it->>'secs');
      v_items := v_items || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
        'ex',   left(btrim(it->>'ex'), 80),
        'name', nullif(left(btrim(coalesce(it->>'name', '')), 60), ''),
        'sets', greatest(1, least(20, coalesce(gdx_days_int(it->>'sets'), 3))),
        'reps', greatest(1, least(100, coalesce(gdx_days_int(it->>'reps'), 10))),
        'secs', case when v_secs between 1 and 3600 then v_secs end,
        'cx',   v_cx)));
    end loop;
    v_days := v_days || jsonb_build_array(jsonb_build_object('name', v_name, 'items', v_items));
  end loop;
  return v_days;
end $function$;

CREATE OR REPLACE FUNCTION public.gdx_days_code()
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_abc constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; h text; b text; v text := ''; i integer;
begin
  h := replace(gen_random_uuid()::text, '-', '');
  b := substr(h, 1, 12) || substr(h, 19, 14);            -- 13 random bytes (leaves out the uuid's version and variant digits)
  for i in 0..9 loop
    v := v || substr(v_abc, 1 + (('x' || substr(b, 2 * i + 1, 2))::bit(8)::integer % 32), 1);
  end loop;
  return v;
end $function$;

CREATE OR REPLACE FUNCTION public.gdx_days_int(p text)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select case when btrim(coalesce(p, '')) ~ '^-?[0-9]{1,6}(\.[0-9]+)?$' then round(btrim(p)::numeric)::integer end
$function$;

CREATE OR REPLACE FUNCTION public.gdx_food_ok(p_rule text, p_n integer, p_goal boolean, p_hg integer, p_ha integer, p_hr integer)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select case p_rule
    when 'log'     then coalesce(p_n, 0) > 0
    when 'protein' then coalesce(p_n, 0) > 0 and coalesce(p_goal, false)
    when 'healthy' then coalesce(p_n, 0) > 0 and coalesce(p_hg, 0) + coalesce(p_ha, 0) + coalesce(p_hr, 0) > 0
                        and coalesce(p_hr, 0) * 100 < 15 * (coalesce(p_hg, 0) + coalesce(p_ha, 0) + coalesce(p_hr, 0))
    when 'nored'   then coalesce(p_n, 0) > 0 and coalesce(p_hg, 0) + coalesce(p_ha, 0) + coalesce(p_hr, 0) > 0 and coalesce(p_hr, 0) = 0
    else false end
$function$;

CREATE OR REPLACE FUNCTION public.gdx_knows(p_me uuid, p_other uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select exists (select 1 from gd_club_members a join gd_club_members b on b.club_id = a.club_id where a.user_id = p_me and b.user_id = p_other)
      or exists (select 1 from gd_messages m join gd_club_members a on a.club_id = m.club_id and a.user_id = p_me where m.user_id = p_other)
      or exists (select 1 from gd_shared_days s join gd_club_members a on a.club_id = s.club_id and a.user_id = p_me where s.user_id = p_other)
      or exists (select 1 from gd_plans pl join gd_club_members a on a.club_id = pl.club_id and a.user_id = p_me where pl.user_id = p_other)
      or exists (select 1 from gd_comments c where c.user_id = p_other and (c.owner_id = p_me or exists (
                   select 1 from gd_club_members a join gd_club_members b on b.club_id = a.club_id where a.user_id = p_me and b.user_id = c.owner_id)))
      or exists (select 1 from gd_day_inbox i where i.to_user = p_me and i.from_user = p_other)
$function$;

CREATE OR REPLACE FUNCTION public.gdx_meal_ate_faces(p_post uuid, p_owner uuid, p_day date, p_meal text, p_me uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select jsonb_build_object(
    'too', coalesce((select jsonb_agg(jsonb_build_object('user_id', t.user_id, 'name', t.name, 'avatar_at', t.av, 'me', t.user_id = p_me) order by t.created_at desc, t.user_id)
                       from (select a.user_id, a.created_at, coalesce(p.name, 'Someone') as name, case when p.avatar is null then 0 else p.avatar_at end as av
                               from gd_meal_ate a left join gd_profiles p on p.user_id = a.user_id
                              where (case when p_post is not null then a.post_id = p_post
                                          else a.post_id is null and a.owner_id = p_owner and a.day = p_day and a.meal = p_meal end)
                                and gd_shares_club(p_me, a.user_id)
                              order by a.created_at desc, a.user_id limit 5) t), '[]'::jsonb),
    'too_n', (select count(*) from gd_meal_ate a where case when p_post is not null then a.post_id = p_post
                                                           else a.post_id is null and a.owner_id = p_owner and a.day = p_day and a.meal = p_meal end),
    'too_me', exists (select 1 from gd_meal_ate a where a.user_id = p_me and case when p_post is not null then a.post_id = p_post
                                                           else a.post_id is null and a.owner_id = p_owner and a.day = p_day and a.meal = p_meal end))
$function$;

CREATE OR REPLACE FUNCTION public.gdx_meal_reactions(p_post uuid, p_me uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select jsonb_build_object(
    'reactions', coalesce((select jsonb_object_agg(x.kind, x.n) from (select kind, count(*) as n from gd_meal_reacts where post_id = p_post group by kind) x), '{}'::jsonb),
    'mine', (select kind from gd_meal_reacts where post_id = p_post and user_id = p_me),
    'who', coalesce((select jsonb_agg(jsonb_build_object('user_id', w.user_id, 'name', w.name, 'avatar_at', w.av, 'kind', w.kind, 'me', w.user_id = p_me) order by w.created_at desc, w.user_id)
                       from (select r.user_id, r.kind, r.created_at, coalesce(p.name, 'Someone') as name, case when p.avatar is null then 0 else p.avatar_at end as av
                               from gd_meal_reacts r left join gd_profiles p on p.user_id = r.user_id
                              where r.post_id = p_post and gd_shares_club(p_me, r.user_id)
                              order by r.created_at desc, r.user_id limit 5) w), '[]'::jsonb))
    || gdx_meal_ate_faces(p_post, null, null, null, p_me)
$function$;

CREATE OR REPLACE FUNCTION public.gdx_meal_seen(p_post uuid, p_me uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select exists (select 1 from gd_meal_posts mp join gd_profiles p on p.user_id = mp.user_id
                  where mp.id = p_post and (mp.user_id = p_me or (p.food_share = 'all' and gd_shares_club(p_me, mp.user_id))))
$function$;

CREATE OR REPLACE FUNCTION public.gdx_now_ms()
 RETURNS bigint
 LANGUAGE sql
 SET search_path TO 'public', 'pg_temp'
AS $function$ select (extract(epoch from clock_timestamp()) * 1000)::bigint $function$;

CREATE OR REPLACE FUNCTION public.gdx_num(p_v text, p_max numeric)
 RETURNS numeric
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v numeric;
begin
  begin v := p_v::numeric; exception when others then v := 0; end;
  if v is null or v = 'NaN'::numeric or v < 0 then return 0; end if;
  return least(v, p_max);
end $function$;

CREATE OR REPLACE FUNCTION public.gdx_out_of_club(p_club uuid, p_user uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  delete from gd_shared_days where club_id = p_club and user_id = p_user;
  delete from gd_plan_joins j using gd_plans pl where j.plan_id = pl.id and pl.club_id = p_club and j.user_id = p_user;
  delete from gd_plans where club_id = p_club and user_id = p_user;
  delete from gd_food_ticks t using gd_food_challenges ch where t.challenge_id = ch.id and ch.club_id = p_club and t.user_id = p_user;
  delete from gd_food_challenges where club_id = p_club and user_id = p_user;
  delete from gd_post_clubs c using gd_posts x where c.post_id = x.id and c.club_id = p_club and x.user_id = p_user;          -- v1.21: posts leave with them
  -- v1.16 (11): days sent between this person and people they no longer share a club with, still waiting, go
  delete from gd_day_inbox i where i.done_at is null
     and ((i.from_user = p_user and not gdx_club_mates(p_user, i.to_user)) or (i.to_user = p_user and not gdx_club_mates(p_user, i.from_user)));
end $function$;

CREATE OR REPLACE FUNCTION public.gdx_pic_ok(p text)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare m text[]; b bytea;
begin
  if p is null then return true; end if;
  m := regexp_match(p, '^data:image/(jpeg|png|webp);base64,([A-Za-z0-9+/]{16})');
  if m is null or p !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$' then return false; end if;
  b := decode(m[2], 'base64');
  return case m[1]
    when 'jpeg' then substring(b from 1 for 3) = '\xffd8ff'::bytea
    when 'png' then substring(b from 1 for 8) = '\x89504e470d0a1a0a'::bytea
    when 'webp' then substring(b from 1 for 4) = '\x52494646'::bytea and substring(b from 9 for 4) = '\x57454250'::bytea
    else false end;
end $function$;

CREATE OR REPLACE FUNCTION public.gdx_post_clubless()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  delete from gd_posts x where x.id = old.post_id and not exists (select 1 from gd_post_clubs c where c.post_id = old.post_id);
  return null;
end $function$;

CREATE OR REPLACE FUNCTION public.gdx_post_item(p_user uuid, p_workout text, p_me uuid, p_club uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select jsonb_build_object('owner_id', w.user_id, 'id', w.id, 'name', coalesce(p.name, 'Someone'),
           'avatar_at', case when p.avatar is null then 0 else p.avatar_at end, 'me', w.user_id = p_me,
           'started_at', w.started_at, 'gym_ms', w.gym_ms, 'day_name', w.day_name, 'ex_count', w.ex_count, 'set_count', w.set_count,
           'detail', case when p.share = 'all' then w.detail else null end, 'volume', w.volume, 'lifted', w.lifted, 'prs', w.prs,
           'comments', (select count(*) from gd_comments cm where cm.owner_id = w.user_id and cm.workout_id = w.id
                           and (cm.user_id = p_me or gd_shares_club(p_me, cm.user_id) or (w.user_id = p_me and not gdx_blocked(p_me, cm.user_id)))),
           'last', (select jsonb_build_object('user_id', cm.user_id, 'name', coalesce(pc.name, 'Someone'), 'me', cm.user_id = p_me, 'body', cm.body, 'at', cm.created_at)
                      from gd_comments cm left join gd_profiles pc on pc.user_id = cm.user_id
                     where cm.owner_id = w.user_id and cm.workout_id = w.id
                       and (cm.user_id = p_me or gd_shares_club(p_me, cm.user_id) or (w.user_id = p_me and not gdx_blocked(p_me, cm.user_id)))
                     order by cm.created_at desc, cm.id limit 1),
           'post', (select jsonb_build_object('id', x.id, 'words', x.words, 'at', x.created_at, 'edited', x.edited_at is not null,
                             'clubs', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.name, c.id)
                                                  from gd_post_clubs pc join gd_clubs c on c.id = pc.club_id
                                                 where pc.post_id = x.id and gd_is_member(c.id, p_me)), '[]'::jsonb),
                             'photos', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'w', f.w, 'h', f.h, 't', f.tiny) order by f.n, f.created_at)
                                                   from gd_post_photos f where f.post_id = x.id), '[]'::jsonb))
                      from gd_posts x
                     where x.user_id = w.user_id and x.workout_id = w.id and gdx_post_seen(x.id, p_me)
                       and (p_club is null or exists (select 1 from gd_post_clubs pc where pc.post_id = x.id and pc.club_id = p_club))))
         || gdx_reactions(w.user_id, w.id, p_me) || jsonb_build_object('with', gdx_workin_with(w.user_id, w.id, p_me))
    from gd_workouts w join gd_profiles p on p.user_id = w.user_id
   where w.user_id = p_user and w.id = p_workout
$function$;

CREATE OR REPLACE FUNCTION public.gdx_post_seen(p_post uuid, p_me uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select p_me is not null and exists (
    select 1 from gd_posts x
     where x.id = p_post and (x.user_id = p_me or (
           not gdx_blocked(p_me, x.user_id)
       and exists (select 1 from gd_profiles p where p.user_id = x.user_id and p.share <> 'none')
       and exists (select 1 from gd_post_clubs c join gd_club_members a on a.club_id = c.club_id and a.user_id = p_me
                                                 join gd_club_members b on b.club_id = c.club_id and b.user_id = x.user_id
                    where c.post_id = x.id))))
$function$;

CREATE OR REPLACE FUNCTION public.gdx_push_name(p uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ select coalesce((select left(name, 40) from gd_profiles where user_id = p), 'Someone') $function$;

CREATE OR REPLACE FUNCTION public.gdx_push_note(p_to uuid, p_kind text, p_club uuid, p_from uuid, p_title text, p_body text, p_go text, p_now boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_tz integer; v_local timestamp; v_due timestamptz := now(); v_last timestamptz;
begin
  if p_to is null or p_to = p_from then return; end if;
  select t.tz into v_tz from gd_push_tokens t where t.user_id = p_to and not (t.prefs ? p_kind) and not (p_club is not null and coalesce(t.prefs->'mute', '[]'::jsonb) ? p_club::text) order by t.updated_at desc limit 1;
  if not found then return; end if;          -- no phone of theirs wants this
  if p_from is not null and gdx_blocked(p_to, p_from) then return; end if;
  if not p_now then
    v_local := (now() at time zone 'utc') + make_interval(mins => v_tz);
    if extract(hour from v_local) >= 22 then v_due := now() + (date_trunc('day', v_local) + interval '31 hours' - v_local);
    elsif extract(hour from v_local) < 7 then v_due := now() + (date_trunc('day', v_local) + interval '7 hours' - v_local); end if;
  end if;
  if p_kind = 'chat' then
    update gd_push_out set n = n + 1, from_user = p_from, body = left(p_body, 200) where user_id = p_to and kind = 'chat' and club_id = p_club and sent_at is null;
    if found then return; end if;
    select max(sent_at) into v_last from gd_push_out where user_id = p_to and kind = 'chat' and club_id = p_club;
    if v_last > now() - interval '10 minutes' then v_due := greatest(v_due, v_last + interval '10 minutes'); end if;
  end if;
  insert into gd_push_out (user_id, from_user, kind, club_id, title, body, go, due) values (p_to, p_from, p_kind, p_club, left(p_title, 120), left(p_body, 200), left(p_go, 80), v_due);
end $function$;

CREATE OR REPLACE FUNCTION public.gdx_push_on()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ select coalesce((select is_on from gd_push_cfg where id = 1), false) $function$;

CREATE OR REPLACE FUNCTION public.gdx_push_prefs(p jsonb)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce((select jsonb_object_agg(k, false) from unnest(array['workin', 'comment', 'chat', 'plan', 'days']) k where p->k = 'false'::jsonb), '{}'::jsonb)
      || case when jsonb_typeof(p->'mute') = 'array' then jsonb_build_object('mute', coalesce((select jsonb_agg(distinct m) from (select m from jsonb_array_elements_text(p->'mute') m where m ~ '^[0-9a-f-]{36}$' limit 60) q), '[]'::jsonb)) else '{}'::jsonb end
$function$;

CREATE OR REPLACE FUNCTION public.gdx_rate(p_fn text, p_max integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := gd_uid(); v_h timestamptz := date_trunc('hour', now()); v_n integer;
begin
  insert into gd_rate (user_id, fn, hour, n) values (v_uid, p_fn, v_h, 1)
    on conflict (user_id, fn, hour) do update set n = gd_rate.n + 1 where gd_rate.n < p_max returning n into v_n;
  if v_n is null then raise exception 'That is a lot at once. Try again in a while.'; end if;
  delete from gd_rate where user_id = v_uid and hour < v_h - interval '1 day';
end $function$;

CREATE OR REPLACE FUNCTION public.gdx_reactions(p_owner uuid, p_workout text, p_me uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
select jsonb_build_object(
'reactions', coalesce((select jsonb_object_agg(x.kind, x.n) from (select kind, count(*) as n from gd_cheers where owner_id = p_owner and workout_id = p_workout group by kind) x), '{}'::jsonb),
'mine', (select kind from gd_cheers where owner_id = p_owner and workout_id = p_workout and user_id = p_me),
'cheers', (select count(*) from gd_cheers where owner_id = p_owner and workout_id = p_workout),
'cheered', exists (select 1 from gd_cheers where owner_id = p_owner and workout_id = p_workout and user_id = p_me),
'who', coalesce((select jsonb_agg(jsonb_build_object('user_id', w.user_id, 'name', w.name, 'avatar_at', w.av, 'kind', w.kind, 'me', w.user_id = p_me) order by w.created_at desc, w.user_id)
                   from (select c.user_id, c.kind, c.created_at, coalesce(p.name, 'Someone') as name, case when p.avatar is null then 0 else p.avatar_at end as av
                           from gd_cheers c left join gd_profiles p on p.user_id = c.user_id
                          where c.owner_id = p_owner and c.workout_id = p_workout and gd_shares_club(p_me, c.user_id)
                          order by c.created_at desc, c.user_id limit 5) w), '[]'::jsonb))
$function$;

CREATE OR REPLACE FUNCTION public.gdx_streak(p_user uuid, p_week timestamp with time zone)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
with wk as (
select distinct (- floor(extract(epoch from (started_at - p_week)) / 604800))::integer as i
from gd_workouts
where user_id = p_user and started_at < p_week + interval '7 days' and started_at >= p_week - interval '104 weeks'),
o as (select i, (row_number() over (order by i))::integer - 1 as rn from wk)
select count(*)::integer from o where (select min(i) from wk) <= 1 and i - rn = (select min(i) from wk)
$function$;

CREATE OR REPLACE FUNCTION public.gdx_wk_here()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or exists (select 1 from gd_wk_apps where user_id = v_uid and seen_at > now() - interval '6 hours') then return; end if;
  insert into gd_wk_apps (user_id) values (v_uid) on conflict (user_id) do update set seen_at = now();
end $function$;

CREATE OR REPLACE FUNCTION public.gdx_wk_platform()
 RETURNS text
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v text;
begin
  begin v := nullif(current_setting('request.headers', true), '')::jsonb ->> 'user-agent'; exception when others then v := null; end;
  if v is null then begin v := nullif(current_setting('request.header.user-agent', true), ''); exception when others then v := null; end; end if;
  if v is null then return null; end if;
  if v ~ 'Android' and v ~ '; wv\)' then return 'android'; end if;                                                   -- Android's WebView, not a browser
  if (v ~ 'iPhone|iPad|iPod' or v ~ 'Macintosh') and v ~ 'AppleWebKit' and v !~ 'Safari/' then return 'ios'; end if;   -- the app's own web view, not Safari or Chrome
  return null;
end $function$;

CREATE OR REPLACE FUNCTION public.gdx_workin_day(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_name text;
begin
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'That workout could not be read'; end if;
  if pg_column_size(p) > 60000 then raise exception 'That workout is too long to send'; end if;
  v_name := left(btrim(regexp_replace(coalesce(p->>'name', ''), '[[:cntrl:]]+', ' ', 'g')), 40);
  if v_name = '' then v_name := 'Workout'; end if;
  if jsonb_typeof(p->'items') is distinct from 'array' or jsonb_array_length(p->'items') = 0 then return jsonb_build_object('name', v_name, 'items', '[]'::jsonb); end if;
  return gdx_days_clean(jsonb_build_array(jsonb_build_object('name', v_name, 'items', p->'items')))->0;
end $function$;

CREATE OR REPLACE FUNCTION public.gdx_workin_notice()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_uid uuid := auth.uid(); v_pl text; v_url text; v_from uuid; v_at timestamptz; v_name text;
begin
  if v_uid is null or exists (select 1 from gd_wk_apps where user_id = v_uid) then return null; end if;
  v_pl := gdx_wk_platform();
  if v_pl is null then return null; end if;
  select l.url into v_url from gd_wk_links l where l.platform = v_pl and l.shown;
  if v_url is null then return null; end if;
  select q.from_user, q.at into v_from, v_at from (
      select n.from_user, n.at from gd_wk_nudges n where n.to_user = v_uid and n.at > now() - interval '14 days'
      union all
      select w.from_user, w.asked_at from gd_workins w where w.to_user = v_uid and w.yes is null and w.asked_at > now() - interval '3 days') q
   where gdx_club_mates(v_uid, q.from_user) and not gdx_blocked(v_uid, q.from_user)
   order by q.at desc limit 1;
  if v_from is null then return null; end if;
  select p.name into v_name from gd_profiles p where p.user_id = v_from;
  return jsonb_build_object('level', 'info',
    'title', left(coalesce(nullif(btrim(coalesce(v_name, '')), ''), 'A club mate'), 50) || ' wants to work in with you',
    'body', 'Working in is new in GymDay: you get their workout to do with your own weights, and both workouts say who you trained with. Update GymDay to answer. Read more opens the update.',
    'url', v_url, 'at', v_at);
exception when others then return null;
end $function$;

CREATE OR REPLACE FUNCTION public.gdx_workin_with(p_user uuid, p_workout text, p_me uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', q.u, 'name', coalesce(p.name, 'Someone'), 'me', q.u = p_me, 'wi', q.id) order by q.at, q.u), '[]'::jsonb)
    from (select w.to_user as u, w.asked_at as at, w.id from gd_workins w
           where w.from_user = p_user and w.workout = p_workout and w.yes and w.from_shows and w.to_allows
          union all
          select w.from_user, w.asked_at, w.id from gd_workins w
           where w.to_user = p_user and w.to_workout = p_workout and w.yes and w.to_shows and w.from_allows) q
    left join gd_profiles p on p.user_id = q.u
   where p_me is not null and gdx_club_mates(p_user, q.u) and not gdx_blocked(p_user, q.u)
     and (q.u = p_me or p_user = p_me or (gdx_club_mates(p_me, q.u) and not gdx_blocked(p_me, q.u)))
$function$;

-- ======== tables (53)
create table if not exists public.gd_admins (
  user_id uuid not null
);
create table if not exists public.gd_ai_free (
  user_id uuid not null,
  added_at timestamp with time zone default now() not null
);
alter table public.gd_ai_free add column if not exists added_at timestamp with time zone default now() not null;
create table if not exists public.gd_ai_total (
  day date not null,
  n integer default 0 not null
);
alter table public.gd_ai_total add column if not exists n integer default 0 not null;
create table if not exists public.gd_ai_use (
  user_id uuid not null,
  day date not null,
  n integer default 0 not null
);
alter table public.gd_ai_use add column if not exists n integer default 0 not null;
create table if not exists public.gd_app (
  id integer default 1 not null,
  code integer not null,
  name text not null,
  url text not null,
  notes text default ''::text not null,
  updated_at timestamp with time zone default now() not null
);
alter table public.gd_app add column if not exists id integer default 1 not null, add column if not exists notes text default ''::text not null, add column if not exists updated_at timestamp with time zone default now() not null;
create table if not exists public.gd_ask_looks (
  user_id uuid not null,
  day date not null,
  n integer default 0 not null
);
alter table public.gd_ask_looks add column if not exists n integer default 0 not null;
create table if not exists public.gd_ask_more (
  user_id uuid not null,
  day date not null,
  n integer default 0 not null
);
alter table public.gd_ask_more add column if not exists n integer default 0 not null;
create table if not exists public.gd_ask_use (
  user_id uuid not null,
  day date not null,
  n integer default 0 not null
);
alter table public.gd_ask_use add column if not exists n integer default 0 not null;
create table if not exists public.gd_barcode_reports (
  code text not null,
  user_id uuid not null,
  created_at timestamp with time zone default now() not null
);
alter table public.gd_barcode_reports add column if not exists created_at timestamp with time zone default now() not null;
create table if not exists public.gd_barcodes (
  code text not null,
  name text not null,
  brand text default ''::text not null,
  per text not null,
  g numeric,
  kcal numeric not null,
  p numeric default 0 not null,
  c numeric default 0 not null,
  f numeric default 0 not null,
  fib numeric default 0 not null,
  src text not null,
  added_by uuid,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  reports integer default 0 not null
);
alter table public.gd_barcodes add column if not exists brand text default ''::text not null, add column if not exists g numeric, add column if not exists p numeric default 0 not null, add column if not exists c numeric default 0 not null, add column if not exists f numeric default 0 not null, add column if not exists fib numeric default 0 not null, add column if not exists added_by uuid, add column if not exists created_at timestamp with time zone default now() not null, add column if not exists updated_at timestamp with time zone default now() not null, add column if not exists reports integer default 0 not null;
create table if not exists public.gd_bests (
  user_id uuid not null,
  ex_id text not null,
  name text default ''::text not null,
  w numeric not null,
  reps numeric default 0 not null,
  at timestamp with time zone default now() not null
);
alter table public.gd_bests add column if not exists name text default ''::text not null, add column if not exists reps numeric default 0 not null, add column if not exists at timestamp with time zone default now() not null;
create table if not exists public.gd_better_days (
  user_id uuid not null,
  day date not null,
  kind text not null,
  n integer default 0 not null
);
alter table public.gd_better_days add column if not exists n integer default 0 not null;
create table if not exists public.gd_blocks (
  user_id uuid not null,
  blocked uuid not null,
  created_at timestamp with time zone default now() not null,
  name text
);
alter table public.gd_blocks add column if not exists created_at timestamp with time zone default now() not null, add column if not exists name text;
create table if not exists public.gd_bot_key (
  id integer default 1 not null,
  site_key text
);
alter table public.gd_bot_key add column if not exists id integer default 1 not null, add column if not exists site_key text;
create table if not exists public.gd_cheers (
  owner_id uuid not null,
  workout_id text not null,
  user_id uuid not null,
  created_at timestamp with time zone default now() not null,
  kind text default 'clap'::text not null
);
alter table public.gd_cheers add column if not exists created_at timestamp with time zone default now() not null, add column if not exists kind text default 'clap'::text not null;
create table if not exists public.gd_club_bans (
  club_id uuid not null,
  user_id uuid not null,
  by_user uuid,
  at timestamp with time zone default now() not null
);
alter table public.gd_club_bans add column if not exists by_user uuid, add column if not exists at timestamp with time zone default now() not null;
create table if not exists public.gd_club_members (
  club_id uuid not null,
  user_id uuid not null,
  joined_at timestamp with time zone default now() not null
);
alter table public.gd_club_members add column if not exists joined_at timestamp with time zone default now() not null;
create table if not exists public.gd_clubs (
  id uuid default gen_random_uuid() not null,
  name text not null,
  code text not null,
  owner uuid not null,
  ch_title text,
  ch_metric text,
  ch_target integer,
  ch_start timestamp with time zone,
  ch_end timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  descr text,
  logo text,
  logo_at bigint default 0 not null
);
alter table public.gd_clubs add column if not exists id uuid default gen_random_uuid() not null, add column if not exists ch_title text, add column if not exists ch_metric text, add column if not exists ch_target integer, add column if not exists ch_start timestamp with time zone, add column if not exists ch_end timestamp with time zone, add column if not exists created_at timestamp with time zone default now() not null, add column if not exists descr text, add column if not exists logo text, add column if not exists logo_at bigint default 0 not null;
create table if not exists public.gd_comments (
  id uuid default gen_random_uuid() not null,
  owner_id uuid not null,
  workout_id text not null,
  user_id uuid not null,
  body text not null,
  created_at timestamp with time zone default now() not null
);
alter table public.gd_comments add column if not exists id uuid default gen_random_uuid() not null, add column if not exists created_at timestamp with time zone default now() not null;
create table if not exists public.gd_day_inbox (
  id uuid default gen_random_uuid() not null,
  share_id uuid not null,
  to_user uuid not null,
  from_user uuid not null,
  created_at timestamp with time zone default now() not null,
  done_at timestamp with time zone,
  added boolean
);
alter table public.gd_day_inbox add column if not exists id uuid default gen_random_uuid() not null, add column if not exists created_at timestamp with time zone default now() not null, add column if not exists done_at timestamp with time zone, add column if not exists added boolean;
create table if not exists public.gd_day_shares (
  id uuid default gen_random_uuid() not null,
  code text not null,
  user_id uuid not null,
  days jsonb not null,
  n integer not null,
  created_at timestamp with time zone default now() not null,
  stopped_at timestamp with time zone,
  expires_at timestamp with time zone default (now() + '90 days'::interval)
);
alter table public.gd_day_shares add column if not exists id uuid default gen_random_uuid() not null, add column if not exists created_at timestamp with time zone default now() not null, add column if not exists stopped_at timestamp with time zone, add column if not exists expires_at timestamp with time zone default (now() + '90 days'::interval);
create table if not exists public.gd_feedback (
  id bigint generated always as identity not null,
  user_id uuid not null,
  face smallint not null,
  say text,
  app text default ''::text not null,
  os text default ''::text not null,
  created_at timestamp with time zone default now() not null
);
alter table public.gd_feedback add column if not exists id bigint generated always as identity not null, add column if not exists say text, add column if not exists app text default ''::text not null, add column if not exists os text default ''::text not null, add column if not exists created_at timestamp with time zone default now() not null;
create table if not exists public.gd_food_challenges (
  id uuid default gen_random_uuid() not null,
  club_id uuid not null,
  user_id uuid not null,
  title text not null,
  rule text not null,
  days integer not null,
  start_day date not null,
  created_at timestamp with time zone default now() not null
);
alter table public.gd_food_challenges add column if not exists id uuid default gen_random_uuid() not null, add column if not exists created_at timestamp with time zone default now() not null;
create table if not exists public.gd_food_days (
  user_id uuid not null,
  day date not null,
  meals jsonb default '[]'::jsonb not null,
  kcal integer default 0 not null,
  protein numeric default 0 not null,
  carbs numeric default 0 not null,
  fat numeric default 0 not null,
  fibre numeric default 0 not null,
  n integer default 0 not null,
  p_goal boolean default false not null,
  hg integer default 0 not null,
  ha integer default 0 not null,
  hr integer default 0 not null,
  updated_at timestamp with time zone default now() not null
);
alter table public.gd_food_days add column if not exists meals jsonb default '[]'::jsonb not null, add column if not exists kcal integer default 0 not null, add column if not exists protein numeric default 0 not null, add column if not exists carbs numeric default 0 not null, add column if not exists fat numeric default 0 not null, add column if not exists fibre numeric default 0 not null, add column if not exists n integer default 0 not null, add column if not exists p_goal boolean default false not null, add column if not exists hg integer default 0 not null, add column if not exists ha integer default 0 not null, add column if not exists hr integer default 0 not null, add column if not exists updated_at timestamp with time zone default now() not null;
create table if not exists public.gd_food_ticks (
  challenge_id uuid not null,
  user_id uuid not null,
  day date not null
);
create table if not exists public.gd_join_tries (
  user_id uuid not null,
  at timestamp with time zone default now() not null
);
alter table public.gd_join_tries add column if not exists at timestamp with time zone default now() not null;
create table if not exists public.gd_lookup_use (
  user_id uuid not null,
  day date not null,
  n integer default 0 not null
);
alter table public.gd_lookup_use add column if not exists n integer default 0 not null;
create table if not exists public.gd_meal_ate (
  id bigint generated always as identity not null,
  post_id uuid,
  owner_id uuid not null,
  day date,
  meal text,
  user_id uuid not null,
  created_at timestamp with time zone default now() not null
);
alter table public.gd_meal_ate add column if not exists id bigint generated always as identity not null, add column if not exists post_id uuid, add column if not exists day date, add column if not exists meal text, add column if not exists created_at timestamp with time zone default now() not null;
create table if not exists public.gd_meal_comments (
  id uuid default gen_random_uuid() not null,
  post_id uuid not null,
  user_id uuid not null,
  body text not null,
  created_at timestamp with time zone default now() not null
);
alter table public.gd_meal_comments add column if not exists id uuid default gen_random_uuid() not null, add column if not exists created_at timestamp with time zone default now() not null;
create table if not exists public.gd_meal_posts (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  day date not null,
  meal text default ''::text not null,
  note text default ''::text not null,
  items jsonb not null,
  kcal integer default 0 not null,
  protein numeric default 0 not null,
  carbs numeric default 0 not null,
  fat numeric default 0 not null,
  photo text,
  photo_at bigint default 0 not null,
  created_at timestamp with time zone default now() not null
);
alter table public.gd_meal_posts add column if not exists id uuid default gen_random_uuid() not null, add column if not exists meal text default ''::text not null, add column if not exists note text default ''::text not null, add column if not exists kcal integer default 0 not null, add column if not exists protein numeric default 0 not null, add column if not exists carbs numeric default 0 not null, add column if not exists fat numeric default 0 not null, add column if not exists photo text, add column if not exists photo_at bigint default 0 not null, add column if not exists created_at timestamp with time zone default now() not null;
create table if not exists public.gd_meal_reacts (
  post_id uuid not null,
  user_id uuid not null,
  kind text default 'clap'::text not null,
  created_at timestamp with time zone default now() not null
);
alter table public.gd_meal_reacts add column if not exists kind text default 'clap'::text not null, add column if not exists created_at timestamp with time zone default now() not null;
create table if not exists public.gd_messages (
  id uuid default gen_random_uuid() not null,
  club_id uuid not null,
  user_id uuid not null,
  body text not null,
  created_at timestamp with time zone default now() not null
);
alter table public.gd_messages add column if not exists id uuid default gen_random_uuid() not null, add column if not exists created_at timestamp with time zone default now() not null;
create table if not exists public.gd_notice (
  id integer default 1 not null,
  shown boolean default false not null,
  level text default 'info'::text not null,
  title text default ''::text not null,
  body text default ''::text not null,
  url text default ''::text not null,
  updated_at timestamp with time zone default now() not null
);
alter table public.gd_notice add column if not exists id integer default 1 not null, add column if not exists shown boolean default false not null, add column if not exists level text default 'info'::text not null, add column if not exists title text default ''::text not null, add column if not exists body text default ''::text not null, add column if not exists url text default ''::text not null, add column if not exists updated_at timestamp with time zone default now() not null;
create table if not exists public.gd_plan_joins (
  plan_id uuid not null,
  user_id uuid not null,
  joined_at timestamp with time zone default now() not null
);
alter table public.gd_plan_joins add column if not exists joined_at timestamp with time zone default now() not null;
create table if not exists public.gd_plans (
  id uuid default gen_random_uuid() not null,
  club_id uuid not null,
  user_id uuid not null,
  at timestamp with time zone not null,
  note text default ''::text not null,
  created_at timestamp with time zone default now() not null
);
alter table public.gd_plans add column if not exists id uuid default gen_random_uuid() not null, add column if not exists note text default ''::text not null, add column if not exists created_at timestamp with time zone default now() not null;
create table if not exists public.gd_post_clubs (
  post_id uuid not null,
  club_id uuid not null
);
create table if not exists public.gd_post_photos (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  post_id uuid,
  n smallint default 0 not null,
  kind text not null,
  w integer not null,
  h integer not null,
  tiny text default ''::text not null,
  data bytea not null,
  created_at timestamp with time zone default now() not null
);
alter table public.gd_post_photos add column if not exists id uuid default gen_random_uuid() not null, add column if not exists post_id uuid, add column if not exists n smallint default 0 not null, add column if not exists tiny text default ''::text not null, add column if not exists created_at timestamp with time zone default now() not null;
create table if not exists public.gd_posts (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  workout_id text not null,
  words text default ''::text not null,
  created_at timestamp with time zone default now() not null,
  edited_at timestamp with time zone
);
alter table public.gd_posts add column if not exists id uuid default gen_random_uuid() not null, add column if not exists words text default ''::text not null, add column if not exists created_at timestamp with time zone default now() not null, add column if not exists edited_at timestamp with time zone;
create table if not exists public.gd_problems (
  id bigint generated always as identity not null,
  day date not null,
  app integer default 0 not null,
  os text default ''::text not null,
  osv text default ''::text not null,
  page text default ''::text not null,
  kind text default 'error'::text not null,
  msg text not null,
  place text default ''::text not null,
  trace text default ''::text not null,
  n integer default 1 not null,
  phones integer default 1 not null
);
alter table public.gd_problems add column if not exists id bigint generated always as identity not null, add column if not exists app integer default 0 not null, add column if not exists os text default ''::text not null, add column if not exists osv text default ''::text not null, add column if not exists page text default ''::text not null, add column if not exists kind text default 'error'::text not null, add column if not exists place text default ''::text not null, add column if not exists trace text default ''::text not null, add column if not exists n integer default 1 not null, add column if not exists phones integer default 1 not null;
create table if not exists public.gd_profiles (
  user_id uuid not null,
  name text not null,
  share text default 'summary'::text not null,
  created_at timestamp with time zone default now() not null,
  avatar text,
  avatar_at bigint default 0 not null,
  live_at timestamp with time zone,
  live_since timestamp with time zone,
  live_day text,
  food_share text default 'none'::text not null,
  food_since date
);
alter table public.gd_profiles add column if not exists share text default 'summary'::text not null, add column if not exists created_at timestamp with time zone default now() not null, add column if not exists avatar text, add column if not exists avatar_at bigint default 0 not null, add column if not exists live_at timestamp with time zone, add column if not exists live_since timestamp with time zone, add column if not exists live_day text, add column if not exists food_share text default 'none'::text not null, add column if not exists food_since date;
create table if not exists public.gd_push_cfg (
  id integer default 1 not null,
  is_on boolean default false not null,
  android jsonb,
  ios boolean default false not null,
  secret text default replace(((gen_random_uuid())::text || (gen_random_uuid())::text), '-'::text, ''::text) not null,
  updated_at timestamp with time zone default now() not null
);
alter table public.gd_push_cfg add column if not exists id integer default 1 not null, add column if not exists is_on boolean default false not null, add column if not exists android jsonb, add column if not exists ios boolean default false not null, add column if not exists secret text default replace(((gen_random_uuid())::text || (gen_random_uuid())::text), '-'::text, ''::text) not null, add column if not exists updated_at timestamp with time zone default now() not null;
create table if not exists public.gd_push_out (
  id bigint generated always as identity not null,
  user_id uuid not null,
  from_user uuid,
  kind text not null,
  club_id uuid,
  title text not null,
  body text default ''::text not null,
  go text default ''::text not null,
  n integer default 1 not null,
  at timestamp with time zone default now() not null,
  due timestamp with time zone default now() not null,
  sent_at timestamp with time zone,
  tries integer default 0 not null
);
alter table public.gd_push_out add column if not exists id bigint generated always as identity not null, add column if not exists from_user uuid, add column if not exists club_id uuid, add column if not exists body text default ''::text not null, add column if not exists go text default ''::text not null, add column if not exists n integer default 1 not null, add column if not exists at timestamp with time zone default now() not null, add column if not exists due timestamp with time zone default now() not null, add column if not exists sent_at timestamp with time zone, add column if not exists tries integer default 0 not null;
create table if not exists public.gd_push_tokens (
  token text not null,
  user_id uuid not null,
  kind text not null,
  tz integer default 0 not null,
  prefs jsonb default '{}'::jsonb not null,
  updated_at timestamp with time zone default now() not null
);
alter table public.gd_push_tokens add column if not exists tz integer default 0 not null, add column if not exists prefs jsonb default '{}'::jsonb not null, add column if not exists updated_at timestamp with time zone default now() not null;
create table if not exists public.gd_rate (
  user_id uuid not null,
  fn text not null,
  hour timestamp with time zone not null,
  n integer default 0 not null
);
alter table public.gd_rate add column if not exists n integer default 0 not null;
create table if not exists public.gd_read_fixes (
  id bigint generated always as identity not null,
  kind text not null,
  src text not null,
  was text default ''::text not null,
  now text default ''::text not null,
  n integer default 1 not null,
  g0 numeric default 0 not null,
  g1 numeric default 0 not null,
  day date not null
);
alter table public.gd_read_fixes add column if not exists id bigint generated always as identity not null, add column if not exists was text default ''::text not null, add column if not exists now text default ''::text not null, add column if not exists n integer default 1 not null, add column if not exists g0 numeric default 0 not null, add column if not exists g1 numeric default 0 not null;
create table if not exists public.gd_reports (
  id uuid default gen_random_uuid() not null,
  reporter uuid not null,
  kind text not null,
  club_id uuid,
  target_user uuid,
  item_id uuid,
  body text,
  reason text not null,
  note text,
  created_at timestamp with time zone default now() not null,
  done_at timestamp with time zone,
  done_by uuid,
  outcome text,
  mailed_at timestamp with time zone
);
alter table public.gd_reports add column if not exists id uuid default gen_random_uuid() not null, add column if not exists club_id uuid, add column if not exists target_user uuid, add column if not exists item_id uuid, add column if not exists body text, add column if not exists note text, add column if not exists created_at timestamp with time zone default now() not null, add column if not exists done_at timestamp with time zone, add column if not exists done_by uuid, add column if not exists outcome text, add column if not exists mailed_at timestamp with time zone;
create table if not exists public.gd_shared_days (
  id uuid default gen_random_uuid() not null,
  club_id uuid not null,
  user_id uuid not null,
  name text not null,
  items jsonb not null,
  created_at timestamp with time zone default now() not null
);
alter table public.gd_shared_days add column if not exists id uuid default gen_random_uuid() not null, add column if not exists created_at timestamp with time zone default now() not null;
create table if not exists public.gd_user_data (
  user_id uuid not null,
  data jsonb not null,
  rev bigint default 1 not null,
  updated_at timestamp with time zone default now() not null
);
alter table public.gd_user_data add column if not exists rev bigint default 1 not null, add column if not exists updated_at timestamp with time zone default now() not null;
create table if not exists public.gd_wk_apps (
  user_id uuid not null,
  seen_at timestamp with time zone default now() not null
);
alter table public.gd_wk_apps add column if not exists seen_at timestamp with time zone default now() not null;
create table if not exists public.gd_wk_links (
  platform text not null,
  url text not null,
  shown boolean default false not null,
  updated_at timestamp with time zone default now() not null
);
alter table public.gd_wk_links add column if not exists shown boolean default false not null, add column if not exists updated_at timestamp with time zone default now() not null;
create table if not exists public.gd_wk_nudges (
  from_user uuid not null,
  to_user uuid not null,
  at timestamp with time zone default now() not null
);
alter table public.gd_wk_nudges add column if not exists at timestamp with time zone default now() not null;
create table if not exists public.gd_workins (
  id uuid default gen_random_uuid() not null,
  from_user uuid not null,
  to_user uuid not null,
  workout text not null,
  day jsonb not null,
  created_at timestamp with time zone default now() not null,
  asked_at timestamp with time zone default now() not null,
  answered_at timestamp with time zone,
  yes boolean,
  to_workout text,
  from_shows boolean default true not null,
  to_allows boolean default true not null,
  to_shows boolean default true not null,
  from_allows boolean default true not null,
  about_at timestamp with time zone,
  adds jsonb default '[]'::jsonb not null
);
alter table public.gd_workins add column if not exists id uuid default gen_random_uuid() not null, add column if not exists created_at timestamp with time zone default now() not null, add column if not exists asked_at timestamp with time zone default now() not null, add column if not exists answered_at timestamp with time zone, add column if not exists yes boolean, add column if not exists to_workout text, add column if not exists from_shows boolean default true not null, add column if not exists to_allows boolean default true not null, add column if not exists to_shows boolean default true not null, add column if not exists from_allows boolean default true not null, add column if not exists about_at timestamp with time zone, add column if not exists adds jsonb default '[]'::jsonb not null;
create table if not exists public.gd_workouts (
  user_id uuid not null,
  id text not null,
  started_at timestamp with time zone not null,
  gym_ms bigint default 0 not null,
  day_name text default ''::text not null,
  ex_count integer default 0 not null,
  set_count integer default 0 not null,
  detail jsonb,
  created_at timestamp with time zone default now() not null,
  volume numeric default 0 not null,
  prs integer default 0 not null,
  lifted numeric
);
alter table public.gd_workouts add column if not exists gym_ms bigint default 0 not null, add column if not exists day_name text default ''::text not null, add column if not exists ex_count integer default 0 not null, add column if not exists set_count integer default 0 not null, add column if not exists detail jsonb, add column if not exists created_at timestamp with time zone default now() not null, add column if not exists volume numeric default 0 not null, add column if not exists prs integer default 0 not null, add column if not exists lifted numeric;

-- ======== keys and checks, then links between tables
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_admins_pkey' and conrelid = 'public.gd_admins'::regclass) then
  alter table public.gd_admins add constraint gd_admins_pkey PRIMARY KEY (user_id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_ai_free_pkey' and conrelid = 'public.gd_ai_free'::regclass) then
  alter table public.gd_ai_free add constraint gd_ai_free_pkey PRIMARY KEY (user_id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_ai_total_pkey' and conrelid = 'public.gd_ai_total'::regclass) then
  alter table public.gd_ai_total add constraint gd_ai_total_pkey PRIMARY KEY (day); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_ai_use_pkey' and conrelid = 'public.gd_ai_use'::regclass) then
  alter table public.gd_ai_use add constraint gd_ai_use_pkey PRIMARY KEY (user_id, day); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_app_pkey' and conrelid = 'public.gd_app'::regclass) then
  alter table public.gd_app add constraint gd_app_pkey PRIMARY KEY (id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_ask_looks_pkey' and conrelid = 'public.gd_ask_looks'::regclass) then
  alter table public.gd_ask_looks add constraint gd_ask_looks_pkey PRIMARY KEY (user_id, day); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_ask_more_pkey' and conrelid = 'public.gd_ask_more'::regclass) then
  alter table public.gd_ask_more add constraint gd_ask_more_pkey PRIMARY KEY (user_id, day); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_ask_use_pkey' and conrelid = 'public.gd_ask_use'::regclass) then
  alter table public.gd_ask_use add constraint gd_ask_use_pkey PRIMARY KEY (user_id, day); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_barcode_reports_pkey' and conrelid = 'public.gd_barcode_reports'::regclass) then
  alter table public.gd_barcode_reports add constraint gd_barcode_reports_pkey PRIMARY KEY (code, user_id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_barcodes_pkey' and conrelid = 'public.gd_barcodes'::regclass) then
  alter table public.gd_barcodes add constraint gd_barcodes_pkey PRIMARY KEY (code); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_bests_pkey' and conrelid = 'public.gd_bests'::regclass) then
  alter table public.gd_bests add constraint gd_bests_pkey PRIMARY KEY (user_id, ex_id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_better_days_pkey' and conrelid = 'public.gd_better_days'::regclass) then
  alter table public.gd_better_days add constraint gd_better_days_pkey PRIMARY KEY (user_id, day, kind); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_blocks_pkey' and conrelid = 'public.gd_blocks'::regclass) then
  alter table public.gd_blocks add constraint gd_blocks_pkey PRIMARY KEY (user_id, blocked); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_bot_key_pkey' and conrelid = 'public.gd_bot_key'::regclass) then
  alter table public.gd_bot_key add constraint gd_bot_key_pkey PRIMARY KEY (id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_cheers_pkey' and conrelid = 'public.gd_cheers'::regclass) then
  alter table public.gd_cheers add constraint gd_cheers_pkey PRIMARY KEY (owner_id, workout_id, user_id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_club_bans_pkey' and conrelid = 'public.gd_club_bans'::regclass) then
  alter table public.gd_club_bans add constraint gd_club_bans_pkey PRIMARY KEY (club_id, user_id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_club_members_pkey' and conrelid = 'public.gd_club_members'::regclass) then
  alter table public.gd_club_members add constraint gd_club_members_pkey PRIMARY KEY (club_id, user_id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_clubs_pkey' and conrelid = 'public.gd_clubs'::regclass) then
  alter table public.gd_clubs add constraint gd_clubs_pkey PRIMARY KEY (id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_comments_pkey' and conrelid = 'public.gd_comments'::regclass) then
  alter table public.gd_comments add constraint gd_comments_pkey PRIMARY KEY (id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_day_inbox_pkey' and conrelid = 'public.gd_day_inbox'::regclass) then
  alter table public.gd_day_inbox add constraint gd_day_inbox_pkey PRIMARY KEY (id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_day_shares_pkey' and conrelid = 'public.gd_day_shares'::regclass) then
  alter table public.gd_day_shares add constraint gd_day_shares_pkey PRIMARY KEY (id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_feedback_pkey' and conrelid = 'public.gd_feedback'::regclass) then
  alter table public.gd_feedback add constraint gd_feedback_pkey PRIMARY KEY (id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_food_challenges_pkey' and conrelid = 'public.gd_food_challenges'::regclass) then
  alter table public.gd_food_challenges add constraint gd_food_challenges_pkey PRIMARY KEY (id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_food_days_pkey' and conrelid = 'public.gd_food_days'::regclass) then
  alter table public.gd_food_days add constraint gd_food_days_pkey PRIMARY KEY (user_id, day); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_food_ticks_pkey' and conrelid = 'public.gd_food_ticks'::regclass) then
  alter table public.gd_food_ticks add constraint gd_food_ticks_pkey PRIMARY KEY (challenge_id, user_id, day); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_lookup_use_pkey' and conrelid = 'public.gd_lookup_use'::regclass) then
  alter table public.gd_lookup_use add constraint gd_lookup_use_pkey PRIMARY KEY (user_id, day); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_meal_ate_pkey' and conrelid = 'public.gd_meal_ate'::regclass) then
  alter table public.gd_meal_ate add constraint gd_meal_ate_pkey PRIMARY KEY (id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_meal_comments_pkey' and conrelid = 'public.gd_meal_comments'::regclass) then
  alter table public.gd_meal_comments add constraint gd_meal_comments_pkey PRIMARY KEY (id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_meal_posts_pkey' and conrelid = 'public.gd_meal_posts'::regclass) then
  alter table public.gd_meal_posts add constraint gd_meal_posts_pkey PRIMARY KEY (id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_meal_reacts_pkey' and conrelid = 'public.gd_meal_reacts'::regclass) then
  alter table public.gd_meal_reacts add constraint gd_meal_reacts_pkey PRIMARY KEY (post_id, user_id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_messages_pkey' and conrelid = 'public.gd_messages'::regclass) then
  alter table public.gd_messages add constraint gd_messages_pkey PRIMARY KEY (id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_notice_pkey' and conrelid = 'public.gd_notice'::regclass) then
  alter table public.gd_notice add constraint gd_notice_pkey PRIMARY KEY (id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_plan_joins_pkey' and conrelid = 'public.gd_plan_joins'::regclass) then
  alter table public.gd_plan_joins add constraint gd_plan_joins_pkey PRIMARY KEY (plan_id, user_id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_plans_pkey' and conrelid = 'public.gd_plans'::regclass) then
  alter table public.gd_plans add constraint gd_plans_pkey PRIMARY KEY (id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_post_clubs_pkey' and conrelid = 'public.gd_post_clubs'::regclass) then
  alter table public.gd_post_clubs add constraint gd_post_clubs_pkey PRIMARY KEY (post_id, club_id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_post_photos_pkey' and conrelid = 'public.gd_post_photos'::regclass) then
  alter table public.gd_post_photos add constraint gd_post_photos_pkey PRIMARY KEY (id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_posts_pkey' and conrelid = 'public.gd_posts'::regclass) then
  alter table public.gd_posts add constraint gd_posts_pkey PRIMARY KEY (id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_problems_pkey' and conrelid = 'public.gd_problems'::regclass) then
  alter table public.gd_problems add constraint gd_problems_pkey PRIMARY KEY (id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_profiles_pkey' and conrelid = 'public.gd_profiles'::regclass) then
  alter table public.gd_profiles add constraint gd_profiles_pkey PRIMARY KEY (user_id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_push_cfg_pkey' and conrelid = 'public.gd_push_cfg'::regclass) then
  alter table public.gd_push_cfg add constraint gd_push_cfg_pkey PRIMARY KEY (id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_push_out_pkey' and conrelid = 'public.gd_push_out'::regclass) then
  alter table public.gd_push_out add constraint gd_push_out_pkey PRIMARY KEY (id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_push_tokens_pkey' and conrelid = 'public.gd_push_tokens'::regclass) then
  alter table public.gd_push_tokens add constraint gd_push_tokens_pkey PRIMARY KEY (token); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_rate_pkey' and conrelid = 'public.gd_rate'::regclass) then
  alter table public.gd_rate add constraint gd_rate_pkey PRIMARY KEY (user_id, fn, hour); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_read_fixes_pkey' and conrelid = 'public.gd_read_fixes'::regclass) then
  alter table public.gd_read_fixes add constraint gd_read_fixes_pkey PRIMARY KEY (id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_reports_pkey' and conrelid = 'public.gd_reports'::regclass) then
  alter table public.gd_reports add constraint gd_reports_pkey PRIMARY KEY (id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_shared_days_pkey' and conrelid = 'public.gd_shared_days'::regclass) then
  alter table public.gd_shared_days add constraint gd_shared_days_pkey PRIMARY KEY (id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_user_data_pkey' and conrelid = 'public.gd_user_data'::regclass) then
  alter table public.gd_user_data add constraint gd_user_data_pkey PRIMARY KEY (user_id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_wk_apps_pkey' and conrelid = 'public.gd_wk_apps'::regclass) then
  alter table public.gd_wk_apps add constraint gd_wk_apps_pkey PRIMARY KEY (user_id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_wk_links_pkey' and conrelid = 'public.gd_wk_links'::regclass) then
  alter table public.gd_wk_links add constraint gd_wk_links_pkey PRIMARY KEY (platform); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_wk_nudges_pkey' and conrelid = 'public.gd_wk_nudges'::regclass) then
  alter table public.gd_wk_nudges add constraint gd_wk_nudges_pkey PRIMARY KEY (from_user, to_user); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_workins_pkey' and conrelid = 'public.gd_workins'::regclass) then
  alter table public.gd_workins add constraint gd_workins_pkey PRIMARY KEY (id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_workouts_pkey' and conrelid = 'public.gd_workouts'::regclass) then
  alter table public.gd_workouts add constraint gd_workouts_pkey PRIMARY KEY (user_id, id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_clubs_code_key' and conrelid = 'public.gd_clubs'::regclass) then
  alter table public.gd_clubs add constraint gd_clubs_code_key UNIQUE (code); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_day_inbox_share_id_to_user_key' and conrelid = 'public.gd_day_inbox'::regclass) then
  alter table public.gd_day_inbox add constraint gd_day_inbox_share_id_to_user_key UNIQUE (share_id, to_user); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_day_shares_code_key' and conrelid = 'public.gd_day_shares'::regclass) then
  alter table public.gd_day_shares add constraint gd_day_shares_code_key UNIQUE (code); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_posts_one' and conrelid = 'public.gd_posts'::regclass) then
  alter table public.gd_posts add constraint gd_posts_one UNIQUE (user_id, workout_id); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_problems_day_app_os_osv_page_kind_msg_place_key' and conrelid = 'public.gd_problems'::regclass) then
  alter table public.gd_problems add constraint gd_problems_day_app_os_osv_page_kind_msg_place_key UNIQUE (day, app, os, osv, page, kind, msg, place); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_read_fixes_kind_src_was_now_key' and conrelid = 'public.gd_read_fixes'::regclass) then
  alter table public.gd_read_fixes add constraint gd_read_fixes_kind_src_was_now_key UNIQUE (kind, src, was, now); end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_workins_one' and conrelid = 'public.gd_workins'::regclass) then
  alter table public.gd_workins add constraint gd_workins_one UNIQUE (from_user, workout, to_user); end if; end $$;
alter table public.gd_app drop constraint if exists gd_app_code_check;
alter table public.gd_app add constraint gd_app_code_check CHECK ((code > 0));
alter table public.gd_app drop constraint if exists gd_app_id_check;
alter table public.gd_app add constraint gd_app_id_check CHECK ((id = 1));
alter table public.gd_app drop constraint if exists gd_app_name_check;
alter table public.gd_app add constraint gd_app_name_check CHECK (((char_length(name) >= 1) AND (char_length(name) <= 20)));
alter table public.gd_app drop constraint if exists gd_app_notes_check;
alter table public.gd_app add constraint gd_app_notes_check CHECK ((char_length(notes) <= 400));
alter table public.gd_app drop constraint if exists gd_app_url_check;
alter table public.gd_app add constraint gd_app_url_check CHECK (((char_length(url) >= 9) AND (char_length(url) <= 500)));
alter table public.gd_barcodes drop constraint if exists gd_barcodes_brand_check;
alter table public.gd_barcodes add constraint gd_barcodes_brand_check CHECK ((char_length(brand) <= 60));
alter table public.gd_barcodes drop constraint if exists gd_barcodes_c_check;
alter table public.gd_barcodes add constraint gd_barcodes_c_check CHECK (((c >= (0)::numeric) AND (c <= (600)::numeric)));
alter table public.gd_barcodes drop constraint if exists gd_barcodes_code_check;
alter table public.gd_barcodes add constraint gd_barcodes_code_check CHECK ((code ~ '^[0-9]{8,14}$'::text));
alter table public.gd_barcodes drop constraint if exists gd_barcodes_f_check;
alter table public.gd_barcodes add constraint gd_barcodes_f_check CHECK (((f >= (0)::numeric) AND (f <= (300)::numeric)));
alter table public.gd_barcodes drop constraint if exists gd_barcodes_fib_check;
alter table public.gd_barcodes add constraint gd_barcodes_fib_check CHECK (((fib >= (0)::numeric) AND (fib <= (200)::numeric)));
alter table public.gd_barcodes drop constraint if exists gd_barcodes_g_check;
alter table public.gd_barcodes add constraint gd_barcodes_g_check CHECK (((g IS NULL) OR ((g > (0)::numeric) AND (g <= (3000)::numeric))));
alter table public.gd_barcodes drop constraint if exists gd_barcodes_kcal_check;
alter table public.gd_barcodes add constraint gd_barcodes_kcal_check CHECK (((kcal >= (0)::numeric) AND (kcal <= (3000)::numeric)));
alter table public.gd_barcodes drop constraint if exists gd_barcodes_name_check;
alter table public.gd_barcodes add constraint gd_barcodes_name_check CHECK (((char_length(name) >= 1) AND (char_length(name) <= 80)));
alter table public.gd_barcodes drop constraint if exists gd_barcodes_p_check;
alter table public.gd_barcodes add constraint gd_barcodes_p_check CHECK (((p >= (0)::numeric) AND (p <= (300)::numeric)));
alter table public.gd_barcodes drop constraint if exists gd_barcodes_per_check;
alter table public.gd_barcodes add constraint gd_barcodes_per_check CHECK (((char_length(per) >= 1) AND (char_length(per) <= 30)));
alter table public.gd_barcodes drop constraint if exists gd_barcodes_src_check;
alter table public.gd_barcodes add constraint gd_barcodes_src_check CHECK ((src = ANY (ARRAY['label'::text, 'typed'::text])));
alter table public.gd_bests drop constraint if exists gd_bests_ex_id_check;
alter table public.gd_bests add constraint gd_bests_ex_id_check CHECK (((char_length(ex_id) >= 1) AND (char_length(ex_id) <= 64)));
alter table public.gd_bests drop constraint if exists gd_bests_name_check;
alter table public.gd_bests add constraint gd_bests_name_check CHECK ((char_length(name) <= 60));
alter table public.gd_bests drop constraint if exists gd_bests_reps_check;
alter table public.gd_bests add constraint gd_bests_reps_check CHECK ((reps >= (0)::numeric));
alter table public.gd_bests drop constraint if exists gd_bests_w_check;
alter table public.gd_bests add constraint gd_bests_w_check CHECK ((w > (0)::numeric));
alter table public.gd_better_days drop constraint if exists gd_better_days_kind_check;
alter table public.gd_better_days add constraint gd_better_days_kind_check CHECK ((kind = ANY (ARRAY['problem'::text, 'fix'::text])));
alter table public.gd_bot_key drop constraint if exists gd_bot_key_id_check;
alter table public.gd_bot_key add constraint gd_bot_key_id_check CHECK ((id = 1));
alter table public.gd_cheers drop constraint if exists gd_cheers_kind_check;
alter table public.gd_cheers add constraint gd_cheers_kind_check CHECK ((kind = ANY (ARRAY['clap'::text, 'fire'::text, 'strong'::text, 'wow'::text, 'heart'::text])));
alter table public.gd_clubs drop constraint if exists gd_clubs_ch_metric_check;
alter table public.gd_clubs add constraint gd_clubs_ch_metric_check CHECK (((ch_metric IS NULL) OR (ch_metric = ANY (ARRAY['workouts'::text, 'minutes'::text]))));
alter table public.gd_clubs drop constraint if exists gd_clubs_ch_target_check;
alter table public.gd_clubs add constraint gd_clubs_ch_target_check CHECK (((ch_target IS NULL) OR ((ch_target >= 1) AND (ch_target <= 1000000))));
alter table public.gd_clubs drop constraint if exists gd_clubs_ch_title_check;
alter table public.gd_clubs add constraint gd_clubs_ch_title_check CHECK (((ch_title IS NULL) OR ((char_length(ch_title) >= 1) AND (char_length(ch_title) <= 60))));
alter table public.gd_clubs drop constraint if exists gd_clubs_descr_check;
alter table public.gd_clubs add constraint gd_clubs_descr_check CHECK (((descr IS NULL) OR (char_length(descr) <= 200)));
alter table public.gd_clubs drop constraint if exists gd_clubs_logo_check;
alter table public.gd_clubs add constraint gd_clubs_logo_check CHECK (((logo IS NULL) OR (char_length(logo) <= 40000)));
alter table public.gd_clubs drop constraint if exists gd_clubs_name_check;
alter table public.gd_clubs add constraint gd_clubs_name_check CHECK (((char_length(name) >= 1) AND (char_length(name) <= 40)));
alter table public.gd_comments drop constraint if exists gd_comments_body_check;
alter table public.gd_comments add constraint gd_comments_body_check CHECK (((char_length(body) >= 1) AND (char_length(body) <= 300)));
alter table public.gd_day_shares drop constraint if exists gd_day_shares_code_check;
alter table public.gd_day_shares add constraint gd_day_shares_code_check CHECK ((code ~ '^[A-Z2-9]{10}$'::text));
alter table public.gd_day_shares drop constraint if exists gd_day_shares_n_check;
alter table public.gd_day_shares add constraint gd_day_shares_n_check CHECK (((n >= 1) AND (n <= 30)));
alter table public.gd_feedback drop constraint if exists gd_feedback_app_check;
alter table public.gd_feedback add constraint gd_feedback_app_check CHECK ((char_length(app) <= 20));
alter table public.gd_feedback drop constraint if exists gd_feedback_face_check;
alter table public.gd_feedback add constraint gd_feedback_face_check CHECK (((face >= 1) AND (face <= 3)));
alter table public.gd_feedback drop constraint if exists gd_feedback_os_check;
alter table public.gd_feedback add constraint gd_feedback_os_check CHECK ((os = ANY (ARRAY['android'::text, 'iphone'::text, 'web'::text, ''::text])));
alter table public.gd_feedback drop constraint if exists gd_feedback_say_check;
alter table public.gd_feedback add constraint gd_feedback_say_check CHECK ((char_length(say) <= 300));
alter table public.gd_food_challenges drop constraint if exists gd_food_challenges_days_check;
alter table public.gd_food_challenges add constraint gd_food_challenges_days_check CHECK (((days >= 1) AND (days <= 60)));
alter table public.gd_food_challenges drop constraint if exists gd_food_challenges_rule_check;
alter table public.gd_food_challenges add constraint gd_food_challenges_rule_check CHECK ((rule = ANY (ARRAY['log'::text, 'protein'::text, 'healthy'::text, 'nored'::text, 'own'::text])));
alter table public.gd_food_challenges drop constraint if exists gd_food_challenges_title_check;
alter table public.gd_food_challenges add constraint gd_food_challenges_title_check CHECK (((char_length(title) >= 1) AND (char_length(title) <= 60)));
alter table public.gd_food_days drop constraint if exists gd_food_days_carbs_check;
alter table public.gd_food_days add constraint gd_food_days_carbs_check CHECK ((carbs >= (0)::numeric));
alter table public.gd_food_days drop constraint if exists gd_food_days_fat_check;
alter table public.gd_food_days add constraint gd_food_days_fat_check CHECK ((fat >= (0)::numeric));
alter table public.gd_food_days drop constraint if exists gd_food_days_fibre_check;
alter table public.gd_food_days add constraint gd_food_days_fibre_check CHECK ((fibre >= (0)::numeric));
alter table public.gd_food_days drop constraint if exists gd_food_days_ha_check;
alter table public.gd_food_days add constraint gd_food_days_ha_check CHECK ((ha >= 0));
alter table public.gd_food_days drop constraint if exists gd_food_days_hg_check;
alter table public.gd_food_days add constraint gd_food_days_hg_check CHECK ((hg >= 0));
alter table public.gd_food_days drop constraint if exists gd_food_days_hr_check;
alter table public.gd_food_days add constraint gd_food_days_hr_check CHECK ((hr >= 0));
alter table public.gd_food_days drop constraint if exists gd_food_days_kcal_check;
alter table public.gd_food_days add constraint gd_food_days_kcal_check CHECK (((kcal >= 0) AND (kcal <= 99999)));
alter table public.gd_food_days drop constraint if exists gd_food_days_n_check;
alter table public.gd_food_days add constraint gd_food_days_n_check CHECK ((n >= 0));
alter table public.gd_food_days drop constraint if exists gd_food_days_protein_check;
alter table public.gd_food_days add constraint gd_food_days_protein_check CHECK ((protein >= (0)::numeric));
alter table public.gd_meal_ate drop constraint if exists gd_meal_ate_what;
alter table public.gd_meal_ate add constraint gd_meal_ate_what CHECK (((post_id IS NOT NULL) OR ((day IS NOT NULL) AND (meal IS NOT NULL) AND ((char_length(meal) >= 1) AND (char_length(meal) <= 20)))));
alter table public.gd_meal_comments drop constraint if exists gd_meal_comments_body_check;
alter table public.gd_meal_comments add constraint gd_meal_comments_body_check CHECK (((char_length(body) >= 1) AND (char_length(body) <= 300)));
alter table public.gd_meal_posts drop constraint if exists gd_meal_posts_kcal_check;
alter table public.gd_meal_posts add constraint gd_meal_posts_kcal_check CHECK (((kcal >= 0) AND (kcal <= 99999)));
alter table public.gd_meal_posts drop constraint if exists gd_meal_posts_meal_check;
alter table public.gd_meal_posts add constraint gd_meal_posts_meal_check CHECK ((char_length(meal) <= 24));
alter table public.gd_meal_posts drop constraint if exists gd_meal_posts_note_check;
alter table public.gd_meal_posts add constraint gd_meal_posts_note_check CHECK ((char_length(note) <= 140));
alter table public.gd_meal_posts drop constraint if exists gd_meal_posts_photo_check;
alter table public.gd_meal_posts add constraint gd_meal_posts_photo_check CHECK (((photo IS NULL) OR (char_length(photo) <= 140000)));
alter table public.gd_meal_reacts drop constraint if exists gd_meal_reacts_kind_check;
alter table public.gd_meal_reacts add constraint gd_meal_reacts_kind_check CHECK ((kind = ANY (ARRAY['clap'::text, 'fire'::text, 'strong'::text, 'wow'::text, 'heart'::text])));
alter table public.gd_messages drop constraint if exists gd_messages_body_check;
alter table public.gd_messages add constraint gd_messages_body_check CHECK (((char_length(body) >= 1) AND (char_length(body) <= 500)));
alter table public.gd_notice drop constraint if exists gd_notice_body_check;
alter table public.gd_notice add constraint gd_notice_body_check CHECK ((char_length(body) <= 600));
alter table public.gd_notice drop constraint if exists gd_notice_id_check;
alter table public.gd_notice add constraint gd_notice_id_check CHECK ((id = 1));
alter table public.gd_notice drop constraint if exists gd_notice_level_check;
alter table public.gd_notice add constraint gd_notice_level_check CHECK ((level = ANY (ARRAY['info'::text, 'warn'::text, 'urgent'::text])));
alter table public.gd_notice drop constraint if exists gd_notice_title_check;
alter table public.gd_notice add constraint gd_notice_title_check CHECK ((char_length(title) <= 80));
alter table public.gd_notice drop constraint if exists gd_notice_url_check;
alter table public.gd_notice add constraint gd_notice_url_check CHECK (((url = ''::text) OR ((url ~* '^https://[^[:space:]]+$'::text) AND (char_length(url) <= 300))));
alter table public.gd_plans drop constraint if exists gd_plans_note_check;
alter table public.gd_plans add constraint gd_plans_note_check CHECK ((char_length(note) <= 120));
alter table public.gd_post_photos drop constraint if exists gd_post_photos_kind;
alter table public.gd_post_photos add constraint gd_post_photos_kind CHECK ((kind = ANY (ARRAY['jpeg'::text, 'png'::text, 'webp'::text])));
alter table public.gd_post_photos drop constraint if exists gd_post_photos_size;
alter table public.gd_post_photos add constraint gd_post_photos_size CHECK ((((w >= 40) AND (w <= 4000)) AND ((h >= 40) AND (h <= 4000)) AND ((octet_length(data) >= 100) AND (octet_length(data) <= 330000)) AND (char_length(tiny) <= 2400)));
alter table public.gd_posts drop constraint if exists gd_posts_words;
alter table public.gd_posts add constraint gd_posts_words CHECK ((char_length(words) <= 300));
alter table public.gd_problems drop constraint if exists gd_problems_msg_check;
alter table public.gd_problems add constraint gd_problems_msg_check CHECK ((char_length(msg) <= 160));
alter table public.gd_problems drop constraint if exists gd_problems_os_check;
alter table public.gd_problems add constraint gd_problems_os_check CHECK ((os = ANY (ARRAY['android'::text, 'iphone'::text, 'web'::text, ''::text])));
alter table public.gd_problems drop constraint if exists gd_problems_place_check;
alter table public.gd_problems add constraint gd_problems_place_check CHECK ((char_length(place) <= 60));
alter table public.gd_problems drop constraint if exists gd_problems_trace_check;
alter table public.gd_problems add constraint gd_problems_trace_check CHECK ((char_length(trace) <= 200));
alter table public.gd_profiles drop constraint if exists gd_profiles_avatar_check;
alter table public.gd_profiles add constraint gd_profiles_avatar_check CHECK (((avatar IS NULL) OR (char_length(avatar) <= 40000)));
alter table public.gd_profiles drop constraint if exists gd_profiles_food_share_check;
alter table public.gd_profiles add constraint gd_profiles_food_share_check CHECK ((food_share = ANY (ARRAY['none'::text, 'all'::text])));
alter table public.gd_profiles drop constraint if exists gd_profiles_live_day_check;
alter table public.gd_profiles add constraint gd_profiles_live_day_check CHECK (((live_day IS NULL) OR (char_length(live_day) <= 60)));
alter table public.gd_profiles drop constraint if exists gd_profiles_name_check;
alter table public.gd_profiles add constraint gd_profiles_name_check CHECK (((char_length(name) >= 1) AND (char_length(name) <= 40)));
alter table public.gd_profiles drop constraint if exists gd_profiles_share_check;
alter table public.gd_profiles add constraint gd_profiles_share_check CHECK ((share = ANY (ARRAY['summary'::text, 'all'::text, 'none'::text])));
alter table public.gd_push_cfg drop constraint if exists gd_push_cfg_id_check;
alter table public.gd_push_cfg add constraint gd_push_cfg_id_check CHECK ((id = 1));
alter table public.gd_push_out drop constraint if exists gd_push_out_body_check;
alter table public.gd_push_out add constraint gd_push_out_body_check CHECK ((char_length(body) <= 200));
alter table public.gd_push_out drop constraint if exists gd_push_out_go_check;
alter table public.gd_push_out add constraint gd_push_out_go_check CHECK ((char_length(go) <= 80));
alter table public.gd_push_out drop constraint if exists gd_push_out_kind_check;
alter table public.gd_push_out add constraint gd_push_out_kind_check CHECK ((kind = ANY (ARRAY['workin'::text, 'comment'::text, 'chat'::text, 'plan'::text, 'days'::text])));
alter table public.gd_push_out drop constraint if exists gd_push_out_title_check;
alter table public.gd_push_out add constraint gd_push_out_title_check CHECK ((char_length(title) <= 120));
alter table public.gd_push_tokens drop constraint if exists gd_push_tokens_kind_check;
alter table public.gd_push_tokens add constraint gd_push_tokens_kind_check CHECK ((kind = ANY (ARRAY['android'::text, 'ios'::text])));
alter table public.gd_push_tokens drop constraint if exists gd_push_tokens_token_check;
alter table public.gd_push_tokens add constraint gd_push_tokens_token_check CHECK (((char_length(token) >= 20) AND (char_length(token) <= 600)));
alter table public.gd_push_tokens drop constraint if exists gd_push_tokens_tz_check;
alter table public.gd_push_tokens add constraint gd_push_tokens_tz_check CHECK (((tz >= '-840'::integer) AND (tz <= 840)));
alter table public.gd_read_fixes drop constraint if exists gd_read_fixes_kind_check;
alter table public.gd_read_fixes add constraint gd_read_fixes_kind_check CHECK ((kind = ANY (ARRAY['name'::text, 'amount'::text, 'added'::text, 'gone'::text])));
alter table public.gd_read_fixes drop constraint if exists gd_read_fixes_now_check;
alter table public.gd_read_fixes add constraint gd_read_fixes_now_check CHECK ((char_length(now) <= 60));
alter table public.gd_read_fixes drop constraint if exists gd_read_fixes_src_check;
alter table public.gd_read_fixes add constraint gd_read_fixes_src_check CHECK ((src = ANY (ARRAY['photo'::text, 'typed'::text])));
alter table public.gd_read_fixes drop constraint if exists gd_read_fixes_was_check;
alter table public.gd_read_fixes add constraint gd_read_fixes_was_check CHECK ((char_length(was) <= 60));
alter table public.gd_reports drop constraint if exists gd_reports_body_check;
alter table public.gd_reports add constraint gd_reports_body_check CHECK (((body IS NULL) OR (char_length(body) <= 600)));
alter table public.gd_reports drop constraint if exists gd_reports_kind_check;
alter table public.gd_reports add constraint gd_reports_kind_check CHECK ((kind = ANY (ARRAY['message'::text, 'comment'::text, 'user'::text, 'club'::text, 'ai'::text, 'meal'::text, 'post'::text])));
alter table public.gd_reports drop constraint if exists gd_reports_note_check;
alter table public.gd_reports add constraint gd_reports_note_check CHECK (((note IS NULL) OR (char_length(note) <= 500)));
alter table public.gd_reports drop constraint if exists gd_reports_reason_check;
alter table public.gd_reports add constraint gd_reports_reason_check CHECK (((char_length(reason) >= 1) AND (char_length(reason) <= 40)));
alter table public.gd_shared_days drop constraint if exists gd_shared_days_name_check;
alter table public.gd_shared_days add constraint gd_shared_days_name_check CHECK (((char_length(name) >= 1) AND (char_length(name) <= 40)));
alter table public.gd_wk_links drop constraint if exists gd_wk_links_platform;
alter table public.gd_wk_links add constraint gd_wk_links_platform CHECK ((platform = ANY (ARRAY['android'::text, 'ios'::text])));
alter table public.gd_wk_links drop constraint if exists gd_wk_links_url;
alter table public.gd_wk_links add constraint gd_wk_links_url CHECK (((url ~* '^https://[^[:space:]]+$'::text) AND (char_length(url) <= 300)));
alter table public.gd_wk_nudges drop constraint if exists gd_wk_nudges_two;
alter table public.gd_wk_nudges add constraint gd_wk_nudges_two CHECK ((from_user <> to_user));
alter table public.gd_workins drop constraint if exists gd_workins_to_workout;
alter table public.gd_workins add constraint gd_workins_to_workout CHECK (((to_workout IS NULL) OR ((char_length(to_workout) >= 1) AND (char_length(to_workout) <= 80))));
alter table public.gd_workins drop constraint if exists gd_workins_two;
alter table public.gd_workins add constraint gd_workins_two CHECK ((from_user <> to_user));
alter table public.gd_workins drop constraint if exists gd_workins_workout;
alter table public.gd_workins add constraint gd_workins_workout CHECK (((char_length(workout) >= 1) AND (char_length(workout) <= 80)));
alter table public.gd_workouts drop constraint if exists gd_workouts_day_name_check;
alter table public.gd_workouts add constraint gd_workouts_day_name_check CHECK ((char_length(day_name) <= 60));
alter table public.gd_workouts drop constraint if exists gd_workouts_ex_count_check;
alter table public.gd_workouts add constraint gd_workouts_ex_count_check CHECK ((ex_count >= 0));
alter table public.gd_workouts drop constraint if exists gd_workouts_gym_ms_check;
alter table public.gd_workouts add constraint gd_workouts_gym_ms_check CHECK ((gym_ms >= 0));
alter table public.gd_workouts drop constraint if exists gd_workouts_id_check;
alter table public.gd_workouts add constraint gd_workouts_id_check CHECK (((char_length(id) >= 1) AND (char_length(id) <= 64)));
alter table public.gd_workouts drop constraint if exists gd_workouts_lifted_check;
alter table public.gd_workouts add constraint gd_workouts_lifted_check CHECK (((lifted IS NULL) OR (lifted >= (0)::numeric)));
alter table public.gd_workouts drop constraint if exists gd_workouts_prs_check;
alter table public.gd_workouts add constraint gd_workouts_prs_check CHECK ((prs >= 0));
alter table public.gd_workouts drop constraint if exists gd_workouts_set_count_check;
alter table public.gd_workouts add constraint gd_workouts_set_count_check CHECK ((set_count >= 0));
alter table public.gd_workouts drop constraint if exists gd_workouts_volume_check;
alter table public.gd_workouts add constraint gd_workouts_volume_check CHECK ((volume >= (0)::numeric));
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_admins_user_id_fkey' and conrelid = 'public.gd_admins'::regclass) then
  alter table public.gd_admins add constraint gd_admins_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_ai_free_user_id_fkey' and conrelid = 'public.gd_ai_free'::regclass) then
  alter table public.gd_ai_free add constraint gd_ai_free_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_ai_use_user_id_fkey' and conrelid = 'public.gd_ai_use'::regclass) then
  alter table public.gd_ai_use add constraint gd_ai_use_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_ask_looks_user_id_fkey' and conrelid = 'public.gd_ask_looks'::regclass) then
  alter table public.gd_ask_looks add constraint gd_ask_looks_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_ask_more_user_id_fkey' and conrelid = 'public.gd_ask_more'::regclass) then
  alter table public.gd_ask_more add constraint gd_ask_more_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_ask_use_user_id_fkey' and conrelid = 'public.gd_ask_use'::regclass) then
  alter table public.gd_ask_use add constraint gd_ask_use_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_barcode_reports_code_fkey' and conrelid = 'public.gd_barcode_reports'::regclass) then
  alter table public.gd_barcode_reports add constraint gd_barcode_reports_code_fkey FOREIGN KEY (code) REFERENCES gd_barcodes(code) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_barcode_reports_user_id_fkey' and conrelid = 'public.gd_barcode_reports'::regclass) then
  alter table public.gd_barcode_reports add constraint gd_barcode_reports_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_barcodes_added_by_fkey' and conrelid = 'public.gd_barcodes'::regclass) then
  alter table public.gd_barcodes add constraint gd_barcodes_added_by_fkey FOREIGN KEY (added_by) REFERENCES auth.users(id) ON DELETE SET NULL; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_bests_user_id_fkey' and conrelid = 'public.gd_bests'::regclass) then
  alter table public.gd_bests add constraint gd_bests_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_better_days_user_id_fkey' and conrelid = 'public.gd_better_days'::regclass) then
  alter table public.gd_better_days add constraint gd_better_days_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_blocks_blocked_fkey' and conrelid = 'public.gd_blocks'::regclass) then
  alter table public.gd_blocks add constraint gd_blocks_blocked_fkey FOREIGN KEY (blocked) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_blocks_user_id_fkey' and conrelid = 'public.gd_blocks'::regclass) then
  alter table public.gd_blocks add constraint gd_blocks_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_cheers_owner_id_workout_id_fkey' and conrelid = 'public.gd_cheers'::regclass) then
  alter table public.gd_cheers add constraint gd_cheers_owner_id_workout_id_fkey FOREIGN KEY (owner_id, workout_id) REFERENCES gd_workouts(user_id, id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_cheers_user_id_fkey' and conrelid = 'public.gd_cheers'::regclass) then
  alter table public.gd_cheers add constraint gd_cheers_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_club_bans_by_user_fkey' and conrelid = 'public.gd_club_bans'::regclass) then
  alter table public.gd_club_bans add constraint gd_club_bans_by_user_fkey FOREIGN KEY (by_user) REFERENCES auth.users(id) ON DELETE SET NULL; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_club_bans_club_id_fkey' and conrelid = 'public.gd_club_bans'::regclass) then
  alter table public.gd_club_bans add constraint gd_club_bans_club_id_fkey FOREIGN KEY (club_id) REFERENCES gd_clubs(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_club_bans_user_id_fkey' and conrelid = 'public.gd_club_bans'::regclass) then
  alter table public.gd_club_bans add constraint gd_club_bans_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_club_members_club_id_fkey' and conrelid = 'public.gd_club_members'::regclass) then
  alter table public.gd_club_members add constraint gd_club_members_club_id_fkey FOREIGN KEY (club_id) REFERENCES gd_clubs(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_club_members_user_id_fkey' and conrelid = 'public.gd_club_members'::regclass) then
  alter table public.gd_club_members add constraint gd_club_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_clubs_owner_fkey' and conrelid = 'public.gd_clubs'::regclass) then
  alter table public.gd_clubs add constraint gd_clubs_owner_fkey FOREIGN KEY (owner) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_comments_owner_id_workout_id_fkey' and conrelid = 'public.gd_comments'::regclass) then
  alter table public.gd_comments add constraint gd_comments_owner_id_workout_id_fkey FOREIGN KEY (owner_id, workout_id) REFERENCES gd_workouts(user_id, id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_comments_user_id_fkey' and conrelid = 'public.gd_comments'::regclass) then
  alter table public.gd_comments add constraint gd_comments_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_day_inbox_from_user_fkey' and conrelid = 'public.gd_day_inbox'::regclass) then
  alter table public.gd_day_inbox add constraint gd_day_inbox_from_user_fkey FOREIGN KEY (from_user) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_day_inbox_share_id_fkey' and conrelid = 'public.gd_day_inbox'::regclass) then
  alter table public.gd_day_inbox add constraint gd_day_inbox_share_id_fkey FOREIGN KEY (share_id) REFERENCES gd_day_shares(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_day_inbox_to_user_fkey' and conrelid = 'public.gd_day_inbox'::regclass) then
  alter table public.gd_day_inbox add constraint gd_day_inbox_to_user_fkey FOREIGN KEY (to_user) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_day_shares_user_id_fkey' and conrelid = 'public.gd_day_shares'::regclass) then
  alter table public.gd_day_shares add constraint gd_day_shares_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_feedback_user_id_fkey' and conrelid = 'public.gd_feedback'::regclass) then
  alter table public.gd_feedback add constraint gd_feedback_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_food_challenges_club_id_fkey' and conrelid = 'public.gd_food_challenges'::regclass) then
  alter table public.gd_food_challenges add constraint gd_food_challenges_club_id_fkey FOREIGN KEY (club_id) REFERENCES gd_clubs(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_food_challenges_user_id_fkey' and conrelid = 'public.gd_food_challenges'::regclass) then
  alter table public.gd_food_challenges add constraint gd_food_challenges_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_food_days_user_id_fkey' and conrelid = 'public.gd_food_days'::regclass) then
  alter table public.gd_food_days add constraint gd_food_days_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_food_ticks_challenge_id_fkey' and conrelid = 'public.gd_food_ticks'::regclass) then
  alter table public.gd_food_ticks add constraint gd_food_ticks_challenge_id_fkey FOREIGN KEY (challenge_id) REFERENCES gd_food_challenges(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_food_ticks_user_id_fkey' and conrelid = 'public.gd_food_ticks'::regclass) then
  alter table public.gd_food_ticks add constraint gd_food_ticks_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_join_tries_user_id_fkey' and conrelid = 'public.gd_join_tries'::regclass) then
  alter table public.gd_join_tries add constraint gd_join_tries_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_lookup_use_user_id_fkey' and conrelid = 'public.gd_lookup_use'::regclass) then
  alter table public.gd_lookup_use add constraint gd_lookup_use_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_meal_ate_owner_id_fkey' and conrelid = 'public.gd_meal_ate'::regclass) then
  alter table public.gd_meal_ate add constraint gd_meal_ate_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_meal_ate_post_id_fkey' and conrelid = 'public.gd_meal_ate'::regclass) then
  alter table public.gd_meal_ate add constraint gd_meal_ate_post_id_fkey FOREIGN KEY (post_id) REFERENCES gd_meal_posts(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_meal_ate_user_id_fkey' and conrelid = 'public.gd_meal_ate'::regclass) then
  alter table public.gd_meal_ate add constraint gd_meal_ate_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_meal_comments_post_id_fkey' and conrelid = 'public.gd_meal_comments'::regclass) then
  alter table public.gd_meal_comments add constraint gd_meal_comments_post_id_fkey FOREIGN KEY (post_id) REFERENCES gd_meal_posts(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_meal_comments_user_id_fkey' and conrelid = 'public.gd_meal_comments'::regclass) then
  alter table public.gd_meal_comments add constraint gd_meal_comments_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_meal_posts_user_id_fkey' and conrelid = 'public.gd_meal_posts'::regclass) then
  alter table public.gd_meal_posts add constraint gd_meal_posts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_meal_reacts_post_id_fkey' and conrelid = 'public.gd_meal_reacts'::regclass) then
  alter table public.gd_meal_reacts add constraint gd_meal_reacts_post_id_fkey FOREIGN KEY (post_id) REFERENCES gd_meal_posts(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_meal_reacts_user_id_fkey' and conrelid = 'public.gd_meal_reacts'::regclass) then
  alter table public.gd_meal_reacts add constraint gd_meal_reacts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_messages_club_id_fkey' and conrelid = 'public.gd_messages'::regclass) then
  alter table public.gd_messages add constraint gd_messages_club_id_fkey FOREIGN KEY (club_id) REFERENCES gd_clubs(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_messages_user_id_fkey' and conrelid = 'public.gd_messages'::regclass) then
  alter table public.gd_messages add constraint gd_messages_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_plan_joins_plan_id_fkey' and conrelid = 'public.gd_plan_joins'::regclass) then
  alter table public.gd_plan_joins add constraint gd_plan_joins_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES gd_plans(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_plan_joins_user_id_fkey' and conrelid = 'public.gd_plan_joins'::regclass) then
  alter table public.gd_plan_joins add constraint gd_plan_joins_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_plans_club_id_fkey' and conrelid = 'public.gd_plans'::regclass) then
  alter table public.gd_plans add constraint gd_plans_club_id_fkey FOREIGN KEY (club_id) REFERENCES gd_clubs(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_plans_user_id_fkey' and conrelid = 'public.gd_plans'::regclass) then
  alter table public.gd_plans add constraint gd_plans_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_post_clubs_club_id_fkey' and conrelid = 'public.gd_post_clubs'::regclass) then
  alter table public.gd_post_clubs add constraint gd_post_clubs_club_id_fkey FOREIGN KEY (club_id) REFERENCES gd_clubs(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_post_clubs_post_id_fkey' and conrelid = 'public.gd_post_clubs'::regclass) then
  alter table public.gd_post_clubs add constraint gd_post_clubs_post_id_fkey FOREIGN KEY (post_id) REFERENCES gd_posts(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_post_photos_post_id_fkey' and conrelid = 'public.gd_post_photos'::regclass) then
  alter table public.gd_post_photos add constraint gd_post_photos_post_id_fkey FOREIGN KEY (post_id) REFERENCES gd_posts(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_post_photos_user_id_fkey' and conrelid = 'public.gd_post_photos'::regclass) then
  alter table public.gd_post_photos add constraint gd_post_photos_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_posts_user_id_fkey' and conrelid = 'public.gd_posts'::regclass) then
  alter table public.gd_posts add constraint gd_posts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_posts_workout' and conrelid = 'public.gd_posts'::regclass) then
  alter table public.gd_posts add constraint gd_posts_workout FOREIGN KEY (user_id, workout_id) REFERENCES gd_workouts(user_id, id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_profiles_user_id_fkey' and conrelid = 'public.gd_profiles'::regclass) then
  alter table public.gd_profiles add constraint gd_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_push_out_club_id_fkey' and conrelid = 'public.gd_push_out'::regclass) then
  alter table public.gd_push_out add constraint gd_push_out_club_id_fkey FOREIGN KEY (club_id) REFERENCES gd_clubs(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_push_out_from_user_fkey' and conrelid = 'public.gd_push_out'::regclass) then
  alter table public.gd_push_out add constraint gd_push_out_from_user_fkey FOREIGN KEY (from_user) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_push_out_user_id_fkey' and conrelid = 'public.gd_push_out'::regclass) then
  alter table public.gd_push_out add constraint gd_push_out_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_push_tokens_user_id_fkey' and conrelid = 'public.gd_push_tokens'::regclass) then
  alter table public.gd_push_tokens add constraint gd_push_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_rate_user_id_fkey' and conrelid = 'public.gd_rate'::regclass) then
  alter table public.gd_rate add constraint gd_rate_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_reports_club_id_fkey' and conrelid = 'public.gd_reports'::regclass) then
  alter table public.gd_reports add constraint gd_reports_club_id_fkey FOREIGN KEY (club_id) REFERENCES gd_clubs(id) ON DELETE SET NULL; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_reports_done_by_fkey' and conrelid = 'public.gd_reports'::regclass) then
  alter table public.gd_reports add constraint gd_reports_done_by_fkey FOREIGN KEY (done_by) REFERENCES auth.users(id) ON DELETE SET NULL; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_reports_reporter_fkey' and conrelid = 'public.gd_reports'::regclass) then
  alter table public.gd_reports add constraint gd_reports_reporter_fkey FOREIGN KEY (reporter) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_reports_target_user_fkey' and conrelid = 'public.gd_reports'::regclass) then
  alter table public.gd_reports add constraint gd_reports_target_user_fkey FOREIGN KEY (target_user) REFERENCES auth.users(id) ON DELETE SET NULL; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_shared_days_club_id_fkey' and conrelid = 'public.gd_shared_days'::regclass) then
  alter table public.gd_shared_days add constraint gd_shared_days_club_id_fkey FOREIGN KEY (club_id) REFERENCES gd_clubs(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_shared_days_user_id_fkey' and conrelid = 'public.gd_shared_days'::regclass) then
  alter table public.gd_shared_days add constraint gd_shared_days_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_user_data_user_id_fkey' and conrelid = 'public.gd_user_data'::regclass) then
  alter table public.gd_user_data add constraint gd_user_data_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_wk_apps_user_id_fkey' and conrelid = 'public.gd_wk_apps'::regclass) then
  alter table public.gd_wk_apps add constraint gd_wk_apps_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_wk_nudges_from_user_fkey' and conrelid = 'public.gd_wk_nudges'::regclass) then
  alter table public.gd_wk_nudges add constraint gd_wk_nudges_from_user_fkey FOREIGN KEY (from_user) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_wk_nudges_to_user_fkey' and conrelid = 'public.gd_wk_nudges'::regclass) then
  alter table public.gd_wk_nudges add constraint gd_wk_nudges_to_user_fkey FOREIGN KEY (to_user) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_workins_from_user_fkey' and conrelid = 'public.gd_workins'::regclass) then
  alter table public.gd_workins add constraint gd_workins_from_user_fkey FOREIGN KEY (from_user) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_workins_to_user_fkey' and conrelid = 'public.gd_workins'::regclass) then
  alter table public.gd_workins add constraint gd_workins_to_user_fkey FOREIGN KEY (to_user) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'gd_workouts_user_id_fkey' and conrelid = 'public.gd_workouts'::regclass) then
  alter table public.gd_workouts add constraint gd_workouts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE; end if; end $$;

-- ======== indexes
create index if not exists gd_barcodes_by ON public.gd_barcodes USING btree (added_by, created_at DESC);
create index if not exists gd_club_members_user ON public.gd_club_members USING btree (user_id);
create index if not exists gd_comments_user ON public.gd_comments USING btree (user_id, created_at);
create index if not exists gd_comments_workout ON public.gd_comments USING btree (owner_id, workout_id, created_at);
create index if not exists gd_day_inbox_to ON public.gd_day_inbox USING btree (to_user, created_at DESC);
create index if not exists gd_day_shares_ends ON public.gd_day_shares USING btree (expires_at);
create index if not exists gd_day_shares_user ON public.gd_day_shares USING btree (user_id, created_at DESC);
create index if not exists gd_feedback_user_idx ON public.gd_feedback USING btree (user_id, created_at);
create index if not exists gd_food_challenges_club ON public.gd_food_challenges USING btree (club_id, start_day DESC);
create index if not exists gd_food_days_day ON public.gd_food_days USING btree (day, user_id);
create index if not exists gd_join_tries_user ON public.gd_join_tries USING btree (user_id, at);
create unique index if not exists gd_meal_ate_day ON public.gd_meal_ate USING btree (owner_id, day, meal, user_id) WHERE (post_id IS NULL);
create unique index if not exists gd_meal_ate_post ON public.gd_meal_ate USING btree (post_id, user_id) WHERE (post_id IS NOT NULL);
create index if not exists gd_meal_comments_post ON public.gd_meal_comments USING btree (post_id, created_at);
create index if not exists gd_meal_comments_user ON public.gd_meal_comments USING btree (user_id, created_at);
create index if not exists gd_meal_posts_user ON public.gd_meal_posts USING btree (user_id, created_at DESC);
create index if not exists gd_messages_club ON public.gd_messages USING btree (club_id, created_at DESC);
create index if not exists gd_messages_user ON public.gd_messages USING btree (user_id, created_at);
create index if not exists gd_plans_club ON public.gd_plans USING btree (club_id, at);
create index if not exists gd_post_clubs_club ON public.gd_post_clubs USING btree (club_id);
create index if not exists gd_post_photos_loose ON public.gd_post_photos USING btree (created_at) WHERE (post_id IS NULL);
create index if not exists gd_post_photos_post ON public.gd_post_photos USING btree (post_id, n);
create index if not exists gd_post_photos_user ON public.gd_post_photos USING btree (user_id, created_at DESC);
create index if not exists gd_posts_time ON public.gd_posts USING btree (user_id, created_at DESC);
create index if not exists gd_push_out_due ON public.gd_push_out USING btree (due) WHERE (sent_at IS NULL);
create index if not exists gd_push_out_user ON public.gd_push_out USING btree (user_id, kind, club_id, sent_at);
create index if not exists gd_push_tokens_user ON public.gd_push_tokens USING btree (user_id);
create index if not exists gd_reports_by ON public.gd_reports USING btree (reporter, created_at);
create index if not exists gd_reports_item_open ON public.gd_reports USING btree (item_id) WHERE ((done_at IS NULL) AND (item_id IS NOT NULL));
create index if not exists gd_reports_open ON public.gd_reports USING btree (created_at DESC) WHERE (done_at IS NULL);
create index if not exists gd_shared_days_club ON public.gd_shared_days USING btree (club_id, created_at DESC);
create index if not exists gd_wk_nudges_to ON public.gd_wk_nudges USING btree (to_user, at DESC);
create index if not exists gd_workins_from ON public.gd_workins USING btree (from_user, asked_at DESC);
create index if not exists gd_workins_to ON public.gd_workins USING btree (to_user, asked_at DESC);
create index if not exists gd_workouts_time ON public.gd_workouts USING btree (user_id, started_at DESC);

-- ======== triggers
drop trigger if exists gd_post_clubs_gone on public.gd_post_clubs;
CREATE TRIGGER gd_post_clubs_gone AFTER DELETE ON public.gd_post_clubs FOR EACH ROW EXECUTE FUNCTION gdx_post_clubless();
drop trigger if exists gdt_push_comments on public.gd_comments;
CREATE TRIGGER gdt_push_comments AFTER INSERT ON public.gd_comments FOR EACH ROW EXECUTE FUNCTION gdt_push();
drop trigger if exists gdt_push_days on public.gd_day_inbox;
CREATE TRIGGER gdt_push_days AFTER INSERT ON public.gd_day_inbox FOR EACH ROW EXECUTE FUNCTION gdt_push();
drop trigger if exists gdt_push_messages on public.gd_messages;
CREATE TRIGGER gdt_push_messages AFTER INSERT ON public.gd_messages FOR EACH ROW EXECUTE FUNCTION gdt_push();
drop trigger if exists gdt_push_plans on public.gd_plans;
CREATE TRIGGER gdt_push_plans AFTER INSERT ON public.gd_plans FOR EACH ROW EXECUTE FUNCTION gdt_push();
drop trigger if exists gdt_push_workins on public.gd_workins;
CREATE TRIGGER gdt_push_workins AFTER INSERT OR UPDATE OF yes, asked_at ON public.gd_workins FOR EACH ROW EXECUTE FUNCTION gdt_push();

-- ======== nobody reads a table directly
alter table public.gd_admins enable row level security;
revoke all on table public.gd_admins from public, anon, authenticated;
alter table public.gd_ai_free enable row level security;
revoke all on table public.gd_ai_free from public, anon, authenticated;
alter table public.gd_ai_total enable row level security;
revoke all on table public.gd_ai_total from public, anon, authenticated;
alter table public.gd_ai_use enable row level security;
revoke all on table public.gd_ai_use from public, anon, authenticated;
alter table public.gd_app enable row level security;
revoke all on table public.gd_app from public, anon, authenticated;
alter table public.gd_ask_looks enable row level security;
revoke all on table public.gd_ask_looks from public, anon, authenticated;
alter table public.gd_ask_more enable row level security;
revoke all on table public.gd_ask_more from public, anon, authenticated;
alter table public.gd_ask_use enable row level security;
revoke all on table public.gd_ask_use from public, anon, authenticated;
alter table public.gd_barcode_reports enable row level security;
revoke all on table public.gd_barcode_reports from public, anon, authenticated;
alter table public.gd_barcodes enable row level security;
revoke all on table public.gd_barcodes from public, anon, authenticated;
alter table public.gd_bests enable row level security;
revoke all on table public.gd_bests from public, anon, authenticated;
alter table public.gd_better_days enable row level security;
revoke all on table public.gd_better_days from public, anon, authenticated;
alter table public.gd_blocks enable row level security;
revoke all on table public.gd_blocks from public, anon, authenticated;
alter table public.gd_bot_key enable row level security;
revoke all on table public.gd_bot_key from public, anon, authenticated;
alter table public.gd_cheers enable row level security;
revoke all on table public.gd_cheers from public, anon, authenticated;
alter table public.gd_club_bans enable row level security;
revoke all on table public.gd_club_bans from public, anon, authenticated;
alter table public.gd_club_members enable row level security;
revoke all on table public.gd_club_members from public, anon, authenticated;
alter table public.gd_clubs enable row level security;
revoke all on table public.gd_clubs from public, anon, authenticated;
alter table public.gd_comments enable row level security;
revoke all on table public.gd_comments from public, anon, authenticated;
alter table public.gd_day_inbox enable row level security;
revoke all on table public.gd_day_inbox from public, anon, authenticated;
alter table public.gd_day_shares enable row level security;
revoke all on table public.gd_day_shares from public, anon, authenticated;
alter table public.gd_feedback enable row level security;
revoke all on table public.gd_feedback from public, anon, authenticated;
alter table public.gd_food_challenges enable row level security;
revoke all on table public.gd_food_challenges from public, anon, authenticated;
alter table public.gd_food_days enable row level security;
revoke all on table public.gd_food_days from public, anon, authenticated;
alter table public.gd_food_ticks enable row level security;
revoke all on table public.gd_food_ticks from public, anon, authenticated;
alter table public.gd_join_tries enable row level security;
revoke all on table public.gd_join_tries from public, anon, authenticated;
alter table public.gd_lookup_use enable row level security;
revoke all on table public.gd_lookup_use from public, anon, authenticated;
alter table public.gd_meal_ate enable row level security;
revoke all on table public.gd_meal_ate from public, anon, authenticated;
alter table public.gd_meal_comments enable row level security;
revoke all on table public.gd_meal_comments from public, anon, authenticated;
alter table public.gd_meal_posts enable row level security;
revoke all on table public.gd_meal_posts from public, anon, authenticated;
alter table public.gd_meal_reacts enable row level security;
revoke all on table public.gd_meal_reacts from public, anon, authenticated;
alter table public.gd_messages enable row level security;
revoke all on table public.gd_messages from public, anon, authenticated;
alter table public.gd_notice enable row level security;
revoke all on table public.gd_notice from public, anon, authenticated;
alter table public.gd_plan_joins enable row level security;
revoke all on table public.gd_plan_joins from public, anon, authenticated;
alter table public.gd_plans enable row level security;
revoke all on table public.gd_plans from public, anon, authenticated;
alter table public.gd_post_clubs enable row level security;
revoke all on table public.gd_post_clubs from public, anon, authenticated;
alter table public.gd_post_photos enable row level security;
revoke all on table public.gd_post_photos from public, anon, authenticated;
alter table public.gd_posts enable row level security;
revoke all on table public.gd_posts from public, anon, authenticated;
alter table public.gd_problems enable row level security;
revoke all on table public.gd_problems from public, anon, authenticated;
alter table public.gd_profiles enable row level security;
revoke all on table public.gd_profiles from public, anon, authenticated;
alter table public.gd_push_cfg enable row level security;
revoke all on table public.gd_push_cfg from public, anon, authenticated;
alter table public.gd_push_out enable row level security;
revoke all on table public.gd_push_out from public, anon, authenticated;
alter table public.gd_push_tokens enable row level security;
revoke all on table public.gd_push_tokens from public, anon, authenticated;
alter table public.gd_rate enable row level security;
revoke all on table public.gd_rate from public, anon, authenticated;
alter table public.gd_read_fixes enable row level security;
revoke all on table public.gd_read_fixes from public, anon, authenticated;
alter table public.gd_reports enable row level security;
revoke all on table public.gd_reports from public, anon, authenticated;
alter table public.gd_shared_days enable row level security;
revoke all on table public.gd_shared_days from public, anon, authenticated;
alter table public.gd_user_data enable row level security;
revoke all on table public.gd_user_data from public, anon, authenticated;
alter table public.gd_wk_apps enable row level security;
revoke all on table public.gd_wk_apps from public, anon, authenticated;
alter table public.gd_wk_links enable row level security;
revoke all on table public.gd_wk_links from public, anon, authenticated;
alter table public.gd_wk_nudges enable row level security;
revoke all on table public.gd_wk_nudges from public, anon, authenticated;
alter table public.gd_workins enable row level security;
revoke all on table public.gd_workins from public, anon, authenticated;
alter table public.gd_workouts enable row level security;
revoke all on table public.gd_workouts from public, anon, authenticated;

-- ======== who may call each function
revoke all on function public.gd_ai_free_me() from public, anon, authenticated;
grant execute on function public.gd_ai_free_me() to authenticated;
revoke all on function public.gd_ai_use() from public, anon, authenticated;
revoke all on function public.gd_ai_use(integer) from public, anon, authenticated;
revoke all on function public.gd_ask_more() from public, anon, authenticated;
revoke all on function public.gd_ask_use() from public, anon, authenticated;
revoke all on function public.gd_barcode_get(text[]) from public, anon, authenticated;
grant execute on function public.gd_barcode_get(text[]) to anon;
grant execute on function public.gd_barcode_get(text[]) to authenticated;
revoke all on function public.gd_barcode_put(jsonb) from public, anon, authenticated;
grant execute on function public.gd_barcode_put(jsonb) to authenticated;
revoke all on function public.gd_barcode_report(text) from public, anon, authenticated;
grant execute on function public.gd_barcode_report(text) to authenticated;
revoke all on function public.gd_barcode_takedown(text) from public, anon, authenticated;
grant execute on function public.gd_barcode_takedown(text) to authenticated;
revoke all on function public.gd_block(uuid,boolean) from public, anon, authenticated;
grant execute on function public.gd_block(uuid,boolean) to authenticated;
revoke all on function public.gd_blocks() from public, anon, authenticated;
grant execute on function public.gd_blocks() to authenticated;
revoke all on function public.gd_bot() from public, anon, authenticated;
grant execute on function public.gd_bot() to anon;
grant execute on function public.gd_bot() to authenticated;
revoke all on function public.gd_bot_set(text) from public, anon, authenticated;
grant execute on function public.gd_bot_set(text) to authenticated;
revoke all on function public.gd_chat(uuid,timestamp with time zone) from public, anon, authenticated;
grant execute on function public.gd_chat(uuid,timestamp with time zone) to authenticated;
revoke all on function public.gd_chat_delete(uuid) from public, anon, authenticated;
grant execute on function public.gd_chat_delete(uuid) to authenticated;
revoke all on function public.gd_chat_send(uuid,text) from public, anon, authenticated;
grant execute on function public.gd_chat_send(uuid,text) to authenticated;
revoke all on function public.gd_cheer(uuid,text,boolean) from public, anon, authenticated;
grant execute on function public.gd_cheer(uuid,text,boolean) to authenticated;
revoke all on function public.gd_club(uuid,timestamp with time zone,timestamp with time zone) from public, anon, authenticated;
grant execute on function public.gd_club(uuid,timestamp with time zone,timestamp with time zone) to authenticated;
revoke all on function public.gd_club_banned(uuid) from public, anon, authenticated;
grant execute on function public.gd_club_banned(uuid) to authenticated;
revoke all on function public.gd_club_food(uuid,date,date,date) from public, anon, authenticated;
grant execute on function public.gd_club_food(uuid,date,date,date) to authenticated;
revoke all on function public.gd_club_lifted(uuid,timestamp with time zone,timestamp with time zone) from public, anon, authenticated;
grant execute on function public.gd_club_lifted(uuid,timestamp with time zone,timestamp with time zone) to authenticated;
revoke all on function public.gd_club_new_code(uuid) from public, anon, authenticated;
grant execute on function public.gd_club_new_code(uuid) to authenticated;
revoke all on function public.gd_club_unban(uuid,uuid) from public, anon, authenticated;
grant execute on function public.gd_club_unban(uuid,uuid) to authenticated;
revoke all on function public.gd_comment(uuid,text,text) from public, anon, authenticated;
grant execute on function public.gd_comment(uuid,text,text) to authenticated;
revoke all on function public.gd_comments(uuid,text) from public, anon, authenticated;
grant execute on function public.gd_comments(uuid,text) to authenticated;
revoke all on function public.gd_create_club(text) from public, anon, authenticated;
grant execute on function public.gd_create_club(text) to authenticated;
revoke all on function public.gd_days_get(text) from public, anon, authenticated;
grant execute on function public.gd_days_get(text) to authenticated;
grant execute on function public.gd_days_get(text) to anon;
revoke all on function public.gd_days_go(text) from public, anon, authenticated;
grant execute on function public.gd_days_go(text) to authenticated;
grant execute on function public.gd_days_go(text) to anon;
revoke all on function public.gd_days_inbox() from public, anon, authenticated;
grant execute on function public.gd_days_inbox() to authenticated;
revoke all on function public.gd_days_inbox_done(uuid,boolean) from public, anon, authenticated;
grant execute on function public.gd_days_inbox_done(uuid,boolean) to authenticated;
revoke all on function public.gd_days_mine() from public, anon, authenticated;
grant execute on function public.gd_days_mine() to authenticated;
revoke all on function public.gd_days_people() from public, anon, authenticated;
grant execute on function public.gd_days_people() to authenticated;
revoke all on function public.gd_days_share(jsonb,uuid[]) from public, anon, authenticated;
grant execute on function public.gd_days_share(jsonb,uuid[]) to authenticated;
revoke all on function public.gd_days_stop(text) from public, anon, authenticated;
grant execute on function public.gd_days_stop(text) to authenticated;
revoke all on function public.gd_delete_account() from public, anon, authenticated;
grant execute on function public.gd_delete_account() to authenticated;
revoke all on function public.gd_delete_club(uuid) from public, anon, authenticated;
grant execute on function public.gd_delete_club(uuid) to authenticated;
revoke all on function public.gd_delete_comment(uuid) from public, anon, authenticated;
grant execute on function public.gd_delete_comment(uuid) to authenticated;
revoke all on function public.gd_delete_plan(uuid) from public, anon, authenticated;
grant execute on function public.gd_delete_plan(uuid) to authenticated;
revoke all on function public.gd_feedback_list(bigint,integer) from public, anon, authenticated;
grant execute on function public.gd_feedback_list(bigint,integer) to authenticated;
revoke all on function public.gd_feedback_send(integer,text,text,text) from public, anon, authenticated;
grant execute on function public.gd_feedback_send(integer,text,text,text) to authenticated;
revoke all on function public.gd_food_challenge_end(uuid) from public, anon, authenticated;
grant execute on function public.gd_food_challenge_end(uuid) to authenticated;
revoke all on function public.gd_food_challenge_new(uuid,text,text,integer,date) from public, anon, authenticated;
grant execute on function public.gd_food_challenge_new(uuid,text,text,integer,date) to authenticated;
revoke all on function public.gd_food_tick(uuid,date,boolean) from public, anon, authenticated;
grant execute on function public.gd_food_tick(uuid,date,boolean) to authenticated;
revoke all on function public.gd_go(text) from public, anon, authenticated;
grant execute on function public.gd_go(text) to authenticated;
grant execute on function public.gd_go(text) to anon;
revoke all on function public.gd_hidden() from public, anon, authenticated;
grant execute on function public.gd_hidden() to authenticated;
revoke all on function public.gd_idno(text) from public, anon, authenticated;
revoke all on function public.gd_is_admin() from public, anon, authenticated;
grant execute on function public.gd_is_admin() to authenticated;
revoke all on function public.gd_is_member(uuid,uuid) from public, anon, authenticated;
revoke all on function public.gd_join_club(text) from public, anon, authenticated;
grant execute on function public.gd_join_club(text) to authenticated;
revoke all on function public.gd_join_plan(uuid,boolean) from public, anon, authenticated;
grant execute on function public.gd_join_plan(uuid,boolean) to authenticated;
revoke all on function public.gd_latest() from public, anon, authenticated;
grant execute on function public.gd_latest() to authenticated;
grant execute on function public.gd_latest() to anon;
revoke all on function public.gd_leave_club(uuid) from public, anon, authenticated;
grant execute on function public.gd_leave_club(uuid) to authenticated;
revoke all on function public.gd_live(boolean,text) from public, anon, authenticated;
grant execute on function public.gd_live(boolean,text) to authenticated;
revoke all on function public.gd_live_all() from public, anon, authenticated;
grant execute on function public.gd_live_all() to authenticated;
revoke all on function public.gd_load() from public, anon, authenticated;
grant execute on function public.gd_load() to authenticated;
revoke all on function public.gd_lookup_use() from public, anon, authenticated;
revoke all on function public.gd_meal_ate(uuid,uuid,date,text,boolean) from public, anon, authenticated;
grant execute on function public.gd_meal_ate(uuid,uuid,date,text,boolean) to authenticated;
revoke all on function public.gd_meal_ate_day(uuid,date) from public, anon, authenticated;
grant execute on function public.gd_meal_ate_day(uuid,date) to authenticated;
revoke all on function public.gd_meal_comment(uuid,text) from public, anon, authenticated;
grant execute on function public.gd_meal_comment(uuid,text) to authenticated;
revoke all on function public.gd_meal_comment_delete(uuid) from public, anon, authenticated;
grant execute on function public.gd_meal_comment_delete(uuid) to authenticated;
revoke all on function public.gd_meal_comments(uuid) from public, anon, authenticated;
grant execute on function public.gd_meal_comments(uuid) to authenticated;
revoke all on function public.gd_meal_photos(uuid[]) from public, anon, authenticated;
grant execute on function public.gd_meal_photos(uuid[]) to authenticated;
revoke all on function public.gd_meal_post(date,text,jsonb,text,text) from public, anon, authenticated;
grant execute on function public.gd_meal_post(date,text,jsonb,text,text) to authenticated;
revoke all on function public.gd_meal_react(uuid,text) from public, anon, authenticated;
grant execute on function public.gd_meal_react(uuid,text) to authenticated;
revoke all on function public.gd_meal_unpost(uuid) from public, anon, authenticated;
grant execute on function public.gd_meal_unpost(uuid) to authenticated;
revoke all on function public.gd_member(uuid,timestamp with time zone) from public, anon, authenticated;
grant execute on function public.gd_member(uuid,timestamp with time zone) to authenticated;
revoke all on function public.gd_my_clubs() from public, anon, authenticated;
grant execute on function public.gd_my_clubs() to authenticated;
revoke all on function public.gd_news(timestamp with time zone) from public, anon, authenticated;
grant execute on function public.gd_news(timestamp with time zone) to authenticated;
revoke all on function public.gd_notice_admin() from public, anon, authenticated;
grant execute on function public.gd_notice_admin() to authenticated;
revoke all on function public.gd_notice_now() from public, anon, authenticated;
grant execute on function public.gd_notice_now() to anon;
grant execute on function public.gd_notice_now() to authenticated;
revoke all on function public.gd_notice_set(boolean,text,text,text,text) from public, anon, authenticated;
grant execute on function public.gd_notice_set(boolean,text,text,text,text) to authenticated;
revoke all on function public.gd_pics(uuid[],uuid[]) from public, anon, authenticated;
grant execute on function public.gd_pics(uuid[],uuid[]) to authenticated;
revoke all on function public.gd_post_get(uuid,text) from public, anon, authenticated;
grant execute on function public.gd_post_get(uuid,text) to authenticated;
revoke all on function public.gd_post_photo_put(text,integer,integer,text) from public, anon, authenticated;
grant execute on function public.gd_post_photo_put(text,integer,integer,text) to authenticated;
revoke all on function public.gd_post_photos(uuid[]) from public, anon, authenticated;
grant execute on function public.gd_post_photos(uuid[]) to authenticated;
revoke all on function public.gd_post_plan(uuid,timestamp with time zone,text) from public, anon, authenticated;
grant execute on function public.gd_post_plan(uuid,timestamp with time zone,text) to authenticated;
revoke all on function public.gd_post_remove(text) from public, anon, authenticated;
grant execute on function public.gd_post_remove(text) to authenticated;
revoke all on function public.gd_post_save(text,text,uuid[],uuid) from public, anon, authenticated;
grant execute on function public.gd_post_save(text,text,uuid[],uuid) to authenticated;
revoke all on function public.gd_posts(timestamp with time zone,integer,uuid,uuid) from public, anon, authenticated;
grant execute on function public.gd_posts(timestamp with time zone,integer,uuid,uuid) to authenticated;
revoke all on function public.gd_problem(jsonb,text,text) from public, anon, authenticated;
grant execute on function public.gd_problem(jsonb,text,text) to authenticated;
revoke all on function public.gd_problem_done(text,text) from public, anon, authenticated;
grant execute on function public.gd_problem_done(text,text) to authenticated;
revoke all on function public.gd_problem_list() from public, anon, authenticated;
grant execute on function public.gd_problem_list() to authenticated;
revoke all on function public.gd_profile() from public, anon, authenticated;
grant execute on function public.gd_profile() to authenticated;
revoke all on function public.gd_pulse(timestamp with time zone,text[]) from public, anon, authenticated;
grant execute on function public.gd_pulse(timestamp with time zone,text[]) to authenticated;
revoke all on function public.gd_push_config() from public, anon, authenticated;
grant execute on function public.gd_push_config() to authenticated;
revoke all on function public.gd_push_done(text[],bigint[]) from public, anon, authenticated;
grant execute on function public.gd_push_done(text[],bigint[]) to service_role;
revoke all on function public.gd_push_register(text,text,integer,jsonb) from public, anon, authenticated;
grant execute on function public.gd_push_register(text,text,integer,jsonb) to authenticated;
revoke all on function public.gd_push_take(integer) from public, anon, authenticated;
grant execute on function public.gd_push_take(integer) to service_role;
revoke all on function public.gd_push_unregister(text) from public, anon, authenticated;
grant execute on function public.gd_push_unregister(text) to authenticated;
revoke all on function public.gd_react(uuid,text,text) from public, anon, authenticated;
grant execute on function public.gd_react(uuid,text,text) to authenticated;
revoke all on function public.gd_read_fix(jsonb,text) from public, anon, authenticated;
grant execute on function public.gd_read_fix(jsonb,text) to authenticated;
revoke all on function public.gd_read_fix_list(integer) from public, anon, authenticated;
grant execute on function public.gd_read_fix_list(integer) to authenticated;
revoke all on function public.gd_remove_member(uuid,uuid) from public, anon, authenticated;
grant execute on function public.gd_remove_member(uuid,uuid) to authenticated;
revoke all on function public.gd_rename_club(uuid,text) from public, anon, authenticated;
grant execute on function public.gd_rename_club(uuid,text) to authenticated;
revoke all on function public.gd_report(text,uuid,uuid,uuid,text,text,text) from public, anon, authenticated;
grant execute on function public.gd_report(text,uuid,uuid,uuid,text,text,text) to authenticated;
revoke all on function public.gd_report_done(uuid,text) from public, anon, authenticated;
grant execute on function public.gd_report_done(uuid,text) to authenticated;
revoke all on function public.gd_report_mail_back(uuid[]) from public, anon, authenticated;
grant execute on function public.gd_report_mail_back(uuid[]) to service_role;
revoke all on function public.gd_report_mail_take() from public, anon, authenticated;
grant execute on function public.gd_report_mail_take() to service_role;
revoke all on function public.gd_report_picture(uuid) from public, anon, authenticated;
grant execute on function public.gd_report_picture(uuid) to authenticated;
revoke all on function public.gd_reports_n() from public, anon, authenticated;
grant execute on function public.gd_reports_n() to authenticated;
revoke all on function public.gd_reports_open() from public, anon, authenticated;
grant execute on function public.gd_reports_open() to authenticated;
revoke all on function public.gd_reports_page(timestamp with time zone,integer) from public, anon, authenticated;
grant execute on function public.gd_reports_page(timestamp with time zone,integer) to authenticated;
revoke all on function public.gd_rev() from public, anon, authenticated;
grant execute on function public.gd_rev() to authenticated;
revoke all on function public.gd_save(jsonb,bigint) from public, anon, authenticated;
grant execute on function public.gd_save(jsonb,bigint) to authenticated;
revoke all on function public.gd_save2(bigint,jsonb) from public, anon, authenticated;
grant execute on function public.gd_save2(bigint,jsonb) to authenticated;
revoke all on function public.gd_set_avatar(text) from public, anon, authenticated;
grant execute on function public.gd_set_avatar(text) to authenticated;
revoke all on function public.gd_set_challenge(uuid,text,text,integer,timestamp with time zone,timestamp with time zone) from public, anon, authenticated;
grant execute on function public.gd_set_challenge(uuid,text,text,integer,timestamp with time zone,timestamp with time zone) to authenticated;
revoke all on function public.gd_set_club_info(uuid,text,text,boolean) from public, anon, authenticated;
grant execute on function public.gd_set_club_info(uuid,text,text,boolean) to authenticated;
revoke all on function public.gd_set_food_share(boolean,date) from public, anon, authenticated;
grant execute on function public.gd_set_food_share(boolean,date) to authenticated;
revoke all on function public.gd_set_latest(integer,text,text,text) from public, anon, authenticated;
grant execute on function public.gd_set_latest(integer,text,text,text) to authenticated;
revoke all on function public.gd_set_profile(text,text) from public, anon, authenticated;
grant execute on function public.gd_set_profile(text,text) to authenticated;
revoke all on function public.gd_share_bests(jsonb) from public, anon, authenticated;
grant execute on function public.gd_share_bests(jsonb) to authenticated;
revoke all on function public.gd_share_day(uuid,text,jsonb) from public, anon, authenticated;
grant execute on function public.gd_share_day(uuid,text,jsonb) to authenticated;
revoke all on function public.gd_share_food(jsonb) from public, anon, authenticated;
grant execute on function public.gd_share_food(jsonb) to authenticated;
revoke all on function public.gd_share_workouts(jsonb) from public, anon, authenticated;
grant execute on function public.gd_share_workouts(jsonb) to authenticated;
revoke all on function public.gd_shares_club(uuid,uuid) from public, anon, authenticated;
revoke all on function public.gd_start(timestamp with time zone) from public, anon, authenticated;
grant execute on function public.gd_start(timestamp with time zone) to authenticated;
revoke all on function public.gd_sums(jsonb) from public, anon, authenticated;
revoke all on function public.gd_uid() from public, anon, authenticated;
grant execute on function public.gd_uid() to authenticated;
revoke all on function public.gd_unshare(text[]) from public, anon, authenticated;
grant execute on function public.gd_unshare(text[]) to authenticated;
revoke all on function public.gd_unshare_day(uuid) from public, anon, authenticated;
grant execute on function public.gd_unshare_day(uuid) to authenticated;
revoke all on function public.gd_wk_go() from public, anon, authenticated;
grant execute on function public.gd_wk_go() to anon;
grant execute on function public.gd_wk_go() to authenticated;
revoke all on function public.gd_workin_add(uuid,jsonb) from public, anon, authenticated;
grant execute on function public.gd_workin_add(uuid,jsonb) to authenticated;
revoke all on function public.gd_workin_after(uuid,text,jsonb,timestamp with time zone) from public, anon, authenticated;
grant execute on function public.gd_workin_after(uuid,text,jsonb,timestamp with time zone) to authenticated;
revoke all on function public.gd_workin_answer(uuid,boolean,text) from public, anon, authenticated;
grant execute on function public.gd_workin_answer(uuid,boolean,text) to authenticated;
revoke all on function public.gd_workin_ask(uuid,text,jsonb) from public, anon, authenticated;
grant execute on function public.gd_workin_ask(uuid,text,jsonb) to authenticated;
revoke all on function public.gd_workin_drop(uuid) from public, anon, authenticated;
grant execute on function public.gd_workin_drop(uuid) to authenticated;
revoke all on function public.gd_workin_feed() from public, anon, authenticated;
grant execute on function public.gd_workin_feed() to authenticated;
revoke all on function public.gd_workin_inbox() from public, anon, authenticated;
grant execute on function public.gd_workin_inbox() to authenticated;
revoke all on function public.gd_workin_nudge(uuid) from public, anon, authenticated;
grant execute on function public.gd_workin_nudge(uuid) to authenticated;
revoke all on function public.gd_workin_sent() from public, anon, authenticated;
grant execute on function public.gd_workin_sent() to authenticated;
revoke all on function public.gd_workin_set(uuid,boolean,boolean) from public, anon, authenticated;
grant execute on function public.gd_workin_set(uuid,boolean,boolean) to authenticated;
revoke all on function public.gds_ai_use(uuid,integer) from public, anon, authenticated;
grant execute on function public.gds_ai_use(uuid,integer) to service_role;
revoke all on function public.gds_ask_look(uuid) from public, anon, authenticated;
grant execute on function public.gds_ask_look(uuid) to service_role;
revoke all on function public.gds_ask_more(uuid) from public, anon, authenticated;
grant execute on function public.gds_ask_more(uuid) to service_role;
revoke all on function public.gds_ask_more2(uuid) from public, anon, authenticated;
grant execute on function public.gds_ask_more2(uuid) to service_role;
revoke all on function public.gds_ask_use(uuid) from public, anon, authenticated;
grant execute on function public.gds_ask_use(uuid) to service_role;
revoke all on function public.gds_lookup_use(uuid) from public, anon, authenticated;
grant execute on function public.gds_lookup_use(uuid) to service_role;
revoke all on function public.gdt_push() from public, anon, authenticated;
revoke all on function public.gdx_ai_all(integer) from public, anon, authenticated;
revoke all on function public.gdx_ai_free(uuid) from public, anon, authenticated;
revoke all on function public.gdx_ai_who(uuid) from public, anon, authenticated;
revoke all on function public.gdx_bc_num(text,numeric,numeric) from public, anon, authenticated;
revoke all on function public.gdx_bc_ok(text) from public, anon, authenticated;
revoke all on function public.gdx_bc_text(text,integer) from public, anon, authenticated;
revoke all on function public.gdx_better_take(uuid,text,integer,integer) from public, anon, authenticated;
revoke all on function public.gdx_better_text(text,integer) from public, anon, authenticated;
revoke all on function public.gdx_blocked(uuid,uuid) from public, anon, authenticated;
revoke all on function public.gdx_club_code() from public, anon, authenticated;
revoke all on function public.gdx_club_mates(uuid,uuid) from public, anon, authenticated;
revoke all on function public.gdx_days_clean(jsonb) from public, anon, authenticated;
revoke all on function public.gdx_days_code() from public, anon, authenticated;
revoke all on function public.gdx_days_int(text) from public, anon, authenticated;
revoke all on function public.gdx_food_ok(text,integer,boolean,integer,integer,integer) from public, anon, authenticated;
revoke all on function public.gdx_knows(uuid,uuid) from public, anon, authenticated;
revoke all on function public.gdx_meal_ate_faces(uuid,uuid,date,text,uuid) from public, anon, authenticated;
revoke all on function public.gdx_meal_reactions(uuid,uuid) from public, anon, authenticated;
revoke all on function public.gdx_meal_seen(uuid,uuid) from public, anon, authenticated;
revoke all on function public.gdx_now_ms() from public, anon, authenticated;
revoke all on function public.gdx_num(text,numeric) from public, anon, authenticated;
revoke all on function public.gdx_out_of_club(uuid,uuid) from public, anon, authenticated;
revoke all on function public.gdx_pic_ok(text) from public, anon, authenticated;
revoke all on function public.gdx_post_clubless() from public, anon, authenticated;
revoke all on function public.gdx_post_item(uuid,text,uuid,uuid) from public, anon, authenticated;
revoke all on function public.gdx_post_seen(uuid,uuid) from public, anon, authenticated;
revoke all on function public.gdx_push_name(uuid) from public, anon, authenticated;
revoke all on function public.gdx_push_note(uuid,text,uuid,uuid,text,text,text,boolean) from public, anon, authenticated;
revoke all on function public.gdx_push_on() from public, anon, authenticated;
revoke all on function public.gdx_push_prefs(jsonb) from public, anon, authenticated;
revoke all on function public.gdx_rate(text,integer) from public, anon, authenticated;
revoke all on function public.gdx_reactions(uuid,text,uuid) from public, anon, authenticated;
revoke all on function public.gdx_streak(uuid,timestamp with time zone) from public, anon, authenticated;
revoke all on function public.gdx_wk_here() from public, anon, authenticated;
revoke all on function public.gdx_wk_platform() from public, anon, authenticated;
revoke all on function public.gdx_workin_day(jsonb) from public, anon, authenticated;
revoke all on function public.gdx_workin_notice() from public, anon, authenticated;
revoke all on function public.gdx_workin_with(uuid,text,uuid) from public, anon, authenticated;

-- ======== photos: one private place, each person their own folder; only pictures, up to 5 MB each
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public) values ('gymday-photos', 'gymday-photos', false) on conflict (id) do nothing;
    execute 'drop policy if exists "gymday photos: read own" on storage.objects';
    execute 'drop policy if exists "gymday photos: add own" on storage.objects';
    execute 'drop policy if exists "gymday photos: change own" on storage.objects';
    execute 'drop policy if exists "gymday photos: delete own" on storage.objects';
    execute $p$create policy "gymday photos: read own" on storage.objects for select to authenticated
             using (bucket_id = 'gymday-photos' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
    execute $p$create policy "gymday photos: add own" on storage.objects for insert to authenticated
             with check (bucket_id = 'gymday-photos' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
    execute $p$create policy "gymday photos: change own" on storage.objects for update to authenticated
             using (bucket_id = 'gymday-photos' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
    execute $p$create policy "gymday photos: delete own" on storage.objects for delete to authenticated
             using (bucket_id = 'gymday-photos' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
  end if;
end $$;
do $$ begin
  if to_regclass('storage.buckets') is not null then
    update storage.buckets set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'], file_size_limit = 5242880 where id = 'gymday-photos';
  end if;
end $$;

reset check_function_bodies;

-- ======== the switch for notifications from clubs: one row, off to start with (README.md says what it needs)
insert into public.gd_push_cfg (id) values (1) on conflict (id) do nothing;
