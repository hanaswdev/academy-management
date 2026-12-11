import { Card, Table } from "../../design-system";
import emblem from "../../assets/images/icon_ankle-breaker_mark.png";
import "../LoginPage.css";
import "./AgreePage.css";
import "./RefundPolicyPage.css";

const CONTACT = "010-9740-0980";
const EFFECTIVE_DATE = "2026년 12월 10일";

const LAW = "학원의 설립·운영 및 과외교습에 관한 법률 시행령 제18조";

const ruleColumns = [
  { key: "when", label: "환불 사유가 생긴 때", wrap: true },
  { key: "amount", label: "환불 금액", wrap: true },
];
const monthRows = [
  { id: "before", when: "첫 수업 전", amount: "낸 수강료 전액" },
  { id: "third", when: "전체 수업 시간의 1/3이 지나기 전", amount: "낸 수강료의 2/3" },
  { id: "half", when: "전체 수업 시간의 1/2이 지나기 전", amount: "낸 수강료의 1/2" },
  { id: "after", when: "전체 수업 시간의 1/2이 지난 뒤", amount: "환불하지 않음" },
];
const longRows = [
  { id: "before", when: "첫 수업 전", amount: "낸 수강료 전액" },
  {
    id: "after",
    when: "수업 시작 뒤",
    amount: "환불 사유가 생긴 달의 수강료를 위 1개월 이내 기준으로 계산한 금액 + 남은 달의 수강료 전액",
  },
];

const exampleColumns = [
  { key: "when", label: "환불 요청 시점", wrap: true },
  { key: "amount", label: "환불 금액", align: "right" },
];
const exampleRows = [
  { id: "0", when: "첫 수업 전", amount: "288,000원" },
  { id: "1", when: "1~2회 진행 뒤 (1/3 경과 전)", amount: "192,000원" },
  { id: "3", when: "3회 진행 뒤 (1/2 경과 전)", amount: "144,000원" },
  { id: "4", when: "4회 이상 진행 뒤", amount: "0원" },
];

function Rules({ items }) {
  return (
    <ul className="refund-policy__list">
      {items.map((t) => (
        <li key={typeof t === "string" ? t : t.key}>{t}</li>
      ))}
    </ul>
  );
}

/**
 * 환불정책 — /refund-policy. 로그인 없이 연다(토스페이먼츠 심사 · 결제 화면 링크용).
 * 환불 금액은 학원법 시행령 제18조 교습비등 반환기준을 따른다. 결석・보강・일정 변경 규칙은
 * 학원이 안내하는 "그룹 수업 규정" · "개인 레슨 규정"을 옮긴 것이다.
 */
