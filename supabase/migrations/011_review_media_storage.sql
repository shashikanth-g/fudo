-- ==============================================================================
-- Migration: 011_review_media_storage.sql
-- Description: Review media storage configuration & security:
--              1. Storage bucket 'review-media' (public, 2 MB limit, jpeg/png/webp)
--              2. Storage policies on storage.objects for authenticated uploads & deletions (scoped to auth.uid() folder)
--              3. Validation trigger on public.reviews ensuring media URLs belong to the uploading user
-- Order of execution: 11 of 11
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Storage Bucket: 'review-media'
-- Public bucket for user-uploaded review photos with 2 MB size limit and strict MIME types.
-- ------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'review-media',
  'review-media',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- ------------------------------------------------------------------------------
-- 2. Storage Policies on storage.objects
-- review_media_insert_own: Authenticated users can insert into their own folder (auth.uid()).
-- review_media_delete_own: Authenticated users can delete files from their own folder.
-- Note: No update policy. No list/select policy needed because the bucket is public.
-- ------------------------------------------------------------------------------
drop policy if exists "review_media_insert_own" on storage.objects;
create policy "review_media_insert_own"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'review-media'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "review_media_delete_own" on storage.objects;
create policy "review_media_delete_own"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'review-media'
  and (storage.foldername(name))[1] = auth.uid()::text
);

-- ------------------------------------------------------------------------------
-- 3. Validation Trigger: validate_review_media()
-- Validates that all URLs in public.reviews.media_urls:
--   - Start with 'https://'
--   - Contain '/storage/v1/object/public/review-media/' || new.user_id::text || '/'
-- Rejects external links and references to other users' uploaded media.
-- ------------------------------------------------------------------------------
drop trigger if exists validate_review_media_trigger on public.reviews;
drop function if exists public.validate_review_media();

create or replace function public.validate_review_media()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_url text;
  v_expected_path text;
begin
  if new.media_urls is not null and array_length(new.media_urls, 1) > 0 then
    v_expected_path := '/storage/v1/object/public/review-media/' || new.user_id::text || '/';

    foreach v_url in array new.media_urls
    loop
      if v_url is null
         or not (v_url like 'https://%')
         or position(v_expected_path in v_url) = 0 then
        raise exception 'Review photos must be uploaded through Fudo';
      end if;
    end loop;
  end if;

  return new;
end;
$$;

create trigger validate_review_media_trigger
  before insert or update on public.reviews
  for each row
  execute function public.validate_review_media();
