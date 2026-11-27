import { useEffect, useState } from "react";
import { LuPlus, LuSend, LuX } from "react-icons/lu";
import { Banner, Button, Dropdown, IconButton, Modal, Switch, Tag, TextField, nfc, useToast } from "../../design-system";
import { CHANNEL_OPTIONS, REVIEW, REVIEW_TONES, TARGETING_OPTIONS, variablesIn } from "../../constants/messages";
import { useAuth } from "../../hooks/useAuth";
import { ApiError, api } from "../../utils/api";
import MessagePreview from "./MessagePreview";

const NONE = "";

/**
 * 메시지 템플릿 등록・수정 (27_MESSAGE_TEMPLATES.md).
 * 알림톡은 솔라피에 등록된(카카오 검수) 템플릿을 골라 본문・버튼을 그대로 불러온다(여기서 고치지 않음).
 * 문자・브랜드 메시지는 본문을 여기서 쓴다.
 */
export default function TemplateFormModal({ template, commonVariables, onClose, onSaved, footerAction }) {
  const isNew = !template;
  const toast = useToast();
  const { session } = useAuth();
  const [values, setValues] = useState({
    trigger_code: template?.trigger_code ?? "",
    title: template?.title ?? "",
    channel: template?.channel ?? "sms",
    feature: template?.feature ?? "",
    description: template?.description ?? "",
    content: template?.content ?? "",
    buttons: template?.buttons ?? [],
    solapi_template_id: template?.solapi_template_id ?? NONE,
    targeting: template?.targeting ?? NONE,
    fallback_enabled: template?.fallback_enabled ?? true,
    fallback_content: template?.fallback_content ?? "",
    auto_send: template?.auto_send ?? false,
    is_active: template?.is_active ?? true,
  });
  const [remote, setRemote] = useState({ status: "idle", items: [], error: null });
  const [samples, setSamples] = useState({});
  const [testPhone, setTestPhone] = useState(session.user.phone ?? "");
  const [testing, setTesting] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (key) => (v) => {
    setValues((s) => ({ ...s, [key]: v }));
    setErrors((s) => ({ ...s, [key]: undefined }));
  };
  const ata = values.channel === "ata";
  const bms = values.channel === "bms";

  // 알림톡이면 솔라피 템플릿 목록을 한 번 불러온다
  useEffect(() => {
    if (!ata || remote.status !== "idle") return undefined;
    let alive = true;
    api("/api/messages/solapi-templates")
      .then(({ data }) => alive && setRemote({ status: "ok", items: data, error: null }))
      .catch((err) => alive && setRemote({ status: "error", items: [], error: err.message }));
    return () => {
      alive = false;
    };
  }, [ata, remote.status]);

  const picked = remote.items.find((t) => t.template_id === values.solapi_template_id);
  // 알림톡 본문: 고른 솔라피 템플릿(새로 고른 경우) 또는 저장된 본문
  const content = ata && picked ? picked.content : values.content;
  const buttons = ata && picked ? picked.buttons : values.buttons;
  const variables = variablesIn(content, buttons);
  const ownVariables = variables.filter((v) => !commonVariables.includes(v));
  const review = ata ? (picked?.review_status ?? template?.review_status ?? "none") : null;

  const solapiOptions = remote.items.map((t) => ({
    value: t.template_id,
    label: `${t.name} (${REVIEW[t.review_status] ?? t.status})`,
  }));
  if (values.solapi_template_id && !picked) solapiOptions.unshift({ value: values.solapi_template_id, label: values.solapi_template_id });

  const save = async () => {
    const next = {};
    if (isNew && !/^[A-Za-z][A-Za-z0-9_]{2,49}$/.test(values.trigger_code.trim())) next.trigger_code = "영문・숫자・밑줄로 3~50자(예: CAMP_NOTICE).";
    if (!values.title.trim()) next.title = "제목을 입력하세요.";
    if (!ata && !values.content.trim()) next.content = "본문을 입력하세요.";
    if (bms && !values.targeting) next.targeting = "타게팅을 선택하세요.";
    setErrors(next);
    if (Object.keys(next).length) {
      setFormError("입력값을 확인하세요. 표시된 항목을 고쳐 주세요.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const body = {
        ...values,
        trigger_code: values.trigger_code.trim().toUpperCase(),
        title: nfc(values.title.trim()),
        feature: nfc(values.feature.trim()),
        description: nfc(values.description.trim()),
        content: nfc(content.trim()),
        buttons: buttons.filter((b) => b.name?.trim()),
        solapi_template_id: values.solapi_template_id || null,
        targeting: values.targeting || null,
        fallback_content: nfc(values.fallback_content.trim()),
      };
      let { data } = isNew
        ? await api("/api/messages/templates", { method: "POST", body })
        : await api(`/api/messages/templates/${template.id}`, { method: "PUT", body });
      // 알림톡은 저장 뒤 솔라피 값(본문・검수 상태)으로 맞춘다
      if (data.channel === "ata" && data.solapi_template_id) {
        const res = await api("/api/messages/templates/sync", { method: "POST" }).catch(() => null);
        data = res?.data.templates.find((t) => t.id === data.id) ?? data;
      }
      onSaved(data, isNew);
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const testSend = async () => {
    setTesting(true);
    try {
      const { data } = await api(`/api/messages/templates/${template.id}/test`, {
        method: "POST",
        body: { phone: testPhone, variables: samples },
      });
      if (data.status === "failed") toast({ tone: "error", message: `테스트 발송 실패: ${data.fail_reason}` });
      else toast({ tone: "success", message: "테스트 메시지를 보냈습니다. 결과는 발송현황에서 확인하세요." });
    } catch (err) {
      toast({ tone: "error", message: err.message });
    } finally {
      setTesting(false);
    }
  };

  const setButton = (i, key) => (v) => set("buttons")(values.buttons.map((b, j) => (j === i ? { ...b, [key]: v } : b)));

  return (
    <Modal
      open
      onClose={(why) => why !== "confirm" && onClose()}
      title={isNew ? "템플릿 추가" : `템플릿 수정 · ${template.trigger_code}`}
      size="lg"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: isNew ? "추가" : "저장", loading: saving }}
      note={!isNew && footerAction}
    >
      <div className="msg-form">
        <div className="ds-stack">
          {formError && <Banner tone="error" title={formError} />}
          <div className="msg-form-row">
            {isNew ? (
              <TextField label="트리거 코드" placeholder="CAMP_NOTICE" value={values.trigger_code} onValueChange={set("trigger_code")} error={errors.trigger_code} limit={50} required />
            ) : (
              <TextField label="트리거 코드" value={values.trigger_code} disabled hint="기능이 발송을 요청할 때 쓰는 코드" />
            )}
            <TextField label="제목" value={values.title} onValueChange={set("title")} error={errors.title} limit={100} required />
          </div>
          <div className="msg-form-row">
            <Dropdown label="종류" options={CHANNEL_OPTIONS} value={values.channel} onChange={set("channel")} error={errors.channel} />
            <TextField label="사용 기능" placeholder="예: 10 렌탈" value={values.feature} onValueChange={set("feature")} error={errors.feature} limit={50} />
          </div>
          <TextField label="상황 설명" placeholder="예: 온라인 결제 대관 예약 저장 시" value={values.description} onValueChange={set("description")} error={errors.description} limit={255} />

          {ata ? (
            <div className="ds-stack ds-stack--item">
              <Dropdown
                label="솔라피 템플릿"
                placeholder={remote.status === "ok" && !remote.items.length ? "솔라피에 등록된 템플릿 없음" : "선택"}
                searchable
                clearable
                options={solapiOptions}
                value={values.solapi_template_id}
                onChange={(v) => set("solapi_template_id")(v ?? NONE)}
                error={errors.solapi_template_id}
                hint={remote.status === "idle" ? "솔라피 템플릿 불러오는 중…" : "카카오 검수를 받은 알림톡 템플릿을 고릅니다. 본문은 그대로 불러오고 여기서 고치지 않습니다."}
              />
              {remote.status === "error" && (
                <Banner tone="warning" title="솔라피 템플릿을 불러오지 못했습니다" description={remote.error} />
              )}
              {review && (
                <span className="msg-tags">
                  검수 상태 <Tag size="sm" tone={REVIEW_TONES[review]}>{REVIEW[review]}</Tag>
                </span>
              )}
              <Switch
                label="문자 대체 발송"
                description="알림톡이 실패하면(카카오톡 미사용 등) 문자로 보냅니다."
                checked={values.fallback_enabled}
                onChange={set("fallback_enabled")}
              />
              {values.fallback_enabled && (
                <TextField
                  label="대체 문구"
                  multiline
                  placeholder="비우면 알림톡 본문을 그대로 보냅니다"
                  value={values.fallback_content}
                  onValueChange={set("fallback_content")}
                  error={errors.fallback_content}
                  limit={2000}
                />
              )}
            </div>
          ) : (
            <div className="ds-stack ds-stack--item">
              <TextField
                label="본문"
                multiline
                rows={6}
                placeholder={bms ? "(광고) 문구와 수신 거부 방법을 넣으세요" : "#{이름}님, ..."}
                value={values.content}
                onValueChange={set("content")}
                error={errors.content}
                limit={2000}
                required
                hint={`변수는 #{이름} 꼴. 공통 변수: ${commonVariables.map((v) => `#{${v}}`).join(" ")}`}
              />
              {bms && (
                <>
                  <Dropdown label="타게팅" placeholder="선택" options={TARGETING_OPTIONS} value={values.targeting} onChange={(v) => set("targeting")(v ?? NONE)} error={errors.targeting} required />
                  <div className="ds-stack ds-stack--item">
                    <span className="ds-field__label">버튼</span>
                    {values.buttons.map((b, i) => (
                      <div key={i} className="msg-button-row">
                        <TextField size="sm" aria-label="버튼 이름" placeholder="버튼 이름" value={b.name} onValueChange={setButton(i, "name")} limit={28} />
                        <TextField size="sm" aria-label="링크" placeholder="https:// 또는 #{변수}" value={b.url_mobile} onValueChange={setButton(i, "url_mobile")} />
                        <IconButton icon={LuX} size="sm" label="버튼 빼기" onClick={() => set("buttons")(values.buttons.filter((_, j) => j !== i))} />
                      </div>
                    ))}
                    {values.buttons.length < 5 && (
                      <Button size="sm" variant="outline" icon={LuPlus} onClick={() => set("buttons")([...values.buttons, { name: "", url_mobile: "" }])}>
                        버튼 추가
                      </Button>
                    )}
                    {errors.buttons && <p className="msg-error">{errors.buttons}</p>}
                  </div>
                  <p className="msg-hint">광고성 메시지는 마케팅 수신 동의자에게만, 21:00 ~ 08:00에는 보내지 않습니다.</p>
                </>
              )}
            </div>
          )}

          <Switch
            label="자동 발송"
            description="켜면 기능에서 일이 생길 때 자동으로 보냅니다. 끄면 기능 화면에서 직접 보낼 때만 보냅니다."
            checked={values.auto_send}
            onChange={set("auto_send")}
          />
          <Switch label="사용" checked={values.is_active} onChange={set("is_active")} />
        </div>

        <aside className="ds-stack ds-stack--item msg-form__side">
          <span className="ds-field__label">미리보기</span>
          <MessagePreview channel={values.channel} title={values.title} content={content} buttons={buttons} values={samples} />
          {variables.length > 0 && (
            <div className="ds-stack ds-stack--item">
              <span className="ds-field__label">변수 값 (미리보기・테스트용)</span>
              {variables.map((v) =>
                commonVariables.includes(v) ? (
                  <p key={v} className="msg-hint">
                    #{`{${v}}`} — 보낼 때 자동으로 채웁니다
                  </p>
                ) : (
                  <TextField key={v} size="sm" label={v} value={samples[v] ?? ""} onValueChange={(x) => setSamples((s) => ({ ...s, [v]: x }))} />
                ),
              )}
            </div>
          )}
          {!isNew && (
            <div className="ds-stack ds-stack--item">
              <TextField size="sm" label="테스트 받을 번호" inputMode="tel" value={testPhone} onValueChange={setTestPhone} />
              <Button
                variant="secondary"
                icon={LuSend}
                onClick={testSend}
                loading={testing}
                disabled={!testPhone || ownVariables.some((v) => !samples[v]?.trim())}
              >
                테스트 발송
              </Button>
              <p className="msg-hint">저장된 내용으로 보냅니다. 변수 값을 모두 채워야 보낼 수 있습니다.</p>
            </div>
          )}
        </aside>
      </div>
    </Modal>
  );
}

