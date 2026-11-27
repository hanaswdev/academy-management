import { useState } from "react";
import { Banner, DatePicker, Dropdown, Modal, Switch, TextField, nfc } from "../../design-system";
import { PURPOSE_OPTIONS, UNIT_OPTIONS } from "../../constants/rental";
import { ApiError, api } from "../../utils/api";

const today = () => new Date().toLocaleDateString("sv-SE");

/**
 * 렌탈 가격 등록・수정 (09). 가격을 바꿀 때는 새 적용 시작일로 행을 더한다(이미 받은 예약 금액을 지키려고).
 * 예약에 쓴 가격은 금액・조건을 고칠 수 없고 비활성화만 한다.
 */
export default function PriceFormModal({ price, courts, copyFrom, onClose, onSaved, footerAction }) {
  const isNew = !price;
  const src = price ?? copyFrom;
  const [values, setValues] = useState({
    court_id: src?.court_id ? String(src.court_id) : "",
    purpose: src?.purpose ?? "game",
    hours: src?.hours != null ? String(src.hours) : "",
    price: src?.price != null ? String(src.price) : "",
    unit: src?.unit ?? "court",
    note: src?.note ?? "",
    effective_from: price?.effective_from ?? today(),
    is_active: price?.is_active ?? true,
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const locked = !isNew && price.reservation_count > 0;
  const set = (key) => (v) => {
    setValues((s) => ({ ...s, [key]: v }));
    setErrors((s) => ({ ...s, [key]: undefined }));
  };
  const courtOptions = courts
    .filter((c) => c.is_active || String(c.id) === values.court_id)
    .map((c) => ({ value: String(c.id), label: `${c.parent_id ? "└ " : ""}${c.name} · ${c.sport_name}${c.court_type_name ? ` ${c.court_type_name}` : ""}` }));

  const save = async () => {
    const next = {};
    if (!values.court_id) next.court_id = "코트를 선택하세요.";
    const h = Number(values.hours);
    if (!(h > 0 && h <= 24 && Number.isInteger(h * 2))) next.hours = "0.5시간 단위로 입력하세요.";
    if (values.price === "" || !(Number(values.price.replace(/,/g, "")) >= 0)) next.price = "비용을 입력하세요.";
    if (!values.effective_from) next.effective_from = "적용 시작일을 선택하세요.";
    setErrors(next);
    if (Object.keys(next).length) {
      setFormError("입력값을 확인하세요. 표시된 항목을 고쳐 주세요.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const body = { ...values, court_id: Number(values.court_id), hours: h, price: Number(values.price.replace(/,/g, "")), note: nfc(values.note.trim()) };
      const { data } = isNew
        ? await api("/api/rental/prices", { method: "POST", body })
        : await api(`/api/rental/prices/${price.id}`, { method: "PUT", body });
      onSaved(data, isNew);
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
      title={isNew ? (copyFrom ? "새 가격 추가 (가격 변경)" : "가격 추가") : "가격 수정"}
      size="md"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: isNew ? "추가" : "저장", loading: saving }}
      note={!isNew && footerAction}
    >
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}
        {locked && <Banner tone="info" title="예약에 쓴 가격입니다" description="금액・조건은 바꿀 수 없습니다. 가격을 바꾸려면 새 적용 시작일로 가격을 추가하세요. 노트와 사용 여부만 고칠 수 있습니다." />}
        <div className="rental-form-row">
          <Dropdown label="코트" placeholder="선택" options={courtOptions} value={values.court_id} onChange={(v) => set("court_id")(v ?? "")} error={errors.court_id} disabled={locked} required />
          <Dropdown label="용도" options={PURPOSE_OPTIONS} value={values.purpose} onChange={set("purpose")} error={errors.purpose} disabled={locked} />
        </div>
        <div className="rental-form-row rental-form-row--3">
          <TextField label="시간" inputMode="decimal" suffix="시간" value={values.hours} onValueChange={set("hours")} error={errors.hours} disabled={locked} required />
          <TextField label="비용" inputMode="numeric" suffix="원" value={values.price} onValueChange={set("price")} error={errors.price} disabled={locked} required />
          <Dropdown label="과금 단위" options={UNIT_OPTIONS} value={values.unit} onChange={set("unit")} error={errors.unit} disabled={locked} />
        </div>
        <DatePicker
          label="적용 시작일"
          hint="이 날짜 이후 예약부터 이 가격을 씁니다."
          value={values.effective_from}
          onChange={(v) => set("effective_from")(v ?? "")}
          error={errors.effective_from}
          disabled={locked}
          required
        />
        <TextField label="노트" value={values.note} onValueChange={set("note")} error={errors.note} limit={255} />
        {!isNew && <Switch label="사용" description="끄면 예약할 때 고를 수 없습니다." checked={values.is_active} onChange={set("is_active")} />}
      </div>
    </Modal>
  );
}
