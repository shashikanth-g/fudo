-- ==============================================================================
-- Migration: 005_trigger_dashboard_bypass.sql
-- Description: Allow Supabase Dashboard / SQL Editor & service_role to bypass column protection triggers
-- Order of execution: 5 of 5
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Redefine protect_profile_columns() with Dashboard / service_role bypass
-- ------------------------------------------------------------------------------
create or replace function public.protect_profile_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Bypass check for direct SQL Editor, Dashboard operations, and service_role, or admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  if not public.is_admin() then
    if new.id <> old.id then
      raise exception 'Cannot modify profile id';
    end if;
    if new.is_verified is distinct from old.is_verified then
      raise exception 'Only administrators can modify verification status';
    end if;
    if new.followers_count is distinct from old.followers_count or new.following_count is distinct from old.following_count then
      raise exception 'Follower counts cannot be modified manually';
    end if;
  end if;
  return new;
end;
$$;

-- ------------------------------------------------------------------------------
-- 2. Redefine protect_place_columns() with Dashboard / service_role bypass
-- ------------------------------------------------------------------------------
create or replace function public.protect_place_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Bypass check for direct SQL Editor, Dashboard operations, and service_role, or admins
  if coalesce(auth.role(), '') in ('', 'service_role') or public.is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if not public.is_admin() then
      new.owner_id := null;
      new.rating_avg := 0.00;
      new.rating_count := 0;
      new.status := 'pending';
      new.created_by := auth.uid();
    end if;
  elsif tg_op = 'UPDATE' then
    if not public.is_admin() then
      if new.status is distinct from old.status then
        raise exception 'Only administrators can update place status';
      end if;
      if new.owner_id is distinct from old.owner_id then
        raise exception 'Only administrators can assign place ownership';
      end if;
      if new.rating_avg is distinct from old.rating_avg or new.rating_count is distinct from old.rating_count then
        raise exception 'Place ratings cannot be directly modified';
      end if;
      if new.created_by is distinct from old.created_by then
        raise exception 'Place created_by cannot be altered';
      end if;
    end if;
  end if;
  return new;
end;
$$;

-- update public.places set status = 'approved' where source = 'seed';
