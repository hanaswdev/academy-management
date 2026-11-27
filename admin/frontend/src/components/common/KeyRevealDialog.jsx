import { useRef, useState } from "react";
import { toast } from "sonner";
import { HiOutlineClipboardDocument } from "react-icons/hi2";
import Button from "../ui/Button";
import Checkbox from "../ui/Checkbox";
import Dialog from "../ui/Dialog";
import AttentionBanner from "./AttentionBanner";
import "./KeyRevealDialog.css";

/** Select the element's text so the user can also copy it by hand. */
function selectNode(el) {
  const range = document.createRange();
  range.selectNodeContents(el);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
}

/**
 * Copy the key. The Clipboard API needs a secure context (HTTPS); on plain HTTP we fall back to
 * execCommand on the visible <code> element, which lives inside the dialog's focus trap.
 * Returns true only when a copy method reported success.
 */
async function copyFrom(el, text) {
  if (window.isSecureContext && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to the selection-based copy
    }
  }
  if (!el) return false;
  selectNode(el);
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  }
}

/** Shows a freshly issued API key exactly once (STYLE.md §16.5). */
export default function KeyRevealDialog({ apiKey, slug, onClose }) {
  // Closing is allowed only after the user confirms they stored the key. A successful copy does not
  // count: on HTTP the fallback copy can report success without the clipboard actually changing.
  const [acknowledged, setAcknowledged] = useState(false);
  const codeRef = useRef(null);

  const copy = async () => {
    if (await copyFrom(codeRef.current, apiKey)) {
      toast.success("API Key를 복사했습니다. 붙여 넣어 확인한 뒤 보관 확인에 체크하세요.");
    } else {
      if (codeRef.current) selectNode(codeRef.current);
      toast.error("자동 복사에 실패했습니다. 선택된 키를 Ctrl+C(⌘C)로 복사하세요.");
    }
  };

  return (
    <Dialog
      open={!!apiKey}
      onOpenChange={() => {}}
      dismissable={false}
      size="lg"
      title="API Key 발급 완료"
      description={`학원 서비스(${slug})에서 로그 수집과 점검 상태 조회에 사용하는 키입니다.`}
      footer={
        <Button variant="outline" disabled={!acknowledged} onClick={onClose}>
          닫기
        </Button>
      }
    >
      <AttentionBanner tone="warning">이 창을 닫으면 키를 다시 볼 수 없습니다. 안전한 곳에 보관하세요.</AttentionBanner>
      <code ref={codeRef} className="key-reveal__value">
        {apiKey}
      </code>
      <div className="key-reveal__actions">
        <Button variant="default" onClick={copy}>
          <HiOutlineClipboardDocument /> 복사
        </Button>
        <Checkbox checked={acknowledged} onCheckedChange={(v) => setAcknowledged(!!v)} label="키를 안전하게 보관했습니다" />
      </div>
    </Dialog>
  );
}
