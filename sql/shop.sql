-- ODD ROULETTE 상점 · 골드 불릿: Supabase 대시보드 → SQL Editor 에 전부 붙여 넣고 Run (여러 번 실행해도 된다)
alter table public.players add column if not exists gold_bullets integer not null default 0;
alter table public.players add column if not exists unlocked_items jsonb not null default '[]'::jsonb;
alter table public.players add column if not exists frame_id text default 'default';
alter table public.players drop constraint if exists players_gold_nonnegative;
alter table public.players add constraint players_gold_nonnegative check (gold_bullets >= 0);

create or replace function public.shop_buy(p_user_id text, p_item_id text, p_gold_price integer, p_shells integer default null)
returns table (shells integer, gold_bullets integer, unlocked_items jsonb)
language sql security invoker set search_path = public as $$
  update public.players as p
     set gold_bullets = p.gold_bullets - p_gold_price,
         shells = coalesce(p_shells, p.shells),
         unlocked_items = p.unlocked_items || jsonb_build_array(p_item_id)
   where p.user_id::text = p_user_id
     and p_gold_price >= 0 and p.gold_bullets >= p_gold_price
     and (p_shells is null or p_shells >= 0)
     and not (p.unlocked_items ? p_item_id)
  returning p.shells, p.gold_bullets, p.unlocked_items;
$$;

create or replace function public.grant_gold_bullets(p_user_id text, p_amount integer)
returns integer
language sql security invoker set search_path = public as $$
  update public.players as p set gold_bullets = p.gold_bullets + p_amount
   where p.user_id::text = p_user_id and p_amount > 0
  returning p.gold_bullets;
$$;

revoke execute on function public.shop_buy(text, text, integer, integer) from public, anon, authenticated;
revoke execute on function public.grant_gold_bullets(text, integer) from public, anon, authenticated;
grant execute on function public.shop_buy(text, text, integer, integer) to service_role;
grant execute on function public.grant_gold_bullets(text, integer) to service_role;
notify pgrst, 'reload schema';
