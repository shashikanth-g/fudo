-- ==============================================================================
-- Migration 036: Content Moderation, User Sanctions, Notices & Appeals
-- ==============================================================================
-- Adheres to PROJECT_RULES.md:
-- 1. Safe to run twice (drop function / trigger / constraint if exists before creating; create table if not exists).
-- 2. Never schema-qualify SQL constructs like coalesce, nullif, greatest, least, btrim, char_length.
-- 3. Qualify tables (public.*) and auth constructs (auth.uid(), auth.role()).
-- 4. Output column names never clash with parameter names (all parameters start with p_).
-- 5. Qualify every column with a table alias.
-- 6. All writes happen ONLY inside SECURITY DEFINER functions (search_path = '') that check auth.uid().
-- 7. New tables get RLS on, NO policies and NO grants for anon or authenticated (revoke all).
-- 8. Client functions start with: if auth.uid() is null then raise exception 'Not signed in' using errcode = '28000'; end if;
-- 9. Admin functions start with: if not public.is_admin() then raise exception 'Not authorized' using errcode = '42501'; end if;
-- 10. Validation or enforcement triggers skip when coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin().
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Tables (RLS enabled, no policies, revoke all from anon and authenticated)
-- ------------------------------------------------------------------------------

-- 1.1 public.moderation_actions
create table if not exists public.moderation_actions (
  id uuid default gen_random_uuid() primary key,
  report_id uuid references public.reports(id) on delete set null,
  admin_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_type text not null,
  target_id uuid,
  target_user_id uuid references public.profiles(id) on delete set null,
  reason text not null,
  note text,
  snapshot jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.moderation_actions drop constraint if exists moderation_actions_action_check;
alter table public.moderation_actions add constraint moderation_actions_action_check check (
  action in ('hide', 'remove', 'warn', 'suspend', 'ban')
);

alter table public.moderation_actions drop constraint if exists moderation_actions_note_check;
alter table public.moderation_actions add constraint moderation_actions_note_check check (
  note is null or char_length(note) <= 500
);

create index if not exists moderation_actions_target_user_idx
  on public.moderation_actions (target_user_id, created_at desc);

create index if not exists moderation_actions_report_id_idx
  on public.moderation_actions (report_id);

alter table public.moderation_actions enable row level security;
revoke all on table public.moderation_actions from public, anon, authenticated;

-- 1.2 public.user_sanctions
create table if not exists public.user_sanctions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  reason text not null,
  message text not null,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  action_id uuid references public.moderation_actions(id) on delete set null,
  revoked_at timestamptz,
  revoked_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.user_sanctions drop constraint if exists user_sanctions_kind_check;
alter table public.user_sanctions add constraint user_sanctions_kind_check check (
  kind in ('suspension', 'ban')
);

alter table public.user_sanctions drop constraint if exists user_sanctions_message_check;
alter table public.user_sanctions add constraint user_sanctions_message_check check (
  char_length(message) between 1 and 500
);

create index if not exists user_sanctions_user_idx
  on public.user_sanctions (user_id, created_at desc);

alter table public.user_sanctions enable row level security;
revoke all on table public.user_sanctions from public, anon, authenticated;

-- 1.3 public.moderation_notices
create table if not exists public.moderation_notices (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  title text not null,
  body text not null,
  content_summary text,
  action_id uuid references public.moderation_actions(id) on delete set null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.moderation_notices drop constraint if exists moderation_notices_kind_check;
alter table public.moderation_notices add constraint moderation_notices_kind_check check (
  kind in ('warning', 'content_removed', 'suspension', 'ban', 'sanction_lifted', 'appeal_result')
);

create index if not exists moderation_notices_user_idx
  on public.moderation_notices (user_id, created_at desc);

alter table public.moderation_notices enable row level security;
revoke all on table public.moderation_notices from public, anon, authenticated;

-- 1.4 public.appeals
create table if not exists public.appeals (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  action_id uuid not null references public.moderation_actions(id) on delete cascade,
  message text not null,
  status text not null default 'open',
  admin_note text,
  resolved_by uuid references public.profiles(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.appeals drop constraint if exists appeals_user_action_key;
alter table public.appeals add constraint appeals_user_action_key unique (user_id, action_id);

alter table public.appeals drop constraint if exists appeals_message_check;
alter table public.appeals add constraint appeals_message_check check (
  char_length(message) between 10 and 500
);

alter table public.appeals drop constraint if exists appeals_status_check;
alter table public.appeals add constraint appeals_status_check check (
  status in ('open', 'upheld', 'overturned')
);

alter table public.appeals drop constraint if exists appeals_admin_note_check;
alter table public.appeals add constraint appeals_admin_note_check check (
  admin_note is null or char_length(admin_note) <= 500
);

create index if not exists appeals_status_created_idx
  on public.appeals (status, created_at);

alter table public.appeals enable row level security;
revoke all on table public.appeals from public, anon, authenticated;


-- ------------------------------------------------------------------------------
-- 2. Reason Texts Helper Function
-- ------------------------------------------------------------------------------

drop function if exists public.reason_title(text);

create or replace function public.reason_title(p_reason text)
returns text
language sql
immutable
security invoker
set search_path = ''
as $$
  select case p_reason
    when 'spam' then 'spam or ads'
    when 'not_food' then 'not being about food'
    when 'inappropriate' then 'nudity or sexual content'
    when 'abusive' then 'harassment or hate'
    when 'violence' then 'violence or dangerous acts'
    when 'fake' then 'being fake or misleading'
    when 'copyright' then 'copyright'
    when 'scam' then 'a scam'
    when 'wrong_info' then 'wrong place information'
    when 'other' then 'breaking the community rules'
    else 'breaking the community rules'
  end;
$$;

revoke execute on function public.reason_title(text) from public, anon, authenticated;


-- ------------------------------------------------------------------------------
-- 3. Admin Functions (SECURITY DEFINER, search_path = '', admin only)
-- ------------------------------------------------------------------------------

-- 3.1 public.admin_moderate_content
drop function if exists public.admin_moderate_content(uuid, text, text, text);

create or replace function public.admin_moderate_content(
  p_report_id uuid,
  p_action text,
  p_reason text,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid;
  v_note text;
  v_target_type text;
  v_target_id uuid;
  v_target_user_id uuid;
  v_target_summary text;
  v_status text;
  v_row_user_id uuid;
  v_prev_status text;
  v_noun text;
  v_snapshot jsonb;
  v_action_id uuid;
  v_res_note text;
  v_title text;
  v_body text;
  v_rev_place_id uuid;
  v_rev_rating int;
  v_rev_body text;
begin
  -- Admin authorization check
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  v_my_id := auth.uid();

  -- Validate action
  if p_action is null or p_action not in ('hide', 'remove') then
    raise exception 'Invalid action';
  end if;

  -- Validate reason
  if p_reason is null or p_reason not in (
    'spam', 'not_food', 'inappropriate', 'abusive', 'violence',
    'fake', 'copyright', 'scam', 'wrong_info', 'other'
  ) then
    raise exception 'Choose a valid reason';
  end if;

  -- Validate note
  v_note := nullif(btrim(p_note), '');
  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'Note is too long';
  end if;

  -- Load the report
  select
    r.target_type,
    r.target_id,
    r.target_user_id,
    r.target_summary
  into
    v_target_type,
    v_target_id,
    v_target_user_id,
    v_target_summary
  from public.reports r
  where r.id = p_report_id;

  if not found then
    raise exception 'Report not found';
  end if;

  -- Check allowed targets
  if v_target_type = 'place' then
    raise exception 'Use the places screen for places';
  elsif v_target_type = 'profile' then
    raise exception 'Use the user actions for profiles';
  elsif v_target_type not in ('post', 'comment', 'story', 'review', 'message') then
    raise exception 'Invalid report type';
  end if;

  -- 'hide' is only for post and comment
  if p_action = 'hide' and v_target_type not in ('post', 'comment') then
    raise exception 'Hide is only for posts and comments';
  end if;

  -- Admin target protection
  if v_target_user_id is not null and exists (
    select 1 from public.admins a where a.user_id = v_target_user_id
  ) then
    raise exception 'You cannot sanction an admin';
  end if;

  -- Execute target action and capture snapshot
  if v_target_type = 'post' then
    select p.status, p.user_id
    into v_status, v_row_user_id
    from public.posts p
    where p.id = v_target_id;

    if not found then
      raise exception 'That content no longer exists';
    end if;

    if v_status in ('hidden', 'removed') then
      raise exception 'Already handled';
    end if;

    v_prev_status := v_status;
    if v_target_user_id is null then
      v_target_user_id := v_row_user_id;
    end if;

    update public.posts
    set status = (case when p_action = 'hide' then 'hidden' else 'removed' end)
    where id = v_target_id;

    v_noun := 'post';
    v_snapshot := jsonb_build_object(
      'previous_status', v_prev_status,
      'summary', v_target_summary
    );

  elsif v_target_type = 'comment' then
    select c.status, c.user_id
    into v_status, v_row_user_id
    from public.post_comments c
    where c.id = v_target_id;

    if not found then
      raise exception 'That content no longer exists';
    end if;

    if v_status in ('hidden', 'removed') then
      raise exception 'Already handled';
    end if;

    v_prev_status := v_status;
    if v_target_user_id is null then
      v_target_user_id := v_row_user_id;
    end if;

    update public.post_comments
    set status = (case when p_action = 'hide' then 'hidden' else 'removed' end)
    where id = v_target_id;

    v_noun := 'comment';
    v_snapshot := jsonb_build_object(
      'previous_status', v_prev_status,
      'summary', v_target_summary
    );

  elsif v_target_type = 'story' then
    select s.status, s.user_id
    into v_status, v_row_user_id
    from public.stories s
    where s.id = v_target_id;

    if not found then
      raise exception 'That content no longer exists';
    end if;

    if v_status = 'removed' then
      raise exception 'Already handled';
    end if;

    v_prev_status := v_status;
    if v_target_user_id is null then
      v_target_user_id := v_row_user_id;
    end if;

    update public.stories
    set status = 'removed'
    where id = v_target_id;

    v_noun := 'story';
    v_snapshot := jsonb_build_object(
      'previous_status', v_prev_status,
      'summary', v_target_summary
    );

  elsif v_target_type = 'message' then
    select m.status, m.sender_id
    into v_status, v_row_user_id
    from public.messages m
    where m.id = v_target_id;

    if not found then
      raise exception 'That content no longer exists';
    end if;

    if v_status = 'removed' then
      raise exception 'Already handled';
    end if;

    v_prev_status := v_status;
    if v_target_user_id is null then
      v_target_user_id := v_row_user_id;
    end if;

    update public.messages
    set status = 'removed'
    where id = v_target_id;

    v_noun := 'message';
    v_snapshot := jsonb_build_object(
      'previous_status', v_prev_status,
      'summary', v_target_summary
    );

  elsif v_target_type = 'review' then
    select r.place_id, r.rating, r.body, r.user_id
    into v_rev_place_id, v_rev_rating, v_rev_body, v_row_user_id
    from public.reviews r
    where r.id = v_target_id;

    if not found then
      raise exception 'That content no longer exists';
    end if;

    if v_target_user_id is null then
      v_target_user_id := v_row_user_id;
    end if;

    delete from public.reviews where id = v_target_id;

    v_noun := 'review';
    v_snapshot := jsonb_build_object(
      'previous_status', 'active',
      'summary', v_target_summary,
      'place_id', v_rev_place_id,
      'rating', v_rev_rating,
      'body', v_rev_body
    );
  end if;

  -- Re-check target user admin status if resolved from content row
  if v_target_user_id is not null and exists (
    select 1 from public.admins a where a.user_id = v_target_user_id
  ) then
    raise exception 'You cannot sanction an admin';
  end if;

  -- Insert moderation_actions row
  insert into public.moderation_actions (
    report_id,
    admin_id,
    action,
    target_type,
    target_id,
    target_user_id,
    reason,
    note,
    snapshot
  ) values (
    p_report_id,
    v_my_id,
    p_action,
    v_target_type,
    v_target_id,
    v_target_user_id,
    p_reason,
    v_note,
    v_snapshot
  ) returning id into v_action_id;

  -- Set report and duplicate open/reviewing reports to 'actioned'
  v_res_note := substring(
    p_action || ': ' || p_reason || (case when v_note is not null then ' - ' || v_note else '' end)
    from 1 for 500
  );

  update public.reports r
  set status = 'actioned',
      reviewed_by = v_my_id,
      reviewed_at = now(),
      resolution_note = v_res_note
  where r.id = p_report_id
     or (r.target_type = v_target_type and r.target_id = v_target_id and r.status in ('open', 'reviewing'));

  -- Create a moderation_notices row for target user when known
  if v_target_user_id is not null then
    v_title := 'Your ' || v_noun || ' was ' || (case when p_action = 'hide' then 'hidden' else 'removed' end);
    v_body := 'It was reported for ' || public.reason_title(p_reason) || ' and our team agreed that it breaks the Fudo community rules. You can appeal this decision.';

    insert into public.moderation_notices (
      user_id,
      kind,
      title,
      body,
      content_summary,
      action_id
    ) values (
      v_target_user_id,
      'content_removed',
      v_title,
      v_body,
      v_target_summary,
      v_action_id
    );
  end if;

  -- Log to public.admin_actions
  insert into public.admin_actions (
    admin_id,
    action,
    target_type,
    target_id,
    note
  ) values (
    v_my_id,
    'moderation_' || p_action,
    v_target_type,
    v_target_id,
    v_note
  );

  return v_action_id;
end;
$$;

revoke execute on function public.admin_moderate_content(uuid, text, text, text) from public, anon;
grant execute on function public.admin_moderate_content(uuid, text, text, text) to authenticated;


-- 3.2 public.admin_warn_user
drop function if exists public.admin_warn_user(uuid, text, text, uuid);

create or replace function public.admin_warn_user(
  p_user_id uuid,
  p_reason text,
  p_message text,
  p_report_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid;
  v_message text;
  v_action_id uuid;
  v_res_note text;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  v_my_id := auth.uid();

  -- Validate reason
  if p_reason is null or p_reason not in (
    'spam', 'not_food', 'inappropriate', 'abusive', 'violence',
    'fake', 'copyright', 'scam', 'wrong_info', 'other'
  ) then
    raise exception 'Choose a valid reason';
  end if;

  -- Validate message
  v_message := nullif(btrim(p_message), '');
  if v_message is null or char_length(v_message) < 1 or char_length(v_message) > 500 then
    raise exception 'A message is required';
  end if;

  -- Target user must exist
  if not exists (select 1 from public.profiles p where p.id = p_user_id) then
    raise exception 'User not found';
  end if;

  -- Target cannot be an admin
  if exists (select 1 from public.admins a where a.user_id = p_user_id) then
    raise exception 'You cannot sanction an admin';
  end if;

  -- Insert moderation_actions
  insert into public.moderation_actions (
    report_id,
    admin_id,
    action,
    target_type,
    target_id,
    target_user_id,
    reason,
    note
  ) values (
    p_report_id,
    v_my_id,
    'warn',
    'profile',
    p_user_id,
    p_user_id,
    p_reason,
    v_message
  ) returning id into v_action_id;

  -- Insert notice
  insert into public.moderation_notices (
    user_id,
    kind,
    title,
    body,
    action_id
  ) values (
    p_user_id,
    'warning',
    'A warning from the Fudo team',
    v_message,
    v_action_id
  );

  -- Set report actioned if provided
  if p_report_id is not null then
    v_res_note := substring('warn: ' || p_reason || ' - ' || v_message from 1 for 500);
    update public.reports r
    set status = 'actioned',
        reviewed_by = v_my_id,
        reviewed_at = now(),
        resolution_note = v_res_note
    where r.id = p_report_id;
  end if;

  -- Log to admin_actions
  insert into public.admin_actions (
    admin_id,
    action,
    target_type,
    target_id,
    note
  ) values (
    v_my_id,
    'moderation_warn',
    'profile',
    p_user_id,
    v_message
  );

  return v_action_id;
end;
$$;

revoke execute on function public.admin_warn_user(uuid, text, text, uuid) from public, anon;
grant execute on function public.admin_warn_user(uuid, text, text, uuid) to authenticated;


-- 3.3 public.admin_suspend_user
drop function if exists public.admin_suspend_user(uuid, int, text, text, uuid);

create or replace function public.admin_suspend_user(
  p_user_id uuid,
  p_days int,
  p_reason text,
  p_message text,
  p_report_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid;
  v_message text;
  v_action_id uuid;
  v_sanction_id uuid;
  v_notice_body text;
  v_res_note text;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  v_my_id := auth.uid();

  -- Validate days
  if p_days is null or p_days not in (1, 3, 7, 30) then
    raise exception 'Choose 1, 3, 7 or 30 days';
  end if;

  -- Validate reason
  if p_reason is null or p_reason not in (
    'spam', 'not_food', 'inappropriate', 'abusive', 'violence',
    'fake', 'copyright', 'scam', 'wrong_info', 'other'
  ) then
    raise exception 'Choose a valid reason';
  end if;

  -- Validate message
  v_message := nullif(btrim(p_message), '');
  if v_message is null or char_length(v_message) < 1 or char_length(v_message) > 500 then
    raise exception 'A message is required';
  end if;

  -- Target user must exist
  if not exists (select 1 from public.profiles p where p.id = p_user_id) then
    raise exception 'User not found';
  end if;

  -- Target cannot be an admin
  if exists (select 1 from public.admins a where a.user_id = p_user_id) then
    raise exception 'You cannot sanction an admin';
  end if;

  -- Insert moderation_actions
  insert into public.moderation_actions (
    report_id,
    admin_id,
    action,
    target_type,
    target_id,
    target_user_id,
    reason,
    note
  ) values (
    p_report_id,
    v_my_id,
    'suspend',
    'profile',
    p_user_id,
    p_user_id,
    p_reason,
    v_message
  ) returning id into v_action_id;

  -- Insert user_sanctions
  insert into public.user_sanctions (
    user_id,
    kind,
    reason,
    message,
    starts_at,
    ends_at,
    action_id
  ) values (
    p_user_id,
    'suspension',
    p_reason,
    v_message,
    now(),
    now() + (p_days || ' days')::interval,
    v_action_id
  ) returning id into v_sanction_id;

  -- Insert notice
  v_notice_body := v_message || ' Your account is suspended for ' || p_days || ' day(s). You can still read, delete your own content and appeal.';
  insert into public.moderation_notices (
    user_id,
    kind,
    title,
    body,
    action_id
  ) values (
    p_user_id,
    'suspension',
    'Your account is suspended',
    v_notice_body,
    v_action_id
  );

  -- Set report actioned if provided
  if p_report_id is not null then
    v_res_note := substring('suspend: ' || p_reason || ' - ' || v_message from 1 for 500);
    update public.reports r
    set status = 'actioned',
        reviewed_by = v_my_id,
        reviewed_at = now(),
        resolution_note = v_res_note
    where r.id = p_report_id;
  end if;

  -- Log to admin_actions
  insert into public.admin_actions (
    admin_id,
    action,
    target_type,
    target_id,
    note
  ) values (
    v_my_id,
    'moderation_suspend',
    'profile',
    p_user_id,
    v_message
  );

  return v_sanction_id;
end;
$$;

revoke execute on function public.admin_suspend_user(uuid, int, text, text, uuid) from public, anon;
grant execute on function public.admin_suspend_user(uuid, int, text, text, uuid) to authenticated;


-- 3.4 public.admin_ban_user
drop function if exists public.admin_ban_user(uuid, text, text, uuid);

create or replace function public.admin_ban_user(
  p_user_id uuid,
  p_reason text,
  p_message text,
  p_report_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid;
  v_message text;
  v_action_id uuid;
  v_sanction_id uuid;
  v_res_note text;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  v_my_id := auth.uid();

  -- Validate reason
  if p_reason is null or p_reason not in (
    'spam', 'not_food', 'inappropriate', 'abusive', 'violence',
    'fake', 'copyright', 'scam', 'wrong_info', 'other'
  ) then
    raise exception 'Choose a valid reason';
  end if;

  -- Validate message
  v_message := nullif(btrim(p_message), '');
  if v_message is null or char_length(v_message) < 1 or char_length(v_message) > 500 then
    raise exception 'A message is required';
  end if;

  -- Target user must exist
  if not exists (select 1 from public.profiles p where p.id = p_user_id) then
    raise exception 'User not found';
  end if;

  -- Target cannot be an admin
  if exists (select 1 from public.admins a where a.user_id = p_user_id) then
    raise exception 'You cannot sanction an admin';
  end if;

  -- Insert moderation_actions
  insert into public.moderation_actions (
    report_id,
    admin_id,
    action,
    target_type,
    target_id,
    target_user_id,
    reason,
    note
  ) values (
    p_report_id,
    v_my_id,
    'ban',
    'profile',
    p_user_id,
    p_user_id,
    p_reason,
    v_message
  ) returning id into v_action_id;

  -- Insert user_sanctions
  insert into public.user_sanctions (
    user_id,
    kind,
    reason,
    message,
    starts_at,
    ends_at,
    action_id
  ) values (
    p_user_id,
    'ban',
    p_reason,
    v_message,
    now(),
    null,
    v_action_id
  ) returning id into v_sanction_id;

  -- Insert notice
  insert into public.moderation_notices (
    user_id,
    kind,
    title,
    body,
    action_id
  ) values (
    p_user_id,
    'ban',
    'Your account is banned',
    v_message,
    v_action_id
  );

  -- Set report actioned if provided
  if p_report_id is not null then
    v_res_note := substring('ban: ' || p_reason || ' - ' || v_message from 1 for 500);
    update public.reports r
    set status = 'actioned',
        reviewed_by = v_my_id,
        reviewed_at = now(),
        resolution_note = v_res_note
    where r.id = p_report_id;
  end if;

  -- Log to admin_actions
  insert into public.admin_actions (
    admin_id,
    action,
    target_type,
    target_id,
    note
  ) values (
    v_my_id,
    'moderation_ban',
    'profile',
    p_user_id,
    v_message
  );

  return v_sanction_id;
end;
$$;

revoke execute on function public.admin_ban_user(uuid, text, text, uuid) from public, anon;
grant execute on function public.admin_ban_user(uuid, text, text, uuid) to authenticated;


-- 3.5 public.admin_lift_sanction
drop function if exists public.admin_lift_sanction(uuid, text);

create or replace function public.admin_lift_sanction(
  p_sanction_id uuid,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid;
  v_user_id uuid;
  v_revoked_at timestamptz;
  v_note text;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  v_my_id := auth.uid();

  -- Validate sanction existence
  select s.user_id, s.revoked_at
  into v_user_id, v_revoked_at
  from public.user_sanctions s
  where s.id = p_sanction_id;

  if not found then
    raise exception 'Sanction not found';
  end if;

  if v_revoked_at is not null then
    raise exception 'Already lifted';
  end if;

  v_note := nullif(btrim(p_note), '');
  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'Note is too long';
  end if;

  -- Update sanction
  update public.user_sanctions s
  set revoked_at = now(),
      revoked_by = v_my_id
  where s.id = p_sanction_id;

  -- Insert notice
  insert into public.moderation_notices (
    user_id,
    kind,
    title,
    body
  ) values (
    v_user_id,
    'sanction_lifted',
    'Your account is active again',
    'Your restriction has been lifted. Please follow the community rules.'
  );

  -- Log to admin_actions
  insert into public.admin_actions (
    admin_id,
    action,
    target_type,
    target_id,
    note
  ) values (
    v_my_id,
    'moderation_lift_sanction',
    'profile',
    v_user_id,
    v_note
  );
end;
$$;

revoke execute on function public.admin_lift_sanction(uuid, text) from public, anon;
grant execute on function public.admin_lift_sanction(uuid, text) to authenticated;


-- 3.6 public.admin_user_moderation_summary
drop function if exists public.admin_user_moderation_summary(uuid);

create or replace function public.admin_user_moderation_summary(p_user_id uuid)
returns table (
  warnings int,
  removals int,
  suspensions int,
  bans int,
  active_sanction_id uuid,
  active_kind text,
  active_until timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_warnings int;
  v_removals int;
  v_suspensions int;
  v_bans int;
  v_active_id uuid;
  v_active_kind text;
  v_active_until timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  -- Target user must exist
  if not exists (select 1 from public.profiles p where p.id = p_user_id) then
    raise exception 'User not found';
  end if;

  -- Compute counts from moderation_actions
  select
    coalesce(count(*) filter (where ma.action = 'warn'), 0)::int,
    coalesce(count(*) filter (where ma.action in ('hide', 'remove')), 0)::int,
    coalesce(count(*) filter (where ma.action = 'suspend'), 0)::int,
    coalesce(count(*) filter (where ma.action = 'ban'), 0)::int
  into
    v_warnings,
    v_removals,
    v_suspensions,
    v_bans
  from public.moderation_actions ma
  where ma.target_user_id = p_user_id;

  -- Compute active sanction (prefer a ban, then the latest end)
  select s.id, s.kind, s.ends_at
  into v_active_id, v_active_kind, v_active_until
  from public.user_sanctions s
  where s.user_id = p_user_id
    and s.revoked_at is null
    and s.starts_at <= now()
    and (s.ends_at is null or s.ends_at > now())
  order by (case when s.kind = 'ban' then 1 else 2 end), s.ends_at desc nulls first, s.created_at desc
  limit 1;

  return query
  select
    v_warnings as warnings,
    v_removals as removals,
    v_suspensions as suspensions,
    v_bans as bans,
    v_active_id as active_sanction_id,
    v_active_kind as active_kind,
    v_active_until as active_until;
end;
$$;

revoke execute on function public.admin_user_moderation_summary(uuid) from public, anon;
grant execute on function public.admin_user_moderation_summary(uuid) to authenticated;


-- 3.7 public.admin_list_appeals
drop function if exists public.admin_list_appeals(text, int, int);

create or replace function public.admin_list_appeals(
  p_status text default 'open',
  p_page_size int default 20,
  p_page_offset int default 0
)
returns table (
  appeal_id uuid,
  status text,
  message text,
  created_at timestamptz,
  user_id uuid,
  username text,
  display_name text,
  action_id uuid,
  action text,
  target_type text,
  reason text,
  target_summary text,
  action_created_at timestamptz,
  admin_note text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit int;
  v_offset int;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  if p_status is null or p_status not in ('open', 'upheld', 'overturned', 'all') then
    raise exception 'Invalid status';
  end if;

  v_limit := least(greatest(coalesce(p_page_size, 20), 1), 50);
  v_offset := greatest(coalesce(p_page_offset, 0), 0);

  if p_status = 'open' then
    return query
    select
      a.id as appeal_id,
      a.status,
      a.message,
      a.created_at,
      a.user_id,
      p.username,
      p.display_name,
      ma.id as action_id,
      ma.action,
      ma.target_type,
      ma.reason,
      (ma.snapshot ->> 'summary') as target_summary,
      ma.created_at as action_created_at,
      a.admin_note
    from public.appeals a
    join public.profiles p on p.id = a.user_id
    join public.moderation_actions ma on ma.id = a.action_id
    where a.status = 'open'
    order by a.created_at asc, a.id asc
    limit v_limit
    offset v_offset;
  else
    return query
    select
      a.id as appeal_id,
      a.status,
      a.message,
      a.created_at,
      a.user_id,
      p.username,
      p.display_name,
      ma.id as action_id,
      ma.action,
      ma.target_type,
      ma.reason,
      (ma.snapshot ->> 'summary') as target_summary,
      ma.created_at as action_created_at,
      a.admin_note
    from public.appeals a
    join public.profiles p on p.id = a.user_id
    join public.moderation_actions ma on ma.id = a.action_id
    where (p_status = 'all' or a.status = p_status)
    order by a.created_at desc, a.id desc
    limit v_limit
    offset v_offset;
  end if;
end;
$$;

revoke execute on function public.admin_list_appeals(text, int, int) from public, anon;
grant execute on function public.admin_list_appeals(text, int, int) to authenticated;


-- 3.8 public.admin_open_appeal_count
drop function if exists public.admin_open_appeal_count();

create or replace function public.admin_open_appeal_count()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  select count(*)::int
  into v_count
  from public.appeals a
  where a.status = 'open';

  return coalesce(v_count, 0);
end;
$$;

revoke execute on function public.admin_open_appeal_count() from public, anon;
grant execute on function public.admin_open_appeal_count() to authenticated;


-- 3.9 public.admin_resolve_appeal
drop function if exists public.admin_resolve_appeal(uuid, text, text);

create or replace function public.admin_resolve_appeal(
  p_appeal_id uuid,
  p_decision text,
  p_note text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid;
  v_note text;
  v_user_id uuid;
  v_action_id uuid;
  v_current_status text;
  v_action text;
  v_target_type text;
  v_target_id uuid;
  v_snapshot jsonb;
  v_prev_status text;
  v_new_status text;
  v_title text;
  v_body text;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  v_my_id := auth.uid();

  -- Validate decision
  if p_decision is null or p_decision not in ('uphold', 'overturn') then
    raise exception 'Invalid decision';
  end if;

  -- Validate note
  v_note := nullif(btrim(p_note), '');
  if v_note is null or char_length(v_note) < 3 then
    raise exception 'A note is required';
  end if;
  if char_length(v_note) > 500 then
    raise exception 'Note is too long';
  end if;

  -- Load appeal
  select a.user_id, a.action_id, a.status
  into v_user_id, v_action_id, v_current_status
  from public.appeals a
  where a.id = p_appeal_id;

  if not found then
    raise exception 'Appeal not found';
  end if;

  if v_current_status is distinct from 'open' then
    raise exception 'Already resolved';
  end if;

  if p_decision = 'overturn' then
    v_new_status := 'overturned';

    -- Load moderation action
    select ma.action, ma.target_type, ma.target_id, ma.snapshot
    into v_action, v_target_type, v_target_id, v_snapshot
    from public.moderation_actions ma
    where ma.id = v_action_id;

    -- Restore content if hide or remove of post, comment, story, message (review is not restored)
    if v_action in ('hide', 'remove') then
      v_prev_status := coalesce(v_snapshot ->> 'previous_status', 'active');

      if v_target_type = 'post' then
        update public.posts set status = v_prev_status where id = v_target_id;
      elsif v_target_type = 'comment' then
        update public.post_comments set status = v_prev_status where id = v_target_id;
      elsif v_target_type = 'story' then
        update public.stories set status = v_prev_status where id = v_target_id;
      elsif v_target_type = 'message' then
        update public.messages set status = v_prev_status where id = v_target_id;
      end if;
    end if;

    -- Revoke active sanctions related to this action
    update public.user_sanctions s
    set revoked_at = now(),
        revoked_by = v_my_id
    where s.action_id = v_action_id
      and s.revoked_at is null;

  else
    v_new_status := 'upheld';
  end if;

  -- Update the appeal
  update public.appeals a
  set status = v_new_status,
      resolved_by = v_my_id,
      resolved_at = now(),
      admin_note = v_note
  where a.id = p_appeal_id;

  -- Create notice for the user
  v_title := case when v_new_status = 'overturned' then 'Your appeal was accepted' else 'Your appeal was not accepted' end;
  v_body := 'Our team reviewed your appeal. ' || v_note;

  insert into public.moderation_notices (
    user_id,
    kind,
    title,
    body,
    action_id
  ) values (
    v_user_id,
    'appeal_result',
    v_title,
    v_body,
    v_action_id
  );

  -- Log to admin_actions
  insert into public.admin_actions (
    admin_id,
    action,
    target_type,
    target_id,
    note
  ) values (
    v_my_id,
    'moderation_resolve_appeal_' || v_new_status,
    'appeal',
    p_appeal_id,
    v_note
  );

  return v_new_status;
end;
$$;

revoke execute on function public.admin_resolve_appeal(uuid, text, text) from public, anon;
grant execute on function public.admin_resolve_appeal(uuid, text, text) to authenticated;


-- ------------------------------------------------------------------------------
-- 4. User Functions (SECURITY DEFINER, search_path = '', authenticated only)
-- ------------------------------------------------------------------------------

-- 4.1 public.get_my_restriction
drop function if exists public.get_my_restriction();

create or replace function public.get_my_restriction()
returns table (
  sanction_id uuid,
  kind text,
  ends_at timestamptz,
  message text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  return query
  select
    s.id as sanction_id,
    s.kind,
    s.ends_at,
    s.message
  from public.user_sanctions s
  where s.user_id = auth.uid()
    and s.revoked_at is null
    and s.starts_at <= now()
    and (s.ends_at is null or s.ends_at > now())
  order by (case when s.kind = 'ban' then 1 else 2 end), s.ends_at desc nulls first, s.created_at desc
  limit 1;
end;
$$;

revoke execute on function public.get_my_restriction() from public, anon;
grant execute on function public.get_my_restriction() to authenticated;


-- 4.2 public.get_my_notices
drop function if exists public.get_my_notices(int, int);

create or replace function public.get_my_notices(
  p_page_size int default 20,
  p_page_offset int default 0
)
returns table (
  notice_id uuid,
  kind text,
  title text,
  body text,
  content_summary text,
  created_at timestamptz,
  is_read boolean,
  can_appeal boolean,
  appeal_status text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit int;
  v_offset int;
  v_my_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  v_my_id := auth.uid();
  v_limit := least(greatest(coalesce(p_page_size, 20), 1), 30);
  v_offset := greatest(coalesce(p_page_offset, 0), 0);

  return query
  select
    n.id as notice_id,
    n.kind,
    n.title,
    n.body,
    n.content_summary,
    n.created_at,
    (n.read_at is not null) as is_read,
    (
      n.action_id is not null
      and n.kind in ('content_removed', 'suspension', 'ban')
      and n.created_at >= (now() - interval '30 days')
      and not exists (
        select 1
        from public.appeals ap
        where ap.user_id = v_my_id
          and ap.action_id = n.action_id
      )
    ) as can_appeal,
    (
      select ap.status
      from public.appeals ap
      where ap.user_id = v_my_id
        and ap.action_id = n.action_id
      order by ap.created_at desc
      limit 1
    ) as appeal_status
  from public.moderation_notices n
  where n.user_id = v_my_id
  order by n.created_at desc, n.id desc
  limit v_limit
  offset v_offset;
end;
$$;

revoke execute on function public.get_my_notices(int, int) from public, anon;
grant execute on function public.get_my_notices(int, int) to authenticated;


-- 4.3 public.get_unread_notice_count
drop function if exists public.get_unread_notice_count();

create or replace function public.get_unread_notice_count()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  select count(*)::int
  into v_count
  from public.moderation_notices n
  where n.user_id = auth.uid()
    and n.read_at is null;

  return coalesce(v_count, 0);
end;
$$;

revoke execute on function public.get_unread_notice_count() from public, anon;
grant execute on function public.get_unread_notice_count() to authenticated;


-- 4.4 public.mark_notices_read
drop function if exists public.mark_notices_read(uuid[]);

create or replace function public.mark_notices_read(p_ids uuid[] default null)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int;
  v_my_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  v_my_id := auth.uid();

  if p_ids is null or cardinality(p_ids) = 0 then
    update public.moderation_notices n
    set read_at = now()
    where n.user_id = v_my_id
      and n.read_at is null;
  else
    update public.moderation_notices n
    set read_at = now()
    where n.user_id = v_my_id
      and n.id = any(p_ids)
      and n.read_at is null;
  end if;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke execute on function public.mark_notices_read(uuid[]) from public, anon;
grant execute on function public.mark_notices_read(uuid[]) to authenticated;


-- 4.5 public.submit_appeal
drop function if exists public.submit_appeal(uuid, text);

create or replace function public.submit_appeal(
  p_notice_id uuid,
  p_message text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid;
  v_kind text;
  v_action_id uuid;
  v_created_at timestamptz;
  v_message text;
  v_appeal_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  v_my_id := auth.uid();

  -- Notice must belong to current user
  select n.kind, n.action_id, n.created_at
  into v_kind, v_action_id, v_created_at
  from public.moderation_notices n
  where n.id = p_notice_id
    and n.user_id = v_my_id;

  if not found then
    raise exception 'Notice not found';
  end if;

  -- Must be appealable kind and within 30 days
  if v_action_id is null
     or v_kind not in ('content_removed', 'suspension', 'ban')
     or v_created_at < (now() - interval '30 days') then
    raise exception 'This decision can no longer be appealed';
  end if;

  -- Cannot appeal twice
  if exists (
    select 1
    from public.appeals ap
    where ap.user_id = v_my_id
      and ap.action_id = v_action_id
  ) then
    raise exception 'You already appealed this';
  end if;

  -- Validate message (10 to 500 characters)
  v_message := nullif(btrim(p_message), '');
  if v_message is null or char_length(v_message) < 10 then
    raise exception 'Tell us why in at least 10 characters';
  end if;
  if char_length(v_message) > 500 then
    raise exception 'Message is too long';
  end if;

  -- Insert appeal
  insert into public.appeals (
    user_id,
    action_id,
    message,
    status
  ) values (
    v_my_id,
    v_action_id,
    v_message,
    'open'
  ) returning id into v_appeal_id;

  return v_appeal_id;
end;
$$;

revoke execute on function public.submit_appeal(uuid, text) from public, anon;
grant execute on function public.submit_appeal(uuid, text) to authenticated;


-- ------------------------------------------------------------------------------
-- 5. Enforcement Function & Triggers
-- ------------------------------------------------------------------------------

-- 5.1 Private check helper: public.is_user_restricted
drop function if exists public.is_user_restricted(uuid);

create or replace function public.is_user_restricted(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_sanctions s
    where s.user_id = p_user_id
      and s.revoked_at is null
      and s.starts_at <= now()
      and (s.ends_at is null or s.ends_at > now())
  );
$$;

revoke execute on function public.is_user_restricted(uuid) from public, anon, authenticated;


-- 5.2 Trigger Function: public.enforce_not_restricted
drop function if exists public.enforce_not_restricted();

create or replace function public.enforce_not_restricted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_data jsonb;
  v_user_text text;
  v_acting_user_id uuid;
  v_sanction_kind text;
begin
  -- Bypass for SQL Editor, service_role, and admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  v_data := to_jsonb(new);

  -- Never run for rows written by system code that is not a user action (e.g. system messages)
  if coalesce(v_data ->> 'kind', '') = 'system' then
    return new;
  end if;

  -- Read acting user id from coalesce of user_id, sender_id, created_by
  v_user_text := coalesce(
    v_data ->> 'user_id',
    v_data ->> 'sender_id',
    v_data ->> 'created_by'
  );

  if v_user_text is null or v_user_text = '' then
    return new;
  end if;

  begin
    v_acting_user_id := v_user_text::uuid;
  exception when others then
    return new;
  end;

  -- Look up active sanction
  select s.kind
  into v_sanction_kind
  from public.user_sanctions s
  where s.user_id = v_acting_user_id
    and s.revoked_at is null
    and s.starts_at <= now()
    and (s.ends_at is null or s.ends_at > now())
  order by (case when s.kind = 'ban' then 1 else 2 end), s.ends_at desc nulls first, s.created_at desc
  limit 1;

  if v_sanction_kind = 'ban' then
    raise exception 'Your account is banned' using errcode = 'P0001';
  elsif v_sanction_kind = 'suspension' then
    raise exception 'Your account is suspended' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

-- 5.3 BEFORE INSERT triggers on the 7 content creation tables

-- 1. posts (user_id)
drop trigger if exists enforce_not_restricted_trigger on public.posts;
create trigger enforce_not_restricted_trigger
  before insert on public.posts
  for each row execute function public.enforce_not_restricted();

-- 2. post_comments (user_id)
drop trigger if exists enforce_not_restricted_trigger on public.post_comments;
create trigger enforce_not_restricted_trigger
  before insert on public.post_comments
  for each row execute function public.enforce_not_restricted();

-- 3. messages (sender_id; skips kind = 'system')
drop trigger if exists enforce_not_restricted_trigger on public.messages;
create trigger enforce_not_restricted_trigger
  before insert on public.messages
  for each row execute function public.enforce_not_restricted();

-- 4. stories (user_id)
drop trigger if exists enforce_not_restricted_trigger on public.stories;
create trigger enforce_not_restricted_trigger
  before insert on public.stories
  for each row execute function public.enforce_not_restricted();

-- 5. reviews (user_id)
drop trigger if exists enforce_not_restricted_trigger on public.reviews;
create trigger enforce_not_restricted_trigger
  before insert on public.reviews
  for each row execute function public.enforce_not_restricted();

-- 6. place_suggestions (user_id)
drop trigger if exists enforce_not_restricted_trigger on public.place_suggestions;
create trigger enforce_not_restricted_trigger
  before insert on public.place_suggestions
  for each row execute function public.enforce_not_restricted();

-- 7. places (created_by; skips when created_by is null)
drop trigger if exists enforce_not_restricted_trigger on public.places;
create trigger enforce_not_restricted_trigger
  before insert on public.places
  for each row execute function public.enforce_not_restricted();
