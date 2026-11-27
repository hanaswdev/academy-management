# 전단지 관리 (/promotion/brochures)

## 기능 범위

학원의 홍보용 전단지를 관리한다. 지점별로 관리한다.

## 서비스 시나리오 및 요구사항

- 전단지를 **제작**, **배포(아파트 단지 게시)**, **현장 배포(코치 직접)**로 나누어 관리한다.
- 아파트 단지 정보는 배포할 때마다 반복되므로 **단지 목록**으로 따로 관리하고, 배포할 때 단지를 선택한다.
- 비용은 지급일을 입력하면 지출로 등록된다(/dashboard/finance, 28_FINANCE.md, 카테고리: 홍보-전단지).
- 게시 기간은 학원일정에 표시된다(29_SCHEDULE.md).

### 전단지 제작 목록

| 제목 | 선금 | 잔금 | 총비용 | 부수 | 제작일 | 제작업체 | 연락처 | 파일 | 상태 |
|---|---|---|---|---|---|---|---|---|---|
| 2026-01-홍보 전단지 | 100,000 | 200,000 | 300,000 | 100 | 2026-01-01 | 제작업체 | 010-1234-5678 | 파일 | 완료 |
| 2026-05-홍보 전단지 | 100,000 | 200,000 | 300,000 | 100 | 2026-05-01 | 제작업체 | 010-1234-5678 | 파일 | 완료 |

- 상태: `in_progress`(진행 중), `completed`(완료), `cancelled`(취소).
- 파일은 전단지 PDF/이미지다.
- **재고** = 부수 − (단지 배포 부수 합 + 현장 배포 부수 합). 목록에 남은 부수를 표시하고, 배포 부수가 재고를 넘으면 경고한다.

### 아파트 단지 목록 (실제 데이터)

| 단지 이름 | 주변 학교 | 지도 | 관리사무소 연락처 | 가구 수 | 동수 | 게시판 수 | 게시 비용 | 게시 신청 안내 |
|---|---|---|---|---|---|---|---|---|
| 효성해링톤 | 나곡초, 나곡중 | https://share.google/tBCPbRY1OmjKcsNt6 | 031-693-5692 | 970 | 11 | 37 | 55,000 | 화요일마다 관리실에 신청을 받습니다 (39장 가져와서 직접 올리기) |
| 민속마을신창미션힐아파트 | 나곡초, 나곡중 | https://share.google/QdpX3mJAtXLux4YFH | 031-286-7072 | 926 | 14 | 25 | 55,000 | 화요일 |
| 민속마을현대모닝사이드아파트 | 나곡초, 나곡중 | https://share.google/eInEGN8yL8SGkZEzl | 031-285-9864 | 1,112 | 17 | 32 | 55,000 | |
| 민속마을쌍용스윗닷홈아파트 | 나곡초, 나곡중 | https://share.google/0cFqMTgPP9WOjt8bo | 031-306-2031 | 1,596 | 20 | 40 | 55,000 | 수요일 |
| 한보라마을한양수자인타운하우스1단지 | 나곡초, 나곡중 | https://share.google/q7HennrFoeWJFOmHK | 031-274-9486 | 136 | 9 | 17 | 30,000 | |
| 기흥선비마을삼정아파트 | 나곡초, 나곡중 | https://share.google/8Ud1FF6wWwnXxxkMv | 031-285-5888 | 299 | 3 | 9 | 33,000 | |
| 한보라에듀포레아파트 | 보라고, 보라중, 나산초 | https://share.google/s0rmkgqkZNt4WWK99 | 031-693-7436 | 446 | 7 | 18 | 33,000 | |
| 한보라THEHILL아파트 | 보라고, 보라중, 나산초 | https://share.google/KSBNf1xVu6gXvRi1R | 031-693-7307 | 762 | 11 | 22 | 55,000 | |
| 한보라마을휴먼시아4단지아파트 | 보라고, 보라중, 나산초 | https://share.google/f9oWaa4gHhEfRWaDl | 031-693-5250 | | | 10 | 33,000 | |
| 한보라마을파크드림아파트 | 보라고, 보라중, 나산초 | https://share.google/vA4208w5KvhyN9cva | 031-693-6397 | 311 | 8 | 10 | 33,000 | |
| 한보라마을경남아너스빌아파트 | 한일초 | https://share.google/7ZcdT7sHnW05pj2JF | 031-693-5245 | 600 | 8 | 18 | 33,000 | |

