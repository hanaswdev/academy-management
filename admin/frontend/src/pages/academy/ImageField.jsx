import { useRef } from "react";
import { HiOutlineArrowUpTray, HiOutlineTrash } from "react-icons/hi2";
import Button from "../../components/ui/Button";
import "./ImageField.css";

const ACCEPT = "image/jpeg,image/png,image/webp";

/** Image preview + choose/remove. `url` is the current image; `onPick(file)` / `onRemove()` handle changes. */
export default function ImageField({ label, url, onPick, onRemove, loading, shape = "square" }) {
  const input = useRef(null);
  return (
    <div className="image-field">
      <span className="form-field__label">{label}</span>
      <div className={`image-field__preview image-field__preview--${shape}`}>
        {url ? <img src={url} alt={label} /> : <span className="image-field__placeholder">이미지 없음</span>}
      </div>
      <div className="row">
        <Button size="sm" onClick={() => input.current?.click()} loading={loading}>
          <HiOutlineArrowUpTray /> {url ? "변경" : "업로드"}
        </Button>
        {url && onRemove && (
          <Button size="sm" variant="ghost" onClick={onRemove} disabled={loading}>
            <HiOutlineTrash /> 삭제
          </Button>
        )}
      </div>
      <span className="form-field__hint">jpg, png, webp · 최대 5MB</span>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onPick(file);
        }}
      />
    </div>
  );
}
