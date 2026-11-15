-- ==============================================================================
-- Migration: 029_group_polls.sql
-- Description: Group polls (votes): polls, poll_options, and poll_votes tables,
--              messages kind 'poll' with poll_id, helper poll_is_open,
--              recreated delete_my_message, send_message, get_messages,
--              and RPCs create_poll, vote_poll, close_poll, get_poll, get_poll_voters.
-- Order of execution: 29 of 29
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. GROUP POLLS SCHEMA
-- ------------------------------------------------------------------------------

-- 1a. Tables: polls, poll_options, poll_votes
create table if not exists public.polls (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  status text not null default 'open' check (status in ('open', 'closed')),
  closes_at timestamptz not null,
  closed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_polls_conversation_created on public.polls (conversation_id, created_at desc);
create index if not exists idx_polls_created_by_created on public.polls (created_by, created_at desc);

create table if not exists public.poll_options (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.polls(id) on delete cascade,
  place_id uuid references public.places(id) on delete set null,
  place_name text not null,
  position smallint not null,
  constraint poll_options_poll_id_position_key unique (poll_id, position)
);

create index if not exists idx_poll_options_poll_id on public.poll_options (poll_id);

create table if not exists public.poll_votes (
  poll_id uuid not null references public.polls(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  option_id uuid not null references public.poll_options(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (poll_id, user_id)
);

create index if not exists idx_poll_votes_option_id on public.poll_votes (option_id);

-- 1b. RLS & Permissions: strict isolation, no policies, client access only via SECURITY DEFINER functions
alter table public.polls enable row level security;
alter table public.poll_options enable row level security;
alter table public.poll_votes enable row level security;

revoke all on table public.polls from anon, authenticated, public;
revoke all on table public.poll_options from anon, authenticated, public;
revoke all on table public.poll_votes from anon, authenticated, public;

-- ------------------------------------------------------------------------------
-- 2. MESSAGES POLL INTEGRATION
-- ------------------------------------------------------------------------------

-- 2a. Alter public.messages: add poll_id
alter table public.messages
  add column if not exists poll_id uuid references public.polls(id) on delete cascade;

-- 2b. Drop existing check constraints involving 'kind' column dynamically from pg_constraint
do $$
declare
  r record;
begin
  for r in (
    select conname
      from pg_constraint
     where conrelid = 'public.messages'::regclass
       and contype = 'c'
       and pg_get_constraintdef(oid) ilike '%kind%'
  ) loop
    execute 'alter table public.messages drop constraint if exists ' || quote_ident(r.conname);
  end loop;
end;
$$;

-- Drop named constraints if they already exist
alter table public.messages drop constraint if exists messages_kind_check;
alter table public.messages drop constraint if exists messages_system_event_check;
alter table public.messages drop constraint if exists messages_content_check;

-- Re-add updated check constraints
alter table public.messages add constraint messages_kind_check
  check (kind in ('text', 'post', 'place', 'system', 'poll'));

alter table public.messages add constraint messages_system_event_check
  check (system_event is null or system_event in ('created', 'joined', 'left', 'removed', 'renamed', 'admin_added', 'photo_changed'));

alter table public.messages add constraint messages_content_check
  check ((kind = 'text' and body is not null) or kind in ('post', 'place') or (kind = 'system' and system_event is not null) or (kind = 'poll' and poll_id is not null));

create index if not exists idx_messages_poll_id on public.messages (poll_id) where poll_id is not null;

-- ------------------------------------------------------------------------------
-- 3. HELPER FUNCTION: poll_is_open
-- ------------------------------------------------------------------------------

drop function if exists public.poll_is_open(uuid);

create or replace function public.poll_is_open(
  p_poll_id uuid
)
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select exists (
    select 1
      from public.polls p
     where p.id = p_poll_id
       and p.status = 'open'
       and p.closes_at > now()
  );
$$;

revoke execute on function public.poll_is_open(uuid) from public, anon, authenticated;

-- ------------------------------------------------------------------------------
-- 4. RECREATED CHAT FUNCTIONS (DELETE_MY_MESSAGE, SEND_MESSAGE, GET_MESSAGES)
-- ------------------------------------------------------------------------------

-- 4a. delete_my_message: refuses poll messages, recomputes preview including poll
drop function if exists public.delete_my_message(uuid);

create or replace function public.delete_my_message(
  p_message_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid := auth.uid();
  v_conv_id uuid;
  v_newest_kind text;
  v_newest_body text;
  v_newest_created_at timestamptz;
  v_preview text;
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  -- Locate active message owned by caller (system and poll messages cannot be deleted)
  select m.conversation_id
    into v_conv_id
    from public.messages m
   where m.id = p_message_id
     and m.sender_id = v_my_id
     and m.status = 'active'
     and m.kind not in ('system', 'poll');

  if v_conv_id is null then
    raise exception 'Message not found';
  end if;

  -- Mark message as removed
  update public.messages m
     set status = 'removed'
   where m.id = p_message_id;

  -- Recompute latest active message preview and timestamp (excluding system messages)
  select m.kind, m.body, m.created_at
    into v_newest_kind, v_newest_body, v_newest_created_at
    from public.messages m
   where m.conversation_id = v_conv_id
     and m.status = 'active'
     and m.kind in ('text', 'post', 'place', 'poll')
   order by m.created_at desc, m.id desc
   limit 1;

  if v_newest_created_at is not null then
    if v_newest_kind = 'text' then
      v_preview := substring(coalesce(v_newest_body, '') from 1 for 80);
    elsif v_newest_kind = 'post' then
      v_preview := 'Shared a post';
    elsif v_newest_kind = 'place' then
      v_preview := 'Shared a place';
    elsif v_newest_kind = 'poll' then
      v_preview := 'Started a vote';
    else
      v_preview := substring(coalesce(v_newest_body, '') from 1 for 80);
    end if;

    update public.conversations c
       set last_message_at = v_newest_created_at,
           last_message_preview = v_preview
     where c.id = v_conv_id;
  else
    update public.conversations c
       set last_message_at = null,
           last_message_preview = null
     where c.id = v_conv_id;
  end if;
end;
$$;

revoke execute on function public.delete_my_message(uuid) from public, anon;
grant execute on function public.delete_my_message(uuid) to authenticated;

-- 4b. send_message: rate limits & unanswered message request limits treat 'poll' like a normal message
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

    -- Unanswered message request limit (at most 3 messages from caller, counting text, post, place, poll)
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
         and m.sender_id = v_my_id
         and m.kind in ('text', 'post', 'place', 'poll');

      if v_sent_count >= 3 then
        raise exception 'Wait for them to accept your request';
      end if;
    end if;
  end if;

  -- Rate limit: max 20 messages per minute (counting text, post, place, poll)
  select count(*)::int
    into v_recent_count
    from public.messages m
   where m.sender_id = v_my_id
     and m.kind in ('text', 'post', 'place', 'poll')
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

-- 4c. get_messages: returns existing columns plus poll_id as the LAST column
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
  place_price_tier smallint,
  system_event text,
  target_user_id uuid,
  target_display_name text,
  target_username text,
  poll_id uuid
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
    end as place_price_tier,
    m.system_event as system_event,
    tp.id as target_user_id,
    tp.display_name as target_display_name,
    tp.username as target_username,
    m.poll_id as poll_id
  from public.messages m
  left join public.profiles sp
    on m.sender_id = sp.id
  left join public.profiles tp
    on m.target_id = tp.id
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

-- ------------------------------------------------------------------------------
-- 5. GROUP POLL FUNCTIONS
-- ------------------------------------------------------------------------------

-- 5a. create_poll: starts a group poll and inserts poll message
drop function if exists public.create_poll(uuid, text, uuid[], int);

create or replace function public.create_poll(
  p_conversation_id uuid,
  p_title text,
  p_place_ids uuid[],
  p_duration_minutes int default 360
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
  v_clean_title text;
  v_deduped_places uuid[];
  v_places_count int;
  v_approved_count int;
  v_my_polls_today int;
  v_group_open_polls int;
  v_duration int;
  v_closes_at timestamptz;
  v_poll_id uuid;
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  -- Conversation must be a group where caller is an active member
  select c.kind, cm.state
    into v_conv_kind, v_my_state
    from public.conversations c
    left join public.conversation_members cm
      on c.id = cm.conversation_id
     and cm.user_id = v_my_id
   where c.id = p_conversation_id;

  if v_conv_kind is null or v_my_state is null or v_my_state <> 'active' then
    raise exception 'You are not part of this conversation';
  end if;

  if v_conv_kind <> 'group' then
    raise exception 'Votes are for group chats';
  end if;

  -- Title validation: btrim, null or empty becomes 'Where should we eat?', max 80 chars
  v_clean_title := btrim(coalesce(p_title, ''));
  if v_clean_title = '' then
    v_clean_title := 'Where should we eat?';
  end if;

  if char_length(v_clean_title) > 80 then
    raise exception 'Title is too long';
  end if;

  -- De-duplicate p_place_ids (preserving first occurrence) and drop nulls
  select array_agg(u.id order by u.ord)
    into v_deduped_places
    from (
      select distinct on (x.elem)
        x.elem as id,
        x.ord
      from unnest(coalesce(p_place_ids, array[]::uuid[])) with ordinality as x(elem, ord)
      where x.elem is not null
      order by x.elem, x.ord
    ) u;

  v_places_count := coalesce(cardinality(v_deduped_places), 0);

  if v_places_count < 2 or v_places_count > 5 then
    raise exception 'Choose 2 to 5 places';
  end if;

  -- Every place must exist with status = 'approved'
  select count(*)::int
    into v_approved_count
    from public.places pl
   where pl.id = any(v_deduped_places)
     and pl.status = 'approved';

  if v_approved_count <> v_places_count then
    raise exception 'One of those places is not available';
  end if;

  -- Duration validation: between 15 and 1440 minutes
  v_duration := coalesce(p_duration_minutes, 360);
  if v_duration < 15 or v_duration > 1440 then
    raise exception 'Choose a time between 15 minutes and 24 hours';
  end if;

  -- Rate limit: max 5 polls per 24 hours per user
  select count(*)::int
    into v_my_polls_today
    from public.polls p
   where p.created_by = v_my_id
     and p.created_at >= (now() - interval '24 hours');

  if v_my_polls_today >= 5 then
    raise exception 'Too many votes started today';
  end if;

  -- Group limit: max 3 open polls in the group
  select count(*)::int
    into v_group_open_polls
    from public.polls p
   where p.conversation_id = p_conversation_id
     and public.poll_is_open(p.id);

  if v_group_open_polls >= 3 then
    raise exception 'This group already has 3 open votes';
  end if;

  v_closes_at := now() + (v_duration || ' minutes')::interval;

  -- Insert poll
  insert into public.polls (
    conversation_id,
    created_by,
    title,
    status,
    closes_at,
    created_at
  ) values (
    p_conversation_id,
    v_my_id,
    v_clean_title,
    'open',
    v_closes_at,
    now()
  ) returning id into v_poll_id;

  -- Insert poll options in the order of v_deduped_places
  insert into public.poll_options (
    poll_id,
    place_id,
    place_name,
    position
  )
  select
    v_poll_id,
    u.place_id,
    pl.name as place_name,
    u.pos::smallint as position
  from (
    select
      x.elem as place_id,
      x.ord as pos
    from unnest(v_deduped_places) with ordinality as x(elem, ord)
  ) u
  join public.places pl on u.place_id = pl.id
  order by u.pos;

  -- Insert poll message
  insert into public.messages (
    conversation_id,
    sender_id,
    kind,
    poll_id,
    body,
    status,
    created_at
  ) values (
    p_conversation_id,
    v_my_id,
    'poll',
    v_poll_id,
    null,
    'active',
    now()
  );

  -- Update conversation activity
  update public.conversations c
     set last_message_at = now(),
         last_message_preview = 'Started a vote'
   where c.id = p_conversation_id;

  -- Update caller's read marker
  update public.conversation_members cm
     set last_read_at = now()
   where cm.conversation_id = p_conversation_id
     and cm.user_id = v_my_id;

  return v_poll_id;
end;
$$;

revoke execute on function public.create_poll(uuid, text, uuid[], int) from public, anon;
grant execute on function public.create_poll(uuid, text, uuid[], int) to authenticated;

-- 5b. vote_poll: casts, updates, or deletes a vote on an open poll
drop function if exists public.vote_poll(uuid, uuid);

create or replace function public.vote_poll(
  p_poll_id uuid,
  p_option_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid := auth.uid();
  v_conv_id uuid;
  v_my_state text;
  v_option_exists boolean;
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  select p.conversation_id
    into v_conv_id
    from public.polls p
   where p.id = p_poll_id;

  if v_conv_id is null then
    raise exception 'That vote does not exist';
  end if;

  select cm.state
    into v_my_state
    from public.conversation_members cm
   where cm.conversation_id = v_conv_id
     and cm.user_id = v_my_id;

  if v_my_state is null or v_my_state <> 'active' then
    raise exception 'You are not part of this conversation';
  end if;

  if not public.poll_is_open(p_poll_id) then
    raise exception 'This vote has ended';
  end if;

  if p_option_id is null then
    delete from public.poll_votes pv
     where pv.poll_id = p_poll_id
       and pv.user_id = v_my_id;
  else
    select exists (
      select 1
        from public.poll_options po
       where po.id = p_option_id
         and po.poll_id = p_poll_id
    ) into v_option_exists;

    if not v_option_exists then
      raise exception 'That option does not exist';
    end if;

    insert into public.poll_votes (
      poll_id,
      user_id,
      option_id,
      created_at
    ) values (
      p_poll_id,
      v_my_id,
      p_option_id,
      now()
    )
    on conflict (poll_id, user_id) do update
      set option_id = excluded.option_id,
          created_at = now();
  end if;
end;
$$;

revoke execute on function public.vote_poll(uuid, uuid) from public, anon;
grant execute on function public.vote_poll(uuid, uuid) to authenticated;

-- 5c. close_poll: manually closes a poll before its closes_at timestamp
drop function if exists public.close_poll(uuid);

create or replace function public.close_poll(
  p_poll_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid := auth.uid();
  v_conv_id uuid;
  v_created_by uuid;
  v_my_state text;
  v_my_role text;
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  select p.conversation_id, p.created_by
    into v_conv_id, v_created_by
    from public.polls p
   where p.id = p_poll_id;

  if v_conv_id is null then
    raise exception 'That vote does not exist';
  end if;

  select cm.state, cm.role
    into v_my_state, v_my_role
    from public.conversation_members cm
   where cm.conversation_id = v_conv_id
     and cm.user_id = v_my_id;

  if not (
    (v_created_by is not distinct from v_my_id)
    or (v_my_state = 'active' and v_my_role = 'admin')
  ) then
    raise exception 'Only the creator or a group admin can end a vote';
  end if;

  if not public.poll_is_open(p_poll_id) then
    raise exception 'This vote has already ended';
  end if;

  update public.polls p
     set status = 'closed',
         closed_at = now(),
         closes_at = now()
   where p.id = p_poll_id;
end;
$$;

revoke execute on function public.close_poll(uuid) from public, anon;
grant execute on function public.close_poll(uuid) to authenticated;

-- 5d. get_poll: returns poll overview and options with vote metrics and winner detection
drop function if exists public.get_poll(uuid);

create or replace function public.get_poll(
  p_poll_id uuid
)
returns table (
  poll_id uuid,
  conversation_id uuid,
  title text,
  status text,
  closes_at timestamptz,
  created_by uuid,
  creator_display_name text,
  creator_username text,
  total_votes int,
  my_option_id uuid,
  can_close boolean,
  option_id uuid,
  option_position smallint,
  place_id uuid,
  place_name text,
  place_type text,
  place_cover_url text,
  place_rating_avg numeric,
  place_rating_count int,
  place_price_tier smallint,
  place_lat double precision,
  place_lng double precision,
  votes int,
  is_winner boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid := auth.uid();
  v_conv_id uuid;
  v_my_state text;
  v_my_role text;
  v_created_by uuid;
  v_title text;
  v_raw_status text;
  v_closes_at timestamptz;
  v_creator_display_name text;
  v_creator_username text;
  v_effective_status text;
  v_total_votes int;
  v_max_votes int;
  v_my_option_id uuid;
  v_can_close boolean;
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  select
    p.conversation_id,
    p.created_by,
    p.title,
    p.status,
    p.closes_at,
    cp.display_name,
    cp.username
  into
    v_conv_id,
    v_created_by,
    v_title,
    v_raw_status,
    v_closes_at,
    v_creator_display_name,
    v_creator_username
  from public.polls p
  left join public.profiles cp on p.created_by = cp.id
  where p.id = p_poll_id;

  if v_conv_id is null then
    raise exception 'You are not part of this conversation';
  end if;

  select cm.state, cm.role
    into v_my_state, v_my_role
    from public.conversation_members cm
   where cm.conversation_id = v_conv_id
     and cm.user_id = v_my_id;

  if v_my_state is null or v_my_state <> 'active' then
    raise exception 'You are not part of this conversation';
  end if;

  -- Effective status: 'closed' when stored status is 'closed' OR closes_at <= now()
  if v_raw_status = 'closed' or v_closes_at <= now() then
    v_effective_status := 'closed';
  else
    v_effective_status := 'open';
  end if;

  -- Can close: (I am creator or active admin) and status is 'open'
  v_can_close := (
    (v_created_by is not distinct from v_my_id or (v_my_state = 'active' and v_my_role = 'admin'))
    and v_effective_status = 'open'
  );

  -- Caller's voted option (if any)
  select pv.option_id
    into v_my_option_id
    from public.poll_votes pv
   where pv.poll_id = p_poll_id
     and pv.user_id = v_my_id
   limit 1;

  -- Total votes in the poll
  select count(*)::int
    into v_total_votes
    from public.poll_votes pv
   where pv.poll_id = p_poll_id;

  -- Max votes across all options in this poll
  select coalesce(max(sub.opt_votes), 0)::int
    into v_max_votes
    from (
      select count(pv.user_id)::int as opt_votes
        from public.poll_options po
        left join public.poll_votes pv on po.id = pv.option_id
       where po.poll_id = p_poll_id
       group by po.id
    ) sub;

  return query
  select
    p_poll_id as poll_id,
    v_conv_id as conversation_id,
    v_title as title,
    v_effective_status as status,
    v_closes_at as closes_at,
    v_created_by as created_by,
    v_creator_display_name as creator_display_name,
    v_creator_username as creator_username,
    v_total_votes as total_votes,
    v_my_option_id as my_option_id,
    v_can_close as can_close,
    po.id as option_id,
    po.position as option_position,
    pl.id as place_id,
    coalesce(pl.name, po.place_name) as place_name,
    pl.place_type as place_type,
    pl.cover_url as place_cover_url,
    pl.rating_avg as place_rating_avg,
    pl.rating_count as place_rating_count,
    pl.price_tier as place_price_tier,
    case
      when pl.location is not null
      then public.ST_Y(pl.location::public.geometry)
      else null
    end as place_lat,
    case
      when pl.location is not null
      then public.ST_X(pl.location::public.geometry)
      else null
    end as place_lng,
    coalesce(opt_votes.votes, 0)::int as votes,
    (
      v_effective_status = 'closed'
      and coalesce(opt_votes.votes, 0) > 0
      and coalesce(opt_votes.votes, 0) = v_max_votes
    ) as is_winner
  from public.poll_options po
  left join (
    select pv.option_id, count(*)::int as votes
      from public.poll_votes pv
     where pv.poll_id = p_poll_id
     group by pv.option_id
  ) opt_votes on po.id = opt_votes.option_id
  left join public.places pl
    on po.place_id = pl.id
  where po.poll_id = p_poll_id
  order by po.position asc;
end;
$$;

revoke execute on function public.get_poll(uuid) from public, anon;
grant execute on function public.get_poll(uuid) to authenticated;

-- 5e. get_poll_voters: paginated list of voters for a specific poll option
drop function if exists public.get_poll_voters(uuid, uuid, int);

create or replace function public.get_poll_voters(
  p_poll_id uuid,
  p_option_id uuid,
  p_page_size int default 30
)
returns table (
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  voted_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid := auth.uid();
  v_conv_id uuid;
  v_my_state text;
  v_option_valid boolean;
  v_limit int;
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  select p.conversation_id
    into v_conv_id
    from public.polls p
   where p.id = p_poll_id;

  if v_conv_id is null then
    raise exception 'You are not part of this conversation';
  end if;

  select cm.state
    into v_my_state
    from public.conversation_members cm
   where cm.conversation_id = v_conv_id
     and cm.user_id = v_my_id;

  if v_my_state is null or v_my_state <> 'active' then
    raise exception 'You are not part of this conversation';
  end if;

  select exists (
    select 1
      from public.poll_options po
     where po.id = p_option_id
       and po.poll_id = p_poll_id
  ) into v_option_valid;

  if not v_option_valid then
    raise exception 'That option does not exist';
  end if;

  v_limit := greatest(1, least(coalesce(p_page_size, 30), 50));

  return query
  select
    pr.id as user_id,
    pr.username,
    pr.display_name,
    pr.avatar_url,
    pv.created_at as voted_at
  from public.poll_votes pv
  join public.profiles pr on pv.user_id = pr.id
  where pv.poll_id = p_poll_id
    and pv.option_id = p_option_id
  order by pv.created_at desc, pv.user_id desc
  limit v_limit;
end;
$$;

revoke execute on function public.get_poll_voters(uuid, uuid, int) from public, anon;
grant execute on function public.get_poll_voters(uuid, uuid, int) to authenticated;
