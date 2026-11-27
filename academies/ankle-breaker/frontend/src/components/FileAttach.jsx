import { LuPaperclip, LuX } from "react-icons/lu";
import { FileField, IconButton, Link, useToast } from "../design-system";
import { FILE_ACCEPT, FILE_HINT, openFile } from "../utils/files";

/**
 * 첨부 파일 하나: 저장된 파일이 있으면 이름(누르면 열기)과 빼기 버튼, 없으면 파일 고르기.
 * value = { current: {id, original_filename} | null, picked: File[] }
 */
export default function FileAttach({ label, value, onChange, error, hint = FILE_HINT, accept = FILE_ACCEPT }) {
  const toast = useToast();
  if (value.current && !value.picked.length) {
    return (
      <div className="ds-field">
        <span className="ds-field__label">{label}</span>
        <span className="file-attach">
          <LuPaperclip size={16} aria-hidden="true" />
          <Link
            href="#"
            onClick={(e) => {
              e.preventDefault();
              openFile(value.current.id).catch((err) => toast({ tone: "error", message: err.message }));
            }}
          >
            {value.current.original_filename}
          </Link>
          <IconButton icon={LuX} size="sm" label="첨부 파일 빼기" onClick={() => onChange({ current: null, picked: [] })} />
        </span>
      </div>
    );
  }
  return (
    <FileField
      label={label}
      accept={accept}
      hint={hint}
      value={value.picked}
      onChange={(files) => onChange({ ...value, picked: files })}
      error={error}
    />
  );
}

/** 표 칸용: 파일 이름 링크 */
export function FileLink({ file }) {
  const toast = useToast();
  if (!file) return "-";
  return (
    <Link
      href="#"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        openFile(file.id).catch((err) => toast({ tone: "error", message: err.message }));
      }}
    >
      {file.original_filename}
    </Link>
  );
}
