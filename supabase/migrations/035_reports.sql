-- ==============================================================================
-- Migration: 035_reports.sql
-- Description: User Reporting & Content Moderation System:
--              1. Table: public.reports (user reports against posts, comments,
--                 stories, places, reviews, messages, profiles) with strict RLS isolation
--                 (no direct client policies, access exclusively via SECURITY DEFINER)
--              2. Unique index: (reporter_id, target_type, target_id) to prevent duplicate reports
--              3. Client RPC: report_content (validates content visibility, self-report block,
--                 rate limits to 20/day, captures snapshot summary & media, preserves anonymity)
--              4. Admin RPCs: admin_list_reports, admin_set_report_status, admin_open_report_count
--                 with admin_actions audit logging.
-- Order of execution: 35
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Table: public.reports
-- ------------------------------------------------------------------------------

create table if not exists public.reports (
  id uuid default gen_random_uuid() primary key,
  reporter_id uuid references public.profiles(id) on delete set null,
  target_type text not null,
  target_id uuid not null,
  target_user_id uuid references public.profiles(id) on delete set null,
  reason text not null,
  details text,
  target_summary text,
  target_media_url text,
  status text not null default 'open',
  resolution_note text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- Idempotent check constraints for public.reports
alter table public.reports drop constraint if exists reports_target_type_check;
alter table public.reports add constraint reports_target_type_check check (
  target_type in ('post', 'comment', 'story', 'place', 'review', 'message', 'profile')
);

alter table public.reports drop constraint if exists reports_reason_check;
alter table public.reports add constraint reports_reason_check check (
  reason in ('spam', 'not_food', 'inappropriate', 'abusive', 'violence', 'fake', 'copyright', 'scam', 'wrong_info', 'other')
);

alter table public.reports drop constraint if exists reports_details_check;
alter table public.reports add constraint reports_details_check check (
  details is null or char_length(details) <= 500
);

alter table public.reports drop constraint if exists reports_target_summary_check;
alter table public.reports add constraint reports_target_summary_check check (
  target_summary is null or char_length(target_summary) <= 200
);

alter table public.reports drop constraint if exists reports_status_check;
alter table public.reports add constraint reports_status_check check (
  status in ('open', 'reviewing', 'actioned', 'dismissed')
);

alter table public.reports drop constraint if exists reports_resolution_note_check;
alter table public.reports add constraint reports_resolution_note_check check (
  resolution_note is null or char_length(resolution_note) <= 500
);

-- Unique index: one report per reporter per target content item
create unique index if not exists idx_reports_unique_reporter
  on public.reports (reporter_id, target_type, target_id)
  where reporter_id is not null;

-- Operational indexes
create index if not exists idx_reports_status_created
  on public.reports (status, created_at desc);

create index if not exists idx_reports_target
  on public.reports (target_type, target_id);

create index if not exists idx_reports_target_user
  on public.reports (target_user_id);

-- Enable RLS with strict isolation (no direct client policies, access exclusively via SECURITY DEFINER)
alter table public.reports enable row level security;
revoke all on table public.reports from anon, authenticated, public;

-- ------------------------------------------------------------------------------
-- 2. Client RPC: report_content
-- Validates content existence, caller access permissions, self-report prohibition,
-- daily rate limit (20 reports/24h), and creates a snapshot report.
-- ------------------------------------------------------------------------------

drop function if exists public.report_content(text, uuid, text, text);

create or replace function public.report_content(
  p_target_type text,
  p_target_id uuid,
  p_reason text,
  p_details text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid;
  v_details text;
  v_daily_count int;
  v_target_user_id uuid;
  v_target_summary text;
  v_target_media_url text;
  v_place_owner_id uuid;
  v_place_created_by uuid;
  v_report_id uuid;
begin
  v_my_id := auth.uid();
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  -- 1. Validate target type
  if p_target_type is null or p_target_type not in (
    'post', 'comment', 'story', 'place', 'review', 'message', 'profile'
  ) then
    raise exception 'Invalid report type';
  end if;

  -- 2. Validate reason
  if p_reason is null or p_reason not in (
    'spam', 'not_food', 'inappropriate', 'abusive', 'violence',
    'fake', 'copyright', 'scam', 'wrong_info', 'other'
  ) then
    raise exception 'Choose a valid reason';
  end if;

  if p_target_id is null then
    raise exception 'That content is not available';
  end if;

  -- 3. Validate details length
  v_details := btrim(p_details);
  if v_details = '' then
    v_details := null;
  end if;

  if v_details is not null and char_length(v_details) > 500 then
    raise exception 'Details are too long';
  end if;

  -- 4. Daily rate limit (max 20 reports per user in 24 hours)
  select count(*)::int
    into v_daily_count
    from public.reports r
   where r.reporter_id = v_my_id
     and r.created_at >= (now() - interval '24 hours');

  if v_daily_count >= 20 then
    raise exception 'Too many reports today';
  end if;

  -- 5. Content lookup, visibility verification, and snapshot extraction
  case p_target_type

    when 'post' then
      select
        p.user_id,
        case
          when nullif(btrim(p.caption), '') is not null and nullif(btrim(p.dish_name), '') is not null then
            left(btrim(p.caption) || ' - ' || btrim(p.dish_name), 200)
          when nullif(btrim(p.caption), '') is not null then
            left(btrim(p.caption), 200)
          when nullif(btrim(p.dish_name), '') is not null then
            left(btrim(p.dish_name), 200)
          else null
        end,
        coalesce(p.thumbnail_url, p.media_urls[1])
      into v_target_user_id, v_target_summary, v_target_media_url
      from public.posts p
      where p.id = p_target_id
        and p.status = 'active';

      if not found then
        raise exception 'That content is not available';
      end if;

      if v_target_user_id = v_my_id then
        raise exception 'You cannot report your own content';
      end if;

    when 'comment' then
      select
        c.user_id,
        left(btrim(c.body), 200)
      into v_target_user_id, v_target_summary
      from public.post_comments c
      where c.id = p_target_id
        and c.status = 'active';

      if not found then
        raise exception 'That content is not available';
      end if;

      if v_target_user_id = v_my_id then
        raise exception 'You cannot report your own content';
      end if;

    when 'story' then
      select
        s.user_id,
        left(nullif(btrim(s.caption), ''), 200),
        coalesce(s.thumbnail_url, s.media_url)
      into v_target_user_id, v_target_summary, v_target_media_url
      from public.stories s
      where s.id = p_target_id
        and s.status = 'active'
        and s.expires_at > now()
        and public.story_is_visible(s.user_id, s.audience);

      if not found then
        raise exception 'That content is not available';
      end if;

      if v_target_user_id = v_my_id then
        raise exception 'You cannot report your own content';
      end if;

    when 'place' then
      select
        coalesce(pl.owner_id, pl.created_by),
        pl.owner_id,
        pl.created_by,
        case
          when nullif(btrim(pl.name), '') is not null and nullif(btrim(pl.address), '') is not null then
            left(btrim(pl.name) || ', ' || btrim(pl.address), 200)
          when nullif(btrim(pl.name), '') is not null then
            left(btrim(pl.name), 200)
          when nullif(btrim(pl.address), '') is not null then
            left(btrim(pl.address), 200)
          else null
        end,
        pl.cover_url
      into v_target_user_id, v_place_owner_id, v_place_created_by, v_target_summary, v_target_media_url
      from public.places pl
      where pl.id = p_target_id
        and pl.status = 'approved';

      if not found then
        raise exception 'That content is not available';
      end if;

      -- The place's own verified owner or creator cannot report it
      if (v_place_owner_id is not null and v_place_owner_id = v_my_id)
         or (v_place_owner_id is null and v_place_created_by is not null and v_place_created_by = v_my_id) then
        raise exception 'You cannot report your own content';
      end if;

    when 'review' then
      select
        r.user_id,
        left(nullif(btrim(r.body), ''), 200),
        r.media_urls[1]
      into v_target_user_id, v_target_summary, v_target_media_url
      from public.reviews r
      where r.id = p_target_id;

      if not found then
        raise exception 'That content is not available';
      end if;

      if v_target_user_id = v_my_id then
        raise exception 'You cannot report your own content';
      end if;

    when 'message' then
      select
        m.sender_id,
        case
          when m.kind = 'text' then left(coalesce(btrim(m.body), ''), 200)
          when m.kind = 'post' then 'Shared a post'
          when m.kind = 'place' then 'Shared a place'
          else 'Shared content'
        end
      into v_target_user_id, v_target_summary
      from public.messages m
      where m.id = p_target_id
        and m.status = 'active'
        and m.kind in ('text', 'post', 'place')
        and public.is_conversation_member(m.conversation_id);

      if not found then
        raise exception 'That content is not available';
      end if;

      if v_target_user_id = v_my_id then
        raise exception 'You cannot report your own content';
      end if;

    when 'profile' then
      if p_target_id = v_my_id then
        raise exception 'You cannot report your own content';
      end if;

      select
        pr.id,
        case
          when nullif(btrim(pr.display_name), '') is not null and nullif(btrim(pr.username), '') is not null then
            left(btrim(pr.display_name) || ' (@' || btrim(pr.username) || ')', 200)
          when nullif(btrim(pr.display_name), '') is not null then
            left(btrim(pr.display_name), 200)
          when nullif(btrim(pr.username), '') is not null then
            left('@' || btrim(pr.username), 200)
          else 'Profile'
        end,
        pr.avatar_url
      into v_target_user_id, v_target_summary, v_target_media_url
      from public.profiles pr
      where pr.id = p_target_id;

      if not found then
        raise exception 'That content is not available';
      end if;

  end case;

  -- 6. Insert the report (protected by unique index on reporter + target)
  begin
    insert into public.reports (
      reporter_id,
      target_type,
      target_id,
      target_user_id,
      reason,
      details,
      target_summary,
      target_media_url,
      status
    ) values (
      v_my_id,
      p_target_type,
      p_target_id,
      v_target_user_id,
      p_reason,
      v_details,
      v_target_summary,
      v_target_media_url,
      'open'
    )
    returning id into v_report_id;
  exception
    when unique_violation then
      raise exception 'You already reported this';
  end;

  return v_report_id;
end;
$$;

revoke execute on function public.report_content(text, uuid, text, text) from public, anon;
grant execute on function public.report_content(text, uuid, text, text) to authenticated;

-- ------------------------------------------------------------------------------
-- 3. Admin RPC: admin_list_reports
-- Returns paginated list of reports with reporter and target user details,
-- same-target report count, ordered oldest first for active queues ('open', 'reviewing')
-- and newest first for resolved reports.
-- ------------------------------------------------------------------------------

drop function if exists public.admin_list_reports(text, text, int, int);

create or replace function public.admin_list_reports(
  p_status text default 'open',
  p_target_type text default null,
  p_page_size int default 20,
  p_page_offset int default 0
)
returns table (
  report_id uuid,
  target_type text,
  target_id uuid,
  reason text,
  details text,
  status text,
  created_at timestamptz,
  target_summary text,
  target_media_url text,
  reporter_id uuid,
  reporter_username text,
  target_user_id uuid,
  target_username text,
  target_display_name text,
  same_target_reports int,
  resolution_note text,
  reviewed_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit int;
  v_offset int;
begin
  -- Admin authorization check
  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  -- Validate status parameter
  if p_status is null or p_status not in ('open', 'reviewing', 'actioned', 'dismissed', 'all') then
    raise exception 'Invalid status';
  end if;

  -- Validate target_type parameter
  if p_target_type is not null and p_target_type not in (
    'post', 'comment', 'story', 'place', 'review', 'message', 'profile'
  ) then
    raise exception 'Invalid report type';
  end if;

  v_limit := least(greatest(coalesce(p_page_size, 20), 1), 50);
  v_offset := greatest(coalesce(p_page_offset, 0), 0);

  return query
  select
    r.id as report_id,
    r.target_type,
    r.target_id,
    r.reason,
    r.details,
    r.status,
    r.created_at,
    r.target_summary,
    r.target_media_url,
    r.reporter_id,
    rep.username as reporter_username,
    r.target_user_id,
    tgt.username as target_username,
    tgt.display_name as target_display_name,
    (
      select count(*)::int
        from public.reports r_sub
       where r_sub.target_type = r.target_type
         and r_sub.target_id = r.target_id
    ) as same_target_reports,
    r.resolution_note,
    r.reviewed_at
  from public.reports r
  left join public.profiles rep
    on rep.id = r.reporter_id
  left join public.profiles tgt
    on tgt.id = r.target_user_id
  where (p_status = 'all' or r.status = p_status)
    and (p_target_type is null or r.target_type = p_target_type)
  order by
    case
      when r.status in ('open', 'reviewing') then 1
      else 2
    end asc,
    case
      when r.status in ('open', 'reviewing') then r.created_at
    end asc nulls last,
    case
      when r.status not in ('open', 'reviewing') then r.created_at
    end desc nulls last,
    r.id asc
  limit v_limit
  offset v_offset;
end;
$$;

revoke execute on function public.admin_list_reports(text, text, int, int) from public, anon;
grant execute on function public.admin_list_reports(text, text, int, int) to authenticated;

-- ------------------------------------------------------------------------------
-- 4. Admin RPC: admin_set_report_status
-- Transitions a report status to 'reviewing' or 'dismissed', requiring a note for dismissal,
-- records resolution metadata and writes an audit log to public.admin_actions.
-- ------------------------------------------------------------------------------

drop function if exists public.admin_set_report_status(uuid, text, text);

create or replace function public.admin_set_report_status(
  p_report_id uuid,
  p_status text,
  p_note text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid;
  v_note text;
begin
  -- Admin authorization check
  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  v_my_id := auth.uid();
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  -- Validate target status (only 'reviewing' and 'dismissed' can be set directly)
  if p_status is null or p_status not in ('reviewing', 'dismissed') then
    raise exception 'Invalid status';
  end if;

  -- Validate note for dismissal
  v_note := btrim(p_note);
  if v_note = '' then
    v_note := null;
  end if;

  if p_status = 'dismissed' and (v_note is null or char_length(v_note) < 3) then
    raise exception 'A note is required';
  end if;

  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'Resolution note is too long';
  end if;

  -- Verify existence of report
  if p_report_id is null or not exists (
    select 1
      from public.reports r
     where r.id = p_report_id
  ) then
    raise exception 'Report not found';
  end if;

  -- Update report status and resolution metadata
  update public.reports r
     set status = p_status,
         resolution_note = v_note,
         reviewed_by = v_my_id,
         reviewed_at = now()
   where r.id = p_report_id;

  -- Write audit log to public.admin_actions
  insert into public.admin_actions (
    admin_id,
    action,
    target_type,
    target_id,
    note
  ) values (
    v_my_id,
    'report_' || p_status,
    'report',
    p_report_id,
    v_note
  );

  return p_status;
end;
$$;

revoke execute on function public.admin_set_report_status(uuid, text, text) from public, anon;
grant execute on function public.admin_set_report_status(uuid, text, text) to authenticated;

-- ------------------------------------------------------------------------------
-- 5. Admin RPC: admin_open_report_count
-- Returns count of actionable reports currently with status 'open'.
-- ------------------------------------------------------------------------------

drop function if exists public.admin_open_report_count();

create or replace function public.admin_open_report_count()
returns int
language plpgsql
security definer
stable
set search_path = ''
as $$
declare
  v_count int;
begin
  -- Admin authorization check
  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  select count(*)::int
    into v_count
    from public.reports r
   where r.status = 'open';

  return coalesce(v_count, 0);
end;
$$;

revoke execute on function public.admin_open_report_count() from public, anon;
grant execute on function public.admin_open_report_count() to authenticated;