export default function RefundPolicyPage() {
  return (
    <main className="login-page">
      <div className="refund-policy__panel ds-stack ds-stack--item">
        <div className="login-page__head ds-stack ds-stack--text">
          <h1 className="login-page__title">
            <img className="login-page__emblem" src={emblem} alt="앵클브레이커" />
            환불정책
          </h1>
          <p>앵클브레이커 농구 아카데미</p>
        </div>

        <Card title="공통 사항">
          <Rules
            items={[
              "수강료는 수업 전에 미리 결제합니다. 결제가 끝나야 수강 등록과 레슨 일정이 확정됩니다.",
              "환불 금액은 할인을 적용해 실제로 낸 수강료를 기준으로 계산합니다.",
              "환불은 환불을 요청한 날을 기준으로 계산하며, 요청한 날부터 5일 안에 돌려드립니다.",
              "온라인 결제는 결제 수단으로 취소하고, 현장 결제는 현금 또는 계좌이체로 돌려드립니다.",
              `환불 요청과 문의: 학원 사무실 ${CONTACT} (전화 · 문자 · 카카오톡)`,
            ]}
          />
        </Card>

        <Card title="환불 기준" description={`그룹 수업과 개인 레슨 모두 ${LAW}의 교습비 반환기준을 따릅니다.`}>
          <div className="ds-stack ds-stack--card">
            <section className="ds-stack ds-stack--text">
              <h3 className="refund-policy__subtitle">수강 기간이 1개월 이내인 경우</h3>
              <Table columns={ruleColumns} rows={monthRows} label="수강 기간 1개월 이내 환불 기준" />
            </section>
            <section className="ds-stack ds-stack--text">
              <h3 className="refund-policy__subtitle">수강 기간이 1개월을 넘는 경우</h3>
              <Table columns={ruleColumns} rows={longRows} label="수강 기간 1개월 초과 환불 기준" />
            </section>
            <section className="ds-stack ds-stack--text">
              <h3 className="refund-policy__subtitle">계산 방법</h3>
              <Rules
                items={[
                  "지난 수업 시간은 환불을 요청한 날까지 진행된 회차로 셉니다. 결석한 회차도 진행된 회차에 들어갑니다.",
                  "환불하면 남은 회차는 모두 취소됩니다.",
                  "학원 사정(폐원, 이전 등)으로 수업을 할 수 없게 되면 남은 회차만큼 나누어 계산한 금액을 돌려드립니다.",
                ]}
              />
            </section>
            <section className="ds-stack ds-stack--text">
              <h3 className="refund-policy__subtitle">계산 예시</h3>
              <p className="agree-page__text">1개월 8회 수업, 수강료 288,000원을 낸 경우</p>
              <Table columns={exampleColumns} rows={exampleRows} label="1개월 8회 수업 환불 계산 예시" />
              <p className="agree-page__note">
                3개월(월 4회) 수업에 378,000원을 내고 둘째 달 1회 진행 뒤 환불을 요청하면, 둘째 달 수강료 126,000원의 2/3인 84,000원과
                셋째 달 수강료 126,000원을 더해 210,000원을 돌려드립니다. 금액은 이해를 돕기 위한 예시입니다.
              </p>
            </section>
          </div>
        </Card>

        <Card title="그룹 수업">
          <div className="ds-stack ds-stack--card">
            <section className="ds-stack ds-stack--text">
              <h3 className="refund-policy__subtitle">결석과 보강</h3>
              <Rules
                items={[
                  "결석은 수업 24시간 전까지 학원 사무실에 문자나 카카오톡으로 알려 주셔야 인정됩니다.",
                  "수업 당일 취소는 어떤 경우에도 보강·이월이 되지 않고 진행된 회차로 봅니다.",
                  "결석 후 보강 일정에 참여하지 않으면 해당 회차는 차감됩니다.",
                ]}
              />
            </section>
            <section className="ds-stack ds-stack--text">
              <h3 className="refund-policy__subtitle">보강과 이월</h3>
              <Rules
                items={[
                  "개인 사정(여행, 야근, 단순 변심 등)으로 결석한 회차는 보강만 가능하며, 이월되지 않습니다.",
                  "보강은 결석일로부터 1개월 안에 참여해야 하며, 기간이 지나면 해당 회차는 소멸됩니다.",
                  "부상이나 건강 문제로 결석한 회차는 다음 달로 이월할 수 있습니다. 날짜가 적힌 약봉투, 처방전 등 증빙 서류를 내야 하며, 내지 않으면 개인 사정으로 처리합니다.",
                ]}
              />
            </section>
          </div>
        </Card>

        <Card title="개인 레슨">
          <Rules
            items={[
              "레슨은 1회 50분이며, 체육관과 담당 코치의 일정에 맞춰 협의 후 확정합니다.",
              "일정 변경은 레슨 시작 24시간 전까지 학원에 알려 주셔야 합니다.",
              "레슨 당일 취소와 일정 변경은 불가하며, 해당 회차는 진행된 회차로 보고 이월되지 않습니다.",
              "사전 협의 없이 레슨에 오지 않으면 당일 취소와 같이 처리합니다.",
              "현장 결제는 레슨 당일 가능하며, 이때 예약금은 별도입니다.",
              "중도 환불은 위 환불 기준에 따라 계산합니다.",
            ]}
          />
        </Card>

        <p className="agree-page__note agree-page__center">
          시행일 {EFFECTIVE_DATE} · 문의 {CONTACT}
        </p>
      </div>
    </main>
  );
}
