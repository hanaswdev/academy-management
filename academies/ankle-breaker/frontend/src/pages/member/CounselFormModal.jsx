import { useEffect, useState } from "react";
import { Banner, Checkbox, DatePicker, Dropdown, Modal, RadioGroup, SectionTitle, Table, TextField, nfc } from "../../design-system";
import { CHANNEL_OPTIONS, COUNSEL_STATUSES, GENDER_OPTIONS, RELATIONS, RELATION_OPTIONS, SOURCES, SOURCE_OPTIONS, BIRTH_MIN, birthMax, dt, dtValue, nowLocal, tel } from "../../constants/members";
import { useAuth } from "../../hooks/useAuth";
import { ApiError, api } from "../../utils/api";
import "./MemberPage.css";

const NONE = "";
const str = (v) => (v == null ? "" : String(v));

/** 같은 연락처의 이전 상담 */
export function CounselHistory({ rows }) {
  if (!rows?.length) return null;
  return (
    <div className="ds-stack ds-stack--item">
      <SectionTitle title="같은 연락처의 이전 상담" />
      <Table
        label="이전 상담"
        columns={[
          { key: "counseled_at", label: "상담일시", render: (r) => dt(r.counseled_at) },
          { key: "who", label: "상담자 · 학생", render: (r) => `${r.counselor_name} · ${r.student_name}` },
          { key: "source", label: "경로", render: (r) => SOURCES[r.source] },
          { key: "interest", label: "관심 수업", render: (r) => r.interest ?? "-" },
          { key: "status", label: "상태", render: (r) => `${COUNSEL_STATUSES[r.status]}${r.not_registered_reason ? ` (${r.not_registered_reason})` : ""}` },
        ]}
        rows={rows}
        rowKey={(r) => r.id}
      />
    </div>
  );
}

