import { useState } from "react";
import { LuBan } from "react-icons/lu";
import { Banner, Button, DatePicker, Dropdown, Modal, TextField, nfc, useHolidays } from "../../design-system";
import FileAttach from "../../components/FileAttach";
import { METHOD_OPTIONS, TX_TYPE_OPTIONS } from "../../constants/finance";
import { ApiError, api } from "../../utils/api";
import { attachValue, resolveAttach } from "../../utils/files";

const NONE = "";
const today = () => new Date().toLocaleDateString("sv-SE"); // YYYY-MM-DD (지역 시각)

/**
 * 수동 거래 등록・수정 (28_FINANCE.md). 자동 등록 거래와 취소한 거래는 TransactionDetailModal로 본다.
 */
export default function TransactionFormModal({ tx, categories, onClose, onSaved, onCancelTx }) {
  const isNew = !tx;
  const { holidays, onViewChange } = useHolidays("/api/holidays");
  const [values, setValues] = useState({
    tx_date: tx?.tx_date ?? today(),
    type: tx?.type ?? "expense",
    category_id: tx?.category_id ? String(tx.category_id) : NONE,
    amount: tx ? String(tx.amount) : "",
    method: tx?.method ?? "transfer",
    counterparty: tx?.counterparty ?? "",
    description: tx?.description ?? "",
    memo: tx?.memo ?? "",
  });
  const [file, setFile] = useState(attachValue(tx?.file));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (key) => (v) => {
    setValues((s) => ({ ...s, [key]: v }));
    setErrors((s) => ({ ...s, [key]: undefined }));
  };
  const categoryOptions = categories
    .filter((c) => c.type === values.type && (c.is_active || String(c.id) === values.category_id))
    .map((c) => ({ value: String(c.id), label: c.is_active ? c.name : `${c.name} (비활성)` }));

  const validate = () => {
    const next = {};
    if (!values.tx_date) next.tx_date = "거래일을 선택하세요.";
    if (!values.category_id) next.category_id = "카테고리를 선택하세요.";
    const amount = Number(values.amount.replace(/,/g, ""));
    if (!values.amount || !(amount > 0)) next.amount = "0보다 큰 금액을 입력하세요.";
    if (!values.method) next.method = "결제 수단을 선택하세요.";
    if (!values.description.trim()) next.description = "내용을 입력하세요.";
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
        ...values,
        category_id: Number(values.category_id),
        amount: Number(values.amount.replace(/,/g, "")),
        counterparty: nfc(values.counterparty.trim()),
        description: nfc(values.description.trim()),
        memo: nfc(values.memo.trim()),
        file_id: await resolveAttach("finance_receipt", file),
      };
      const { data } = isNew
        ? await api("/api/finance/transactions", { method: "POST", body })
        : await api(`/api/finance/transactions/${tx.id}`, { method: "PUT", body });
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
      title={isNew ? "거래 등록" : "거래 수정"}
      size="md"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: isNew ? "등록" : "저장", loading: saving }}
      note={!isNew && (
        <Button variant="ghost" size="sm" icon={LuBan} onClick={() => onCancelTx(tx)}>
          거래 취소
        </Button>
      )}
    >
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}
        <div className="fin-form-row">
          <DatePicker label="거래일" value={values.tx_date} onChange={set("tx_date")} error={errors.tx_date} required holidays={holidays} onViewChange={onViewChange} />
          <Dropdown
            label="구분"
            options={TX_TYPE_OPTIONS}
            value={values.type}
            onChange={(v) => {
              setValues((s) => ({ ...s, type: v, category_id: NONE }));
              setErrors((s) => ({ ...s, type: undefined, category_id: undefined }));
            }}
            required
          />
        </div>
        <div className="fin-form-row">
          <Dropdown
            label="카테고리"
            placeholder="선택"
            options={categoryOptions}
            value={values.category_id}
            onChange={(v) => set("category_id")(v ?? NONE)}
            error={errors.category_id}
            required
          />
          <TextField label="금액" inputMode="numeric" suffix="원" value={values.amount} onValueChange={set("amount")} error={errors.amount} required />
        </div>
        <div className="fin-form-row">
          <Dropdown label="결제 수단" options={METHOD_OPTIONS} value={values.method} onChange={set("method")} error={errors.method} required />
          <TextField label="거래처" placeholder="예: 홍길동 건물" value={values.counterparty} onValueChange={set("counterparty")} error={errors.counterparty} limit={100} />
        </div>
        <TextField label="내용" placeholder="예: 11월 체육관 임대료" value={values.description} onValueChange={set("description")} error={errors.description} limit={200} required />
        <TextField label="메모" multiline value={values.memo} onValueChange={set("memo")} error={errors.memo} limit={2000} />
        <FileAttach label="증빙 파일" value={file} onChange={setFile} error={errors.file_id} hint="영수증・세금계산서 (jpg · png · webp · pdf, 10MB 이하)" />
      </div>
    </Modal>
  );
}
