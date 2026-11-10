-- ==============================================================================
-- Migration: 024_notifications.sql
-- Description: In-app notifications table, creation and cleanup triggers for
--              yums, comments, follows, reviews, and review replies, plus
--              client RPC functions for querying, counting, marking read,
--              and deleting notifications.
-- Order of execution: 24 of 24
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- NOTE FOR LATER:
-- Notifications older than 90 days should be deleted by a scheduled job
-- (e.g. pg_cron or Supabase Edge Function cron). Do not create the job now.
-- ------------------------------------------------------------------------------

-- ------------------------------------------------------------------------------
-- 1. Notifications Table Schema, Constraints & Indexes
-- ------------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid default gen_random_uuid() primary key,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('yum', 'comment', 'follow', 'review', 'review_reply')),
  post_id uuid references public.posts(id) on delete cascade,
  comment_id uuid references public.post_comments(id) on delete cascade,
  place_id uuid references public.places(id) on delete cascade,
  review_id uuid references public.reviews(id) on delete cascade,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint chk_notifications_not_self check (recipient_id <> actor_id)
);

-- Performance and query indexes
create index if not exists idx_notifications_recipient_created
  on public.notifications (recipient_id, created_at desc);

create index if not exists idx_notifications_recipient_unread
  on public.notifications (recipient_id)
  where read_at is null;

create index if not exists idx_notifications_post_id
  on public.notifications (post_id);

create index if not exists idx_notifications_comment_id
  on public.notifications (comment_id);

create index if not exists idx_notifications_review_id
  on public.notifications (review_id);

-- Enable Row Level Security
alter table public.notifications enable row level security;

-- Client RLS Policies: select only for the recipient. No direct insert/update/delete.
drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own"
  on public.notifications
  for select
  to authenticated
  using (recipient_id = auth.uid());

-- Revoke all direct client privileges and grant select to authenticated
revoke all on table public.notifications from anon, authenticated;
grant select on table public.notifications to authenticated;

-- ------------------------------------------------------------------------------
-- 2. Creation Triggers (AFTER INSERT, security definer, search_path = '')
-- ------------------------------------------------------------------------------

-- 2a. Post Likes (Yums)
-- Recipient = post's user_id, type 'yum', post_id.
-- Skip when actor is recipient or duplicate notification already exists.
drop trigger if exists notify_post_like_trigger on public.post_likes;
drop function if exists public.notify_post_like();

create or replace function public.notify_post_like()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_recipient_id uuid;
begin
  select p.user_id
    into v_recipient_id
    from public.posts p
   where p.id = NEW.post_id;

  if v_recipient_id is null or v_recipient_id = NEW.user_id then
    return NEW;
  end if;

  if not exists (
    select 1
      from public.notifications n
     where n.recipient_id = v_recipient_id
       and n.actor_id = NEW.user_id
       and n.type = 'yum'
       and n.post_id = NEW.post_id
  ) then
    insert into public.notifications (
      recipient_id,
      actor_id,
      type,
      post_id
    ) values (
      v_recipient_id,
      NEW.user_id,
      'yum',
      NEW.post_id
    );
  end if;

  return NEW;
end;
$$;

create trigger notify_post_like_trigger
  after insert on public.post_likes
  for each row
  execute function public.notify_post_like();

-- 2b. Post Comments
-- Recipient = post's user_id, type 'comment', post_id, comment_id.
-- Only when comment status is 'active'.
drop trigger if exists notify_post_comment_trigger on public.post_comments;
drop function if exists public.notify_post_comment();

create or replace function public.notify_post_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_recipient_id uuid;
begin
  if NEW.status <> 'active' then
    return NEW;
  end if;

  select p.user_id
    into v_recipient_id
    from public.posts p
   where p.id = NEW.post_id;

  if v_recipient_id is null or v_recipient_id = NEW.user_id then
    return NEW;
  end if;

  insert into public.notifications (
    recipient_id,
    actor_id,
    type,
    post_id,
    comment_id
  ) values (
    v_recipient_id,
    NEW.user_id,
    'comment',
    NEW.post_id,
    NEW.id
  );

  return NEW;
end;
$$;

create trigger notify_post_comment_trigger
  after insert on public.post_comments
  for each row
  execute function public.notify_post_comment();

-- 2c. Follows
-- Recipient = following_id, actor = follower_id, type 'follow'.
-- Skip when actor is recipient or duplicate notification already exists.
drop trigger if exists notify_follow_trigger on public.follows;
drop function if exists public.notify_follow();

