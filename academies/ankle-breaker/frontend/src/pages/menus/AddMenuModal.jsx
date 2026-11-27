import { useState } from "react";
import { Banner, Modal, TextField, nfc } from "../../design-system";
import { ApiError, api } from "../../utils/api";

/** 카테고리에 새 메뉴 추가 (02_MENUS.md). 메뉴는 학원 공통이고 지금 지점의 이 카테고리 맨 끝에 놓인다. */
export default function AddMenuModal({ category, categoryIcon, onClose, onCreated }) {
  const [values, setValues] = useState({ name: "", path: "", description: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (key) => (v) => {
    setValues((s) => ({ ...s, [key]: v }));
    setErrors((s) => ({ ...s, [key]: undefined }));
  };

  const save = async () => {
    const next = {};
    if (!values.name.trim()) next.name = "메뉴명을 입력하세요.";
    if (!values.path.trim()) next.path = "서비스 경로를 입력하세요.";
    else if (!/^(\/[a-z0-9]+(-[a-z0-9]+)*)+$/.test(values.path.trim()))
      next.path = "/로 시작하는 영문 소문자・숫자・하이픈 경로여야 합니다(예: /class/camp).";
    setErrors(next);
    if (Object.keys(next).length) {
      setFormError("입력값을 확인하세요.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const { data } = await api("/api/branch-menus", {
        method: "POST",
        body: {
          name: nfc(values.name.trim()),
          path: values.path.trim(),
          description: nfc(values.description.trim()),
          category,
          category_icon: categoryIcon,
        },
      });
      onCreated(data);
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
      title="메뉴 추가"
      description={`${category} 카테고리 맨 끝에 추가합니다. 다른 지점에도 같은 메뉴가 생깁니다.`}
      size="sm"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: "추가", loading: saving }}
    >
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}
        <TextField label="메뉴명" value={values.name} onValueChange={set("name")} error={errors.name} limit={100} required />
        <TextField
          label="서비스 경로"
          value={values.path}
          onValueChange={(v) => set("path")(v.replace(/[^a-z0-9/-]/g, ""))}
          error={errors.path}
          placeholder="/class/camp"
          hint="영문 소문자・숫자・하이픈. 화면이 아직 없으면 '화면 준비 중'으로 열립니다."
          limit={255}
          required
        />
        <TextField
          label="설명"
          value={values.description}
          onValueChange={set("description")}
          hint="화면 제목 아래에 작은 글씨로 보입니다."
          multiline
        />
      </div>
    </Modal>
  );
}
