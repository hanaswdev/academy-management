import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Button from "../components/ui/Button";
import FormField from "../components/ui/FormField";
import { Input } from "../components/ui/Input";
import AttentionBanner from "../components/common/AttentionBanner";
import useAuth from "../hooks/useAuth";
import AuthLayout from "./AuthLayout";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    // Read from the form itself: browser autofill may not have reached React state yet.
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") || form.email).trim();
    const password = String(fd.get("password") || form.password);
    if (!email || !password) {
      setError("이메일과 비밀번호를 입력하세요.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await login(email, password);
      const from = location.state?.from;
      navigate(from ? `${from.pathname}${from.search || ""}${from.hash || ""}` : "/academies", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <AuthLayout
      title="관리자 로그인"
      description="학원 관리 시스템 관리자 계정으로 로그인하세요."
      footer={<Link to="/forgot-password">비밀번호를 잊으셨나요?</Link>}
    >
      <form className="form-stack" onSubmit={submit} noValidate>
        {error && <AttentionBanner>{error}</AttentionBanner>}
        <FormField label="이메일">
          {(p) => <Input {...p} name="email" type="email" autoComplete="username" value={form.email} onChange={set("email")} required autoFocus />}
        </FormField>
        <FormField label="비밀번호">
          {(p) => (
            <Input {...p} name="password" type="password" autoComplete="current-password" value={form.password} onChange={set("password")} required />
          )}
        </FormField>
        <Button type="submit" variant="default" size="lg" loading={loading}>
          로그인
        </Button>
      </form>
    </AuthLayout>
  );
}
