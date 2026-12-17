-- 1. Organizations (Clinics, Salons, Service Desks)
create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  owner_id uuid not null references auth.users(id) on delete cascade,
  daily_pin text, -- Optional 4-digit PIN shown at reception to prevent remote spam
  created_at timestamptz not null default now()
);

create index if not exists idx_organizations_slug on public.organizations(slug);
create index if not exists idx_organizations_owner on public.organizations(owner_id);

-- 2. Queues (Each organization can have 1 or more queues/counters)
create table if not exists public.queues (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  prefix text not null default 'A',
  is_active boolean not null default true,
  default_wait_mins int not null default 5 check (default_wait_mins > 0),
  last_number int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_queues_org on public.queues(organization_id);

-- 3. Tokens (Individual customer tickets)
create table if not exists public.tokens (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  queue_id uuid not null references public.queues(id) on delete cascade,
  token_number int not null,
  display_code text not null,
  customer_name text not null,
  customer_email text,
  status text not null default 'waiting'
    check (status in ('waiting', 'called', 'serving', 'completed', 'skipped', 'cancelled')),
  created_at timestamptz not null default now(),
  called_at timestamptz,
  completed_at timestamptz,
  notified_at timestamptz
);

create index if not exists idx_tokens_queue_status on public.tokens(queue_id, status, token_number);
create index if not exists idx_tokens_org on public.tokens(organization_id);

-- 4. Atomic Token Issuer (prevents duplicate numbers when 2 people scan QR simultaneously)
create or replace function public.issue_next_token(
  p_queue_id uuid,
  p_customer_name text,
  p_customer_email text default null
)
returns public.tokens
language plpgsql
security definer
as $$
declare
  v_queue public.queues;
  v_next_num int;
  v_code text;
  v_token public.tokens;
begin
  -- Lock the queue row until this transaction commits
  select * into v_queue
  from public.queues
  where id = p_queue_id
  for update;

  if not found then
    raise exception 'Queue not found';
  end if;

  if not v_queue.is_active then
    raise exception 'Queue is currently paused';
  end if;

  v_next_num := v_queue.last_number + 1;
  v_code := v_queue.prefix || '-' || lpad(v_next_num::text, 2, '0');

  update public.queues
  set last_number = v_next_num
  where id = p_queue_id;

  insert into public.tokens (
    organization_id,
    queue_id,
    token_number,
    display_code,
    customer_name,
    customer_email,
    status
  )
  values (
    v_queue.organization_id,
    p_queue_id,
    v_next_num,
    v_code,
    trim(p_customer_name),
    nullif(trim(coalesce(p_customer_email, '')), ''),
    'waiting'
  )
  returning * into v_token;

  return v_token;
end;
$$;

-- 5. Row-Level Security (RLS)
alter table public.organizations enable row level security;
alter table public.queues enable row level security;
alter table public.tokens enable row level security;

create policy "Public can view organizations"
  on public.organizations for select
  using (true);

create policy "Owners can manage their organizations"
  on public.organizations for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy "Public can view queues"
  on public.queues for select
  using (true);

create policy "Owners can manage their queues"
  on public.queues for all
  using (
    exists (
      select 1 from public.organizations o
      where o.id = queues.organization_id and o.owner_id = auth.uid()
    )
  );

create policy "Public can view tokens for live tracker"
  on public.tokens for select
  using (true);

create policy "Owners can manage their tokens"
  on public.tokens for all
  using (
    exists (
      select 1 from public.organizations o
      where o.id = tokens.organization_id and o.owner_id = auth.uid()
    )
  );

-- 6. Enable Supabase Realtime on the tokens table
alter publication supabase_realtime add table public.tokens;