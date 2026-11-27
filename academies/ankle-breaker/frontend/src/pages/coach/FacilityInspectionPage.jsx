import { useCallback, useEffect, useState } from "react";
import { LuCheck, LuTrash2, LuTriangleAlert, LuX } from "react-icons/lu";
import { Card, EmptyState, List, ListItem, Loading, Modal, Progress, Tabs, Tag, formatTel, useToast } from "../../design-system";
import { WASTE_TYPES } from "../../constants/facility";
import { api } from "../../utils/api";
import FacilityCheckSheet from "./FacilityCheckSheet";
import FacilityHistory from "./FacilityHistory";
import { checkedText, dayWithWeekday, hm, itemTags } from "./FacilityInspectionUtils";
import "./facility-inspection.css";

const TABS = [
  { value: "today", label: "오늘" },
  { value: "week", label: "이번 주" },
  { value: "month", label: "이번 달" },
  { value: "as_needed", label: "수시" },
  { value: "history", label: "이력" },
];
const EMPTY = {
  today: "오늘 할 점검이 없습니다",
  week: "이번 주에 할 점검이 없습니다",
  month: "이번 달에 할 점검이 없습니다",
  as_needed: "수시 점검 항목이 없습니다",
};

/** 오늘 쓰레기 배출: 품목 · 업체(전화) · 메모 */
function WasteLine({ waste }) {
  if (!waste.length) {
    return (
      <p className="fi-waste">
        <LuTrash2 size={16} aria-hidden="true" />
        <span>오늘 쓰레기 배출 없음</span>
      </p>
    );
  }
  return (
    <p className="fi-waste">
      <LuTrash2 size={16} aria-hidden="true" />
      <span>
        오늘 쓰레기 배출:{" "}
        {waste.map((w, i) => (
          <span key={w.id}>
            {i > 0 && " / "}
            <strong className="fi-strong">{WASTE_TYPES[w.waste_type] ?? w.waste_type}</strong>
            {w.vendor_name && ` · ${w.vendor_name}`}
            {w.vendor_phone && (
              <>
                {" "}
                <a href={`tel:${w.vendor_phone}`}>{formatTel(w.vendor_phone)}</a>
              </>
            )}
            {w.note && ` · ${w.note}`}
          </span>
        ))}
      </span>
    </p>
  );
}

function CheckButton({ item, onPress }) {
  const needed = item.frequency === "as_needed";
  const c = needed ? item.checks?.[0] : item.check;
  const state = c ? c.result : "open";
  const label = needed ? `${item.title} 체크하기` : c ? `${item.title} 체크됨${c.can_undo ? ", 누르면 취소" : ""}` : `${item.title} 체크하기`;
  return (
    <button
      type="button"
      className={`fi-check fi-check--${state}`}
      aria-label={label}
      aria-pressed={needed ? undefined : Boolean(c)}
      onClick={(e) => {
        e.stopPropagation();
        onPress(item);
      }}
    >
      <span className="fi-check__dot">
        {state === "ok" && <LuCheck size={16} aria-hidden="true" />}
        {state === "issue" && <LuX size={16} aria-hidden="true" />}
      </span>
    </button>
  );
}

function ItemRow({ item, day, onPress, onOpen }) {
  const needed = item.frequency === "as_needed";
  const c = item.check;
  let meta;
  if (needed) {
    if (item.checks?.length) meta = <span className="fi-meta--ok">{`오늘 ${item.checks.length}회 · ${hm(item.checks[0].checked_at)}`}</span>;
    else if (item.last_checked_at) meta = `최근 ${item.last_checked_by_name ?? ""} ${item.last_checked_at.slice(5, 10).replace("-", "/")}`;
  } else if (c) {
    meta = <span className={c.result === "issue" ? "fi-meta--issue" : "fi-meta--ok"}>{checkedText(c, day)}</span>;
  }
  const subtitle = c?.result === "issue" ? `이상 있음 · ${c.note ?? ""}` : c?.note || undefined;
  const title = item.waste?.length ? `${item.title} (${item.waste.join(" · ")})` : item.title;
  return (
    <ListItem
      leading={<CheckButton item={item} onPress={onPress} />}
      title={c ? <span className="fi-done-title">{title}</span> : title}
      meta={meta}
      subtitle={subtitle}
      onClick={() => onOpen(item)}
    >
      <div className="ds-row ds-row--wrap ds-row--text">
        {item.late && (
          <Tag size="sm" tone="red" icon={LuTriangleAlert}>
            지연
          </Tag>
        )}
        {c?.late && <Tag size="sm" tone="amber">늦게 완료</Tag>}
        {itemTags(item).map((t) => (
          <Tag key={t.key} size="sm" tone={t.tone}>
            {t.label}
          </Tag>
        ))}
      </div>
    </ListItem>
  );
}

