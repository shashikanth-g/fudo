-- ==============================================================================
-- Migration: 025_chat.sql
-- Description: Realtime chat, messaging, direct conversations, message requests,
--              user blocking, and chat discovery RPCs.
-- Order of execution: 25 of 25
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Tables & Indexes
-- ------------------------------------------------------------------------------

-- 1a. Conversations
create table if not exists public.conversations (
  id uuid default gen_random_uuid() primary key,
  kind text not null check (kind in ('direct', 'group')),
  title text check (title is null or char_length(title) <= 60),
  direct_key text unique,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  last_message_at timestamptz,
  last_message_preview text
);

create index if not exists idx_conversations_last_message_at
  on public.conversations (last_message_at desc nulls last);

-- 1b. Conversation Members
create table if not exists public.conversation_members (
  conversation_id uuid references public.conversations(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('member', 'admin')),
  state text not null default 'active' check (state in ('active', 'pending', 'declined', 'left')),
  requested_by uuid references public.profiles(id) on delete set null,
  joined_at timestamptz not null default now(),
  last_read_at timestamptz,
  primary key (conversation_id, user_id)
);

create index if not exists idx_conversation_members_user_state
  on public.conversation_members (user_id, state);

-- 1c. Messages
create table if not exists public.messages (
  id uuid default gen_random_uuid() primary key,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('text', 'post', 'place')),
  body text check (body is null or char_length(body) <= 2000),
  post_id uuid references public.posts(id) on delete set null,
  place_id uuid references public.places(id) on delete set null,
  status text not null default 'active' check (status in ('active', 'removed')),
  created_at timestamptz not null default now(),
  check ((kind = 'text' and body is not null) or (kind = 'post') or (kind = 'place'))
);

create index if not exists idx_messages_conv_created_id
  on public.messages (conversation_id, created_at desc, id desc);

create index if not exists idx_messages_sender_created
  on public.messages (sender_id, created_at desc);

create index if not exists idx_messages_post_id
  on public.messages (post_id);

create index if not exists idx_messages_place_id
  on public.messages (place_id);

-- 1d. User Blocks
create table if not exists public.user_blocks (
  blocker_id uuid references public.profiles(id) on delete cascade,
  blocked_id uuid references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create index if not exists idx_user_blocks_blocked_id
  on public.user_blocks (blocked_id);

-- 1e. Empty Conversation Cleanup Trigger
drop trigger if exists cleanup_empty_conversation_trigger on public.conversation_members;
drop function if exists public.cleanup_empty_conversation();

create or replace function public.cleanup_empty_conversation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
      from public.conversation_members cm
     where cm.conversation_id = OLD.conversation_id
  ) then
    delete from public.conversations c
     where c.id = OLD.conversation_id;
  end if;
  return OLD;
end;
$$;

create trigger cleanup_empty_conversation_trigger
  after delete on public.conversation_members
  for each row
  execute function public.cleanup_empty_conversation();

-- ------------------------------------------------------------------------------
-- 2. Helper Functions (security definer, search_path = '', stable)
-- ------------------------------------------------------------------------------

-- 2a. is_conversation_member(p_conversation_id)
drop function if exists public.is_conversation_member(uuid);

create or replace function public.is_conversation_member(
  p_conversation_id uuid
)
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select exists (
    select 1
      from public.conversation_members cm
     where cm.conversation_id = p_conversation_id
       and cm.user_id = auth.uid()
       and cm.state in ('active', 'pending')
  );
$$;

revoke execute on function public.is_conversation_member(uuid) from public, anon;
grant execute on function public.is_conversation_member(uuid) to authenticated;

-- 2b. is_blocked_between(p_a, p_b)
drop function if exists public.is_blocked_between(uuid, uuid);

create or replace function public.is_blocked_between(
  p_a uuid,
  p_b uuid
)
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select exists (
    select 1
      from public.user_blocks ub
     where (ub.blocker_id = p_a and ub.blocked_id = p_b)
        or (ub.blocker_id = p_b and ub.blocked_id = p_a)
  );
$$;

