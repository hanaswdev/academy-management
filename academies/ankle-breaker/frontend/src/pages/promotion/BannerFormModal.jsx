import { useState } from "react";
import { Banner, DatePicker, Dropdown, Modal, TextField, nfc } from "../../design-system";
import FilesAttach from "../../components/FilesAttach";
import { PRODUCTION_STATUS_OPTIONS } from "../../constants/promotion";
import { ApiError, api } from "../../utils/api";
import { filesValue, resolveFiles } from "../../utils/files";
import { MoneyFields } from "./PromoFields";
import { moneyBody, moneyErrors, moneyInit, num } from "./promo";

/** 현수막 제작 등록・수정 (07_BANNERS.md) */
export default function BannerFormModal({ banner, onClose, onSaved, footerAction }) {
  const isNew = !banner;
  const [values, setValues] = useState({
    title: banner?.title ?? "",
    content: banner?.content ?? "",
    size: banner?.size ?? "",
    quantity: banner?.quantity ? String(banner.quantity) : "",
    ...moneyInit(banner),
    produced_on: banner?.produced_on ?? "",
    vendor_name: banner?.vendor_name ?? "",
    vendor_phone: banner?.vendor_phone ?? "",
    status: banner?.status ?? "in_progress",
    note: banner?.note ?? "",
  });
  const [files, setFiles] = useState(filesValue(banner?.files));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (key) => (v) => {
    setValues((s) => ({ ...s, [key]: v }));
    setErrors((s) => ({ ...s, [key]: undefined }));
  };

  const save = async () => {
    const next = moneyErrors(values);
    if (!values.title.trim()) next.title = "제목을 입력하세요.";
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
        content: nfc(values.content.trim()),
        size: nfc(values.size.trim()),
        quantity: num(values.quantity),
        produced_on: values.produced_on || null,
        vendor_name: nfc(values.vendor_name.trim()),
        note: nfc(values.note.trim()),
        file_ids: await resolveFiles("banner_file", files),
      };
      const { data } = isNew
        ? await api("/api/promotion/banners", { method: "POST", body })
        : await api(`/api/promotion/banners/${banner.id}`, { method: "PUT", body });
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
      title={isNew ? "현수막 제작 등록" : "현수막 제작 수정"}
      size="md"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: isNew ? "등록" : "저장", loading: saving }}
      note={!isNew && banner.installation_count === 0 && footerAction}
    >
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}
        <TextField label="제목" placeholder="예: 2026 봄 신규모집" value={values.title} onValueChange={set("title")} error={errors.title} limit={100} required />
        <TextField label="내용(문구)" value={values.content} onValueChange={set("content")} error={errors.content} limit={255} />
        <div className="promo-form-row">
          <TextField label="규격" placeholder="예: 5m × 0.9m" value={values.size} onValueChange={set("size")} error={errors.size} limit={50} />
          <TextField label="수량" inputMode="numeric" suffix="장" value={values.quantity} onValueChange={set("quantity")} error={errors.quantity} />
        </div>
        <MoneyFields values={values} errors={errors} set={set} category="홍보-현수막" />
        <div className="promo-form-row">
          <DatePicker label="제작일" value={values.produced_on} onChange={(v) => set("produced_on")(v ?? "")} error={errors.produced_on} />
          <Dropdown label="상태" options={PRODUCTION_STATUS_OPTIONS} value={values.status} onChange={set("status")} error={errors.status} />
        </div>
        <div className="promo-form-row">
          <TextField label="제작업체" value={values.vendor_name} onValueChange={set("vendor_name")} error={errors.vendor_name} limit={100} />
          <TextField label="연락처" inputMode="tel" value={values.vendor_phone} onValueChange={set("vendor_phone")} error={errors.vendor_phone} />
        </div>
        <FilesAttach label="파일 (시안・사진)" value={files} onChange={setFiles} error={errors.file_ids} />
        <TextField label="메모" multiline value={values.note} onValueChange={set("note")} error={errors.note} limit={2000} />
        {values.status === "cancelled" && <p className="promo-hint">취소해도 이미 지급한 금액은 지출로 남습니다. 돌려받았다면 지급일을 지우세요.</p>}
      </div>
    </Modal>
  );
}
