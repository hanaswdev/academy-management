-- 권유 성격 안내를 브랜드 메시지로 (2026-11-29 결정, 27_MESSAGE_TEMPLATES.md)
-- 재등록 안내・수업 가격표 안내: 알림톡 심사 대신 브랜드 메시지(자유형), 타게팅 I(채널 친구).
-- 채널 친구가 아니면 대체 발송(문자)으로 간다. 이미 솔라피 템플릿을 연결한 행은 건드리지 않는다.

UPDATE ankle_breaker.message_templates
   SET channel = 'bms', targeting = 'I', review_status = 'none',
       content = E'(광고) #{학원명} #{지점명}\n\n#{이름} 회원의 수강 회차가 얼마 남지 않아 안내드립니다.\n\n■ 수업: #{수업명}\n■ 남은 회차: #{남은회차}\n\n계속 수강하시려면 남은 회차가 끝나기 전에 재등록해 주세요.\n\n문의: #{지점연락처}\n수신 거부: 채널 차단',
       variables = '{학원명,지점명,이름,수업명,남은회차,지점연락처}'
 WHERE trigger_code = 'ENROLLMENT_RENEWAL' AND channel = 'ata' AND solapi_template_id IS NULL;

UPDATE ankle_breaker.message_templates
   SET channel = 'bms', targeting = 'I', review_status = 'none',
       content = E'(광고) #{학원명} #{지점명}\n\n#{이름}님, 상담해 주셔서 감사합니다.\n문의하신 수업 가격을 안내드립니다.\n\n#{가격표}\n\n문의: #{지점연락처}\n수신 거부: 채널 차단',
       variables = '{학원명,지점명,이름,가격표,지점연락처}'
 WHERE trigger_code = 'PRICE_TABLE' AND channel = 'ata' AND solapi_template_id IS NULL;
