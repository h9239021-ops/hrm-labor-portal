-- FAQ 챗봇: 챗봇이 답하지 못한 질문 기록
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run 한 번 실행하세요. (여러 번 실행해도 안전합니다)
--
-- - 기록은 챗봇 서버 함수(faq-chat)만 넣습니다(서비스 키 사용). 포털 사용자는 넣을 수 없습니다.
-- - FAQ 읽기 권한(home.faq read)이 있으면 목록을 보고, 쓰기 권한(write)이 있으면 처리 표시·삭제할 수 있습니다.
-- - 질문 원문만 저장하고 IP·이름 등 질문한 사람 정보는 저장하지 않습니다.
-- - 180일이 지난 기록은 챗봇 함수가 주기적으로 지웁니다.

create table if not exists public.portal_chat_misses (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  reason text not null default 'no_match',   -- no_match: 관련 FAQ 없음 / not_cited: AI가 FAQ 근거 없이 "문의하세요"로 답함 / refusal: AI가 답변 거절
  bot_answer text,                             -- 그때 챗봇이 보여 준 답 (not_cited일 때)
  handled boolean not null default false,
  handled_by text,
  handled_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists portal_chat_misses_created on public.portal_chat_misses (created_at desc);

alter table public.portal_chat_misses enable row level security;
drop policy if exists pcm_select on public.portal_chat_misses;
create policy pcm_select on public.portal_chat_misses for select to authenticated using (portal_has('home.faq','read'));
drop policy if exists pcm_update on public.portal_chat_misses;
create policy pcm_update on public.portal_chat_misses for update to authenticated
  using (portal_has('home.faq','write')) with check (portal_has('home.faq','write'));
drop policy if exists pcm_delete on public.portal_chat_misses;
create policy pcm_delete on public.portal_chat_misses for delete to authenticated using (portal_has('home.faq','write'));
-- insert 정책은 일부러 만들지 않습니다: 서비스 키를 쓰는 챗봇 함수만 기록할 수 있습니다.