/** 상담 등록・수정 (20) */
export default function CounselFormModal({ counsel = null, options, onClose, onSaved }) {
  const { session } = useAuth();
  const c = counsel ?? {};
  const [v, setV] = useState({
    counseled_at: counsel ? dtValue(c.counseled_at) : nowLocal(),
    channel: c.channel ?? "phone",
    counselor_name: str(c.counselor_name),
    phone: str(c.phone),
    relation: c.relation ?? "mother",
    student_name: str(c.student_name),
    student_birth_date: str(c.student_birth_date),
    student_gender: c.student_gender ?? NONE,
    student_phone: str(c.student_phone),
    source: c.source ?? NONE,
    source_ref_id: c.source_ref_id ? String(c.source_ref_id) : NONE,
    interest: str(c.interest),
    content: str(c.content),
    staff_id: String(c.staff_id ?? session.user.id),
    next_contact_on: str(c.next_contact_on),
    privacy_agreed_at: c.privacy_agreed_at ?? null,
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState([]);
  const set = (key) => (x) => {
    setV((s) => ({ ...s, [key]: x }));
    setErrors((s) => ({ ...s, [key]: undefined }));
  };
  const self = v.relation === "self";

  useEffect(() => {
    const digits = v.phone.replace(/[^0-9]/g, "");
    if (counsel || digits.length < 9) return undefined;
    const t = setTimeout(() => {
      api(`/api/member/counsels/history?phone=${digits}`)
        .then(({ data }) => setHistory(data))
        .catch(() => setHistory([]));
    }, 400);
    return () => clearTimeout(t);
  }, [v.phone, counsel]);

  const refs = v.source === "brochure" ? options.brochures : v.source === "banner" ? options.banners : null;
  const save = async () => {
    setSaving(true);
    setFormError(null);
    try {
      const t = (x) => nfc(x.trim());
      const body = {
        ...v,
        counselor_name: t(v.counselor_name),
        student_name: t(v.student_name),
        interest: t(v.interest),
        content: t(v.content),
        student_gender: v.student_gender || null,
        source: v.source || null,
        source_ref_id: refs && v.source_ref_id ? Number(v.source_ref_id) : null,
        staff_id: v.staff_id ? Number(v.staff_id) : null,
        next_contact_on: v.next_contact_on || null,
      };
      const { data } = await api(counsel ? `/api/member/counsels/${counsel.id}` : "/api/member/counsels", { method: counsel ? "PUT" : "POST", body });
      onSaved(data, !counsel);
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={(why) => why !== "confirm" && onClose()} title={counsel ? "상담 수정" : "상담 등록"} size="lg" actions={2} onConfirm={save} confirmProps={{ children: counsel ? "저장" : "등록", loading: saving }}>
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}
        <div className="mbr-form-row">
          <DatePicker label="상담일시" mode="day-time" minuteStep={10} value={v.counseled_at} onChange={set("counseled_at")} error={errors.counseled_at} required />
          <Dropdown label="상담 방법" options={CHANNEL_OPTIONS} value={v.channel} onChange={(x) => set("channel")(x ?? "phone")} />
        </div>
        <div className="mbr-form-row mbr-form-row--3">
          <TextField label="상담자 이름" value={v.counselor_name} onValueChange={set("counselor_name")} error={errors.counselor_name} required />
          <TextField label="연락처" inputMode="tel" value={v.phone} onValueChange={set("phone")} error={errors.phone} required />
          <Dropdown label="학생과의 관계" options={RELATION_OPTIONS} value={v.relation} onChange={(x) => set("relation")(x ?? "mother")} error={errors.relation} required />
        </div>
        {self ? (
          <p className="mbr-hint">관계가 &quot;본인&quot;이면 학생 정보는 상담자 정보로 채웁니다.</p>
        ) : (
          <div className="mbr-form-row">
            <TextField label="학생 이름" value={v.student_name} onValueChange={set("student_name")} error={errors.student_name} required />
            <TextField label="학생 연락처" inputMode="tel" value={v.student_phone} onValueChange={set("student_phone")} error={errors.student_phone} />
          </div>
        )}
        <div className="mbr-form-row">
          <DatePicker label="학생 생년월일" value={v.student_birth_date} onChange={set("student_birth_date")} error={errors.student_birth_date} min={BIRTH_MIN} max={birthMax()} />
          <RadioGroup label="학생 성별" options={[{ value: NONE, label: "모름" }, ...GENDER_OPTIONS]} value={v.student_gender} onChange={set("student_gender")} />
        </div>
        <div className="mbr-form-row">
          <Dropdown label="상담 경로" placeholder="선택" options={SOURCE_OPTIONS} value={v.source || undefined} onChange={(x) => { set("source")(x ?? NONE); set("source_ref_id")(NONE); }} error={errors.source} required />
          {refs && (
            <Dropdown
              label={v.source === "brochure" ? "어느 전단지" : "어느 현수막"}
              options={[{ value: NONE, label: "모름" }, ...refs.map((r) => ({ value: String(r.id), label: r.name }))]}
              value={v.source_ref_id}
              onChange={(x) => set("source_ref_id")(x ?? NONE)}
              error={errors.source_ref_id}
            />
          )}
        </div>
        <TextField label="관심 수업" value={v.interest} onValueChange={set("interest")} placeholder="예: 초등반" />
        <TextField label="상담 내용" multiline value={v.content} onValueChange={set("content")} />
        <div className="mbr-form-row">
          <Dropdown label="담당자" options={options.staff.map((s) => ({ value: String(s.id), label: s.name }))} value={v.staff_id} onChange={(x) => set("staff_id")(x ?? String(session.user.id))} />
          <DatePicker label="다음 연락일" value={v.next_contact_on} onChange={set("next_contact_on")} hint="재연락이 필요하면 정해 둡니다." />
        </div>
        <Checkbox
          label="개인정보 수집・이용 동의 (상담 목적, 구두)"
          description={v.privacy_agreed_at ? `동의 ${dt(v.privacy_agreed_at)}` : "연락처를 저장하려면 동의가 필요합니다."}
          checked={Boolean(v.privacy_agreed_at)}
          onChange={(x) => set("privacy_agreed_at")(x ? (c.privacy_agreed_at ?? new Date().toISOString()) : null)}
        />
        {errors.privacy_agreed_at && <p className="mbr-overdue mbr-note">{errors.privacy_agreed_at}</p>}
        {history.length > 0 && <Banner tone="info" title={`이 연락처로 이전 상담이 ${history.length}건 있습니다.`} description={history.map((h) => `${dt(h.counseled_at)} ${h.student_name} (${RELATIONS[h.relation]}, ${COUNSEL_STATUSES[h.status]})`).join(" · ")} />}
        {counsel && <p className="mbr-hint">연락처 {tel(counsel.phone)}의 이전 상담은 상세에서 볼 수 있습니다.</p>}
      </div>
    </Modal>
  );
}
