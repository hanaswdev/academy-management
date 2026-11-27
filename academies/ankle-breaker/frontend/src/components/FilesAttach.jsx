import { LuPaperclip, LuX } from "react-icons/lu";
import { FileField, IconButton, Link, useToast } from "../design-system";
import { FILE_ACCEPT, FILE_HINT, openFile } from "../utils/files";

/**
 * 첨부 파일 여러 개: 저장된 파일 목록(누르면 열기・빼기) + 새 파일 고르기.
 * value = { current: [{id, original_filename}], picked: File[] }
 */
export default function FilesAttach({ label, value, onChange, error, hint = FILE_HINT }) {
  const toast = useToast();
  return (
    <div className="ds-stack ds-stack--text">
      <FileField
        label={label}
        accept={FILE_ACCEPT}
        multiple
        hint={hint}
        value={value.picked}
        onChange={(files) => onChange({ ...value, picked: files })}
        error={error}
      />
      {value.current.length > 0 && (
        <ul className="files-attach" aria-label={`저장된 ${label}`}>
          {value.current.map((f) => (
            <li key={f.id} className="file-attach">
              <LuPaperclip size={16} aria-hidden="true" />
              <Link
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  openFile(f.id).catch((err) => toast({ tone: "error", message: err.message }));
                }}
              >
                {f.original_filename}
              </Link>
              <IconButton
                icon={LuX}
                size="sm"
                label={`${f.original_filename} 빼기`}
                onClick={() => onChange({ ...value, current: value.current.filter((x) => x.id !== f.id) })}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
