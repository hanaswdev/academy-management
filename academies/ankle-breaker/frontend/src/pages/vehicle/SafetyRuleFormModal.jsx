import { useState } from "react";
import { Banner, Dropdown, Modal, Switch, TextField, nfc } from "../../design-system";
import { ApiError, api } from "../../utils/api";

const NEW_CATEGORY = "__new__";

/** 안전수칙 등록・수정 (04_VEHICLE.md 안전수칙). 새 항목은 맨 뒤 순서로 들어간다. */
export default function SafetyRuleFormModal({ rule, categories, onClose, onSaved }) {
  const isNew = !rule;
  const [category, setCategory] = useState(rule?.category ?? categories[0] ?? NEW_CATEGORY);
  const [newCategory, setNewCategory] = useState("");
  const [title, setTitle] = useState(rule?.title ?? "");
  const [content, setContent] = useState(rule?.content ?? "");
  const [isActive, setIsActive] = useState(rule?.is_active ?? true);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const categoryValue = category === NEW_CATEGORY ? newCategory.trim() : category;

  const save = async () => {
    const next = {};
    if (!categoryValue) next.category = "카테고리를 입력하세요.";
    if (!title.trim()) next.title = "항목을 입력하세요.";
    if (!content.trim()) next.content = "내용을 입력하세요.";
    setErrors(next);
    if (Object.keys(next).length) {
      setFormError("입력값을 확인하세요. 표시된 항목을 고쳐 주세요.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const body = { category: nfc(categoryValue), title: nfc(title.trim()), content: nfc(content.trim()), is_active: isActive };
      const { data } = isNew
        ? await api("/api/vehicle/safety-rules", { method: "POST", body })
        : await api(`/api/vehicle/safety-rules/${rule.id}`, { method: "PUT", body });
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
      title={isNew ? "안전수칙 등록" : "안전수칙 수정"}
      size="md"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: isNew ? "등록" : "저장", loading: saving }}
    >
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}
        <Dropdown
          label="카테고리"
          options={[...categories.map((c) => ({ value: c, label: c })), { value: NEW_CATEGORY, label: "새 카테고리" }]}
          value={category}
          onChange={(v) => {
            setCategory(v);
            setErrors((s) => ({ ...s, category: undefined }));
          }}
          error={category === NEW_CATEGORY ? undefined : errors.category}
          required
        />
        {category === NEW_CATEGORY && (
          <TextField
            label="새 카테고리 이름"
            hint="새 카테고리는 목록 맨 아래에 놓입니다."
            value={newCategory}
            onValueChange={(v) => {
              setNewCategory(v);
              setErrors((s) => ({ ...s, category: undefined }));
            }}
            error={errors.category}
            limit={50}
            required
          />
        )}
        <TextField
          label="항목"
          value={title}
          onValueChange={(v) => {
            setTitle(v);
            setErrors((s) => ({ ...s, title: undefined }));
          }}
          error={errors.title}
          limit={100}
          required
        />
        <TextField
          label="내용"
          multiline
          height={120}
          value={content}
          onValueChange={(v) => {
            setContent(v);
            setErrors((s) => ({ ...s, content: undefined }));
          }}
          error={errors.content}
          limit={1000}
          required
        />
        {!isNew && <Switch label="활성화" description="끄면 코치 셔틀 화면에 보이지 않습니다." checked={isActive} onChange={setIsActive} />}
      </div>
    </Modal>
  );
}
