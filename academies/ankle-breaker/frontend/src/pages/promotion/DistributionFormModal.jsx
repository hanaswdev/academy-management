import { useState } from "react";
import { Banner, DatePicker, Dropdown, Modal, TextField, nfc } from "../../design-system";
import { ApiError, api } from "../../utils/api";
import { num, today, won } from "./promo";

/** 단지 배포 등록・수정 (08_BROCHURES.md). 단지를 고르면 게시 비용 기본값을 넣는다. */
export default function DistributionFormModal({ distribution, brochures, complexes, onClose, onSaved, footerAction }) {
  const isNew = !distribution;
  const [values, setValues] = useState({
    brochure_id: String(distribution?.brochure_id ?? brochures.find((b) => b.status !== "cancelled")?.id ?? ""),
    complex_id: distribution?.complex_id ? String(distribution.complex_id) : "",
    distributed_on: distribution?.distributed_on ?? today(),
    quantity: distribution ? String(distribution.quantity) : "",
    post_start: distribution?.post_start ?? "",
    post_end: distribution?.post_end ?? "",
    fee: distribution ? String(distribution.fee || "") : "",
    paid_on: distribution?.paid_on ?? "",
    note: distribution?.note ?? "",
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
  const complexOptions = complexes
    .filter((c) => c.is_active || String(c.id) === values.complex_id)
    .map((c) => ({ value: String(c.id), label: c.name }));
  const complex = complexes.find((c) => String(c.id) === values.complex_id);
  const brochure = brochures.find((b) => String(b.id) === values.brochure_id);
  // 수정할 때는 이 기록의 부수를 재고에 돌려놓고 비교한다
  const stock = brochure ? brochure.stock + (distribution && String(distribution.brochure_id) === values.brochure_id ? distribution.quantity : 0) : null;

  const pickComplex = (v) => {
    const c = complexes.find((x) => String(x.id) === v);
    setValues((s) => ({ ...s, complex_id: v ?? "", fee: s.fee || (c?.default_fee ? String(c.default_fee) : "") }));
    setErrors((s) => ({ ...s, complex_id: undefined }));
  };

  const save = async () => {
    const next = {};
    if (!values.brochure_id) next.brochure_id = "전단지를 선택하세요.";
    if (!values.complex_id) next.complex_id = "단지를 선택하세요.";
    if (!values.distributed_on) next.distributed_on = "날짜를 선택하세요.";
    const q = num(values.quantity);
    if (!(q > 0)) next.quantity = "부수를 입력하세요.";
    if (values.post_start && values.post_end && values.post_end < values.post_start) next.post_end = "게시 종료일은 시작일과 같거나 뒤여야 합니다.";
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
      const fee = num(values.fee) ?? 0;
      const body = {
        ...values,
        brochure_id: Number(values.brochure_id),
        complex_id: Number(values.complex_id),
        quantity: q,
        post_start: values.post_start || null,
        post_end: values.post_end || null,
        fee,
        paid_on: fee ? values.paid_on || null : null,
        note: nfc(values.note.trim()),
      };
      const { data } = isNew
        ? await api("/api/promotion/distributions", { method: "POST", body })
        : await api(`/api/promotion/distributions/${distribution.id}`, { method: "PUT", body });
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
      title={isNew ? "단지 배포 등록" : "단지 배포 수정"}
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
          <Dropdown
            label="단지"
            placeholder="선택"
            searchable
            hint={complex?.apply_note || undefined}
            options={complexOptions}
            value={values.complex_id}
            onChange={pickComplex}
            error={errors.complex_id}
            required
          />
        </div>
        <div className="promo-form-row">
          <DatePicker label="날짜" value={values.distributed_on} onChange={(v) => set("distributed_on")(v ?? "")} error={errors.distributed_on} required />
          <TextField
            label="부수"
            inputMode="numeric"
            suffix="부"
            hint={complex?.boards ? `게시판 ${complex.boards}개` : undefined}
            value={values.quantity}
            onValueChange={set("quantity")}
            error={errors.quantity}
            required
          />
        </div>
        <DatePicker
          label="게시 기간"
          mode="range"
          value={values.post_start ? { start: values.post_start, end: values.post_end || values.post_start } : undefined}
          onChange={(v) => setValues((s) => ({ ...s, post_start: v?.start ?? "", post_end: v?.end ?? "" }))}
          error={errors.post_start || errors.post_end}
          placeholder="게시 시작일 ~ 종료일"
        />
        <div className="promo-form-row">
          <TextField label="비용" inputMode="numeric" suffix="원" value={values.fee} onValueChange={set("fee")} error={errors.fee} />
          <DatePicker
            label="지급일"
            placeholder="미지급"
            value={values.paid_on}
            onChange={(v) => set("paid_on")(v ?? "")}
            error={errors.paid_on}
            disabled={!num(values.fee)}
          />
        </div>
        <p className="promo-hint">지급일을 넣은 비용만 수입・지출에 홍보-전단지 지출로 등록됩니다. 게시 기간은 학원일정에 표시됩니다.</p>
        <TextField label="노트" multiline value={values.note} onValueChange={set("note")} error={errors.note} limit={2000} />
      </div>
    </Modal>
  );
}