revoke execute on function public.is_blocked_between(uuid, uuid) from public, anon;
grant execute on function public.is_blocked_between(uuid, uuid) to authenticated;

-- ------------------------------------------------------------------------------
-- 3. Row Level Security & Grants
-- ------------------------------------------------------------------------------

alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.user_blocks enable row level security;

-- Conversations RLS Policy
drop policy if exists "conversations_select" on public.conversations;
create policy "conversations_select"
  on public.conversations
  for select
  to authenticated
  using (public.is_conversation_member(id));

-- Conversation Members RLS Policy
drop policy if exists "conversation_members_select" on public.conversation_members;
create policy "conversation_members_select"
  on public.conversation_members
  for select
  to authenticated
  using (
    user_id = auth.uid()
    or public.is_conversation_member(conversation_id)
  );

-- Messages RLS Policy
drop policy if exists "messages_select" on public.messages;
create policy "messages_select"
  on public.messages
  for select
  to authenticated
  using (
    status = 'active'
    and public.is_conversation_member(conversation_id)
  );

-- User Blocks RLS Policy
drop policy if exists "user_blocks_select" on public.user_blocks;
create policy "user_blocks_select"
  on public.user_blocks
  for select
  to authenticated
  using (blocker_id = auth.uid());

-- Least-Privilege Grants: Read-only access for clients; writes exclusively via RPC
revoke all on table public.conversations from anon, authenticated;
grant select on table public.conversations to authenticated;

revoke all on table public.conversation_members from anon, authenticated;
grant select on table public.conversation_members to authenticated;

revoke all on table public.messages from anon, authenticated;
grant select on table public.messages to authenticated;

revoke all on table public.user_blocks from anon, authenticated;
grant select on table public.user_blocks to authenticated;

-- Realtime Publication for messages and conversation_members
-- Note: Supabase Realtime applies select RLS policies automatically.
do $$
begin
  if exists (
    select 1
      from pg_publication
     where pubname = 'supabase_realtime'
  ) then
    if not exists (
      select 1
        from pg_publication_rel pr
        join pg_class c on pr.prrelid = c.oid
        join pg_namespace n on c.relnamespace = n.oid
        join pg_publication p on pr.prpubid = p.oid
       where p.pubname = 'supabase_realtime'
         and n.nspname = 'public'
         and c.relname = 'messages'
    ) then
      alter publication supabase_realtime add table public.messages;
    end if;

    if not exists (
      select 1
        from pg_publication_rel pr
        join pg_class c on pr.prrelid = c.oid
        join pg_namespace n on c.relnamespace = n.oid
        join pg_publication p on pr.prpubid = p.oid
       where p.pubname = 'supabase_realtime'
         and n.nspname = 'public'
         and c.relname = 'conversation_members'
    ) then
      alter publication supabase_realtime add table public.conversation_members;
    end if;
  end if;
end;
$$;

-- ------------------------------------------------------------------------------
-- 4. Client RPC Functions (SECURITY DEFINER, search_path = '')
-- ------------------------------------------------------------------------------

-- 4a. start_direct_conversation(p_user_id)
drop function if exists public.start_direct_conversation(uuid);

