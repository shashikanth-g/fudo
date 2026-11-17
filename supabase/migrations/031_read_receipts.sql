-- ==============================================================================
-- Migration: 031_read_receipts.sql
-- Description: Read Receipts and Unread Logic Audit:
--              1. Function: public.get_conversation_reads(p_conversation_id uuid)
--                 Returns other active members' read timestamps (user_id, last_read_at).
--              2. Audit of mark_conversation_read, get_unread_chat_count, and get_conversations:
--                 Verified that all three strictly adhere to the unified unread rule:
--                 (sender_id <> auth.uid() AND status = 'active' AND kind <> 'system'
--                  AND (last_read_at IS NULL OR created_at > last_read_at)).
--                 No recreations required as all three already perfectly align.
-- Order of execution: 31 of 31
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Helper Index (Safe to run twice)
-- Ensures fast member lookups by conversation and state
-- ------------------------------------------------------------------------------
create index if not exists idx_conversation_members_conv_state
  on public.conversation_members (conversation_id, state);

-- ------------------------------------------------------------------------------
-- 2. Function: public.get_conversation_reads(p_conversation_id uuid)
-- Returns one row per OTHER member (excluding caller) whose state is 'active'.
-- Excludes 'pending', 'declined', and 'left' members.
-- Returns (user_id uuid, last_read_at timestamptz).
-- ------------------------------------------------------------------------------

drop function if exists public.get_conversation_reads(uuid);

create or replace function public.get_conversation_reads(
  p_conversation_id uuid
)
returns table (
  user_id uuid,
  last_read_at timestamptz
)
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

  if not public.is_conversation_member(p_conversation_id) then
    raise exception 'You are not part of this conversation';
  end if;

  return query
  select
    cm.user_id,
    cm.last_read_at
  from public.conversation_members cm
  where cm.conversation_id = p_conversation_id
    and cm.user_id <> v_my_id
    and cm.state = 'active'
  order by cm.last_read_at desc nulls last, cm.user_id asc;
end;
$$;

revoke execute on function public.get_conversation_reads(uuid) from public, anon;
grant execute on function public.get_conversation_reads(uuid) to authenticated;

-- ------------------------------------------------------------------------------
-- 3. Unread Logic Audit Verification Notes
-- ------------------------------------------------------------------------------
-- (a) mark_conversation_read(p_conversation_id uuid) [Defined in 025_chat.sql]:
--     - Sets cm.last_read_at = now() for cm.conversation_id = p_conversation_id
--       AND cm.user_id = auth.uid() AND cm.state IN ('active', 'pending').
--     - Safe to call repeatedly, no skipping condition, 0 rows updated if caller
--       has left or is not a member (no error thrown).
--     - FULLY COMPLIANT. No changes needed.
--
-- (b) get_unread_chat_count() [Defined in 028_group_polish.sql]:
--     - Counts active conversations (cm.state = 'active') where there exists an
--       unread message matching:
--       m.sender_id <> auth.uid()
--       AND m.status = 'active'
--       AND m.kind <> 'system'
--       AND (cm.last_read_at is null OR m.created_at > cm.last_read_at)
--     - FULLY COMPLIANT. No changes needed.
--
-- (c) get_conversations(text, int, int) [Defined in 028_group_polish.sql]:
--     - unread_count subquery matches:
--       m.sender_id <> auth.uid()
--       AND m.status = 'active'
--       AND m.kind <> 'system'
--       AND (my_cm.last_read_at is null OR m.created_at > my_cm.last_read_at)
--     - FULLY COMPLIANT. No changes needed.
-- ------------------------------------------------------------------------------
