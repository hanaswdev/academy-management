import { useState } from "react";
import { LuCheck, LuLock, LuPencil, LuPlus, LuTrash2, LuX } from "react-icons/lu";
import { Button, IconButton, Modal, Switch, Tabs, Tag, TextField, nfc, useToast } from "../../design-system";
import { SortableArea, SortableItem } from "../../components/Sortable";
import { TX_TYPE_OPTIONS } from "../../constants/finance";
import { api } from "../../utils/api";

/** 카테고리 한 줄: 이름 보기 ↔ 고치기 */
function CategoryRow({ c, canPrivate, onSave, onDelete, handle, rowRef, style, dragging }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(c.name);
  const [error, setError] = useState(null);
  const save = async (patch) => {
    try {
      await onSave(c, patch);
      setEditing(false);
      setError(null);
    } catch (err) {
      setError(err.fields?.name ?? err.message);
    }
  };
  return (
    <li ref={rowRef} style={style} className={["fin-cat", !c.is_active && "is-off", dragging && "is-dragging"].filter(Boolean).join(" ")}>
      {handle}
      {editing ? (
        <span className="fin-cat__name is-editing">
          <TextField size="sm" aria-label="카테고리 이름" value={name} onValueChange={setName} error={error} limit={50} />
          <IconButton icon={LuCheck} size="sm" label="저장" onClick={() => (nfc(name.trim()) ? save({ name: nfc(name.trim()) }) : setError("이름을 입력하세요."))} />
          <IconButton
            icon={LuX}
            size="sm"
            label="취소"
            onClick={() => {
              setEditing(false);
              setName(c.name);
              setError(null);
            }}
          />
        </span>
      ) : (
        <span className="fin-cat__name">
          <span className="fin-cat__text">{c.name}</span>
          {c.code && <Tag size="sm">기본</Tag>}
          {c.is_private && (
            <Tag size="sm" tone="purple" icon={LuLock}>
              비공개
            </Tag>
          )}
          {c.tx_count > 0 && <span className="fin-muted">거래 {c.tx_count.toLocaleString()}건</span>}
          <IconButton icon={LuPencil} size="sm" label={`${c.name} 이름 변경`} onClick={() => setEditing(true)} />
        </span>
      )}
      <span className="fin-cat__actions">
        {canPrivate && <Switch label="비공개" checked={c.is_private} onChange={(on) => save({ is_private: on })} />}
        <Switch label="사용" checked={c.is_active} onChange={(on) => save({ is_active: on })} />
        {!c.code && c.tx_count === 0 && <IconButton icon={LuTrash2} size="sm" label={`${c.name} 삭제`} onClick={() => onDelete(c)} />}
      </span>
    </li>
  );
}

/**
 * 수입・지출 카테고리 관리 (28_FINANCE.md, 학원 공통). 기본 카테고리는 다른 기능의 자동 등록에 쓰여 지울 수 없다.
 * 비공개 카테고리는 원장・개발자만 보고 지정한다.
 */
export default function CategoriesModal({ categories, canPrivate, onChanged, onClose }) {
  const toast = useToast();
  const [type, setType] = useState("expense");
  const [name, setName] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const list = categories.filter((c) => c.type === type);

  const run = async (path, options) => {
    await api(path, options);
    onChanged();
  };
  const add = async () => {
    const v = nfc(name.trim());
    if (!v) return setError("카테고리 이름을 입력하세요.");
    setBusy(true);
    try {
      await run("/api/finance/categories", { method: "POST", body: { type, name: v } });
      setName("");
      setError(null);
    } catch (err) {
      setError(err.fields?.name ?? err.message);
    } finally {
      setBusy(false);
    }
  };
  const saveRow = (c, patch) =>
    run(`/api/finance/categories/${c.id}`, {
      method: "PUT",
      body: { name: c.name, is_active: c.is_active, is_private: c.is_private, ...patch },
    });
  const deleteRow = async (c) => {
    const ok = await Modal.confirm({ title: `${c.name} 카테고리를 삭제할까요?`, confirmTone: "error", confirmProps: { children: "삭제" } });
    if (!ok) return;
    try {
      await run(`/api/finance/categories/${c.id}`, { method: "DELETE" });
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  const reorder = async (ids) => {
    try {
      await run("/api/finance/categories/order", { method: "PUT", body: { type, ids } });
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };

  return (
    <Modal open onClose={onClose} title="카테고리 관리" size="md" actions={1} confirmProps={{ children: "닫기" }}>
      <div className="ds-stack">
        <p className="fin-note">
          학원 공통 목록입니다. 손잡이를 끌어 순서를 바꿉니다. 기본 카테고리는 다른 메뉴의 자동 등록에 쓰여 지울 수 없고, 거래가 있는 카테고리는 비활성화만 할 수 있습니다.
        </p>
        <Tabs variant="segment" label="구분" items={TX_TYPE_OPTIONS} value={type} onChange={setType} />
        <div className="fin-cat-add">
          <TextField size="sm" aria-label="새 카테고리 이름" placeholder="예: 정수기 렌탈" value={name} onValueChange={setName} error={error} limit={50} />
          <Button size="sm" variant="secondary" icon={LuPlus} onClick={add} loading={busy}>
            추가
          </Button>
        </div>
        <SortableArea ids={list.map((c) => c.id)} onReorder={reorder}>
          <ul className="fin-cat-list" aria-label={`${type === "income" ? "수입" : "지출"} 카테고리`}>
            {list.map((c) => (
              <SortableItem
                key={c.id}
                id={c.id}
                label={c.name}
                render={({ handle, ref, style, dragging }) => (
                  <CategoryRow
                    c={c}
                    canPrivate={canPrivate}
                    onSave={saveRow}
                    onDelete={deleteRow}
                    handle={handle}
                    rowRef={ref}
                    style={style}
                    dragging={dragging}
                  />
                )}
              />
            ))}
          </ul>
        </SortableArea>
      </div>
    </Modal>
  );
}
