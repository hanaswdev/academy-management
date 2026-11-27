import { useState } from "react";
import { Banner, DatePicker, Modal, TextField, formatTel, nfc } from "../../design-system";
import FileAttach from "../../components/FileAttach";
import { attachValue, resolveAttach } from "../../utils/files";
import { digits, toInt } from "../../constants/vehicle";
import { ApiError, api } from "../../utils/api";

const addYear = (iso) => {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${Number(y) + 1}-${m}-${d}`;
};

/**
 * 보험 등록(갱신)・수정 (04_VEHICLE.md 보험정보). 차량 1대에 보험이 여러 건(이력) 쌓인다.
 * 갱신: 직전 보험의 보험사・연락처를 채우고 기간은 직전 종료일부터 1년.
 */
export default function InsuranceFormModal({ vehicle, insurance, previous, onClose, onSaved }) {
  const isNew = !insurance;
  const [values, setValues] = useState(() => {
    const src = insurance ?? (previous ? { ...previous, contract_no: "", premium: null, paid_at: "" } : null);
    const start = insurance ? insurance.start_date : previous?.end_date ?? "";
    return {
      insurer: src?.insurer ?? "",
      contract_no: src?.contract_no ?? "",
      start_date: start,
      end_date: insurance ? insurance.end_date : addYear(start),
      premium: src?.premium != null ? digits(src.premium) : "",
      paid_at: src?.paid_at ?? "",
      contact_phone: src?.contact_phone ? formatTel(src.contact_phone) : "",
    };
  });
  const [file, setFile] = useState(() => attachValue(insurance?.file));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (key) => (v) => {
    setValues((s) => ({ ...s, [key]: v }));
    setErrors((s) => ({ ...s, [key]: undefined }));
  };

  const validate = () => {
    const next = {};
    if (!values.insurer.trim()) next.insurer = "보험사를 입력하세요.";
    if (!values.start_date) next.start_date = "보험시작일을 선택하세요.";
    if (!values.end_date) next.end_date = "보험종료일을 선택하세요.";
    else if (values.start_date && values.end_date < values.start_date) next.end_date = "보험종료일은 시작일 이후여야 합니다.";
    if (values.contact_phone && !/^[0-9-]+$/.test(values.contact_phone)) next.contact_phone = "숫자와 하이픈(-)만 입력하세요.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const save = async () => {
    if (!validate()) {
      setFormError("입력값을 확인하세요. 표시된 항목을 고쳐 주세요.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const body = {
        insurer: nfc(values.insurer.trim()),
        contract_no: nfc(values.contract_no.trim()),
        start_date: values.start_date,
        end_date: values.end_date,
        premium: toInt(values.premium),
        paid_at: values.paid_at || null,
        contact_phone: values.contact_phone.trim(),
        file_id: await resolveAttach("vehicle_insurance", file),
      };
      const { data } = isNew
        ? await api(`/api/vehicle/vehicles/${vehicle.id}/insurances`, { method: "POST", body })
        : await api(`/api/vehicle/insurances/${insurance.id}`, { method: "PUT", body });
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
      title={`${isNew ? "보험 등록" : "보험 수정"} · ${vehicle.plate_no}`}
      size="md"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: isNew ? "등록" : "저장", loading: saving }}
    >
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}
        <div className="vehicle-form-row">
          <TextField label="보험사" value={values.insurer} onValueChange={set("insurer")} error={errors.insurer} limit={50} required />
          <TextField label="계약번호" value={values.contract_no} onValueChange={set("contract_no")} error={errors.contract_no} limit={50} />
        </div>
        <div className="vehicle-form-row">
          <DatePicker
            label="보험시작일"
            value={values.start_date}
            onChange={(v) => {
              set("start_date")(v);
              if (!values.end_date) set("end_date")(addYear(v));
            }}
            error={errors.start_date}
            required
          />
          <DatePicker
            label="보험종료일"
            value={values.end_date}
            min={values.start_date || undefined}
            onChange={set("end_date")}
            error={errors.end_date}
            required
          />
        </div>
        <div className="vehicle-form-row">
          <TextField
            label="보험료"
            inputMode="numeric"
            suffix="원"
            value={values.premium}
            onValueChange={(v) => set("premium")(digits(v))}
            error={errors.premium}
          />
          <DatePicker label="납부일" value={values.paid_at} onChange={set("paid_at")} error={errors.paid_at} />
        </div>
        <TextField
          label="연락처(사고접수)"
          inputMode="tel"
          hint="긴급연락처에 표시됩니다."
          value={values.contact_phone}
          onValueChange={set("contact_phone")}
          error={errors.contact_phone}
        />
        <FileAttach
          label="가입증명서"
          hint="스캔한 가입증명서・명함 등. 개인정보 파일로 보관합니다(jpg · png · webp · pdf, 10MB 이하)."
          value={file}
          onChange={setFile}
          error={errors.file_id ?? errors.file}
        />
      </div>
    </Modal>
  );
}
