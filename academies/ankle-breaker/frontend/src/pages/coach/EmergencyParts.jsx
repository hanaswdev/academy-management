import { useState } from "react";
import { LuEllipsis, LuMessageSquare, LuPhone, LuTriangleAlert } from "react-icons/lu";
import {
  Banner,
  BottomSheet,
  Button,
  Dropdown,
  EmptyState,
  IconButton,
  List,
  ListItem,
  Modal,
  Tag,
  TextField,
  formatTel,
  nfc,
} from "../../design-system";
import { api } from "../../utils/api";
import { formatDate } from "../../utils/format";

/** 전화・문자 링크에 쓰는 숫자 */
const dial = (phone) => String(phone ?? "").replace(/[^0-9+]/g, "");
const showTel = (phone) => (phone ? formatTel(String(phone)) : "-");
const call = (phone) => {
  if (phone) window.location.href = `tel:${dial(phone)}`;
};

/** 줄 끝 문자 버튼(전화는 줄 전체) */
export function SmsButton({ phone, name }) {
  if (!phone) return null;
  return <Button variant="ghost" size="md" iconPosition="only" icon={LuMessageSquare} href={`sms:${dial(phone)}`} aria-label={`${name} 문자 보내기`} />;
}

/** 연락처 한 줄 — 누르면 바로 전화, 끝에 문자 */
export function CallRow({ icon, title, subtitle, phone, extra }) {
  return (
    <ListItem
      icon={icon}
      title={title}
      subtitle={subtitle ?? showTel(phone)}
      onClick={phone ? () => call(phone) : undefined}
      aria-label={phone ? `${typeof title === "string" ? title : ""} 전화 걸기` : undefined}
      trailing={
        <span className="emc-trail">
          <SmsButton phone={phone} name={typeof title === "string" ? title : "연락처"} />
          {extra}
        </span>
      }
    />
  );
}

/** 학생 카드: targets 하나면 바로 전화, 여럿이면 선택 시트. 건강 특이사항은 경고 표시 + 누르면 내용 */
export function StudentRow({ s, onOpen }) {
  const single = s.targets.length === 1 ? s.targets[0] : null;
  const more = s.targets.length + (s.extras?.length ?? 0) > 1;
  const who = single ? (single.kind === "self" ? "본인" : "보호자") : "보호자 선택";
  return (
    <ListItem
      title={s.name}
      subtitle={[s.sub, s.targets.length ? (single ? `${who} ${showTel(single.phone)}` : `보호자 ${s.targets.length}명`) : "연락처 없음"].filter(Boolean).join(" · ")}
      onClick={() => (single ? call(single.phone) : onOpen(s))}
      trailing={
        <span className="emc-trail">
          {s.health_note && (
            <IconButton icon={LuTriangleAlert} label={`${s.name} 건강 특이사항 보기`} size="md" onClick={() => onOpen(s)} />
          )}
          {single && !more && <SmsButton phone={single.phone} name={s.name} />}
          {more && single && <IconButton icon={LuEllipsis} label={`${s.name} 연락처 모두 보기`} size="md" onClick={() => onOpen(s)} />}
        </span>
      }
    >
      {s.health_note && (
        <Tag tone="warning" size="sm" icon={LuTriangleAlert}>
          건강 특이사항
        </Tag>
      )}
    </ListItem>
  );
}

/** 학생 연락처 선택 시트(보호자 여럿・본인・동반자) + 건강 특이사항 */
export function ContactSheet({ student, onClose }) {
  const s = student;
  const rows = s ? [...s.targets, ...(s.extras ?? [])] : [];
  return (
    <BottomSheet open={Boolean(s)} onClose={onClose} title={s ? `${s.name} 연락처` : ""} grouped={false}>
      {s && (
        <div className="ds-stack">
          {s.health_note && <Banner tone="warning" title="건강 특이사항" description={<span className="emc-pre">{s.health_note}</span>} />}
          {rows.length ? (
            <List variant="plain">
              {rows.map((t, i) => (
                <CallRow key={`${t.phone}-${i}`} icon={LuPhone} title={t.label} phone={t.phone} />
              ))}
            </List>
          ) : (
            <EmptyState size="sm" title="등록된 연락처가 없습니다" description={false} />
          )}
        </div>
      )}
    </BottomSheet>
  );
}

