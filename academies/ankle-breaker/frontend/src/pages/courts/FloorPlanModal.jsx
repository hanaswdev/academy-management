import { useEffect, useMemo, useState } from "react";
import { Banner, FileField, Modal, nfc } from "../../design-system";
import { ApiError, api } from "../../utils/api";

/** 이미지 파일의 실제 크기(px)를 읽는다 */
function readSize(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      reject(new Error("이미지를 읽지 못했습니다."));
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });
}

/** 마스터 도면 등록・교체 (05_COURTS.md). 이미지(jpg・png・webp)만 받는다. 코트 위치는 비율이라 그대로 남는다. */
export default function FloorPlanModal({ plan, onClose, onSaved }) {
  const [files, setFiles] = useState([]);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const preview = useMemo(() => (files[0] ? URL.createObjectURL(files[0]) : null), [files]);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const save = async () => {
    const file = files[0];
    if (!file) {
      setError("도면 이미지를 선택하세요.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const size = await readSize(file);
      const form = new FormData();
      form.append("file", file, nfc(file.name));
      form.append("image_width", String(size.width));
      form.append("image_height", String(size.height));
      await api("/api/courts/floor-plan", { method: "POST", body: form });
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError && err.fields?.file ? err.fields.file : err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={(why) => why !== "confirm" && onClose()}
      title={plan ? "도면 교체" : "도면 등록"}
      size="md"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: "저장", loading: saving }}
    >
      <div className="ds-stack">
        {error && <Banner tone="error" title={error} />}
        {plan && (
          <Banner
            tone="info"
            title="코트 위치는 비율로 저장되어 있어 그대로 남습니다."
            description="도면의 가로・세로 비율이나 범위가 달라지면 코트 수정에서 위치를 다시 그려 주세요."
          />
        )}
        <FileField
          label="도면 이미지"
          accept=".jpg,.jpeg,.png,.webp"
          hint="jpg · png · webp, 10MB 이하. PDF 도면은 이미지로 저장해서 올려 주세요."
          value={files}
          onChange={(f) => {
            setFiles(f);
            setError(null);
          }}
          required
        />
        {preview && <img className="floor-plan-preview" src={preview} alt="새 도면 미리보기" />}
      </div>
    </Modal>
  );
}
