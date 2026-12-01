import { useState } from "react";
import { toast } from "sonner";
import { HiOutlineArrowPath } from "react-icons/hi2";
import Card, { CardBody } from "../../components/common/Card";
import KeyRevealDialog from "../../components/common/KeyRevealDialog";
import SecretField from "../../components/common/SecretField";
import Button from "../../components/ui/Button";
import Chip from "../../components/ui/Chip";
import FormField from "../../components/ui/FormField";
import { Input } from "../../components/ui/Input";
import { ConfirmDialog } from "../../components/ui/Dialog";
import { api } from "../../services/api";
import { formatDateTime } from "../../utils/format";
import { PASSWORD_RULE, isValidPassword } from "./academyForm";

export default function IntegrationTab({ academy, onUpdated }) {
  const [confirming, setConfirming] = useState(false);
  const [issuing, setIssuing] = useState(false);
  const [newKey, setNewKey] = useState(null);
  const sendInfo = (a) => ({ kakao_channel_profile_id: a.kakao_channel_profile_id ?? "", sms_sender_number: a.sms_sender_number ?? "" });
  const [send, setSend] = useState(() => sendInfo(academy));
  const [sendErrors, setSendErrors] = useState({});
  const [savingSend, setSavingSend] = useState(false);
  const sendDirty = Object.keys(send).some((k) => send[k] !== sendInfo(academy)[k]);

  // 카카오 발신 프로필 ID・문자 발신번호 (학원 서비스가 솔라피로 보낼 때 쓴다)
  const saveSend = async (e) => {
    e.preventDefault();
    const body = { kakao_channel_profile_id: send.kakao_channel_profile_id.trim(), sms_sender_number: send.sms_sender_number.trim() };
    setSavingSend(true);
    setSendErrors({});
    try {
      const { data } = await api.put(`/academies/${academy.id}`, body);
      onUpdated(data);
      setSend(sendInfo(data));
      toast.success("저장되었습니다.");
    } catch (err) {
      if (err.fields) setSendErrors(err.fields);
      toast.error(err.message);
    } finally {
      setSavingSend(false);
    }
  };
  const sendField = (name, label, opts = {}) => (
    <FormField label={label} hint={opts.hint} error={sendErrors[name]}>
      {(p) => (
        <Input
          {...p}
          mono={opts.mono}
          value={send[name]}
          placeholder={opts.placeholder}
          inputMode={opts.inputMode}
          onChange={(ev) => {
            setSend((s) => ({ ...s, [name]: ev.target.value }));
            setSendErrors((x) => ({ ...x, [name]: undefined }));
          }}
        />
      )}
    </FormField>
  );

  const reissue = async () => {
    setIssuing(true);
    try {
      const { data } = await api.post(`/academies/${academy.id}/api-key`);
      const { api_key: key, ...rest } = data;
      onUpdated(rest);
      setNewKey(key);
      setConfirming(false);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setIssuing(false);
    }
  };

  const saveSolapi = (field) => async (value) => {
    try {
      const { data } = await api.put(`/academies/${academy.id}`, { [field]: value });
      onUpdated(data);
      toast.success(value ? "저장되었습니다." : "삭제했습니다.");
    } catch (err) {
      toast.error(err.message);
      throw err;
    }
  };

  // 원장 로그인 비밀번호 (학원 이메일로 학원 서비스에 원장으로 로그인). 지울 수 없고 바꾸기만 한다.
  const saveOwnerPassword = async (value) => {
    if (!isValidPassword(value)) {
      toast.error(PASSWORD_RULE);
      throw new Error(PASSWORD_RULE);
    }
    try {
      const { data } = await api.put(`/academies/${academy.id}`, { owner_password: value });
      onUpdated(data);
      toast.success("원장 비밀번호를 바꿨습니다.");
    } catch (err) {
      toast.error(err.message);
      throw err;
    }
  };

  return (
    <div className="stack">
      <Card
        title="원장 로그인"
        description="학원 서비스에 이 이메일과 비밀번호로 로그인하면 별도 등록 없이 원장으로 들어갑니다."
      >
        <CardBody>
          <div className="form-grid">
            <dl className="detail-list">
              <dt>로그인 이메일</dt>
              <dd className="mono">{academy.email}</dd>
              <dt>비밀번호 변경일시</dt>
              <dd className="num">{formatDateTime(academy.owner_password_changed_at)}</dd>
            </dl>
            <SecretField
              label="원장 비밀번호"
              masked={academy.owner_password_set ? "••••••••" : null}
              onSave={saveOwnerPassword}
              clearable={false}
              hint={PASSWORD_RULE}
            />
          </div>
        </CardBody>
      </Card>

      <Card
        title="학원 서비스 API Key"
        description="학원 서비스 서버가 로그 수집(POST /api/logs/*)과 점검 상태 조회(GET /api/service/status)에 사용합니다."
        actions={
          <Button variant="destructive" size="sm" onClick={() => setConfirming(true)}>
            <HiOutlineArrowPath /> 재발급
          </Button>
        }
      >
        <CardBody>
          <dl className="detail-list">
            <dt>상태</dt>
            <dd>
              {academy.api_key_prefix ? (
                <Chip tone="teal" dot>
                  발급됨
                </Chip>
              ) : (
                <Chip tone="gray">미발급</Chip>
              )}
            </dd>
            <dt>키 접두어</dt>
            <dd className="mono">{academy.api_key_prefix ? `${academy.api_key_prefix}…` : "—"}</dd>
            <dt>발급일시</dt>
            <dd className="num">{formatDateTime(academy.api_key_issued_at)}</dd>
            <dt>요청 헤더</dt>
            <dd className="mono">
              X-Academy-Slug: {academy.slug}
              <br />
              X-Api-Key: &lt;발급된 키&gt;
            </dd>
            <dt>DB 스키마</dt>
            <dd className="mono">{academy.schema}</dd>
          </dl>
        </CardBody>
      </Card>

      <Card title="메시지 발송 (솔라피)" description="API Key・Secret은 암호화되어 저장되며 저장된 값은 다시 볼 수 없습니다.">
        <CardBody>
          <div className="stack">
            <div className="form-grid">
              <SecretField label="솔라피 API Key" masked={academy.solapi_api_key} onSave={saveSolapi("solapi_api_key")} />
              <SecretField label="솔라피 API Secret" masked={academy.solapi_api_secret} onSave={saveSolapi("solapi_api_secret")} />
            </div>
            <form className="form-grid" onSubmit={saveSend} noValidate>
              {sendField("kakao_channel_profile_id", "카카오 발신 프로필 ID(pfId)", {
                mono: true,
                placeholder: "KA01PF로 시작하는 값",
                hint: "솔라피 콘솔 > 카카오톡 채널에서 확인. 알림톡・브랜드 메시지 발송과 템플릿 목록 조회에 필요합니다.",
              })}
              {sendField("sms_sender_number", "문자 발신번호", {
                placeholder: "솔라피에 등록한 번호",
                inputMode: "tel",
                hint: "문자 발송과 브랜드 메시지 대체 발송에 필요합니다.",
              })}
              <div className="form-grid__full">
                <Button type="submit" size="sm" disabled={!sendDirty} loading={savingSend}>
                  저장
                </Button>
              </div>
            </form>
          </div>
        </CardBody>
      </Card>

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="API Key를 재발급할까요?"
        description="기존 키는 즉시 사용할 수 없게 됩니다. 학원 서비스의 설정을 새 키로 바꿔야 합니다."
        confirmLabel="재발급"
        destructive
        loading={issuing}
        onConfirm={reissue}
      />
      {newKey && <KeyRevealDialog apiKey={newKey} slug={academy.slug} onClose={() => setNewKey(null)} />}
    </div>
  );
}
