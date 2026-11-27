import { useState } from "react";
import { LuCheck, LuPencil, LuPlus, LuTrash2, LuX } from "react-icons/lu";
import { Button, Card, IconButton, Modal, Switch, Tag, TextField, nfc, useToast } from "../../design-system";
import { api } from "../../utils/api";

/** 이름 한 줄: 보기 ↔ 고치기 */
function EditableName({ name, label, onSave, children }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  const [error, setError] = useState(null);

  if (!editing) {
    return (
      <span className="sports-name">
        <span className="sports-name__text">{name}</span>
        {children}
        <IconButton icon={LuPencil} size="sm" label={`${name} 이름 변경`} onClick={() => setEditing(true)} />
      </span>
    );
  }
  const save = async () => {
    const v = nfc(value.trim());
    if (!v) return setError(`${label}을(를) 입력하세요.`);
    try {
      await onSave(v);
      setEditing(false);
      setError(null);
    } catch (err) {
      setError(err.fields?.name ?? err.message);
    }
  };
  return (
    <span className="sports-name is-editing">
      <TextField size="sm" aria-label={`${label} 이름`} value={value} onValueChange={setValue} error={error} limit={30} />
      <IconButton icon={LuCheck} size="sm" label="저장" onClick={save} />
      <IconButton
        icon={LuX}
        size="sm"
        label="취소"
        onClick={() => {
          setEditing(false);
          setValue(name);
          setError(null);
        }}
      />
    </span>
  );
}

/** 이름 입력 + 추가 버튼 */
function AddRow({ label, placeholder, onAdd }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const add = async () => {
    const v = nfc(value.trim());
    if (!v) return setError(`${label}을(를) 입력하세요.`);
    setBusy(true);
    try {
      await onAdd(v);
      setValue("");
      setError(null);
    } catch (err) {
      setError(err.fields?.name ?? err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="sports-add">
      <TextField size="sm" aria-label={`새 ${label}`} placeholder={placeholder} value={value} onValueChange={setValue} error={error} limit={30} />
      <Button size="sm" variant="secondary" icon={LuPlus} onClick={add} loading={busy}>
        {label} 추가
      </Button>
    </div>
  );
}

/**
 * 종목・코트 종류 관리 (05_COURTS.md, 학원 공통). 쓰는 코트가 있으면 지우지 못하고 비활성화한다.
 * 비활성 종목・종류는 새 코트에서 고를 수 없다.
 */
export default function SportsModal({ sports, onChanged, onClose }) {
  const toast = useToast();

  const run = async (path, options) => {
    await api(path, options);
    onChanged();
  };
  const safe = (fn) => async (...args) => {
    try {
      await fn(...args);
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };

  const removeSport = safe(async (s) => {
    const ok = await Modal.confirm({
      title: `${s.name} 종목을 삭제할까요?`,
      description: "이 종목의 코트 종류도 함께 지워집니다.",
      confirmTone: "error",
      confirmProps: { children: "삭제" },
    });
    if (ok) await run(`/api/courts/sports/${s.id}`, { method: "DELETE" });
  });

  return (
    <Modal open onClose={onClose} title="종목・종류 관리" size="md" actions={1} confirmProps={{ children: "닫기" }}>
      <div className="ds-stack">
        <p className="court-note">
          학원 공통 목록입니다. 쓰는 코트가 있는 종목・종류는 지울 수 없고 비활성화할 수 있습니다. 비활성은 새 코트에서 고를 수 없습니다.
        </p>
        <AddRow
          label="종목"
          placeholder="예: 탁구"
          onAdd={(name) => run("/api/courts/sports", { method: "POST", body: { name } })}
        />
        {sports.map((s) => (
          <Card key={s.id} variant="outline">
            <div className="ds-stack ds-stack--item">
              <div className="sports-head">
                <EditableName
                  name={s.name}
                  label="종목"
                  onSave={(name) => run(`/api/courts/sports/${s.id}`, { method: "PUT", body: { name, is_active: s.is_active } })}
                >
                  {s.court_count > 0 && (
                    <Tag size="sm" tone="neutral">
                      코트 {s.court_count}개
                    </Tag>
                  )}
                </EditableName>
                <span className="sports-actions">
                  <Switch
                    aria-label={`${s.name} 사용`}
                    checked={s.is_active}
                    onChange={safe((on) => run(`/api/courts/sports/${s.id}`, { method: "PUT", body: { name: s.name, is_active: on } }))}
                  />
                  {s.court_count === 0 && (
                    <IconButton icon={LuTrash2} size="sm" label={`${s.name} 삭제`} onClick={() => removeSport(s)} />
                  )}
                </span>
              </div>
              <ul className="sports-types">
                {s.types.map((t) => (
                  <li key={t.id} className={t.is_active ? "sports-type" : "sports-type is-off"}>
                    <EditableName
                      name={t.name}
                      label="종류"
                      onSave={(name) => run(`/api/courts/types/${t.id}`, { method: "PUT", body: { name, is_active: t.is_active } })}
                    >
                      {t.court_count > 0 && <span className="court-muted">코트 {t.court_count}개</span>}
                    </EditableName>
                    <span className="sports-actions">
                      <Switch
                        aria-label={`${t.name} 사용`}
                        checked={t.is_active}
                        onChange={safe((on) => run(`/api/courts/types/${t.id}`, { method: "PUT", body: { name: t.name, is_active: on } }))}
                      />
                      {t.court_count === 0 && (
                        <IconButton
                          icon={LuTrash2}
                          size="sm"
                          label={`${t.name} 삭제`}
                          onClick={safe(() => run(`/api/courts/types/${t.id}`, { method: "DELETE" }))}
                        />
                      )}
                    </span>
                  </li>
                ))}
                {s.types.length === 0 && <li className="court-muted">등록된 종류가 없습니다.</li>}
              </ul>
              <AddRow
                label="종류"
                placeholder="예: 코트 1면"
                onAdd={(name) => run(`/api/courts/sports/${s.id}/types`, { method: "POST", body: { name } })}
              />
            </div>
          </Card>
        ))}
      </div>
    </Modal>
  );
}