create or replace function public.notify_follow()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if NEW.following_id = NEW.follower_id then
    return NEW;
  end if;

  if not exists (
    select 1
      from public.notifications n
     where n.recipient_id = NEW.following_id
       and n.actor_id = NEW.follower_id
       and n.type = 'follow'
  ) then
    insert into public.notifications (
      recipient_id,
      actor_id,
      type
    ) values (
      NEW.following_id,
      NEW.follower_id,
      'follow'
    );
  end if;

  return NEW;
end;
$$;

create trigger notify_follow_trigger
  after insert on public.follows
  for each row
  execute function public.notify_follow();

-- 2d. Reviews
-- Recipient = place's owner_id (skip if owner_id is null), actor = reviewer (user_id),
-- type 'review', place_id, review_id.
drop trigger if exists notify_review_trigger on public.reviews;
drop function if exists public.notify_review();

create or replace function public.notify_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid;
begin
  select pl.owner_id
    into v_owner_id
    from public.places pl
   where pl.id = NEW.place_id;

  if v_owner_id is null or v_owner_id = NEW.user_id then
    return NEW;
  end if;

  insert into public.notifications (
    recipient_id,
    actor_id,
    type,
    place_id,
    review_id
  ) values (
    v_owner_id,
    NEW.user_id,
    'review',
    NEW.place_id,
    NEW.id
  );

  return NEW;
end;
$$;

create trigger notify_review_trigger
  after insert on public.reviews
  for each row
  execute function public.notify_review();

-- 2e. Review Replies
-- Recipient = review's user_id, actor = reply's place_owner_id,
-- type 'review_reply', review_id, place_id.
drop trigger if exists notify_review_reply_trigger on public.review_replies;
drop function if exists public.notify_review_reply();

create or replace function public.notify_review_reply()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reviewer_id uuid;
  v_place_id uuid;
begin
  select r.user_id, r.place_id
    into v_reviewer_id, v_place_id
    from public.reviews r
   where r.id = NEW.review_id;

  if v_reviewer_id is null or v_reviewer_id = NEW.place_owner_id then
    return NEW;
  end if;

  insert into public.notifications (
    recipient_id,
    actor_id,
    type,
    place_id,
    review_id
  ) values (
    v_reviewer_id,
    NEW.place_owner_id,
    'review_reply',
    v_place_id,
    NEW.review_id
  );

  return NEW;
end;
$$;

create trigger notify_review_reply_trigger
  after insert on public.review_replies
  for each row
  execute function public.notify_review_reply();

-- ------------------------------------------------------------------------------
-- 3. Cleanup Triggers (AFTER DELETE, security definer, search_path = '')
-- ------------------------------------------------------------------------------

-- 3a. Post Likes Cleanup
-- Deleting a post_like removes the matching 'yum' notification.
drop trigger if exists cleanup_post_like_notification_trigger on public.post_likes;
drop function if exists public.cleanup_post_like_notification();

create or replace function public.cleanup_post_like_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.notifications n
   where n.actor_id = OLD.user_id
     and n.post_id = OLD.post_id
     and n.type = 'yum';

  return OLD;
end;
$$;

create trigger cleanup_post_like_notification_trigger
  after delete on public.post_likes
  for each row
  execute function public.cleanup_post_like_notification();

-- 3b. Follows Cleanup
-- Deleting a follow removes the matching 'follow' notification.
drop trigger if exists cleanup_follow_notification_trigger on public.follows;
drop function if exists public.cleanup_follow_notification();

create or replace function public.cleanup_follow_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.notifications n
   where n.recipient_id = OLD.following_id
     and n.actor_id = OLD.follower_id
     and n.type = 'follow';

  return OLD;
end;
$$;

create trigger cleanup_follow_notification_trigger
  after delete on public.follows
  for each row
  execute function public.cleanup_follow_notification();

-- 3c. Review Replies Cleanup
-- Deleting a review_reply removes the matching 'review_reply' notification.
drop trigger if exists cleanup_review_reply_notification_trigger on public.review_replies;
drop function if exists public.cleanup_review_reply_notification();

create or replace function public.cleanup_review_reply_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.notifications n
   where n.review_id = OLD.review_id
     and n.type = 'review_reply';

  return OLD;
end;
$$;

create trigger cleanup_review_reply_notification_trigger
  after delete on public.review_replies
  for each row
  execute function public.cleanup_review_reply_notification();

