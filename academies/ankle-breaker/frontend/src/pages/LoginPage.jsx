import { useState } from "react";
import { Navigate } from "react-router-dom";
import { Banner, Button, Card, Modal, TextField, nfc } from "../design-system";
import { useAuth } from "../hooks/useAuth";
import { ApiError, api } from "../utils/api";
import emblem from "../assets/images/icon_ankle-breaker_mark.png";
import "./LoginPage.css";

export default function LoginPage() {
  const { status, login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  if (status === "authenticated") return <Navigate to="/" replace />;

  const onSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await login(nfc(email.trim()), password);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="login-page">
      <div className="login-page__panel ds-stack ds-stack--item">
        <div className="login-page__head ds-stack ds-stack--text">
          <h1 className="login-page__title">
            <img className="login-page__emblem" src={emblem} alt="" />
            앵클브레이커
          </h1>
          <p>학원 관리 서비스</p>
        </div>
        <Card>
          <form className="ds-stack" onSubmit={onSubmit}>
            {error && <Banner tone="error" title={error} />}
            <TextField
              size="xl"
              label="이메일"
              type="email"
              autoComplete="username"
              value={email}
              onValueChange={setEmail}
              required
            />
            <TextField
              size="xl"
              label="비밀번호"
              type="password"
              autoComplete="current-password"
              value={password}
              onValueChange={setPassword}
              required
            />
            <Button type="submit" size="xl" fullWidth loading={submitting}>
              로그인
            </Button>
          </form>
        </Card>
        <div className="login-page__links">
          <Button variant="ghost" onClick={() => setForgotOpen(true)}>
            비밀번호를 잊으셨나요?
          </Button>
        </div>
      </div>
      {forgotOpen && <ForgotPasswordModal initialEmail={email} onClose={() => setForgotOpen(false)} />}
    </main>
  );
}

/** 비밀번호 찾기 (ANKLE-BREAKER.md §3.3) — 계정 존재 여부와 관계없이 늘 같은 안내를 보여준다. */
function ForgotPasswordModal({ initialEmail, onClose }) {
  const [email, setEmail] = useState(initialEmail);
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);
  const [sentMessage, setSentMessage] = useState(null);

  const submit = async () => {
    if (sentMessage) {
      onClose();
      return;
    }
    const value = nfc(email.trim());
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) {
      setError("이메일 형식이 올바르지 않습니다.");
      return;
    }
    setSending(true);
    setError(null);
    try {
      const { data } = await api("/api/auth/password/reset-request", { method: "POST", body: { email: value } });
      setSentMessage(data.message);
    } catch (err) {
      setError(err instanceof ApiError && err.fields?.email ? err.fields.email : err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal
      open
      // 링크 보내기(확인)로는 닫지 않고 결과 안내를 보여준다. 안내 뒤 확인은 닫는다
      onClose={(why) => (why !== "confirm" || sentMessage) && onClose()}
      title="비밀번호 찾기"
      description={sentMessage ? undefined : "가입한 이메일로 비밀번호 재설정 링크(30분 유효)를 보냅니다."}
      size="sm"
      actions={sentMessage ? 1 : 2}
      onConfirm={submit}
      confirmProps={{ children: sentMessage ? "확인" : "링크 보내기", loading: sending }}
    >
      {sentMessage ? (
        <Banner tone="success" title={sentMessage} />
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          noValidate
        >
          <TextField
            label="이메일"
            type="email"
            autoComplete="username"
            value={email}
            onValueChange={(v) => {
              setEmail(v);
              setError(null);
            }}
            error={error}
            required
          />
        </form>
      )}
    </Modal>
  );
}
