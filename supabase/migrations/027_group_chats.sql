-- ==============================================================================
-- Migration: 027_group_chats.sql
-- Description: Group chats, membership management, admin controls, candidates
--              discovery, and group chat queries.
-- Order of execution: 27 of 27
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. is_group_admin(p_conversation_id)
-- ------------------------------------------------------------------------------
-- Checks whether the authenticated caller has an 'active' member row with role
-- 'admin' in a conversation of kind 'group'.
-- ------------------------------------------------------------------------------
drop function if exists public.is_group_admin(uuid);

create or replace function public.is_group_admin(
  p_conversation_id uuid
)
returns boolean
language plpgsql
security definer
stable
set search_path = ''
as $$
declare
  v_my_id uuid := auth.uid();
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  return exists (
    select 1
      from public.conversations c
      join public.conversation_members cm
        on c.id = cm.conversation_id
     where c.id = p_conversation_id
       and c.kind = 'group'
       and cm.user_id = v_my_id
       and cm.state = 'active'
       and cm.role = 'admin'
  );
end;
$$;

revoke execute on function public.is_group_admin(uuid) from public, anon;
grant execute on function public.is_group_admin(uuid) to authenticated;

-- ------------------------------------------------------------------------------
-- 2. create_group(p_title, p_user_ids)
-- ------------------------------------------------------------------------------
-- Creates a new group conversation with 1 to 19 initial members (total 2 to 20).
-- Validates group title length (1 to 60 characters). Enforces mutual follows,
-- block checks, account existence, and 5 groups per 24 hours rate limit.
-- ------------------------------------------------------------------------------
drop function if exists public.create_group(text, uuid[]);

create or replace function public.create_group(
  p_title text,
  p_user_ids uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid := auth.uid();
  v_clean_title text;
  v_unique_ids uuid[];
  v_count int;
  v_daily_groups int;
  v_target_id uuid;
  v_conv_id uuid;
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  -- 1. Validate title (1 to 60 chars)
  v_clean_title := btrim(coalesce(p_title, ''));
  if char_length(v_clean_title) < 1 or char_length(v_clean_title) > 60 then
    raise exception 'Give the group a name';
  end if;

  -- 2. De-duplicate user IDs, drop nulls and caller's own ID
  select array_agg(distinct u.id)
    into v_unique_ids
    from unnest(coalesce(p_user_ids, array[]::uuid[])) as u(id)
   where u.id is not null
     and u.id <> v_my_id;

  v_count := coalesce(array_length(v_unique_ids, 1), 0);
  if v_count < 1 or v_count > 19 then
    raise exception 'Choose between 1 and 19 people';
  end if;

  -- 3. Rate limit: 5 groups per 24 hours
  select count(*)::int
    into v_daily_groups
    from public.conversations c
   where c.created_by = v_my_id
     and c.kind = 'group'
     and c.created_at >= (now() - interval '24 hours');

  if v_daily_groups >= 5 then
    raise exception 'Daily group limit reached';
  end if;

  -- 4. Validate each member
  foreach v_target_id in array v_unique_ids loop
    if not exists (
      select 1
        from public.profiles p
       where p.id = v_target_id
    ) then
      raise exception 'That account does not exist';
    end if;

    if public.is_blocked_between(v_my_id, v_target_id) then
      raise exception 'You cannot add this account';
    end if;

    if not exists (
      select 1
        from public.follows f1
       where f1.follower_id = v_my_id
         and f1.following_id = v_target_id
    ) or not exists (
      select 1
        from public.follows f2
       where f2.follower_id = v_target_id
         and f2.following_id = v_my_id
    ) then
      raise exception 'You can only add people who follow you back';
    end if;
  end loop;

  -- 5. Insert conversation
  insert into public.conversations (
    kind,
    title,
    created_by,
    direct_key,
    created_at,
    last_message_at,
    last_message_preview
  ) values (
    'group',
    v_clean_title,
    v_my_id,
    null,
    now(),
    null,
    null
  ) returning id into v_conv_id;

  -- 6. Insert caller as active admin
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
    'admin',
    'active',
    null,
    now(),
    now()
  );

  -- 7. Insert other members as active members
  foreach v_target_id in array v_unique_ids loop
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
      v_target_id,
      'member',
      'active',
      v_my_id,
      now(),
      null
    );
  end loop;

  return v_conv_id;
