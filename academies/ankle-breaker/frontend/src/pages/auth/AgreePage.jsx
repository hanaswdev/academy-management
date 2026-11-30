import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Accordion, Banner, Button, Card, Checkbox, DescriptionList, EmptyState, Loading } from "../../design-system";
import { GUARDIAN_TERMS, MARKETING_TERMS, PRIVACY_TERMS, REFUSE_NOTE } from "../../constants/consent";
import { ApiError, api } from "../../utils/api";
import emblem from "../../assets/images/icon_ankle-breaker_mark.png";
import "../LoginPage.css";
import "./PasswordSetupPage.css";
import "./AgreePage.css";

/**
 * 창 닫기. 일반 브라우저는 스크립트가 연 창만 닫을 수 있고, 카카오톡 인앱 브라우저는 전용 주소로 닫는다.
 * 그래도 남아 있으면 직접 닫으라는 안내를 보여 준다.
 */
function closeWindow(onStillOpen) {
  if (/KAKAOTALK/i.test(navigator.userAgent)) {
    window.location.href = "kakaotalk://inappbrowser/close";
  } else {
    window.close();
  }
  window.setTimeout(() => onStillOpen(true), 400);
}

/**
 * 비대면 동의 화면 — /agree/:code (19_MEMBERS.md "비대면 동의"). 로그인 없이 연다.
 * 알림톡 '멤버 가입 / 수신 동의 안내'(MEMBER_WELCOME)의 [동의하기] 버튼으로 들어온다.
 */
export default function AgreePage() {
  const { code = "" } = useParams();
  const [check, setCheck] = useState({ status: "loading" });
  const [agree, setAgree] = useState({ privacy: false, guardian: false, marketing: false });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(null);
  const [closeHint, setCloseHint] = useState(false);

  useEffect(() => {
    let alive = true;
    api(`/api/public/consent/${encodeURIComponent(code)}`)
      .then(({ data }) => alive && setCheck(data.valid ? { status: "valid", ...data } : { status: "invalid" }))
      .catch((err) => alive && setCheck({ status: "error", message: err.message }));
    return () => {
      alive = false;
    };
  }, [code]);

  const keys = check.needs_guardian ? ["privacy", "guardian", "marketing"] : ["privacy", "marketing"];
  const checkedCount = keys.filter((k) => agree[k]).length;
  const set = (k) => (v) => {
    setAgree((s) => ({ ...s, [k]: v }));
    setErrors((s) => ({ ...s, [k]: undefined }));
  };
  const setAll = (v) => {
    setAgree(Object.fromEntries(keys.map((k) => [k, v])));
    setErrors({});
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!agree.privacy) next.privacy = "개인정보 수집・이용에 동의해야 등록할 수 있습니다.";
    if (check.needs_guardian && !agree.guardian) next.guardian = "만 14세 미만은 법정대리인(보호자) 동의가 필요합니다.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setSubmitting(true);
    setFormError(null);
    try {
      const { data } = await api(`/api/public/consent/${encodeURIComponent(code)}`, {
        method: "POST",
        body: { privacy: true, guardian: Boolean(check.needs_guardian && agree.guardian), marketing: agree.marketing },
      });
      setDone(data);
    } catch (err) {
      if (err instanceof ApiError && err.code === "INVALID_TOKEN") setCheck({ status: "invalid" });
      else if (err instanceof ApiError && err.fields) setErrors(err.fields);
      else setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const academy = check.status === "valid" ? `${check.academy_name} ${check.branch_name}` : "앵클브레이커";

  let body;
  if (check.status === "loading") {
    body = (
      <div className="password-page__center">
        <Loading loading type="spinner" />
      </div>
    );
  } else if (check.status !== "valid") {
    body = (
      <EmptyState
        size="sm"
        kind="error"
        title="링크를 사용할 수 없습니다"
        description={check.status === "error" ? check.message : "링크가 만료되었거나 이미 동의를 마쳤습니다. 다시 받으시려면 학원으로 문의해 주세요."}
      />
    );
  } else if (done) {
    body = (
      <div className="ds-stack">
        <EmptyState
          size="sm"
          kind="success"
          title="동의를 완료했습니다"
          description={done.marketing ? "수업 안내와 함께 학원 소식도 보내드립니다." : "수업에 필요한 안내를 보내드립니다."}
        />
        <Button size="xl" fullWidth onClick={() => closeWindow(setCloseHint)}>
          닫기
        </Button>
        {closeHint && <p className="agree-page__note agree-page__center">창이 닫히지 않으면 화면 위의 닫기(X)를 눌러 주세요.</p>}
      </div>
    );
  } else {
    const items = [
      { id: "privacy", title: "개인정보 수집・이용 (필수)", content: <DescriptionList columns={1} items={PRIVACY_TERMS} /> },
      ...(check.needs_guardian ? [{ id: "guardian", title: "법정대리인(보호자) 동의 (필수)", content: <p className="agree-page__text">{GUARDIAN_TERMS}</p> }] : []),
      { id: "marketing", title: "마케팅 정보 수신 (선택)", content: <DescriptionList columns={1} items={MARKETING_TERMS} /> },
    ];
    body = (
      <form className="ds-stack" onSubmit={onSubmit} noValidate>
        {check.demo && <Banner tone="info" title="예시 화면" description="검수용 예시입니다. 동의해도 저장되지 않습니다." />}
        {formError && <Banner tone="error" title={formError} />}
        <p className="agree-page__text">
          <strong>{check.member_name}</strong> 회원의 등록을 위해 아래 내용을 확인하고 동의해 주세요.
        </p>
        <Accordion variant="flush" items={items} />
        <div className="ds-stack ds-stack--item">
          <Checkbox
            label="모두 동의"
            checked={checkedCount === keys.length}
            indeterminate={checkedCount > 0 && checkedCount < keys.length}
            onChange={setAll}
          />
          <div className="agree-page__rule" />
          <Checkbox label="개인정보 수집・이용 동의 (필수)" checked={agree.privacy} onChange={set("privacy")} />
          {errors.privacy && <p className="agree-page__error">{errors.privacy}</p>}
          {check.needs_guardian && (
            <>
              <Checkbox label="법정대리인(보호자)으로서 동의 (필수)" checked={agree.guardian} onChange={set("guardian")} />
              {errors.guardian && <p className="agree-page__error">{errors.guardian}</p>}
            </>
          )}
          <Checkbox label="마케팅 정보 수신 동의 (선택)" checked={agree.marketing} onChange={set("marketing")} />
        </div>
        <p className="agree-page__note">{REFUSE_NOTE}</p>
        <Button type="submit" size="xl" fullWidth loading={submitting}>
          동의
        </Button>
      </form>
    );
  }

  return (
    <main className="login-page">
      <div className="login-page__panel ds-stack ds-stack--item">
        <div className="login-page__head ds-stack ds-stack--text">
          <h1 className="login-page__title">
            <img className="login-page__emblem" src={emblem} alt="앵클브레이커" />
            개인정보 동의
          </h1>
          <p>{academy}</p>
        </div>
        <Card>{body}</Card>
      </div>
    </main>
  );
}
