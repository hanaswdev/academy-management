-- 문자(SMS/LMS) 발신번호 (ADMIN.md §8.8). 솔라피에 등록한 번호만 쓸 수 있다. 학원 서비스가 자격증명 API로 받아 간다.
ALTER TABLE academies ADD COLUMN sms_sender_number VARCHAR(20);
