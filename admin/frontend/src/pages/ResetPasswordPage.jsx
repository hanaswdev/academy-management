import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import AttentionBanner from "../components/common/AttentionBanner";
import Button from "../components/ui/Button";
import FormField from "../components/ui/FormField";
import { Input } from "../components/ui/Input";
import { api } from "../services/api";
import { handleFormError } from "../utils/formErrors";
import { PASSWORD_RULE, validPassword } from "../utils/validators";
import AuthLayout from "./AuthLayout";

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const navigate = useNavigate();
  const [form, setForm] = useState({ password: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [tokenError, setTokenError] = useState(token ? null : "재설정 링크가 올바르지 않습니다.");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!validPassword(form.password)) next.new_password = PASSWORD_RULE;
    if (form.password !== form.confirm) next.confirm = "비밀번호가 일치하지 않습니다.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setLoading(true);
    try {
      const { data } = await api.post("/auth/password/reset", { token, new_password: form.password }, { auth: false });
      toast.success(data.message);
      navigate("/login", { replace: true });
    } catch (err) {
      if (err.code === "INVALID_TOKEN") setTokenError(err.message);
      else handleFormError(err, setErrors);
    } finally {
      setLoading(false);
    }
  };

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <AuthLayout title="새 비밀번호 설정" footer={<Link to="/login">로그인으로 돌아가기</Link>}>
      {tokenError ? (
        <div className="form-stack">
          <AttentionBanner>{tokenError}</AttentionBanner>
          <Link to="/forgot-password">재설정 링크 다시 받기</Link>
        </div>
      ) : (
        <form className="form-stack" onSubmit={submit} noValidate>
          <FormField label="새 비밀번호" hint={PASSWORD_RULE} error={errors.new_password}>
            {(p) => <Input {...p} type="password" autoComplete="new-password" value={form.password} onChange={set("password")} />}
          </FormField>
          <FormField label="새 비밀번호 확인" error={errors.confirm}>
            {(p) => <Input {...p} type="password" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} />}
          </FormField>
          <Button type="submit" variant="default" size="lg" loading={loading}>
            비밀번호 변경
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
