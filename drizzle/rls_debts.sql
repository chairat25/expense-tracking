-- ==========================================================================
-- รันไฟล์นี้หลัง apply migration 0007_add_debts.sql
-- แอปเข้าถึงผ่าน Drizzle (role postgres, bypass RLS) — RLS ไว้กัน Data API ตาม rls_lockdown.sql
-- ==========================================================================

alter table public.debts
  add constraint debts_user_id_fkey
  foreign key (user_id) references auth.users (id) on delete cascade;

alter table public.debt_payments
  add constraint debt_payments_user_id_fkey
  foreign key (user_id) references auth.users (id) on delete cascade;

alter table public.debts enable row level security;
alter table public.debt_payments enable row level security;

revoke all on public.debts from anon, authenticated;
revoke all on public.debt_payments from anon, authenticated;