create or replace function public.start_direct_conversation(
  p_user_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid := auth.uid();
  v_direct_key text;
  v_conv_id uuid;
  v_my_state text;
  v_has_pending_from_other boolean;
  v_is_mutual boolean;
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if p_user_id = v_my_id then
    raise exception 'You cannot message yourself';
  end if;

  if not exists (
    select 1
      from public.profiles p
     where p.id = p_user_id
  ) then
    raise exception 'That account does not exist';
  end if;

  if public.is_blocked_between(v_my_id, p_user_id) then
    raise exception 'You cannot message this account';
  end if;

  -- Canonical direct conversation key
  v_direct_key := least(v_my_id, p_user_id)::text || ':' || greatest(v_my_id, p_user_id)::text;

  select c.id
    into v_conv_id
    from public.conversations c
   where c.direct_key = v_direct_key;

  if v_conv_id is not null then
    select cm.state
      into v_my_state
      from public.conversation_members cm
     where cm.conversation_id = v_conv_id
       and cm.user_id = v_my_id;

    -- When my member state is 'declined' or 'left', set back to 'active'
    -- only if the conversation is not a pending request from the other side;
    -- otherwise leave states alone.
    if v_my_state in ('declined', 'left') then
      select exists (
        select 1
          from public.conversation_members cm
         where cm.conversation_id = v_conv_id
           and cm.state = 'pending'
           and cm.requested_by = p_user_id
      ) into v_has_pending_from_other;

      if not v_has_pending_from_other then
        update public.conversation_members cm
           set state = 'active',
               joined_at = now()
         where cm.conversation_id = v_conv_id
           and cm.user_id = v_my_id;
      end if;
    end if;

    return v_conv_id;
  end if;

  -- Mutual follows check: rows in public.follows both ways
  select exists (
    select 1
      from public.follows f
     where f.follower_id = v_my_id
       and f.following_id = p_user_id
  ) and exists (
    select 1
      from public.follows f
     where f.follower_id = p_user_id
       and f.following_id = v_my_id
  ) into v_is_mutual;

  begin
    insert into public.conversations (
      kind,
      direct_key,
      created_by,
      created_at
    ) values (
      'direct',
      v_direct_key,
      v_my_id,
      now()
    ) returning id into v_conv_id;
  exception when unique_violation then
    select c.id
      into v_conv_id
      from public.conversations c
     where c.direct_key = v_direct_key;
    return v_conv_id;
  end;

  -- Caller member record (always active)
  insert into public.conversation_members (
    conversation_id,
    user_id,
    role,
    state,
    requested_by,
    joined_at,
    last_read_at
  ) values (
    v_conv_id,
    v_my_id,
    'member',
    'active',
    null,
    now(),
    now()
  ) on conflict (conversation_id, user_id) do update set
    state = 'active',
    joined_at = now();

  -- Recipient member record (active if mutual, otherwise pending message request)
  insert into public.conversation_members (
    conversation_id,
    user_id,
    role,
    state,
    requested_by,
    joined_at,
    last_read_at
  ) values (
    v_conv_id,
    p_user_id,
    'member',
    case when v_is_mutual then 'active' else 'pending' end,
    case when v_is_mutual then null else v_my_id end,
    now(),
    null
  ) on conflict (conversation_id, user_id) do nothing;

  return v_conv_id;
end;
$$;

revoke execute on function public.start_direct_conversation(uuid) from public, anon;
grant execute on function public.start_direct_conversation(uuid) to authenticated;

-- 4b. send_message(p_conversation_id, p_kind, p_body, p_post_id, p_place_id)
drop function if exists public.send_message(uuid, text, text, uuid, uuid);

create or replace function public.send_message(
  p_conversation_id uuid,
  p_kind text,
  p_body text default null,
  p_post_id uuid default null,
  p_place_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid := auth.uid();
  v_conv_kind text;
  v_my_state text;
  v_other_user_id uuid;
  v_other_is_pending boolean;
  v_sent_count int;
  v_recent_count int;
  v_clean_body text;
  v_preview text;
  v_post_valid boolean;
  v_place_valid boolean;
  v_message_id uuid;
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if p_kind not in ('text', 'post', 'place') then
    raise exception 'Invalid message type';
  end if;

  select c.kind
    into v_conv_kind
    from public.conversations c
   where c.id = p_conversation_id;

  if v_conv_kind is null then
    raise exception 'Conversation not found';
  end if;

  -- Caller must be an active member
  select cm.state
    into v_my_state
    from public.conversation_members cm
   where cm.conversation_id = p_conversation_id
     and cm.user_id = v_my_id;

  if v_my_state is null or v_my_state <> 'active' then
    raise exception 'You cannot send messages to this conversation';
  end if;

  -- For direct chats: enforce blocks and message request limit
  if v_conv_kind = 'direct' then
    select cm.user_id
      into v_other_user_id
      from public.conversation_members cm
     where cm.conversation_id = p_conversation_id
       and cm.user_id <> v_my_id
     limit 1;

    if v_other_user_id is not null and public.is_blocked_between(v_my_id, v_other_user_id) then
      raise exception 'You cannot message this account';
    end if;

    -- Unanswered message request limit (at most 3 messages from caller)
    select exists (
      select 1
        from public.conversation_members cm
       where cm.conversation_id = p_conversation_id
         and cm.user_id = v_other_user_id
         and cm.state = 'pending'
         and cm.requested_by = v_my_id
    ) into v_other_is_pending;

    if v_other_is_pending then
      select count(*)::int
        into v_sent_count
        from public.messages m
       where m.conversation_id = p_conversation_id
         and m.sender_id = v_my_id;

      if v_sent_count >= 3 then
        raise exception 'Wait for them to accept your request';
      end if;
    end if;
  end if;

  -- Rate limit: max 20 messages per minute
  select count(*)::int
    into v_recent_count
    from public.messages m
   where m.sender_id = v_my_id
     and m.created_at >= (now() - interval '1 minute');

  if v_recent_count >= 20 then
    raise exception 'Too many messages, slow down';
  end if;

  -- Validate kind & payload
  if p_kind = 'text' then
    v_clean_body := btrim(p_body);
    if v_clean_body is null or char_length(v_clean_body) < 1 or char_length(v_clean_body) > 2000 then
      raise exception 'Message must be between 1 and 2000 characters';
    end if;
    v_preview := substring(v_clean_body from 1 for 80);
  elsif p_kind = 'post' then
    if p_post_id is null then
      raise exception 'Post is required';
    end if;

    select exists (
      select 1
        from public.posts po
        join public.places pl on po.place_id = pl.id
       where po.id = p_post_id
         and po.status = 'active'
         and pl.status = 'approved'
    ) into v_post_valid;

    if not v_post_valid then
      raise exception 'That post is not available';
    end if;

    if p_body is not null then
      v_clean_body := btrim(p_body);
      if char_length(v_clean_body) > 500 then
        raise exception 'Message note cannot exceed 500 characters';
      end if;
      if char_length(v_clean_body) = 0 then
        v_clean_body := null;
      end if;
    else
      v_clean_body := null;
    end if;

    v_preview := 'Shared a post';
  elsif p_kind = 'place' then
    if p_place_id is null then
      raise exception 'Place is required';
    end if;

    select exists (
      select 1
        from public.places pl
       where pl.id = p_place_id
         and pl.status = 'approved'
    ) into v_place_valid;

    if not v_place_valid then
      raise exception 'That place is not available';
    end if;

    if p_body is not null then
      v_clean_body := btrim(p_body);
      if char_length(v_clean_body) > 500 then
        raise exception 'Message note cannot exceed 500 characters';
      end if;
      if char_length(v_clean_body) = 0 then
        v_clean_body := null;
      end if;
    else
      v_clean_body := null;
    end if;

    v_preview := 'Shared a place';
  end if;

  -- Insert message
  insert into public.messages (
    conversation_id,
    sender_id,
    kind,
    body,
    post_id,
    place_id,
    status,
    created_at
  ) values (
    p_conversation_id,
    v_my_id,
    p_kind,
    v_clean_body,
    case when p_kind = 'post' then p_post_id else null end,
    case when p_kind = 'place' then p_place_id else null end,
    'active',
    now()
  ) returning id into v_message_id;

  -- Update conversation activity
  update public.conversations c
     set last_message_at = now(),
         last_message_preview = v_preview
   where c.id = p_conversation_id;

  -- Update caller's read marker
  update public.conversation_members cm
     set last_read_at = now()
   where cm.conversation_id = p_conversation_id
     and cm.user_id = v_my_id;

  return v_message_id;
end;
$$;

revoke execute on function public.send_message(uuid, text, text, uuid, uuid) from public, anon;
grant execute on function public.send_message(uuid, text, text, uuid, uuid) to authenticated;

-- 4c. respond_to_request(p_conversation_id, p_accept)
drop function if exists public.respond_to_request(uuid, boolean);

create or replace function public.respond_to_request(
  p_conversation_id uuid,
  p_accept boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid := auth.uid();
  v_kind text;
  v_state text;
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  select c.kind, cm.state
    into v_kind, v_state
    from public.conversations c
    join public.conversation_members cm on c.id = cm.conversation_id
   where c.id = p_conversation_id
     and cm.user_id = v_my_id;

  if v_kind is null or v_kind <> 'direct' or v_state <> 'pending' then
    raise exception 'No pending request found';
  end if;

  update public.conversation_members cm
     set state = case when p_accept then 'active' else 'declined' end,
         last_read_at = case when p_accept then now() else cm.last_read_at end
   where cm.conversation_id = p_conversation_id
     and cm.user_id = v_my_id;
end;
$$;

revoke execute on function public.respond_to_request(uuid, boolean) from public, anon;
grant execute on function public.respond_to_request(uuid, boolean) to authenticated;

-- 4d. mark_conversation_read(p_conversation_id)
drop function if exists public.mark_conversation_read(uuid);

create or replace function public.mark_conversation_read(
  p_conversation_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid := auth.uid();
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  update public.conversation_members cm
     set last_read_at = now()
   where cm.conversation_id = p_conversation_id
     and cm.user_id = v_my_id
     and cm.state in ('active', 'pending');
end;
$$;

revoke execute on function public.mark_conversation_read(uuid) from public, anon;
grant execute on function public.mark_conversation_read(uuid) to authenticated;

-- 4e. leave_conversation(p_conversation_id)
drop function if exists public.leave_conversation(uuid);

create or replace function public.leave_conversation(
  p_conversation_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid := auth.uid();
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  update public.conversation_members cm
     set state = 'left'
   where cm.conversation_id = p_conversation_id
     and cm.user_id = v_my_id;
end;
$$;

revoke execute on function public.leave_conversation(uuid) from public, anon;
grant execute on function public.leave_conversation(uuid) to authenticated;

-- 4f. set_user_block(p_user_id, p_block)
drop function if exists public.set_user_block(uuid, boolean);

create or replace function public.set_user_block(
  p_user_id uuid,
  p_block boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid := auth.uid();
  v_direct_key text;
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if p_user_id = v_my_id then
    raise exception 'You cannot block yourself';
  end if;

  if p_block then
    insert into public.user_blocks (blocker_id, blocked_id, created_at)
    values (v_my_id, p_user_id, now())
    on conflict (blocker_id, blocked_id) do nothing;

    -- Also set caller's state to 'left' in direct chat if one exists
    v_direct_key := least(v_my_id, p_user_id)::text || ':' || greatest(v_my_id, p_user_id)::text;

    update public.conversation_members cm
       set state = 'left'
      from public.conversations c
     where cm.conversation_id = c.id
       and c.direct_key = v_direct_key
       and cm.user_id = v_my_id;
  else
    delete from public.user_blocks ub
     where ub.blocker_id = v_my_id
       and ub.blocked_id = p_user_id;
  end if;
end;
$$;

revoke execute on function public.set_user_block(uuid, boolean) from public, anon;
grant execute on function public.set_user_block(uuid, boolean) to authenticated;

-- 4g. get_blocked_users(p_page_size, p_page_offset)
drop function if exists public.get_blocked_users(int, int);

create or replace function public.get_blocked_users(
  p_page_size int default 30,
  p_page_offset int default 0
)
returns table (
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  blocked_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid := auth.uid();
  v_limit int;
  v_offset int;
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  v_limit := greatest(1, least(coalesce(p_page_size, 30), 50));
  v_offset := greatest(0, coalesce(p_page_offset, 0));

  return query
  select
    ub.blocked_id as user_id,
    p.username,
    p.display_name,
    p.avatar_url,
    ub.created_at as blocked_at
  from public.user_blocks ub
  join public.profiles p on ub.blocked_id = p.id
  where ub.blocker_id = v_my_id
  order by ub.created_at desc
  limit v_limit
  offset v_offset;
end;
$$;

revoke execute on function public.get_blocked_users(int, int) from public, anon;
grant execute on function public.get_blocked_users(int, int) to authenticated;

-- 4h. get_conversations(p_filter, p_page_size, p_page_offset)
drop function if exists public.get_conversations(text, int, int);

create or replace function public.get_conversations(
  p_filter text default 'inbox',
  p_page_size int default 20,
  p_page_offset int default 0
)
returns table (
  conversation_id uuid,
  kind text,
  title text,
  other_user_id uuid,
  other_username text,
  other_display_name text,
  other_avatar_url text,
  other_is_verified boolean,
  last_message_at timestamptz,
  last_message_preview text,
  unread_count int,
  is_request boolean,
  requested_by_me boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid := auth.uid();
  v_limit int;
  v_offset int;
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if p_filter not in ('inbox', 'requests') then
    raise exception 'Invalid filter';
  end if;

  v_limit := greatest(1, least(coalesce(p_page_size, 20), 30));
  v_offset := greatest(0, coalesce(p_page_offset, 0));

  return query
  select
    c.id as conversation_id,
    c.kind,
    c.title,
    case
      when c.kind = 'direct' and other_info.user_id is not null and not other_info.is_blocked
      then other_info.user_id
      else null
    end as other_user_id,
    case
      when c.kind = 'direct' and other_info.user_id is not null and not other_info.is_blocked
      then other_info.username
      else null
    end as other_username,
    case
      when c.kind = 'direct' and other_info.user_id is not null and not other_info.is_blocked
      then other_info.display_name
      else null
    end as other_display_name,
    case
      when c.kind = 'direct' and other_info.user_id is not null and not other_info.is_blocked
      then other_info.avatar_url
      else null
    end as other_avatar_url,
    case
      when c.kind = 'direct' and other_info.user_id is not null and not other_info.is_blocked
      then other_info.is_verified
      else null
    end as other_is_verified,
    c.last_message_at,
    c.last_message_preview,
    (
      select least(count(*)::int, 99)
        from public.messages m
       where m.conversation_id = c.id
         and m.sender_id <> v_my_id
         and m.status = 'active'
         and (my_cm.last_read_at is null or m.created_at > my_cm.last_read_at)
    ) as unread_count,
    (my_cm.state = 'pending') as is_request,
    (my_cm.requested_by = v_my_id) as requested_by_me
  from public.conversations c
  join public.conversation_members my_cm
    on c.id = my_cm.conversation_id
   and my_cm.user_id = v_my_id
  left join lateral (
    select
      ocm.user_id,
      op.username,
      op.display_name,
      op.avatar_url,
      coalesce(op.is_verified, false) as is_verified,
      public.is_blocked_between(v_my_id, ocm.user_id) as is_blocked
    from public.conversation_members ocm
    join public.profiles op on ocm.user_id = op.id
    where ocm.conversation_id = c.id
      and ocm.user_id <> v_my_id
    limit 1
  ) other_info on c.kind = 'direct'
  where
    (
      p_filter = 'inbox'
      and my_cm.state = 'active'
      and (
        c.last_message_at is not null
        or (c.created_by = v_my_id and c.created_at >= (now() - interval '1 hour'))
      )
    )
    or
    (
      p_filter = 'requests'
      and my_cm.state = 'pending'
      and (my_cm.requested_by is distinct from v_my_id)
    )
  order by c.last_message_at desc nulls last, c.id desc
  limit v_limit
  offset v_offset;
end;
$$;

revoke execute on function public.get_conversations(text, int, int) from public, anon;
grant execute on function public.get_conversations(text, int, int) to authenticated;

-- 4i. get_messages(p_conversation_id, p_page_size, p_before)
drop function if exists public.get_messages(uuid, int, timestamptz);

create or replace function public.get_messages(
  p_conversation_id uuid,
  p_page_size int default 30,
  p_before timestamptz default null
)
returns table (
  message_id uuid,
  sender_id uuid,
  sender_username text,
  sender_display_name text,
  sender_avatar_url text,
  is_mine boolean,
  kind text,
  body text,
  created_at timestamptz,
  post_id uuid,
  post_thumbnail_url text,
  post_media_type text,
  post_dish_name text,
  post_place_name text,
  place_id uuid,
  place_name text,
  place_type text,
  place_cover_url text,
  place_rating_avg numeric,
  place_rating_count int,
  place_price_tier smallint
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid := auth.uid();
  v_limit int;
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if not public.is_conversation_member(p_conversation_id) then
    raise exception 'You are not part of this conversation';
  end if;

  v_limit := greatest(1, least(coalesce(p_page_size, 30), 50));

  return query
  select
    m.id as message_id,
    m.sender_id,
    sp.username as sender_username,
    sp.display_name as sender_display_name,
    sp.avatar_url as sender_avatar_url,
    (m.sender_id = v_my_id) as is_mine,
    m.kind,
    m.body,
    m.created_at,
    case
      when po.id is not null and po.status = 'active'
      then po.id
      else null
    end as post_id,
    case
      when po.id is not null and po.status = 'active'
      then coalesce(po.thumbnail_url, po.media_urls[1])
      else null
    end as post_thumbnail_url,
    case
      when po.id is not null and po.status = 'active'
      then po.media_type
      else null
    end as post_media_type,
    case
      when po.id is not null and po.status = 'active'
      then po.dish_name
      else null
    end as post_dish_name,
    case
      when po.id is not null and po.status = 'active'
      then popl.name
      else null
    end as post_place_name,
    case
      when pl.id is not null and pl.status = 'approved'
      then pl.id
      else null
    end as place_id,
    case
      when pl.id is not null and pl.status = 'approved'
      then pl.name
      else null
    end as place_name,
    case
      when pl.id is not null and pl.status = 'approved'
      then pl.place_type
      else null
    end as place_type,
    case
      when pl.id is not null and pl.status = 'approved'
      then pl.cover_url
      else null
    end as place_cover_url,
    case
      when pl.id is not null and pl.status = 'approved'
      then pl.rating_avg
      else null
    end as place_rating_avg,
    case
      when pl.id is not null and pl.status = 'approved'
      then pl.rating_count
      else null
    end as place_rating_count,
    case
      when pl.id is not null and pl.status = 'approved'
      then pl.price_tier
      else null
    end as place_price_tier
  from public.messages m
  left join public.profiles sp
    on m.sender_id = sp.id
  left join public.posts po
    on m.post_id = po.id
   and po.status = 'active'
  left join public.places popl
    on po.place_id = popl.id
   and popl.status = 'approved'
  left join public.places pl
    on m.place_id = pl.id
   and pl.status = 'approved'
  where m.conversation_id = p_conversation_id
    and m.status = 'active'
    and (p_before is null or m.created_at < p_before)
  order by m.created_at desc, m.id desc
  limit v_limit;
end;
$$;

revoke execute on function public.get_messages(uuid, int, timestamptz) from public, anon;
grant execute on function public.get_messages(uuid, int, timestamptz) to authenticated;

-- 4j. get_unread_chat_count()
drop function if exists public.get_unread_chat_count();

create or replace function public.get_unread_chat_count()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid := auth.uid();
  v_count int;
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  select least(count(*)::int, 99)
    into v_count
    from public.conversation_members cm
   where cm.user_id = v_my_id
     and cm.state = 'active'
     and exists (
       select 1
         from public.messages m
        where m.conversation_id = cm.conversation_id
          and m.sender_id <> v_my_id
          and m.status = 'active'
          and (cm.last_read_at is null or m.created_at > cm.last_read_at)
     );

  return coalesce(v_count, 0);
end;
$$;

revoke execute on function public.get_unread_chat_count() from public, anon;
grant execute on function public.get_unread_chat_count() to authenticated;

-- 4k. get_request_count()
drop function if exists public.get_request_count();

create or replace function public.get_request_count()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid := auth.uid();
  v_count int;
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  select count(*)::int
    into v_count
    from public.conversation_members cm
   where cm.user_id = v_my_id
     and cm.state = 'pending'
     and (cm.requested_by is distinct from v_my_id);

  return coalesce(v_count, 0);
end;
$$;

revoke execute on function public.get_request_count() from public, anon;
grant execute on function public.get_request_count() to authenticated;

