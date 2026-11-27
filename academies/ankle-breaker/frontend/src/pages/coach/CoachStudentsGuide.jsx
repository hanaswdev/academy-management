import { useState } from "react";
import { LuChevronDown, LuChevronUp } from "react-icons/lu";
import { Button, Card, Collapse, useToast } from "../../design-system";
import { api } from "../../utils/api";

/** 상단 공지: 클래스 체크리스트(13). 하루에 한 번 「확인」을 누르면 접힌다. */
export default function CoachStudentsGuide({ guidelines, read, onRead }) {
  const toast = useToast();
  const [open, setOpen] = useState(!read);
  const [busy, setBusy] = useState(false);
  if (!guidelines.length) return null;
  const confirm = async () => {
    setBusy(true);
    try {
      await api("/api/coach/students/guidelines/read", { method: "POST" });
      setOpen(false);
      onRead();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card
      title="수업 전 체크리스트"
      description={read ? "오늘 확인 완료" : "수업 전에 확인"}
      actions={
        <Button size="sm" variant="ghost" icon={open ? LuChevronUp : LuChevronDown} iconPosition="end" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          {open ? "접기" : "펼치기"}
        </Button>
      }
    >
      <Collapse open={open}>
        <div className="ds-stack">
          <ol className="cst-guide">
            {guidelines.map((g) => (
              <li key={g.id}>{g.content}</li>
            ))}
          </ol>
          {!read && (
            <Button variant="secondary" fullWidth loading={busy} onClick={confirm}>
              확인
            </Button>
          )}
        </div>
      </Collapse>
    </Card>
  );
}