-- ------------------------------------------------------------------------------
-- 4. Client RPC Functions
-- ------------------------------------------------------------------------------

-- 4a. get_notifications()
-- Paginated notifications for the current authenticated user.
drop function if exists public.get_notifications(int, int);

create or replace function public.get_notifications(
  p_page_size int default 20,
  p_page_offset int default 0
)
returns table (
  notification_id uuid,
  type text,
  actor_id uuid,
  actor_username text,
  actor_display_name text,
  actor_avatar_url text,
  actor_is_verified boolean,
  post_id uuid,
  post_thumbnail_url text,
  place_id uuid,
  place_name text,
  comment_body text,
  is_following_actor boolean,
  is_read boolean,
  created_at timestamptz
)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_my_id uuid := auth.uid();
  v_limit int;
  v_offset int;
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  v_limit := greatest(1, least(coalesce(p_page_size, 20), 30));
  v_offset := greatest(0, coalesce(p_page_offset, 0));

  return query
  select
    n.id as notification_id,
    n.type,
    n.actor_id,
    act.username as actor_username,
    act.display_name as actor_display_name,
    act.avatar_url as actor_avatar_url,
    coalesce(act.is_verified, false) as actor_is_verified,
    n.post_id,
    coalesce(po.thumbnail_url, po.media_urls[1]) as post_thumbnail_url,
    coalesce(n.place_id, po.place_id) as place_id,
    pl.name as place_name,
    left(co.body, 120) as comment_body,
    case
      when n.type = 'follow' then exists (
        select 1
          from public.follows f
         where f.follower_id = v_my_id
           and f.following_id = n.actor_id
      )
      else false
    end as is_following_actor,
    (n.read_at is not null) as is_read,
    n.created_at
  from public.notifications n
  join public.profiles act on act.id = n.actor_id
  left join public.posts po on po.id = n.post_id
  left join public.post_comments co on co.id = n.comment_id
  left join public.places pl on pl.id = coalesce(n.place_id, po.place_id)
  where n.recipient_id = v_my_id
  order by n.created_at desc, n.id desc
  limit v_limit
  offset v_offset;
end;
$$;

revoke execute on function public.get_notifications(int, int) from public, anon;
grant execute on function public.get_notifications(int, int) to authenticated;

-- 4b. get_unread_notification_count()
-- Count of unread notifications for the current authenticated user.
drop function if exists public.get_unread_notification_count();

create or replace function public.get_unread_notification_count()
returns int
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_my_id uuid := auth.uid();
  v_count int;
begin
  if v_my_id is null then
    return 0;
  end if;

  select count(*)::int
    into v_count
    from public.notifications n
   where n.recipient_id = v_my_id
     and n.read_at is null;

  return coalesce(v_count, 0);
end;
$$;

revoke execute on function public.get_unread_notification_count() from public, anon;
grant execute on function public.get_unread_notification_count() to authenticated;

-- 4c. mark_notifications_read()
-- Marks specific unread notifications (or all if p_ids is null) as read.
drop function if exists public.mark_notifications_read(uuid[]);

create or replace function public.mark_notifications_read(
  p_ids uuid[] default null
)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_my_id uuid := auth.uid();
  v_updated_count int := 0;
begin
  if v_my_id is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  if p_ids is null then
    with updated as (
      update public.notifications
         set read_at = now()
       where recipient_id = v_my_id
         and read_at is null
      returning 1
    )
    select count(*)::int into v_updated_count from updated;
  else
    with updated as (
      update public.notifications
         set read_at = now()
       where recipient_id = v_my_id
         and read_at is null
         and id = any(p_ids)
      returning 1
    )
    select count(*)::int into v_updated_count from updated;
  end if;

  return coalesce(v_updated_count, 0);
end;
$$;

revoke execute on function public.mark_notifications_read(uuid[]) from public, anon;
grant execute on function public.mark_notifications_read(uuid[]) to authenticated;

-- 4d. delete_my_notification()
-- Deletes a specific notification belonging to the current user.
drop function if exists public.delete_my_notification(uuid);

create or replace function public.delete_my_notification(
  p_id uuid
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

  delete from public.notifications
   where id = p_id
     and recipient_id = v_my_id;
end;
$$;

revoke execute on function public.delete_my_notification(uuid) from public, anon;
grant execute on function public.delete_my_notification(uuid) to authenticated;