const str = (v) => (v == null ? "" : String(v));

/** 공공기관・병원 연락처 추가・수정(지점 공유, 수정 이력 기록) */
export function ContactFormModal({ contact, categories, onClose, onSaved }) {
  const c = contact ?? {};
  const [v, setV] = useState({ category: c.category ?? "public", name: str(c.name), phone: str(c.phone), memo: str(c.memo), sort_order: str(c.sort_order) });
  const [st, setSt] = useState({ saving: false, error: null, errors: {} });
  const set = (key) => (x) => setV((o) => ({ ...o, [key]: x ?? "" }));

  const run = async (fn, msg) => {
    setSt({ saving: true, error: null, errors: {} });
    try {
      await fn();
      onSaved(msg);
    } catch (err) {
      setSt({ saving: false, error: err.message, errors: err.fields ?? {} });
    }
  };
  const save = () =>
    run(
      () =>
        api(contact ? `/api/coach/emergency/contacts/${contact.id}` : "/api/coach/emergency/contacts", {
          method: contact ? "PUT" : "POST",
          body: {
            category: v.category,
            name: nfc(v.name.trim()),
            phone: v.phone.trim(),
            memo: nfc(v.memo.trim()) || null,
            sort_order: v.sort_order === "" ? null : v.sort_order,
          },
        }),
      contact ? "연락처 저장" : "연락처 등록",
    );
  const remove = async () => {
    const ok = await Modal.confirm({
      title: "연락처 삭제",
      description: `「${c.name}」 연락처를 지점에서 삭제합니다. 삭제 이력이 남습니다.`,
      confirmTone: "error",
      confirmProps: { children: "삭제" },
    });
    if (ok) run(() => api(`/api/coach/emergency/contacts/${contact.id}`, { method: "DELETE" }), "연락처 삭제");
  };

  return (
    <Modal
      open
      onClose={(why) => why !== "confirm" && onClose()}
      title={contact ? "연락처 수정" : "연락처 추가"}
      size="sm"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: contact ? "저장" : "등록", loading: st.saving }}
    >
      <div className="ds-stack">
        {st.error && <Banner tone="error" title={st.error} />}
        <Dropdown label="구분" options={categories} value={v.category} onChange={set("category")} error={st.errors.category} required />
        <TextField label="이름" placeholder="예: ○○병원 응급실" value={v.name} onValueChange={set("name")} error={st.errors.name} required />
        <TextField label="연락처" inputMode="tel" placeholder="031-000-0000" value={v.phone} onValueChange={set("phone")} error={st.errors.phone} required />
        <TextField label="메모" placeholder="예: 체육관에서 차로 5분" value={v.memo} onValueChange={set("memo")} error={st.errors.memo} />
        <TextField label="순서" inputMode="numeric" hint="작은 숫자가 위. 비우면 맨 아래" value={v.sort_order} onValueChange={(x) => set("sort_order")(x.replace(/[^0-9]/g, "").slice(0, 4))} error={st.errors.sort_order} />
        {contact && (
          <Button variant="danger" size="md" onClick={remove} disabled={st.saving}>
            연락처 삭제
          </Button>
        )}
      </div>
    </Modal>
  );
}

/** 공공기관 연락처 수정 이력 */
export function LogSheet({ open, logs, onClose }) {
  return (
    <BottomSheet open={open} onClose={onClose} title="수정 이력" height="full" grouped={false}>
      {logs.error && <Banner tone="error" title={logs.error} />}
      {logs.data && (
        <List variant="plain" empty={<EmptyState size="sm" title="수정 이력이 없습니다" description={false} />}>
          {logs.data.map((l) => (
            <ListItem key={l.id} title={`${l.action_label} · ${l.name}`} meta={formatDate(l.created_at)} subtitle={[l.staff_name, l.detail].filter(Boolean).join(" · ")} />
          ))}
        </List>
      )}
    </BottomSheet>
  );
}
