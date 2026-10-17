-- ==============================================================================
-- Migration: 015_fix_admin_pending_places.sql
-- Description: Fixes unqualified PostGIS geometry casts in admin_list_pending_places()
--              when running under an empty search_path (set search_path = '').
-- Order of execution: 15
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- Function: public.admin_list_pending_places(p_page_size, p_page_offset)
-- Lists pending submissions (oldest first) with submitter profile & duplicate count.
-- Explicitly qualifies PostGIS geometry casts as ::public.geometry.
-- ------------------------------------------------------------------------------
drop function if exists public.admin_list_pending_places(int, int);

create or replace function public.admin_list_pending_places(
  p_page_size int default 20,
  p_page_offset int default 0
)
returns table (
  id uuid,
  name text,
  place_type text,
  address text,
  description text,
  cover_url text,
  price_tier smallint,
  diet_type text,
  place_lat double precision,
  place_lng double precision,
  created_at timestamptz,
  submitter_id uuid,
  submitter_username text,
  submitter_display_name text,
  submitter_account_type text,
  possible_duplicates int
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit int;
  v_offset int;
begin
  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  v_limit := least(greatest(coalesce(p_page_size, 20), 1), 50);
  v_offset := greatest(coalesce(p_page_offset, 0), 0);

  return query
  select
    p.id,
    p.name,
    p.place_type,
    p.address,
    p.description,
    p.cover_url,
    p.price_tier,
    p.diet_type,
    public.ST_Y(p.location::public.geometry) as place_lat,
    public.ST_X(p.location::public.geometry) as place_lng,
    p.created_at,
    sub.id as submitter_id,
    sub.username as submitter_username,
    sub.display_name as submitter_display_name,
    sub.account_type as submitter_account_type,
    (
      select count(*)::int
      from public.places d
      where d.status = 'approved'
        and d.id <> p.id
        and public.ST_DWithin(d.location, p.location, 150)
        and (
          d.name ilike ('%' || p.name || '%')
          or public.similarity(d.name, p.name) >= 0.35
        )
    ) as possible_duplicates
  from public.places p
  left join public.profiles sub on sub.id = p.created_by
  where p.status = 'pending'
  order by p.created_at asc
  limit v_limit offset v_offset;
end;
$$;

revoke execute on function public.admin_list_pending_places(int, int) from public, anon;
grant execute on function public.admin_list_pending_places(int, int) to authenticated;
