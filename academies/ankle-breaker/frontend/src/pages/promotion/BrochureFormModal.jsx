import { useState } from "react";
import { Banner, DatePicker, Dropdown, Modal, TextField, nfc } from "../../design-system";
import FilesAttach from "../../components/FilesAttach";
import { BROCHURE_STATUS_OPTIONS } from "../../constants/promotion";
import { ApiError, api } from "../../utils/api";
import { filesValue, resolveFiles } from "../../utils/files";
import { MoneyFields } from "./PromoFields";
import { moneyBody, moneyErrors, moneyInit, num, won } from "./promo";

/** 전단지 제작 등록・수정 (08_BROCHURES.md) */
export default function BrochureFormModal({ brochure, onClose, onSaved, footerAction }) {
  const isNew = !brochure;
  const [values, setValues] = useState({
    title: brochure?.title ?? "",
    quantity: brochure ? String(brochure.quantity) : "",
    ...moneyInit(brochure),
    produced_on: brochure?.produced_on ?? "",
    vendor_name: brochure?.vendor_name ?? "",
    vendor_phone: brochure?.vendor_phone ?? "",
    status: brochure?.status ?? "in_progress",
    note: brochure?.note ?? "",
  });
  const [files, setFiles] = useState(filesValue(brochure?.files));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (key) => (v) => {
    setValues((s) => ({ ...s, [key]: v }));
    setErrors((s) => ({ ...s, [key]: undefined }));
  };
  const used = brochure ? brochure.complex_qty + brochure.street_qty : 0;

  const save = async () => {
    const next = moneyErrors(values);
    if (!values.title.trim()) next.title = "제목을 입력하세요.";
    const q = num(values.quantity);
    if (q == null || !(q >= 0)) next.quantity = "부수를 입력하세요.";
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
        ...moneyBody(values),
        title: nfc(values.title.trim()),
        quantity: q,
        produced_on: values.produced_on || null,
        vendor_name: nfc(values.vendor_name.trim()),
        note: nfc(values.note.trim()),
        file_ids: await resolveFiles("brochure_file", files),
      };
      const { data } = isNew
        ? await api("/api/promotion/brochures", { method: "POST", body })
        : await api(`/api/promotion/brochures/${brochure.id}`, { method: "PUT", body });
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
      title={isNew ? "전단지 제작 등록" : "전단지 제작 수정"}
      size="md"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: isNew ? "등록" : "저장", loading: saving }}
      note={!isNew && brochure.distribution_count === 0 && footerAction}
    >
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}
        <TextField label="제목" placeholder="예: 2026-05-홍보 전단지" value={values.title} onValueChange={set("title")} error={errors.title} limit={100} required />
        <div className="promo-form-row">
          <TextField
            label="부수"
            inputMode="numeric"
            suffix="부"
            hint={used ? `지금까지 ${won(used)}부 배포` : undefined}
            value={values.quantity}
            onValueChange={set("quantity")}
            error={errors.quantity}
            required
          />
          <DatePicker label="제작일" value={values.produced_on} onChange={(v) => set("produced_on")(v ?? "")} error={errors.produced_on} />
        </div>
        <MoneyFields values={values} errors={errors} set={set} category="홍보-전단지" />
        <div className="promo-form-row">
          <TextField label="제작업체" value={values.vendor_name} onValueChange={set("vendor_name")} error={errors.vendor_name} limit={100} />
          <TextField label="연락처" inputMode="tel" value={values.vendor_phone} onValueChange={set("vendor_phone")} error={errors.vendor_phone} />
        </div>
        <Dropdown label="상태" options={BROCHURE_STATUS_OPTIONS} value={values.status} onChange={set("status")} error={errors.status} />
        <FilesAttach label="파일 (전단지 PDF・이미지)" value={files} onChange={setFiles} error={errors.file_ids} />
        <TextField label="메모" multiline value={values.note} onValueChange={set("note")} error={errors.note} limit={2000} />
        {values.status === "cancelled" && <p className="promo-hint">취소해도 이미 지급한 금액은 지출로 남습니다. 돌려받았다면 지급일을 지우세요.</p>}
      </div>
    </Modal>
  );
}