end;
$$;

revoke execute on function public.create_group(text, uuid[]) from public, anon;
grant execute on function public.create_group(text, uuid[]) to authenticated;

-- ------------------------------------------------------------------------------
-- 3. add_group_members(p_conversation_id, p_user_ids)
-- ------------------------------------------------------------------------------
-- Adds users to an existing group. Only group admins can add members.
-- Skips members who are already active. Re-activates left members.
-- Enforces up to 20 total active members, existence, blocks, and mutual follows.
-- Returns number of members added.
-- ------------------------------------------------------------------------------
drop function if exists public.add_group_members(uuid, uuid[]);

create or replace function public.add_group_members(
  p_conversation_id uuid,
  p_user_ids uuid[]
)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid := auth.uid();
  v_conv_kind text;
  v_unique_ids uuid[];
  v_to_add_ids uuid[];
  v_to_add_count int;
  v_current_active int;
  v_target_id uuid;
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  select c.kind
    into v_conv_kind
    from public.conversations c
   where c.id = p_conversation_id;

  if v_conv_kind is null or v_conv_kind <> 'group' then
    raise exception 'This is not a group';
  end if;

  if not public.is_group_admin(p_conversation_id) then
    raise exception 'Only group admins can do that';
  end if;

  -- De-duplicate recipient IDs, drop nulls and caller's own ID
  select array_agg(distinct u.id)
    into v_unique_ids
    from unnest(coalesce(p_user_ids, array[]::uuid[])) as u(id)
   where u.id is not null
     and u.id <> v_my_id;

  if v_unique_ids is null or coalesce(array_length(v_unique_ids, 1), 0) = 0 then
    return 0;
  end if;

  -- Skip people who are already active in the group
  select array_agg(u.id)
    into v_to_add_ids
    from unnest(v_unique_ids) as u(id)
   where not exists (
     select 1
       from public.conversation_members cm
      where cm.conversation_id = p_conversation_id
        and cm.user_id = u.id
        and cm.state = 'active'
   );

  v_to_add_count := coalesce(array_length(v_to_add_ids, 1), 0);
  if v_to_add_count = 0 then
    return 0;
  end if;

  -- Check max 20 active members limit
  select count(*)::int
    into v_current_active
    from public.conversation_members cm
   where cm.conversation_id = p_conversation_id
     and cm.state = 'active';

  if v_current_active + v_to_add_count > 20 then
    raise exception 'Groups can have up to 20 members';
  end if;

  -- Validate each member to add
  foreach v_target_id in array v_to_add_ids loop
    if not exists (
      select 1
        from public.profiles p
       where p.id = v_target_id
    ) then
      raise exception 'That account does not exist';
    end if;

    if public.is_blocked_between(v_my_id, v_target_id) then
      raise exception 'You cannot add this account';
    end if;

    if not exists (
      select 1
        from public.follows f1
       where f1.follower_id = v_my_id
         and f1.following_id = v_target_id
    ) or not exists (
      select 1
        from public.follows f2
       where f2.follower_id = v_target_id
         and f2.following_id = v_my_id
    ) then
      raise exception 'You can only add people who follow you back';
    end if;
  end loop;

  -- Insert new members or reactivate left members
  foreach v_target_id in array v_to_add_ids loop
    insert into public.conversation_members (
      conversation_id,
      user_id,
      role,
      state,
      requested_by,
      joined_at,
      last_read_at
    ) values (
      p_conversation_id,
      v_target_id,
      'member',
      'active',
      v_my_id,
      now(),
      null
    )
    on conflict (conversation_id, user_id) do update
      set state = 'active',
          role = 'member',
          requested_by = v_my_id,
          joined_at = now();
  end loop;

  return v_to_add_count;
end;
$$;