- 게시 비용은 단지의 현재 기본 비용이다. 배포할 때 실제 비용으로 바꿀 수 있다.
- "게시 신청 안내"에는 신청 요일, 방법 등을 적는다. 신청 요일은 `apply_weekday`로 따로 저장하면 학원일정에 신청일을 표시할 수 있다.
- 주변 학교는 여러 개를 태그로 입력한다. 상담 경로(20)・수강생 학교 정보와 비교해 홍보 효과를 볼 때 쓴다.

### 단지 배포 이력

| 날짜 | 단지 | 전단지 | 부수 | 게시 기간 | 비용 | 지급일 | 노트 |
|---|---|---|---|---|---|---|---|
| 2026-01-06 | 효성해링톤 | 2026-01-홍보 전단지 | 100 | 2026-01-06 ~ 2026-01-20 | 55,000 | 2026-01-06 | 관리실 신청 후 직접 게시 |

- 원본 배포 목록의 단지 정보는 위 단지 목록으로 옮겼다.

### 현장 배포 (코치가 직접 나누어 주는 경우)

가끔 코치들이 학교 주변에 나가서 전단지를 나누어 준다.

| 날짜 | 시간 | 전단지 | 부수 | 장소(주변 학교) | 지도 | 담당자 | 노트 |
|---|---|---|---|---|---|---|---|
| 2026-01-01 | 08:00 ~ 10:00 | 2026-01-홍보 전단지 | 100 | 나곡초, 나곡중 | https://share.google/tBCPbRY1OmjKcsNt6 | 전태풍 | |

- 담당자는 스태프 중에서 여러 명 선택한다.
- 현장 배포 일정은 담당 코치의 일정(23)과 학원일정(29)에 표시된다.

## 데이터 모델 (안)

| 테이블 | 주요 컬럼 |
|---|---|
| `brochures` | branch_id, title, quantity, deposit_amount, deposit_paid_on, balance_amount, balance_paid_on, produced_on, vendor_name, vendor_phone, status |
| `apartment_complexes` | branch_id, name, nearby_schools TEXT[], map_url, office_phone, households, buildings, boards, default_fee, apply_weekday, apply_note, is_active |
| `brochure_distributions` | branch_id, brochure_id, complex_id, distributed_on, quantity, post_start, post_end, fee, paid_on, note |
| `brochure_street_distributions` | branch_id, brochure_id, distributed_on, start_time, end_time, quantity, location, map_url, note |
| `brochure_street_staff` | street_distribution_id, staff_id |

## 구현 메모

- 화면: `frontend/src/pages/promotion/BrochuresPage.jsx`(제작 + 탭: 아파트 단지 / 단지 배포 이력 / 현장 배포). API: `/api/promotion/brochures`, `/complexes`, `/distributions`, `/street-distributions`, 메뉴 권한 `promotion_brochures`. 테이블 `15_promotion.sql`.
- 비용 → 지출(2026-11-26 결정): 제작 선금・잔금, 단지 게시비가 **금액과 지급일이 있으면 그 지급일에 한 건씩** 홍보-전단지 지출로 등록된다. 취소해도 지급한 금액은 남는다(07과 같음).
- 재고: 남은 부수 = 부수 − (단지 배포 + 현장 배포). 남은 부수보다 많이 배포하면 저장 전에 확인을 묻는다(막지는 않음). 음수면 빨간 글.
- 아파트 단지: 명세의 실제 데이터 11곳을 본점 단지 목록에 넣었다(2026-11-26 결정). 주변 학교는 태그 입력(Enter・쉼표). 신청 요일(`apply_weekday`)은 목록에 요일 태그로 보인다(학원일정에는 넣지 않음 — 단지마다 매주 생겨 너무 많다). 배포 기록이 있는 단지는 지우지 못하고 비활성화한다.
- 단지 배포: 단지를 고르면 게시 비용 기본값을 넣고 게시 신청 안내를 보여준다.
- 현장 배포: 담당자는 현재 지점 스태프 중 여러 명(필수). 시간은 선택.
- 학원일정(29): "전단지 게시・배포" 종류로 단지 게시 기간(없으면 배포일)과 현장 배포(시간 포함)를 보인다.
- 파일: 전단지 PDF・이미지 여러 개(feature `brochure_file`).
- 아직 하지 않은 것: 코치 일정(23) 표시, 주변 학교와 상담 경로(20)・수강생 학교 비교.
