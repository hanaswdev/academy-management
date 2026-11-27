import { useState } from "react";
import { Banner, DatePicker, Dropdown, Modal, TextField, TimePicker, nfc } from "../../design-system";
import { ApiError, api } from "../../utils/api";
import { num, today, won } from "./promo";

/** 현장 배포 등록・수정 (08_BROCHURES.md). 담당자는 스태프 중 여러 명 */
export default function StreetFormModal({ street, brochures, staff, onClose, onSaved, footerAction }) {
  const isNew = !street;
  const [values, setValues] = useState({
    brochure_id: String(street?.brochure_id ?? brochures.find((b) => b.status !== "cancelled")?.id ?? ""),
    distributed_on: street?.distributed_on ?? today(),
    start_time: street?.start_time ?? "",
    end_time: street?.end_time ?? "",
    quantity: street ? String(street.quantity) : "",
    location: street?.location ?? "",
    map_url: street?.map_url ?? "",
    staff_ids: (street?.staff_ids ?? []).map(String),
    note: street?.note ?? "",
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (key) => (v) => {
    setValues((s) => ({ ...s, [key]: v }));
    setErrors((s) => ({ ...s, [key]: undefined }));
  };
  const brochureOptions = brochures
    .filter((b) => b.status !== "cancelled" || String(b.id) === values.brochure_id)
    .map((b) => ({ value: String(b.id), label: `${b.title} (남은 ${won(b.stock)}부)` }));
  const brochure = brochures.find((b) => String(b.id) === values.brochure_id);
  const stock = brochure ? brochure.stock + (street && String(street.brochure_id) === values.brochure_id ? street.quantity : 0) : null;

  const save = async () => {
    const next = {};
    if (!values.brochure_id) next.brochure_id = "전단지를 선택하세요.";
    if (!values.distributed_on) next.distributed_on = "날짜를 선택하세요.";
    const q = num(values.quantity);
    if (!(q > 0)) next.quantity = "부수를 입력하세요.";
    if (!values.location.trim()) next.location = "장소를 입력하세요.";
    if (values.start_time && values.end_time && values.end_time <= values.start_time) next.end_time = "종료 시각은 시작 시각보다 뒤여야 합니다.";
    if (values.map_url.trim() && !/^https?:\/\//.test(values.map_url.trim())) next.map_url = "http:// 또는 https://로 시작하는 주소를 입력하세요.";
    if (!values.staff_ids.length) next.staff_ids = "담당자를 한 명 이상 선택하세요.";
    setErrors(next);
    if (Object.keys(next).length) {
      setFormError("입력값을 확인하세요. 표시된 항목을 고쳐 주세요.");
      return;
    }
    if (stock != null && q > stock) {
      const ok = await Modal.confirm({
        title: "남은 부수보다 많습니다",
        description: `${brochure.title}의 남은 부수는 ${won(stock)}부입니다. 그래도 저장할까요?`,
        confirmProps: { children: "저장" },
      });
      if (!ok) return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const body = {
        ...values,
        brochure_id: Number(values.brochure_id),
        quantity: q,
        start_time: values.start_time || null,
        end_time: values.end_time || null,
        location: nfc(values.location.trim()),
        map_url: values.map_url.trim(),
        staff_ids: values.staff_ids.map(Number),
        note: nfc(values.note.trim()),
      };
      const { data } = isNew
        ? await api("/api/promotion/street-distributions", { method: "POST", body })
        : await api(`/api/promotion/street-distributions/${street.id}`, { method: "PUT", body });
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
      title={isNew ? "현장 배포 등록" : "현장 배포 수정"}
      size="md"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: isNew ? "등록" : "저장", loading: saving }}
      note={!isNew && footerAction}
    >
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}
        <div className="promo-form-row">
          <Dropdown label="전단지" placeholder="선택" options={brochureOptions} value={values.brochure_id} onChange={(v) => set("brochure_id")(v ?? "")} error={errors.brochure_id} required />
          <TextField label="부수" inputMode="numeric" suffix="부" value={values.quantity} onValueChange={set("quantity")} error={errors.quantity} required />
        </div>
        <div className="promo-form-row promo-form-row--3">
          <DatePicker label="날짜" value={values.distributed_on} onChange={(v) => set("distributed_on")(v ?? "")} error={errors.distributed_on} required />
          <TimePicker label="시작 시각" value={values.start_time} onChange={set("start_time")} minuteStep={10} error={errors.start_time} />
          <TimePicker label="종료 시각" value={values.end_time} onChange={set("end_time")} minuteStep={10} error={errors.end_time} />
        </div>
        <div className="promo-form-row">
          <TextField label="장소(주변 학교)" placeholder="예: 나곡초, 나곡중" value={values.location} onValueChange={set("location")} error={errors.location} limit={200} required />
          <TextField label="지도" placeholder="https://" value={values.map_url} onValueChange={set("map_url")} error={errors.map_url} limit={500} />
        </div>
        <Dropdown
          label="담당자"
          multiple
          searchable
          placeholder="선택"
          options={staff.map((s) => ({ value: String(s.id), label: s.name }))}
          value={values.staff_ids}
          onChange={set("staff_ids")}
          error={errors.staff_ids}
          required
        />
        <p className="promo-hint">현장 배포 일정은 학원일정에 표시됩니다.</p>
        <TextField label="노트" multiline value={values.note} onValueChange={set("note")} error={errors.note} limit={2000} />
      </div>
    </Modal>
  );
}
