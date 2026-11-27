# 현수막 관리 (/promotion/banners)

## 기능 범위

학원의 홍보용 현수막을 관리한다. 지점별로 관리한다.

## 서비스 시나리오 및 요구사항

- 현수막을 **제작**과 **설치**로 나누어 관리한다. 한 번 제작한 현수막을 여러 장소・기간에 설치할 수 있다.
- 비용(선금・잔금)은 지급일을 입력하면 지출로 등록된다(/dashboard/finance, 28_FINANCE.md, 카테고리: 홍보-현수막).
- 설치 기간은 학원일정에 표시된다(/dashboard/schedule, 29_SCHEDULE.md).
- 디자인 시안・사진 파일을 첨부할 수 있다(이미지/PDF, 여러 개).

### 현수막 제작 목록

| 제목 | 내용(문구) | 규격 | 수량 | 선금 | 잔금 | 총비용 | 제작일 | 제작업체 | 연락처 | 파일 | 상태 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 2026 봄 신규모집 | 신규 회원 모집, 체험 무료 | 5m × 0.9m | 3 | 50,000 | 70,000 | 120,000 | 2026-02-20 | 제작업체 | 010-1234-5678 | 시안.pdf | 완료 |

- 총비용 = 선금 + 잔금 (자동 계산).
- 선금・잔금마다 지급일을 입력한다. 지급일이 입력된 금액만 지출로 등록된다.
- 상태: `in_progress`(제작중), `completed`(완료), `cancelled`(취소).

### 현수막 설치 목록

| 현수막(제작) | 장소 | 설치업체 | 연락처 | 설치일 | 철거 예정일 | 선금 | 잔금 | 총비용 | 구청 신고 | 구청 담당자 | 파일 | 상태 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2026 봄 신규모집 | 나곡초 사거리 게시대 | 설치업체 | 010-2222-3333 | 2026-03-01 | 2026-03-15 | 0 | 30,000 | 30,000 | Y | 기흥구청 홍길동 031-000-0000 | 설치사진.jpg | 설치중 |

- 설치 기간 = 설치일 ~ 철거 예정일. 학원일정(29)에 기간 일정으로 표시된다.
- 원본의 "비용" 컬럼은 선금+잔금과 겹쳐서 총비용(자동 계산)으로 바꿨다.
- 현수막은 지정 게시대 외 설치 시 옥외광고물 신고・허가 대상이다. 구청 신고 여부와 담당자 정보를 남긴다.
- 철거 예정일 3일 전부터 운영현황(30)에 "철거 예정"으로 표시한다.
- 상태: `scheduled`(설치예정), `installed`(설치중), `removed`(철거・종료), `cancelled`(취소). 철거 예정일이 지나면 "철거 확인 필요"로 강조하고, 철거를 확인하면 `removed`로 바꾼다.

## 데이터 모델 (안)

| 테이블 | 주요 컬럼 |
|---|---|
| `banners` | branch_id, title, content, size, quantity, deposit_amount, deposit_paid_on, balance_amount, balance_paid_on, produced_on, vendor_name, vendor_phone, status, note |
| `banner_installations` | branch_id, banner_id, location, vendor_name, vendor_phone, installed_on, remove_on, deposit_amount, deposit_paid_on, balance_amount, balance_paid_on, permit_reported, permit_contact, status, note |
| `promotion_files` | owner_type(banner/banner_installation/brochure/...), owner_id, file_id |

## 구현 메모

- 화면: `frontend/src/pages/promotion/BannersPage.jsx`. API: `/api/promotion/banners`, `/api/promotion/banner-installations` (`backend/routes/promotion.py`, 서비스 `promotion_service.py`), 메뉴 권한 `promotion_banners`. 테이블 `15_promotion.sql`.
- 비용 → 지출(2026-11-26 결정): 선금・잔금마다 **금액과 지급일이 있으면 그 지급일에 한 건씩** 홍보-현수막 지출로 등록된다(제작 선금・잔금, 설치 선금・잔금 각각). 지급일이 없는 금액은 "미지급"으로만 보인다. 지급일을 지우거나 금액을 0으로 하면 지출도 빠진다.
- 취소: 제작・설치를 취소해도 이미 지급한 금액은 지출로 남는다(2026-11-26 결정). 돌려받았다면 지급일을 지운다. 삭제는 잘못 등록한 기록용이며 지출도 함께 지운다. 설치 기록이 있는 제작은 지울 수 없다.
- 설치 상태(2026-11-26 결정: 날짜로 자동): 저장하는 상태는 진행(active)・철거 완료(removed)・취소(cancelled)뿐이다. 화면 상태는 설치일 전 **설치예정**, 철거 예정일까지 **설치중**, 그 뒤 **철거 확인 필요**. 철거 예정일 3일 전부터 "철거 예정 D-n"과 "철거 확인" 버튼이 나온다. 철거 확인을 누르면 오늘을 철거일로 저장한다.
- 학원일정(29): "현수막 설치 기간" 종류로 설치일 ~ 철거 예정일(철거했으면 철거일)을 보인다. 취소는 빠진다.
- 파일: 제작・설치마다 여러 개(이미지・PDF), 권한 확인 후 내려받기(feature `banner_file`, `promotion_files`).
- 아직 하지 않은 것: 운영현황(30) "현수막 철거 예정" 알림.
