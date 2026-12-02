-- ODD ROULETTE 킬 연출: Supabase 대시보드 → SQL Editor 에 전부 붙여 넣고 Run (여러 번 실행해도 된다). 지갑 컬럼(equipped_skin)이 있어야 한다.
alter table public.players add column if not exists finisher_id text not null default 'default';
update public.players set finisher_id = coalesce(equipped_skin->>'finisher', 'default');
