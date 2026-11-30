import { useEffect, useMemo, useState } from "react";
import { Banner, Checkbox, DatePicker, Dropdown, Modal, RadioGroup, SectionTitle, TextField, nfc } from "../../design-system";
import { AGREE_METHODS, GENDER_OPTIONS, GUARDIAN_RELATIONS, SOURCE_OPTIONS, BIRTH_MIN, birthMax, dt, tel } from "../../constants/members";
import { useApiData } from "../../hooks/useApiData";
import { ApiError, api } from "../../utils/api";
import "./MemberPage.css";

const ADULT = 19;
const CONSENT_AGE = 14;
const NONE = "";

const ageOf = (birth) => {
  if (!birth) return null;
  const b = new Date(`${birth}T00:00`);
  const t = new Date();
  return t.getFullYear() - b.getFullYear() - (t.getMonth() < b.getMonth() || (t.getMonth() === b.getMonth() && t.getDate() < b.getDate()) ? 1 : 0);
};
const str = (v) => (v == null ? "" : String(v));
const stamp = () => new Date().toISOString();

/**
 * 멤버 추가・정보 수정 (19). member가 있으면 수정, prefill(상담에서 넘어온 값)이 있으면 그 값으로 채운다.
 * 동의 체크는 체크한 시각을 저장한다(수정할 때 이미 있던 시각은 그대로).
 */
