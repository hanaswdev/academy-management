import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Banner, Button, Card, DescriptionList, EmptyState, Link, Loading } from "../../design-system";
import { ApiError, api } from "../../utils/api";
import { closeWindow } from "../../utils/closeWindow";
import emblem from "../../assets/images/icon_ankle-breaker_mark.png";
import "../LoginPage.css";
import "./PasswordSetupPage.css";
import "./AgreePage.css";

const won = (n) => `${Number(n || 0).toLocaleString("ko-KR")}원`;
const period = (d) => `${d.start_date} ~ ${d.end_date}`;

/**
 * 결제로 재등록 화면 — /renew/:code (19_MEMBERS.md "결제로 재등록"). 로그인 없이 연다.
 * 브랜드 메시지 '재등록 안내'(ENROLLMENT_RENEWAL)의 [재등록] 버튼으로 들어온다.
 * 결제 화면(토스페이먼츠)은 토스 연동 때 붙인다. 그 전에는 신청만 받고 학원이 결제를 확인한다.
 */
export default function RenewPage() {
  const { code = "" } = useParams();
  const [check, setCheck] = useState({ status: "loading" });
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [closeHint, setCloseHint] = useState(false);
  const url = `/api/public/renewal/${encodeURIComponent(code)}`;

  const load = useCallback(() => {
    let alive = true;
    api(url)
      .then(({ data }) => alive && setCheck(data.valid ? data : { status: "invalid" }))
      .catch((err) => alive && setCheck({ status: "error", message: err.message }));
    return () => {
      alive = false;
    };
  }, [url]);
  useEffect(load, [load]);

  const onPay = async () => {
    setSubmitting(true);
    setFormError(null);
    try {
      const { data } = await api(url, { method: "POST", body: { pay_amount: check.pay_amount } });
      setCheck((s) => ({ ...s, ...data, status: "requested", paid: false }));
    } catch (err) {
      if (err instanceof ApiError && err.code === "INVALID_TOKEN") setCheck({ status: "invalid" });
      else if (err instanceof ApiError && err.code === "PRICE_CHANGED") {
        setFormError(err.message);
        load();
      } else setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const academy = check.academy_name ? `${check.academy_name} ${check.branch_name}` : "앵클브레이커";
  const closeButton = (
    <>
      <Button size="xl" variant="outline" fullWidth onClick={() => closeWindow(setCloseHint)}>
        닫기
      </Button>
      {closeHint && <p className="agree-page__note agree-page__center">창이 닫히지 않으면 화면 위의 닫기(X)를 눌러 주세요.</p>}
    </>
  );

  let body;
  if (check.status === "loading") {
    body = (
      <div className="password-page__center">
        <Loading loading type="spinner" />
      </div>
    );
  } else if (check.status === "invalid" || check.status === "error") {
    body = (
      <EmptyState
        size="sm"
        kind="error"
        title="링크를 사용할 수 없습니다"
        description={check.status === "error" ? check.message : "링크가 만료되었거나 더 이상 쓸 수 없습니다. 재등록은 학원으로 문의해 주세요."}
      />
    );
  } else if (check.status === "unavailable") {
    body = (
      <div className="ds-stack">
        <EmptyState size="sm" title="자동 재등록이 어렵습니다" description={`${check.reason} 학원으로 문의해 주세요.`} />
        {closeButton}
      </div>
    );
  } else if (check.status === "requested") {
    body = (
      <div className="ds-stack">
        <EmptyState
          size="sm"
          kind="success"
          title={check.paid ? "재등록을 완료했습니다" : "재등록을 신청했습니다"}
          description={check.paid ? "다음 수업에서 뵙겠습니다." : "온라인 결제는 준비 중입니다. 결제 방법은 학원에서 안내해 드립니다."}
        />
        <DescriptionList
          columns={1}
          items={[
            { label: "수업", value: check.class_name },
            { label: "기간", value: period(check) },
            { label: "회차", value: `${check.session_count}회` },
            { label: "결제 금액", value: won(check.pay_amount) },
          ]}
        />
        {closeButton}
      </div>
    );
  } else {
    const items = [
      { label: "수업", value: check.class_name },
      { label: "요일・시간", value: check.times },
      { label: "기간", value: period(check) },
      { label: "회차", value: `${check.session_count}회` },
      { label: "수강료", value: won(check.list_amount) },
      ...(check.session_discount_amount ? [{ label: "회차 할인", value: `-${won(check.session_discount_amount)}` }] : []),
      ...(check.family_discount_amount ? [{ label: "가족 할인", value: `-${won(check.family_discount_amount)}` }] : []),
      { label: "결제 금액", value: <strong>{won(check.pay_amount)}</strong> },
    ];
    body = (
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}
        <p className="agree-page__text">
          <strong>{check.member_name}</strong> 회원의 다음 수강 내용입니다. 확인 후 결제하시면 같은 수업으로 이어서 등록됩니다.
        </p>
        <DescriptionList columns={1} items={items} />
        <Button size="xl" fullWidth loading={submitting} onClick={onPay}>
          {won(check.pay_amount)} 결제
        </Button>
        <p className="agree-page__note">
          {check.until ? `${check.until}까지 신청할 수 있습니다. ` : ""}
          수업 일정이나 금액이 다르면 학원으로 문의해 주세요.{" "}
          <Link href={`${import.meta.env.BASE_URL}refund-policy`} external underline>
            환불정책
          </Link>
        </p>
      </div>
    );
  }

  return (
    <main className="login-page">
      <div className="login-page__panel ds-stack ds-stack--item">
        <div className="login-page__head ds-stack ds-stack--text">
          <h1 className="login-page__title">
            <img className="login-page__emblem" src={emblem} alt="앵클브레이커" />
            재등록
          </h1>
          <p>{academy}</p>
        </div>
        <Card>{body}</Card>
      </div>
    </main>
  );
}
