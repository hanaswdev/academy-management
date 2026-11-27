import { useState } from "react";
import { toast } from "sonner";
import Card, { CardBody } from "../components/common/Card";
import PageLayout from "../components/layout/PageLayout";
import Button from "../components/ui/Button";
import FormField from "../components/ui/FormField";
import { Input } from "../components/ui/Input";
import useAuth from "../hooks/useAuth";
import { api } from "../services/api";
import { formatDateTime } from "../utils/format";
import { handleFormError } from "../utils/formErrors";
import { PASSWORD_RULE, validPassword } from "../utils/validators";

const EMPTY = { current_password: "", new_password: "", confirm: "" };

export default function AccountPage() {
  const { user, applySession } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((s) => ({ ...s, [k]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!form.current_password) next.current_password = "필수 항목입니다.";
    if (!validPassword(form.new_password)) next.new_password = PASSWORD_RULE;
    else if (form.new_password === form.current_password) next.new_password = "현재 비밀번호와 다른 비밀번호를 입력하세요.";
    if (form.new_password !== form.confirm) next.confirm = "비밀번호가 일치하지 않습니다.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      const { data } = await api.put("/auth/password/change", {
        current_password: form.current_password,
        new_password: form.new_password,
      });
      applySession(data);
      setForm(EMPTY);
      toast.success("비밀번호를 변경했습니다. 다른 기기의 세션은 로그아웃됩니다.");
    } catch (err) {
      handleFormError(err, setErrors);
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageLayout title="계정" description="관리자 계정 정보와 비밀번호를 관리합니다." narrow>
      <Card title="내 정보">
        <CardBody>
          <dl className="detail-list">
            <dt>이메일</dt>
            <dd>{user?.email}</dd>
            <dt>이름</dt>
            <dd>{user?.name || "—"}</dd>
            <dt>권한</dt>
            <dd>슈퍼 관리자</dd>
            <dt>최근 로그인</dt>
            <dd className="num">{formatDateTime(user?.last_login_at)}</dd>
          </dl>
        </CardBody>
      </Card>
      <form onSubmit={submit} noValidate>
        <Card
          title="비밀번호 변경"
          description="변경하면 다른 기기에서 로그인된 세션은 모두 만료됩니다."
          footer={
            <Button type="submit" variant="default" loading={saving}>
              비밀번호 변경
            </Button>
          }
        >
          <CardBody>
            <div className="form-stack">
              <FormField label="현재 비밀번호" error={errors.current_password}>
                {(p) => <Input {...p} type="password" autoComplete="current-password" value={form.current_password} onChange={set("current_password")} />}
              </FormField>
              <FormField label="새 비밀번호" hint={PASSWORD_RULE} error={errors.new_password}>
                {(p) => <Input {...p} type="password" autoComplete="new-password" value={form.new_password} onChange={set("new_password")} />}
              </FormField>
              <FormField label="새 비밀번호 확인" error={errors.confirm}>
                {(p) => <Input {...p} type="password" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} />}
              </FormField>
            </div>
          </CardBody>
        </Card>
      </form>
    </PageLayout>
  );
}
