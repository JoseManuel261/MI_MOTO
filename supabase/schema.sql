create extension if not exists pgcrypto;

create table if not exists public.motorcycles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  model text check (model is null or model in ('V-Strom 160', 'DR160X')),
  purchase_price bigint check (purchase_price is null or purchase_price > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.credits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  initial_amount bigint not null default 13000000 check (initial_amount > 0),
  term_months integer not null default 36 check (term_months > 0),
  monthly_payment bigint check (monthly_payment is null or monthly_payment > 0),
  current_balance bigint check (current_balance is null or current_balance >= 0),
  balance_updated_at date,
  created_at timestamptz not null default now()
);

create table if not exists public.credit_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  credit_id uuid not null references public.credits (id) on delete cascade,
  paid_on date not null,
  amount bigint not null check (amount > 0),
  note text check (note is null or char_length(note) <= 160),
  created_at timestamptz not null default now()
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  motorcycle_id uuid references public.motorcycles (id) on delete set null,
  spent_on date not null,
  category text not null check (
    category in (
      'gasolina',
      'aceite',
      'revision_garantia',
      'mantenimiento',
      'repuestos',
      'otros'
    )
  ),
  amount bigint not null check (amount > 0),
  odometer_km integer check (odometer_km is null or odometer_km >= 0),
  note text check (note is null or char_length(note) <= 160),
  created_at timestamptz not null default now()
);

create index if not exists credit_payments_user_paid_on_idx
  on public.credit_payments (user_id, paid_on desc);
create index if not exists expenses_user_spent_on_idx
  on public.expenses (user_id, spent_on desc);

alter table public.motorcycles enable row level security;
alter table public.credits enable row level security;
alter table public.credit_payments enable row level security;
alter table public.expenses enable row level security;

drop policy if exists "Users manage their motorcycle" on public.motorcycles;
create policy "Users manage their motorcycle"
  on public.motorcycles
  for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "Users manage their credit" on public.credits;
create policy "Users manage their credit"
  on public.credits
  for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "Users manage their credit payments" on public.credit_payments;
create policy "Users manage their credit payments"
  on public.credit_payments
  for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1
      from public.credits
      where credits.id = credit_id
        and credits.user_id = (select auth.uid())
    )
  );

drop policy if exists "Users manage their motorcycle expenses" on public.expenses;
create policy "Users manage their motorcycle expenses"
  on public.expenses
  for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (
      motorcycle_id is null
      or exists (
        select 1
        from public.motorcycles
        where motorcycles.id = motorcycle_id
          and motorcycles.user_id = (select auth.uid())
      )
    )
  );

grant select, insert, update, delete on public.motorcycles to authenticated;
grant select, insert, update, delete on public.credits to authenticated;
grant select, insert, update, delete on public.credit_payments to authenticated;
grant select, insert, update, delete on public.expenses to authenticated;
