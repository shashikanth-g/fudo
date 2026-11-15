-- ==============================================================================
-- Migration: 028_group_polish.sql
-- Description: Group polish: system messages, group photo upload and management,
--              always-listed active groups, destination-based sharing into groups,
--              and unread/rate limit refinements for system messages.
-- Order of execution: 28 of 28
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. SYSTEM MESSAGES SCHEMA & HELPER
-- ------------------------------------------------------------------------------

-- 1a. Alter public.messages: add system_event and target_id
alter table public.messages
  add column if not exists system_event text;

alter table public.messages
  add column if not exists target_id uuid references public.profiles(id) on delete set null;

-- Drop existing check constraints involving 'kind' column dynamically from pg_constraint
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

-- Drop named constraints if they already exist from prior runs
alter table public.messages drop constraint if exists messages_kind_check;
alter table public.messages drop constraint if exists messages_system_event_check;
alter table public.messages drop constraint if exists messages_content_check;

-- Add updated check constraints
alter table public.messages add constraint messages_kind_check
  check (kind in ('text', 'post', 'place', 'system'));

alter table public.messages add constraint messages_system_event_check
  check (system_event is null or system_event in ('created', 'joined', 'left', 'removed', 'renamed', 'admin_added', 'photo_changed'));

alter table public.messages add constraint messages_content_check
  check ((kind = 'text' and body is not null) or kind in ('post', 'place') or (kind = 'system' and system_event is not null));

create index if not exists idx_messages_target_id on public.messages (target_id);
create index if not exists idx_messages_system_event on public.messages (system_event) where system_event is not null;

-- 1b. Helper: public.add_system_message
drop function if exists public.add_system_message(uuid, uuid, text, uuid, text);

create or replace function public.add_system_message(
  p_conversation_id uuid,
  p_actor_id uuid,
  p_event text,
  p_target_id uuid default null,
  p_body text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.messages (
    conversation_id,
    sender_id,
    kind,
    system_event,
    target_id,
    body,
    status,
    created_at
  ) values (
    p_conversation_id,
    p_actor_id,
    'system',
    p_event,
    p_target_id,
    p_body,
    'active',
    now()
  );
  -- Must NOT touch conversations.last_message_at or last_message_preview
end;
$$;

revoke execute on function public.add_system_message(uuid, uuid, text, uuid, text) from public, anon, authenticated;

-- ------------------------------------------------------------------------------
-- 2. RECREATE GROUP FUNCTIONS WITH SYSTEM MESSAGES
-- ------------------------------------------------------------------------------

-- 2a. create_group(p_title, p_user_ids)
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

  -- 8. Write 'created' system message (actor = me, once)
  perform public.add_system_message(
    p_conversation_id => v_conv_id,
    p_actor_id => v_my_id,
    p_event => 'created',
    p_target_id => null,
    p_body => null
  );

  return v_conv_id;
end;
$$;

revoke execute on function public.create_group(text, uuid[]) from public, anon;
grant execute on function public.create_group(text, uuid[]) to authenticated;

-- 2b. add_group_members(p_conversation_id, p_user_ids)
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

  -- Insert new members or reactivate left members and write 'joined' system message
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

    perform public.add_system_message(
      p_conversation_id => p_conversation_id,
      p_actor_id => v_my_id,
      p_event => 'joined',
      p_target_id => v_target_id,
      p_body => null
    );
  end loop;

  return v_to_add_count;
end;
$$;

revoke execute on function public.add_group_members(uuid, uuid[]) from public, anon;
grant execute on function public.add_group_members(uuid, uuid[]) to authenticated;

-- 2c. remove_group_member(p_conversation_id, p_user_id)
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

  perform public.add_system_message(
    p_conversation_id => p_conversation_id,
    p_actor_id => v_my_id,
    p_event => 'removed',
    p_target_id => p_user_id,
    p_body => null
  );
end;
$$;

revoke execute on function public.remove_group_member(uuid, uuid) from public, anon;
grant execute on function public.remove_group_member(uuid, uuid) to authenticated;

-- 2d. set_group_admin(p_conversation_id, p_user_id, p_admin)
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

    if v_target_role <> 'admin' then
      perform public.add_system_message(
        p_conversation_id => p_conversation_id,
        p_actor_id => v_my_id,
        p_event => 'admin_added',
        p_target_id => p_user_id,
        p_body => null
      );
    end if;
  end if;
end;
$$;

revoke execute on function public.set_group_admin(uuid, uuid, boolean) from public, anon;
grant execute on function public.set_group_admin(uuid, uuid, boolean) to authenticated;

-- 2e. rename_group(p_conversation_id, p_title)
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

  perform public.add_system_message(
    p_conversation_id => p_conversation_id,
    p_actor_id => v_my_id,
    p_event => 'renamed',
    p_target_id => null,
    p_body => v_clean_title
  );
end;
$$;

revoke execute on function public.rename_group(uuid, text) from public, anon;
grant execute on function public.rename_group(uuid, text) to authenticated;

-- 2f. leave_conversation(p_conversation_id)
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
    -- For groups: system message is written BEFORE membership state changes
    perform public.add_system_message(
      p_conversation_id => p_conversation_id,
      p_actor_id => v_my_id,
      p_event => 'left',
      p_target_id => null,
      p_body => null
    );

    update public.conversation_members cm
       set state = 'left',
           role = 'member'
     where cm.conversation_id = p_conversation_id
       and cm.user_id = v_my_id;

    -- If no active admin remains but active members exist, promote next admin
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

        perform public.add_system_message(
          p_conversation_id => p_conversation_id,
          p_actor_id => v_my_id,
          p_event => 'admin_added',
          p_target_id => v_next_admin_id,
          p_body => null
        );
      end if;
    end if;
  else
    -- Direct conversation: caller state set to 'left'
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
-- 3. MESSAGES & CHAT REFINEMENTS (RATE LIMITS, UNSEND, UNREAD COUNT, GET_MESSAGES)
-- ------------------------------------------------------------------------------

-- 3a. send_message: rate limits & 3-message request limit count text/post/place only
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

    -- Unanswered message request limit (at most 3 messages from caller, counting text, post, place)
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
         and m.kind in ('text', 'post', 'place');

      if v_sent_count >= 3 then
        raise exception 'Wait for them to accept your request';
      end if;
    end if;
  end if;

  -- Rate limit: max 20 messages per minute (counting text, post, place)
  select count(*)::int
    into v_recent_count
    from public.messages m
   where m.sender_id = v_my_id
     and m.kind in ('text', 'post', 'place')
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

-- 3b. delete_my_message: system messages cannot be deleted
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

  -- Locate active message owned by caller (system messages cannot be deleted)
  select m.conversation_id
    into v_conv_id
    from public.messages m
   where m.id = p_message_id
     and m.sender_id = v_my_id
     and m.status = 'active'
     and m.kind <> 'system';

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
     and m.kind in ('text', 'post', 'place')
   order by m.created_at desc, m.id desc
   limit 1;

  if v_newest_created_at is not null then
    if v_newest_kind = 'text' then
      v_preview := substring(coalesce(v_newest_body, '') from 1 for 80);
    elsif v_newest_kind = 'post' then
      v_preview := 'Shared a post';
    elsif v_newest_kind = 'place' then
      v_preview := 'Shared a place';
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

-- 3c. get_unread_chat_count: ignores system messages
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
          and m.kind <> 'system'
          and (cm.last_read_at is null or m.created_at > cm.last_read_at)
     );

  return coalesce(v_count, 0);