revoke execute on function public.add_group_members(uuid, uuid[]) from public, anon;
grant execute on function public.add_group_members(uuid, uuid[]) to authenticated;

-- ------------------------------------------------------------------------------
-- 4. remove_group_member(p_conversation_id, p_user_id)
-- ------------------------------------------------------------------------------
-- Removes an active member from the group. Only group admins can do that.
-- Sets member state to 'left' and role to 'member'.
-- ------------------------------------------------------------------------------
drop function if exists public.remove_group_member(uuid, uuid);

create or replace function public.remove_group_member(
  p_conversation_id uuid,
  p_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid := auth.uid();
  v_conv_kind text;
  v_target_role text;
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  select c.kind
    into v_conv_kind
    from public.conversations c
   where c.id = p_conversation_id;

  if v_conv_kind is null or v_conv_kind <> 'group' then
    raise exception 'This is not a group';
  end if;

  if not public.is_group_admin(p_conversation_id) then
    raise exception 'Only group admins can do that';
  end if;

  if p_user_id = v_my_id then
    raise exception 'Use leave to exit the group';
  end if;

  select cm.role
    into v_target_role
    from public.conversation_members cm
   where cm.conversation_id = p_conversation_id
     and cm.user_id = p_user_id
     and cm.state = 'active';

  if v_target_role is null then
    raise exception 'That person is not in the group';
  end if;

  update public.conversation_members cm
     set state = 'left',
         role = 'member'
   where cm.conversation_id = p_conversation_id
     and cm.user_id = p_user_id;
end;
$$;

revoke execute on function public.remove_group_member(uuid, uuid) from public, anon;
grant execute on function public.remove_group_member(uuid, uuid) to authenticated;

-- ------------------------------------------------------------------------------
-- 5. set_group_admin(p_conversation_id, p_user_id, p_admin)
-- ------------------------------------------------------------------------------
-- Promotes or demotes a group member to/from admin. Only group admins can do that.
-- Prevents demoting the last remaining active admin.
-- ------------------------------------------------------------------------------
drop function if exists public.set_group_admin(uuid, uuid, boolean);

create or replace function public.set_group_admin(
  p_conversation_id uuid,
  p_user_id uuid,
  p_admin boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid := auth.uid();
  v_conv_kind text;
  v_target_role text;
  v_admin_count int;
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  select c.kind
    into v_conv_kind
    from public.conversations c
   where c.id = p_conversation_id;

  if v_conv_kind is null or v_conv_kind <> 'group' then
    raise exception 'This is not a group';
  end if;

  if not public.is_group_admin(p_conversation_id) then
    raise exception 'Only group admins can do that';
  end if;

  select cm.role
    into v_target_role
    from public.conversation_members cm
   where cm.conversation_id = p_conversation_id
     and cm.user_id = p_user_id
     and cm.state = 'active';

  if v_target_role is null then
    raise exception 'That person is not in the group';
  end if;

  if not p_admin then
    select count(*)::int
      into v_admin_count
      from public.conversation_members cm
     where cm.conversation_id = p_conversation_id
       and cm.state = 'active'
       and cm.role = 'admin';

    if v_target_role = 'admin' and v_admin_count <= 1 then
      raise exception 'A group needs at least one admin';
    end if;

    update public.conversation_members cm
       set role = 'member'
     where cm.conversation_id = p_conversation_id
       and cm.user_id = p_user_id;
  else
    update public.conversation_members cm
       set role = 'admin'
     where cm.conversation_id = p_conversation_id
       and cm.user_id = p_user_id;
  end if;
end;
$$;

revoke execute on function public.set_group_admin(uuid, uuid, boolean) from public, anon;
grant execute on function public.set_group_admin(uuid, uuid, boolean) to authenticated;

-- ------------------------------------------------------------------------------
-- 6. rename_group(p_conversation_id, p_title)
-- ------------------------------------------------------------------------------
-- Renames a group conversation (1 to 60 characters). Only group admins can do that.
-- ------------------------------------------------------------------------------
drop function if exists public.rename_group(uuid, text);

create or replace function public.rename_group(
  p_conversation_id uuid,
  p_title text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid := auth.uid();
  v_conv_kind text;
  v_clean_title text;
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  select c.kind
    into v_conv_kind
    from public.conversations c
   where c.id = p_conversation_id;

  if v_conv_kind is null or v_conv_kind <> 'group' then
    raise exception 'This is not a group';
  end if;

  if not public.is_group_admin(p_conversation_id) then
    raise exception 'Only group admins can do that';
  end if;

  v_clean_title := btrim(coalesce(p_title, ''));
  if char_length(v_clean_title) < 1 or char_length(v_clean_title) > 60 then
    raise exception 'Give the group a name';
  end if;

  update public.conversations c
     set title = v_clean_title
   where c.id = p_conversation_id;
end;
$$;

revoke execute on function public.rename_group(uuid, text) from public, anon;
grant execute on function public.rename_group(uuid, text) to authenticated;

-- ------------------------------------------------------------------------------
-- 7. leave_conversation(p_conversation_id)
-- ------------------------------------------------------------------------------
-- Recreates leave_conversation. Keeps direct conversation behavior from 025.
-- For a group: sets member state to 'left' and role to 'member'. If the group
-- has no active admin left but active members remain, promotes the active
-- member with the earliest joined_at (tiebreaker: smallest user_id) to admin.
-- ------------------------------------------------------------------------------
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
  v_conv_kind text;
  v_has_active_admin boolean;
  v_next_admin_id uuid;
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  select c.kind
    into v_conv_kind
    from public.conversations c
   where c.id = p_conversation_id;

  if v_conv_kind is null then
    return;
  end if;

  if v_conv_kind = 'group' then
    update public.conversation_members cm
       set state = 'left',
           role = 'member'
     where cm.conversation_id = p_conversation_id
       and cm.user_id = v_my_id;

    -- If no active admin remains but active members exist, promote the next admin
    select exists (
      select 1
        from public.conversation_members cm
       where cm.conversation_id = p_conversation_id
         and cm.state = 'active'
         and cm.role = 'admin'
    ) into v_has_active_admin;

    if not v_has_active_admin then
      select cm.user_id
        into v_next_admin_id
        from public.conversation_members cm
       where cm.conversation_id = p_conversation_id
         and cm.state = 'active'
       order by cm.joined_at asc, cm.user_id asc
       limit 1;

      if v_next_admin_id is not null then
        update public.conversation_members cm
           set role = 'admin'
         where cm.conversation_id = p_conversation_id
           and cm.user_id = v_next_admin_id;
      end if;
    end if;
  else
    -- Direct conversation
    update public.conversation_members cm
       set state = 'left'
     where cm.conversation_id = p_conversation_id
       and cm.user_id = v_my_id;
  end if;
end;
$$;

revoke execute on function public.leave_conversation(uuid) from public, anon;
grant execute on function public.leave_conversation(uuid) to authenticated;

-- ------------------------------------------------------------------------------
-- 8. get_group_members(p_conversation_id)
-- ------------------------------------------------------------------------------
-- Returns all active members of a group conversation. Caller must be an active
-- member of the conversation. Ordered with admins first, then display_name,
-- then user_id.
-- ------------------------------------------------------------------------------
drop function if exists public.get_group_members(uuid);

create or replace function public.get_group_members(
  p_conversation_id uuid
)
returns table (
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  is_verified boolean,
  role text,
  is_me boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid := auth.uid();
  v_is_active boolean;
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  select exists (
    select 1
      from public.conversation_members cm
     where cm.conversation_id = p_conversation_id
       and cm.user_id = v_my_id
       and cm.state = 'active'
  ) into v_is_active;

  if not v_is_active then
    raise exception 'You are not part of this conversation';
  end if;

  return query
  select
    p.id as user_id,
    p.username as username,
    p.display_name as display_name,
    p.avatar_url as avatar_url,
    coalesce(p.is_verified, false) as is_verified,
    cm.role as role,
    (cm.user_id = v_my_id) as is_me
  from public.conversation_members cm
  join public.profiles p on cm.user_id = p.id
  where cm.conversation_id = p_conversation_id
    and cm.state = 'active'
  order by
    case when cm.role = 'admin' then 0 else 1 end asc,
    p.display_name asc nulls last,
    p.id asc;
end;
$$;

revoke execute on function public.get_group_members(uuid) from public, anon;
grant execute on function public.get_group_members(uuid) to authenticated;

-- ------------------------------------------------------------------------------
-- 9. get_group_candidates(p_conversation_id, p_query, p_page_size, p_page_offset)
-- ------------------------------------------------------------------------------
-- Returns candidates eligible to be added to a group: people who follow the caller
-- and whom the caller follows, excluding caller, blocked users, and existing
-- active members of p_conversation_id (when provided; caller must be admin).
-- Search query matches username or display_name case-insensitively with % and _ escaped.
-- ------------------------------------------------------------------------------
drop function if exists public.get_group_candidates(uuid, text, int, int);

create or replace function public.get_group_candidates(
  p_conversation_id uuid default null,
  p_query text default null,
  p_page_size int default 30,
  p_page_offset int default 0
)
returns table (
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  is_verified boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid := auth.uid();
  v_limit int;
  v_offset int;
  v_clean_query text;
  v_escaped_query text;
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if p_conversation_id is not null then
    if not public.is_group_admin(p_conversation_id) then
      raise exception 'Only group admins can do that';
    end if;
  end if;

  v_limit := greatest(1, least(coalesce(p_page_size, 30), 50));
  v_offset := greatest(0, coalesce(p_page_offset, 0));

  if p_query is not null and btrim(p_query) <> '' then
    v_clean_query := btrim(p_query);
    v_escaped_query := replace(replace(replace(v_clean_query, '\', '\\'), '%', '\%'), '_', '\_');
  end if;

  return query
  select
    p.id as user_id,
    p.username as username,
    p.display_name as display_name,
    p.avatar_url as avatar_url,
    coalesce(p.is_verified, false) as is_verified
  from public.profiles p
  where p.id <> v_my_id
    and exists (
      select 1
        from public.follows f1
       where f1.follower_id = v_my_id
         and f1.following_id = p.id
    )
    and exists (
      select 1
        from public.follows f2
       where f2.follower_id = p.id
         and f2.following_id = v_my_id
    )
    and not public.is_blocked_between(v_my_id, p.id)
    and (
      p_conversation_id is null
      or not exists (
        select 1
          from public.conversation_members cm
         where cm.conversation_id = p_conversation_id
           and cm.user_id = p.id
           and cm.state = 'active'
      )
    )
    and (
      v_escaped_query is null
      or p.username ilike ('%' || v_escaped_query || '%') escape '\'
      or coalesce(p.display_name, '') ilike ('%' || v_escaped_query || '%') escape '\'
    )
  order by
    p.display_name asc nulls last,
    p.id asc
  limit v_limit
  offset v_offset;
end;
$$;

revoke execute on function public.get_group_candidates(uuid, text, int, int) from public, anon;
grant execute on function public.get_group_candidates(uuid, text, int, int) to authenticated;

-- ------------------------------------------------------------------------------
-- 10. get_conversations(p_filter, p_page_size, p_page_offset) - Group Chat Support
-- ------------------------------------------------------------------------------
-- Recreates get_conversations to ensure group chats where caller is an 'active'
-- member appear in the inbox (even prior to the first message), have title set,
-- have other_* columns null, compute correct unread_count, and are never
-- categorized in the 'requests' filter.
-- ------------------------------------------------------------------------------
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
    (c.kind = 'direct' and my_cm.state = 'pending') as is_request,
    (c.kind = 'direct' and my_cm.requested_by = v_my_id) as requested_by_me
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
        or c.kind = 'group'
        or (c.created_by = v_my_id and c.created_at >= (now() - interval '1 hour'))
      )
    )
    or
    (
      p_filter = 'requests'
      and c.kind = 'direct'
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