export default function MemberFormModal({ member = null, prefill = null, onClose, onSaved }) {
  const src = member ?? prefill ?? {};
  const [v, setV] = useState({
    name: str(src.name),
    birth_date: str(src.birth_date),
    gender: src.gender ?? "male",
    phone: str(src.phone),
    guardian_name: str(src.guardian_name),
    guardian_phone: str(src.guardian_phone),
    guardian_relation: src.guardian_relation ?? NONE,
    school: str(src.school),
    grade: str(src.grade),
    address: str(src.address),
    address_detail: str(src.address_detail),
    source: src.source ?? NONE,
    memo: str(src.memo),
    health_note: str(src.health_note),
    privacy_agreed_at: src.privacy_agreed_at ?? null,
    privacy_agree_method: src.privacy_agree_method ?? "in_person",
    guardian_consent_at: src.guardian_consent_at ?? null,
    marketing_agreed_at: src.marketing_agreed_at ?? null,
    kakao_channel_joined: Boolean(src.kakao_channel_joined),
    family_member_id: member?.family?.[0] ? String(member.family[0].id) : NONE,
  });
  const [sendWelcome, setSendWelcome] = useState(true);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [dups, setDups] = useState([]);
  const others = useApiData(`/api/member/members/search${member ? `?exclude=${member.id}` : ""}`);
  const set = (key) => (x) => {
    setV((s) => ({ ...s, [key]: x }));
    setErrors((s) => ({ ...s, [key]: undefined }));
  };
  const agree = (key) => (checked) => set(key)(checked ? (src[key] ?? stamp()) : null);
  const age = ageOf(v.birth_date);
  const minor = age != null && age < ADULT;

  useEffect(() => {
    if (!v.name.trim() || !v.birth_date) return undefined;
    const t = setTimeout(() => {
      const qs = new URLSearchParams({ name: nfc(v.name.trim()), birth_date: v.birth_date, phone: v.phone || v.guardian_phone });
      if (member) qs.set("exclude", member.id);
      api(`/api/member/members/duplicates?${qs}`)
        .then(({ data }) => setDups(data))
        .catch(() => setDups([]));
    }, 400);
    return () => clearTimeout(t);
  }, [v.name, v.birth_date, v.phone, v.guardian_phone, member]);

  const familyOptions = useMemo(
    () => [{ value: NONE, label: "없음" }, ...(others.data ?? []).map((m) => ({ value: String(m.id), label: `${m.name}${m.age != null ? ` (${m.age})` : ""}`, description: tel(m.phone) }))],
    [others.data],
  );

  const save = async () => {
    setSaving(true);
    setFormError(null);
    try {
      const t = (x) => nfc(x.trim());
      const body = {
        ...v,
        name: t(v.name),
        guardian_name: t(v.guardian_name),
        school: t(v.school),
        grade: t(v.grade),
        address: t(v.address),
        address_detail: t(v.address_detail),
        memo: t(v.memo),
        health_note: t(v.health_note),
        source: v.source || null,
        guardian_relation: v.guardian_relation || null,
        family_member_id: v.family_member_id ? Number(v.family_member_id) : null,
        counsel_id: prefill?.counsel_id ?? undefined,
        send_welcome: !member && v.privacy_agree_method === "message" && sendWelcome,
      };
      const { data } = await api(member ? `/api/member/members/${member.id}` : "/api/member/members", { method: member ? "PUT" : "POST", body });
      onSaved(member ? data : data.member, member ? null : data.sent);
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={(why) => why !== "confirm" && onClose()}
      title={member ? "정보 수정" : "멤버 추가"}
      description={prefill?.counsel_id ? "상담 내용으로 채웠습니다. 등록하면 상담과 연결됩니다." : undefined}
      size="lg"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: member ? "저장" : "등록", loading: saving }}
    >
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}
        {dups.length > 0 && (
          <Banner tone="warning" title="같은 이름・생년월일・연락처의 멤버가 있습니다." description={dups.map((d) => `${d.name} ${d.birth_date} ${tel(d.phone)}`).join(", ")} />
        )}
        <div className="mbr-form-row mbr-form-row--3">
          <TextField label="이름" value={v.name} onValueChange={set("name")} error={errors.name} required />
          <DatePicker label="생년월일" value={v.birth_date} onChange={set("birth_date")} error={errors.birth_date} min={BIRTH_MIN} max={birthMax()} required hint={age != null ? `만 ${age}세` : undefined} />
          <RadioGroup label="성별" options={GENDER_OPTIONS} value={v.gender} onChange={set("gender")} />
        </div>
        <div className="mbr-form-row">
          <TextField label="연락처" inputMode="tel" value={v.phone} onValueChange={set("phone")} error={errors.phone} required={age != null && !minor} hint="본인 연락처. 성인은 필수" />
          <Dropdown label="가입 경로" options={[{ value: NONE, label: "선택 안 함" }, ...SOURCE_OPTIONS]} value={v.source} onChange={(x) => set("source")(x ?? NONE)} />
        </div>
        <div className="ds-stack ds-stack--item">
          <SectionTitle title="보호자" meta={minor ? "미성년(만 19세 미만)은 필수" : "선택"} />
          <div className="mbr-form-row mbr-form-row--3">
            <TextField label="보호자 이름" value={v.guardian_name} onValueChange={set("guardian_name")} error={errors.guardian_name} />
            <TextField label="보호자 연락처" inputMode="tel" value={v.guardian_phone} onValueChange={set("guardian_phone")} error={errors.guardian_phone} required={minor} />
            <Dropdown
              label="관계"
              placeholder="선택"
              options={GUARDIAN_RELATIONS.map((r) => ({ value: r, label: r }))}
              value={v.guardian_relation || undefined}
              onChange={(x) => set("guardian_relation")(x ?? NONE)}
              error={errors.guardian_relation}
              required={minor}
              clearable
            />
          </div>
        </div>
        <div className="mbr-form-row">
          <TextField label="학교" value={v.school} onValueChange={set("school")} />
          <TextField label="학년" value={v.grade} onValueChange={set("grade")} placeholder="예: 3학년" />
        </div>
        <div className="mbr-form-row">
          <TextField label="주소" value={v.address} onValueChange={set("address")} hint="셔틀 픽업・드롭 위치 기본값" />
          <TextField label="세부 주소" value={v.address_detail} onValueChange={set("address_detail")} placeholder="동・호수 등" />
        </div>
        <Dropdown
          label="가족"
          hint="같은 가족인 멤버를 고르면 가족으로 묶습니다(가족 할인)."
          options={familyOptions}
          value={v.family_member_id}
          onChange={(x) => set("family_member_id")(x ?? NONE)}
          searchable
        />
        <div className="ds-stack ds-stack--item">
          <SectionTitle title="동의와 채널 가입" />
          <Checkbox
            label="개인정보 수집・이용 동의 (필수)"
            description={
              v.privacy_agreed_at
                ? `동의 ${dt(v.privacy_agreed_at)}`
                : v.privacy_agree_method === "message"
                  ? "메시지 동의는 동의 링크에서 받으면 자동으로 기록됩니다."
                  : "동의를 받은 뒤 체크합니다."
            }
            checked={Boolean(v.privacy_agreed_at)}
            onChange={agree("privacy_agreed_at")}
          />
          {errors.privacy_agreed_at && <p className="mbr-overdue mbr-note">{errors.privacy_agreed_at}</p>}
          <RadioGroup
            label="동의 방법"
            options={Object.entries(AGREE_METHODS).map(([value, label]) => ({ value, label }))}
            value={v.privacy_agree_method}
            onChange={set("privacy_agree_method")}
          />
          {(age == null || age < CONSENT_AGE) && (
            <>
              <Checkbox
                label="법정대리인(보호자) 동의"
                description={
                  v.guardian_consent_at
                    ? `동의 ${dt(v.guardian_consent_at)}`
                    : v.privacy_agree_method === "message"
                      ? "만 14세 미만은 필수. 동의 링크에서 보호자가 함께 동의합니다."
                      : "만 14세 미만은 필수"
                }
                checked={Boolean(v.guardian_consent_at)}
                onChange={agree("guardian_consent_at")}
              />
              {errors.guardian_consent_at && <p className="mbr-overdue mbr-note">{errors.guardian_consent_at}</p>}
            </>
          )}
          <Checkbox
            label="마케팅 수신 동의 (선택)"
            description={v.marketing_agreed_at ? `동의 ${dt(v.marketing_agreed_at)}` : "필수 동의와 따로 받습니다."}
            checked={Boolean(v.marketing_agreed_at)}
            onChange={agree("marketing_agreed_at")}
          />
          <Checkbox
            label="카카오톡 채널 가입 확인"
            description="채널 가입은 자동으로 확인할 수 없어 직접 확인하고 체크합니다."
            checked={v.kakao_channel_joined}
            onChange={set("kakao_channel_joined")}
          />
          {!member && v.privacy_agree_method === "message" && (
            <Checkbox
              label="동의 요청 알림톡 보내기"
              description="동의 링크가 담긴 '멤버 가입 / 수신 동의 안내'(MEMBER_WELCOME)를 보냅니다. 링크는 14일 동안 쓸 수 있습니다."
              checked={sendWelcome}
              onChange={setSendWelcome}
              disabled={Boolean(v.privacy_agreed_at)}
            />
          )}
        </div>
        <TextField
          label="건강 특이사항"
          multiline
          value={v.health_note}
          onValueChange={set("health_note")}
          placeholder="알레르기, 부상 이력 등"
          hint="긴급연락처 화면에 경고 표시"
          error={errors.health_note}
        />
        <TextField label="메모" multiline value={v.memo} onValueChange={set("memo")} />
      </div>
    </Modal>
  );
}