end;
$$;

revoke execute on function public.get_unread_chat_count() from public, anon;
grant execute on function public.get_unread_chat_count() to authenticated;

-- 3d. get_messages: returns existing columns plus system_event, target_user_id, target_display_name, target_username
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
  target_username text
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
    tp.username as target_username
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
-- 4. GROUP AVATAR & ALWAYS-LISTED ACTIVE GROUPS
-- ------------------------------------------------------------------------------

-- 4a. Add avatar_url column to public.conversations
alter table public.conversations
  add column if not exists avatar_url text;

-- 4b. Group media storage bucket & policies
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'group-media',
  'group-media',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "group_media_insert_own" on storage.objects;
create policy "group_media_insert_own"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'group-media'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "group_media_delete_own" on storage.objects;
create policy "group_media_delete_own"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'group-media'
  and (storage.foldername(name))[1] = auth.uid()::text
);

-- 4c. set_group_photo(p_conversation_id, p_avatar_url)
drop function if exists public.set_group_photo(uuid, text);

create or replace function public.set_group_photo(
  p_conversation_id uuid,
  p_avatar_url text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid := auth.uid();
  v_conv_kind text;
  v_clean_url text;
  v_expected_path text;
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

  if p_avatar_url is not null and btrim(p_avatar_url) <> '' then
    v_clean_url := btrim(p_avatar_url);
    v_expected_path := '/storage/v1/object/public/group-media/' || v_my_id::text || '/';

    if not (v_clean_url like 'https://%') or position(v_expected_path in v_clean_url) = 0 then
      raise exception 'Group photos must be uploaded through Fudo';
    end if;
  else
    v_clean_url := null;
  end if;

  update public.conversations c
     set avatar_url = v_clean_url
   where c.id = p_conversation_id;

  perform public.add_system_message(
    p_conversation_id => p_conversation_id,
    p_actor_id => v_my_id,
    p_event => 'photo_changed',
    p_target_id => null,
    p_body => null
  );
end;
$$;

revoke execute on function public.set_group_photo(uuid, text) from public, anon;
grant execute on function public.set_group_photo(uuid, text) to authenticated;

-- 4d. get_conversations: groups always listed, unread_count ignores system, adds group_avatar_url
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
  requested_by_me boolean,
  group_avatar_url text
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
         and m.kind <> 'system'
         and (my_cm.last_read_at is null or m.created_at > my_cm.last_read_at)
    ) as unread_count,
    (c.kind = 'direct' and my_cm.state = 'pending') as is_request,
    (c.kind = 'direct' and my_cm.requested_by = v_my_id) as requested_by_me,
    case
      when c.kind = 'group' then c.avatar_url
      else null
    end as group_avatar_url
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
        c.kind = 'group'
        or c.last_message_at is not null
        or (c.kind = 'direct' and c.created_by = v_my_id and c.created_at >= (now() - interval '1 hour'))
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