/** 코칭스태프 > 시설 점검 (docs/specs/22_FACILITY_INSPECTION.md). 현재 지점, 코치 전체가 함께 체크 */
export default function FacilityInspectionPage() {
  const toast = useToast();
  const [board, setBoard] = useState(null);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState("today");
  const [open, setOpen] = useState(null); // 시트에 연 항목

  const load = useCallback(() => {
    api("/api/coach/facility/board")
      .then(({ data }) => {
        setBoard(data);
        setError(null);
      })
      .catch((err) => setError(err.message));
  }, []);

  useEffect(load, [load]);

  const undo = async (item) => {
    const ok = await Modal.confirm({
      title: "체크 취소",
      description: item.check.cost ? "체크와 함께 등록한 지출도 지웁니다." : `${item.title} 체크를 취소합니다.`,
      confirmTone: "error",
      confirmProps: { children: "체크 취소" },
    });
    if (!ok) return;
    try {
      const { data } = await api(`/api/coach/facility/checks/${item.check.id}`, { method: "DELETE" });
      setBoard(data);
    } catch (err) {
      toast({ tone: "error", message: err.message });
      load();
    }
  };

  // 원을 누름: 바로 체크(사진・비용이 필요한 항목과 수시는 시트), 본인 체크면 취소
  const press = async (item) => {
    if (item.frequency === "as_needed" || item.photo_required || item.item_type === "order") {
      setOpen(item);
      return;
    }
    if (item.check) {
      if (item.check.can_undo) undo(item);
      else setOpen(item);
      return;
    }
    try {
      const { data } = await api("/api/coach/facility/checks", { method: "POST", body: { item_id: item.id } });
      setBoard(data);
    } catch (err) {
      toast({ tone: "error", message: err.message });
      load();
    }
  };

  if (error && !board) return <EmptyState kind="error" title="시설 점검을 불러오지 못했습니다" description={error} action={{ label: "다시 시도", onClick: load }} />;

  const groups = board?.tabs?.[tab] ?? [];
  const p = board?.progress ?? { done: 0, total: 0 };
  const current = open && board ? findItem(board, open.id) ?? open : open;

  return (
    <div className="ds-stack ds-stack--section">
      <Loading loading={!board} type="skeleton" preset="card">
        {board && (
          <Card>
            <div className="ds-stack ds-stack--item">
              <div className="fi-summary__head">
                <span className="fi-summary__date">{dayWithWeekday(board.date)}</span>
                <span className="fi-summary__count">
                  오늘 할 일 <strong>{p.done}</strong> / {p.total}
                </span>
              </div>
              <Progress size="sm" value={p.total ? Math.round((p.done * 100) / p.total) : 0} tone={p.total && p.done === p.total ? "success" : "primary"} />
              <WasteLine waste={board.waste} />
            </div>
          </Card>
        )}
      </Loading>

      <div className="ds-stack ds-stack--item">
        <Tabs variant="segment" fullWidth label="점검 보기" items={TABS} value={tab} onChange={setTab} />
        {tab === "history" && board && <FacilityHistory today={board.date} isManager={board.is_manager} />}
        {tab !== "history" && board && (
          <div className="ds-stack ds-stack--section">
            {groups.length === 0 && <EmptyState title={EMPTY[tab]} description="점검 항목은 시설관리에서 등록합니다." />}
            {groups.map((g) => (
              <List
                key={g.location_id}
                title={g.name}
                actions={tab !== "as_needed" ? <span className="fi-count">{`${g.done} / ${g.total}`}</span> : undefined}
              >
                {g.items.map((it) => (
                  <ItemRow key={it.id} item={it} day={board.date} onPress={press} onOpen={setOpen} />
                ))}
              </List>
            ))}
          </div>
        )}
      </div>

      {current && board && (
        <FacilityCheckSheet
          key={`${current.id}-${current.check?.id ?? "new"}`}
          item={current}
          day={board.date}
          onClose={() => setOpen(null)}
          onSaved={(data) => {
            setBoard(data);
            setOpen(null);
          }}
        />
      )}
    </div>
  );
}

function findItem(board, id) {
  for (const groups of Object.values(board.tabs)) {
    for (const g of groups) {
      const it = g.items.find((x) => x.id === id);
      if (it) return it;
    }
  }
  return null;
}
