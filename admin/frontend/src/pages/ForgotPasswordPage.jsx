import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import Button from "../components/ui/Button";
import FormField from "../components/ui/FormField";
import { Input } from "../components/ui/Input";
import { api } from "../services/api";
import AuthLayout from "./AuthLayout";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post("/auth/password/reset-request", { email: email.trim() }, { auth: false });
      setSent(data.message);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="비밀번호 찾기"
      description="등록된 이메일로 비밀번호 재설정 링크를 보내 드립니다. 링크는 30분간 유효합니다."
      footer={<Link to="/login">로그인으로 돌아가기</Link>}
    >
      {sent ? (
        <p className="muted">{sent}</p>
      ) : (
        <form className="form-stack" onSubmit={submit} noValidate>
          <FormField label="이메일">
            {(p) => <Input {...p} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />}
          </FormField>
          <Button type="submit" variant="default" size="lg" loading={loading} disabled={!email.trim()}>
            재설정 링크 받기
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