-- ------------------------------------------------------------------------------
-- 5. SHARING INTO GROUPS
-- ------------------------------------------------------------------------------

-- 5a. get_share_destinations(p_query, p_page_size, p_page_offset)
drop function if exists public.get_share_destinations(text, int, int);

create or replace function public.get_share_destinations(
  p_query text default null,
  p_page_size int default 30,
  p_page_offset int default 0
)
returns table (
  dest_kind text,
  user_id uuid,
  conversation_id uuid,
  title text,
  username text,
  display_name text,
  avatar_url text,
  is_verified boolean,
  member_count int,
  last_message_at timestamptz,
  is_recent boolean
)
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_my_id uuid := auth.uid();
  v_clean_query text;
  v_escaped_query text;
  v_limit int;
  v_offset int;
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  v_limit := greatest(1, least(coalesce(p_page_size, 30), 50));
  v_offset := greatest(0, coalesce(p_page_offset, 0));

  if p_query is not null and btrim(p_query) <> '' then
    v_clean_query := btrim(p_query);
    v_escaped_query := replace(replace(replace(v_clean_query, '\', '\\'), '%', '\%'), '_', '\_');
  end if;

  return query
  with candidate_person_ids as (
    -- (a) Profiles caller follows
    select f.following_id as target_id
      from public.follows f
     where f.follower_id = v_my_id

    union

    -- (b) Other member of each active direct conversation
    select cm_other.user_id as target_id
      from public.conversations c
      join public.conversation_members cm_me
        on cm_me.conversation_id = c.id
       and cm_me.user_id = v_my_id
       and cm_me.state = 'active'
      join public.conversation_members cm_other
        on cm_other.conversation_id = c.id
       and cm_other.user_id <> v_my_id
     where c.kind = 'direct'
  ),
  filtered_persons as (
    select cpi.target_id
      from candidate_person_ids cpi
     where cpi.target_id <> v_my_id
       and not public.is_blocked_between(v_my_id, cpi.target_id)
  ),
  person_destinations as (
    select
      'person'::text as dest_kind,
      p.id as user_id,
      c.id as conversation_id,
      null::text as title,
      p.username as username,
      p.display_name as display_name,
      p.avatar_url as avatar_url,
      coalesce(p.is_verified, false) as is_verified,
      null::int as member_count,
      c.last_message_at as last_message_at,
      (c.id is not null and c.last_message_at is not null) as is_recent,
      coalesce(p.display_name, p.username) as sort_name,
      p.id as sort_id
    from filtered_persons fp
    join public.profiles p
      on p.id = fp.target_id
    left join public.conversations c
      on c.direct_key = (least(v_my_id, p.id)::text || ':' || greatest(v_my_id, p.id)::text)
     and c.kind = 'direct'
    where (
      v_escaped_query is null
      or p.username ilike ('%' || v_escaped_query || '%') escape '\'
      or coalesce(p.display_name, '') ilike ('%' || v_escaped_query || '%') escape '\'
    )
  ),
  group_destinations as (
    select
      'group'::text as dest_kind,
      null::uuid as user_id,
      c.id as conversation_id,
      c.title as title,
      null::text as username,
      null::text as display_name,
      c.avatar_url as avatar_url,
      false as is_verified,
      (
        select count(*)::int
          from public.conversation_members gcm
         where gcm.conversation_id = c.id
           and gcm.state = 'active'
      ) as member_count,
      c.last_message_at as last_message_at,
      (c.last_message_at is not null) as is_recent,
      c.title as sort_name,
      c.id as sort_id
    from public.conversations c
    join public.conversation_members cm_me
      on cm_me.conversation_id = c.id
     and cm_me.user_id = v_my_id
     and cm_me.state = 'active'
    where c.kind = 'group'
      and (
        v_escaped_query is null
        or c.title ilike ('%' || v_escaped_query || '%') escape '\'
      )
  ),
  all_destinations as (
    select * from person_destinations
    union all
    select * from group_destinations
  )
  select
    ad.dest_kind,
    ad.user_id,
    ad.conversation_id,
    ad.title,
    ad.username,
    ad.display_name,
    ad.avatar_url,
    ad.is_verified,
    ad.member_count,
    ad.last_message_at,
    ad.is_recent
  from all_destinations ad
  order by
    ad.is_recent desc,
    ad.last_message_at desc nulls last,
    ad.sort_name asc nulls last,
    ad.sort_id asc
  limit v_limit
  offset v_offset;
end;
$$;

revoke execute on function public.get_share_destinations(text, int, int) from public, anon;
grant execute on function public.get_share_destinations(text, int, int) to authenticated;

-- 5b. share_to_destinations(p_user_ids, p_conversation_ids, p_kind, p_post_id, p_place_id, p_body)
drop function if exists public.share_to_destinations(uuid[], uuid[], text, uuid, uuid, text);

create or replace function public.share_to_destinations(
  p_user_ids uuid[],
  p_conversation_ids uuid[],
  p_kind text,
  p_post_id uuid default null,
  p_place_id uuid default null,
  p_body text default null
)
returns table (
  dest_user_id uuid,
  dest_conversation_id uuid,
  ok boolean,
  error text,
  conversation_id uuid
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid := auth.uid();
  v_unique_user_ids uuid[];
  v_unique_conv_ids uuid[];
  v_total_count int;
  v_target_user_id uuid;
  v_target_conv_id uuid;
  v_conv_id uuid;
  v_err_msg text;
  v_sqlstate text;
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if p_kind not in ('post', 'place') then
    raise exception 'Invalid share type';
  end if;

  -- De-duplicate user IDs, drop nulls and sender's own ID
  select array_agg(distinct u.id)
    into v_unique_user_ids
    from unnest(coalesce(p_user_ids, array[]::uuid[])) as u(id)
   where u.id is not null
     and u.id <> v_my_id;

  -- De-duplicate conversation IDs, drop nulls
  select array_agg(distinct c.id)
    into v_unique_conv_ids
    from unnest(coalesce(p_conversation_ids, array[]::uuid[])) as c(id)
   where c.id is not null;

  v_total_count := coalesce(array_length(v_unique_user_ids, 1), 0) + coalesce(array_length(v_unique_conv_ids, 1), 0);
  if v_total_count < 1 or v_total_count > 5 then
    raise exception 'Choose between 1 and 5 people';
  end if;

  -- 1. Share to individual users (start_direct_conversation + send_message)
  if v_unique_user_ids is not null then
    foreach v_target_user_id in array v_unique_user_ids loop
      begin
        v_conv_id := public.start_direct_conversation(p_user_id => v_target_user_id);

        perform public.send_message(
          p_conversation_id => v_conv_id,
          p_kind => p_kind,
          p_body => p_body,
          p_post_id => p_post_id,
          p_place_id => p_place_id
        );

        dest_user_id := v_target_user_id;
        dest_conversation_id := null;
        ok := true;
        error := null;
        conversation_id := v_conv_id;
        return next;
      exception when others then
        v_sqlstate := sqlstate;
        if v_sqlstate = 'P0001' then
          v_err_msg := sqlerrm;
        else
          v_err_msg := 'Could not send';
        end if;

        dest_user_id := v_target_user_id;
        dest_conversation_id := null;
        ok := false;
        error := v_err_msg;
        conversation_id := null;
        return next;
      end;
    end loop;
  end if;

  -- 2. Share to conversations (group or existing conversation: send_message directly)
  if v_unique_conv_ids is not null then
    foreach v_target_conv_id in array v_unique_conv_ids loop
      begin
        perform public.send_message(
          p_conversation_id => v_target_conv_id,
          p_kind => p_kind,
          p_body => p_body,
          p_post_id => p_post_id,
          p_place_id => p_place_id
        );

        dest_user_id := null;
        dest_conversation_id := v_target_conv_id;
        ok := true;
        error := null;
        conversation_id := v_target_conv_id;
        return next;
      exception when others then
        v_sqlstate := sqlstate;
        if v_sqlstate = 'P0001' then
          v_err_msg := sqlerrm;
        else
          v_err_msg := 'Could not send';
        end if;

        dest_user_id := null;
        dest_conversation_id := v_target_conv_id;
        ok := false;
        error := v_err_msg;
        conversation_id := null;
        return next;
      end;
    end loop;
  end if;

  return;
end;
$$;

revoke execute on function public.share_to_destinations(uuid[], uuid[], text, uuid, uuid, text) from public, anon;
grant execute on function public.share_to_destinations(uuid[], uuid[], text, uuid, uuid, text) to authenticated;
