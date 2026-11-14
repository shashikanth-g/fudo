-- ==============================================================================
-- Migration: 026_chat_sharing.sql
-- Description: Chat sharing candidate discovery (get_share_targets), batch-sharing
--              RPC (share_to_users) with 1 to 5 recipient limit and isolated
--              exception blocks, and message deletion RPC (delete_my_message).
-- Order of execution: 26 of 26
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. get_share_targets(p_query, p_page_size, p_page_offset)
-- ------------------------------------------------------------------------------
-- Discovers candidates for sharing:
-- (a) Profiles the caller follows.
-- (b) The other member of each of the caller's active direct conversations.
-- Excludes the caller and any user where user blocks exist in either direction.
-- Sorts recent direct conversations with messages first, then newest message,
-- then display name, then user ID.
-- ------------------------------------------------------------------------------
drop function if exists public.get_share_targets(text, int, int);

create or replace function public.get_share_targets(
  p_query text default null,
  p_page_size int default 30,
  p_page_offset int default 0
)
returns table (
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  is_verified boolean,
  conversation_id uuid,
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
    -- Escape backslash first, then % and _ for literal matching
    v_escaped_query := replace(replace(replace(v_clean_query, '\', '\\'), '%', '\%'), '_', '\_');
  end if;

  return query
  with candidate_ids as (
    -- (a) Profiles I follow
    select f.following_id as target_id
      from public.follows f
     where f.follower_id = v_my_id

    union

    -- (b) Other member of each of my direct conversations where my member state is 'active'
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
  filtered_candidates as (
    select ci.target_id
      from candidate_ids ci
     where ci.target_id <> v_my_id
       and not public.is_blocked_between(v_my_id, ci.target_id)
  )
  select
    p.id as user_id,
    p.username as username,
    p.display_name as display_name,
    p.avatar_url as avatar_url,
    coalesce(p.is_verified, false) as is_verified,
    c.id as conversation_id,
    c.last_message_at as last_message_at,
    (c.id is not null and c.last_message_at is not null) as is_recent
  from filtered_candidates fc
  join public.profiles p
    on p.id = fc.target_id
  left join public.conversations c
    on c.direct_key = (least(v_my_id, p.id)::text || ':' || greatest(v_my_id, p.id)::text)
   and c.kind = 'direct'
  where (
    v_escaped_query is null
    or p.username ilike ('%' || v_escaped_query || '%') escape '\'
    or coalesce(p.display_name, '') ilike ('%' || v_escaped_query || '%') escape '\'
  )
  order by
    (c.id is not null and c.last_message_at is not null) desc,
    c.last_message_at desc nulls last,
    p.display_name asc nulls last,
    p.id asc
  limit v_limit
  offset v_offset;
end;
$$;

revoke execute on function public.get_share_targets(text, int, int) from public, anon;
grant execute on function public.get_share_targets(text, int, int) to authenticated;

-- ------------------------------------------------------------------------------
-- 2. share_to_users(p_user_ids, p_kind, p_post_id, p_place_id, p_body)
-- ------------------------------------------------------------------------------
-- Batches sending a post or place card to between 1 and 5 distinct users.
-- For each recipient, public.start_direct_conversation and public.send_message
-- are executed inside an isolated BEGIN ... EXCEPTION block. Failure for one
-- recipient (such as a block or rate limit) never halts or reverts sends to others.
-- ------------------------------------------------------------------------------
drop function if exists public.share_to_users(uuid[], text, uuid, uuid, text);

create or replace function public.share_to_users(
  p_user_ids uuid[],
  p_kind text,
  p_post_id uuid default null,
  p_place_id uuid default null,
  p_body text default null
)
returns table (
  target_user_id uuid,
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
  v_unique_ids uuid[];
  v_count int;
  v_target_id uuid;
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

  -- De-duplicate recipient IDs, drop null entries and drop sender's own ID
  select array_agg(distinct u.id)
    into v_unique_ids
    from unnest(coalesce(p_user_ids, array[]::uuid[])) as u(id)
   where u.id is not null
     and u.id <> v_my_id;

  v_count := coalesce(array_length(v_unique_ids, 1), 0);
  if v_count < 1 or v_count > 5 then
    raise exception 'Choose between 1 and 5 people';
  end if;

  -- The per-recipient BEGIN ... EXCEPTION block is intentional so that each
  -- recipient gets its own result row and one failure does not stop the others.
  foreach v_target_id in array v_unique_ids loop
    begin
      v_conv_id := public.start_direct_conversation(p_user_id => v_target_id);

      perform public.send_message(
        p_conversation_id => v_conv_id,
        p_kind => p_kind,
        p_body => p_body,
        p_post_id => p_post_id,
        p_place_id => p_place_id
      );

      target_user_id := v_target_id;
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

      target_user_id := v_target_id;
      ok := false;
      error := v_err_msg;
      conversation_id := null;
      return next;
    end;
  end loop;

  return;
end;
$$;

revoke execute on function public.share_to_users(uuid[], text, uuid, uuid, text) from public, anon;
grant execute on function public.share_to_users(uuid[], text, uuid, uuid, text) to authenticated;

-- ------------------------------------------------------------------------------
-- 3. delete_my_message(p_message_id)
-- ------------------------------------------------------------------------------
-- Allows the sender to unsend an active message.
-- Marks the message status as 'removed' and recomputes the conversation's
-- last_message_at and last_message_preview based on the newest remaining
-- active message in the conversation (or null if no active messages remain).
-- ------------------------------------------------------------------------------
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

  -- Locate active message owned by caller
  select m.conversation_id
    into v_conv_id
    from public.messages m
   where m.id = p_message_id
     and m.sender_id = v_my_id
     and m.status = 'active';

  if v_conv_id is null then
    raise exception 'Message not found';
  end if;

  -- Mark message as removed
  update public.messages m
     set status = 'removed'
   where m.id = p_message_id;

  -- Recompute latest active message preview and timestamp
  select m.kind, m.body, m.created_at
    into v_newest_kind, v_newest_body, v_newest_created_at
    from public.messages m
   where m.conversation_id = v_conv_id
     and m.status = 'active'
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

