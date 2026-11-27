import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Banner, Button, Card, EmptyState, Loading, TextField } from "../../design-system";
import { ApiError, api } from "../../utils/api";
import "../LoginPage.css";
import "./PasswordSetupPage.css";

const POLICY = "8자 이상, 영문・숫자・특수문자를 각각 1자 이상 포함";

function policyError(pw) {
  if (pw.length < 8) return "비밀번호는 8자 이상이어야 합니다.";
  if (!(/[A-Za-z]/.test(pw) && /\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)))
    return "영문, 숫자, 특수문자를 각각 1자 이상 포함해야 합니다.";
  return null;
}

/** 비밀번호 설정(스태프 등록 링크)・재설정(비밀번호 찾기 링크) 화면 — /reset-password?token= (ANKLE-BREAKER.md §3.3) */
export default function PasswordSetupPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get("token") ?? "";
  const [check, setCheck] = useState(token ? { status: "loading" } : { status: "invalid" });
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!token) return;
    let alive = true;
    api(`/api/auth/password/verify?token=${encodeURIComponent(token)}`)
      .then(({ data }) => alive && setCheck(data.valid ? { status: "valid", ...data } : { status: "invalid" }))
      .catch((err) => alive && setCheck({ status: "error", message: err.message }));
    return () => {
      alive = false;
    };
  }, [token]);

  const isSetup = check.purpose === "setup";
  const title = isSetup ? "비밀번호 설정" : "비밀번호 재설정";

  const onSubmit = async (e) => {
    e.preventDefault();
    const next = {};
    const policy = policyError(password);
    if (policy) next.password = policy;
    if (!confirm) next.confirm = "비밀번호를 한 번 더 입력하세요.";
    else if (password !== confirm) next.confirm = "비밀번호가 일치하지 않습니다.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setSubmitting(true);
    setFormError(null);
    try {
      await api("/api/auth/password/reset", { method: "POST", body: { token, password } });
      setDone(true);
    } catch (err) {
      if (err instanceof ApiError && err.code === "INVALID_TOKEN") setCheck({ status: "invalid" });
      else if (err instanceof ApiError && err.fields) setErrors(err.fields);
      else setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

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
        description={
          check.status === "error"
            ? check.message
            : "링크가 만료되었거나 이미 사용되었습니다. 로그인 화면의 「비밀번호를 잊으셨나요?」에서 다시 요청하거나, 관리자에게 설정 링크 재발송을 요청하세요."
        }
      />
    );
  } else if (done) {
    body = (
      <EmptyState
        size="sm"
        kind="success"
        title={isSetup ? "비밀번호를 설정했습니다" : "비밀번호를 변경했습니다"}
        description="새 비밀번호로 로그인하세요."
      />
    );
  } else {
    body = (
      <form className="ds-stack" onSubmit={onSubmit} noValidate>
        {formError && <Banner tone="error" title={formError} />}
        <TextField size="xl" label="이메일(로그인 ID)" value={check.email ?? ""} readOnly />
        <TextField
          size="xl"
          label="새 비밀번호"
          type="password"
          autoComplete="new-password"
          value={password}
          onValueChange={(v) => {
            setPassword(v);
            setErrors((s) => ({ ...s, password: undefined }));
          }}
          hint={POLICY}
          error={errors.password}
          required
        />
        <TextField
          size="xl"
          label="새 비밀번호 확인"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onValueChange={(v) => {
            setConfirm(v);
            setErrors((s) => ({ ...s, confirm: undefined }));
          }}
          error={errors.confirm}
          required
        />
        <Button type="submit" size="xl" fullWidth loading={submitting}>
          {isSetup ? "비밀번호 설정" : "비밀번호 변경"}
        </Button>
      </form>
    );
  }

  return (
    <main className="login-page">
      <div className="login-page__panel ds-stack ds-stack--item">
        <div className="login-page__head ds-stack ds-stack--text">
          <h1>{check.status === "valid" ? title : "앵클브레이커"}</h1>
          <p>{check.status === "valid" && !done ? "새 비밀번호를 입력하세요." : "학원 관리 서비스"}</p>
        </div>
        <Card>{body}</Card>
        <div className="password-page__foot">
          <Button variant={done ? "primary" : "ghost"} size={done ? "xl" : "md"} fullWidth={done} onClick={() => navigate("/login")}>
            로그인 화면으로
          </Button>
        </div>
      </div>
    </main>
  );
}
