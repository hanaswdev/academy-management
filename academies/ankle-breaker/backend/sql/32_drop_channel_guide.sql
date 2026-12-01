-- 채널 가입 안내(COUNSEL_CHANNEL_GUIDE) 삭제 (2026-12-01)
-- 카카오 알림톡 검수 반려: 채널 추가 권유는 광고성 메시지라 알림톡으로 보낼 수 없다.
-- 채널 가입은 상담 때 구두・QR로 안내하고, 멤버의 "카카오톡 채널 가입 확인" 체크는 그대로 둔다.
-- 지난 발송 기록(message_logs)은 template_id만 비고 남는다.

DELETE FROM ankle_breaker.message_templates WHERE trigger_code = 'COUNSEL_CHANNEL_GUIDE';
