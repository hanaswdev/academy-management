import { useState } from "react";
import { LuPlus } from "react-icons/lu";
import { Banner, Button, DatePicker, Dropdown, EmptyState, List, ListItem, Menu, Modal, PeriodNav, SectionTitle, Status, TextField, nfc, useToast } from "../../design-system";
import FileAttach from "../../components/FileAttach";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import { attachValue, resolveAttach } from "../../utils/files";
import MonthGrid from "../member/MonthGrid";
import { ShuttlePanel } from "./ShuttleParts";
import { num, toInt, useSubmit } from "./ShuttleUtils";

const NONE = "";
const pad = (n) => String(n).padStart(2, "0");
const monthEnd = (m) => {
  const [y, mm] = m.split("-").map(Number);
  return `${m}-${pad(new Date(y, mm, 0).getDate())}`;
};
const won = (n) => (n == null ? "-" : `${Number(n).toLocaleString("ko-KR")}원`);

/** 정비 일정 등록・수정: 날짜, 차량, 정비 항목(복수), 정비업체, 메모 */
function EventForm({ item, day, opts, onClose, onSaved }) {
  const [v, setV] = useState(() => ({
    date: item?.date ?? day,
    vehicle_id: String(item?.vehicle_id ?? opts.vehicles[0]?.id ?? NONE),
    item_ids: (item?.item_ids ?? []).map(String),
    shop_id: String(item?.shop_id ?? NONE),
    memo: item?.memo ?? "",
  }));
  const [s, run] = useSubmit(onSaved);
  const set = (k) => (val) => setV((o) => ({ ...o, [k]: val }));
  const save = () =>
    run(async () => {
      const body = {
        date: v.date,
        vehicle_id: v.vehicle_id ? Number(v.vehicle_id) : null,
        item_ids: v.item_ids.map(Number),
        shop_id: v.shop_id ? Number(v.shop_id) : null,
        memo: nfc(v.memo.trim()) || null,
      };
      const path = item ? `/api/coach/shuttle/maintenance/${item.event_id}` : "/api/coach/shuttle/maintenance";
      return (await api(path, { method: item ? "PUT" : "POST", body })).data;
    });
  return (
    <ShuttlePanel title={item ? "정비 일정 수정" : "정비 일정 등록"} description="학원일정에 차량 정비로 함께 표시됩니다." confirm="저장" onConfirm={save} busy={s.saving} onClose={onClose} dirty>
      {s.error && <Banner tone="error" title={s.error} />}
      <DatePicker label="날짜" value={v.date} onChange={set("date")} error={s.errors.date || s.errors.start_date} required />
      <Dropdown label="차량" required options={opts.vehicles.map((x) => ({ value: String(x.id), label: x.label }))} value={v.vehicle_id} onChange={set("vehicle_id")} error={s.errors.vehicle_id} />
      <Dropdown
        label="정비 항목"
        required
        multiple
        display="chips"
        searchable
        options={opts.items.map((x) => ({ value: String(x.id), label: x.name }))}
        value={v.item_ids}
        onChange={set("item_ids")}
        error={s.errors.item_ids || s.errors.maintenance_item_ids}
      />
      <Dropdown label="정비업체" options={[{ value: NONE, label: "선택 안 함" }, ...opts.shops.map((x) => ({ value: String(x.id), label: x.name }))]} value={v.shop_id} onChange={set("shop_id")} error={s.errors.shop_id} />
      <TextField label="메모" multiline value={v.memo} onValueChange={set("memo")} limit={2000} />
    </ShuttlePanel>
  );
}

/** 정비 완료 → 정비 이력(04): 주행거리・비용・영수증. 비용은 지출(28)로 등록된다 */
function CompleteForm({ item, today, onClose, onSaved }) {
  const [on, setOn] = useState(item.date > today ? today : item.date);
  const [mileage, setMileage] = useState("");
  const [cost, setCost] = useState("");
  const [note, setNote] = useState(item.memo ?? "");
  const [receipt, setReceipt] = useState(attachValue(null));
  const [s, run] = useSubmit(onSaved);
  const save = () =>
    run(async () => {
      const file_id = await resolveAttach("shuttle_receipt", receipt);
      return (
        await api(`/api/coach/shuttle/maintenance/${item.event_id}/complete`, {
          method: "POST",
          body: { occur_date: item.date, maintained_on: on, mileage: toInt(mileage), cost: toInt(cost), note: nfc(note.trim()) || null, file_id },
        })
      ).data;
    });
  return (
    <ShuttlePanel title="정비 완료" description={`${item.vehicle_label ?? ""} · ${item.item_names.join(", ")}`} confirm="완료" onConfirm={save} busy={s.saving} onClose={onClose}>
      {s.error && <Banner tone="error" title={s.error} />}
      <DatePicker label="정비일" value={on} onChange={setOn} max={today} error={s.errors.maintained_on} required />
      <div className="mbr-form-row">
        <TextField label="주행거리" inputMode="numeric" suffix="km" value={mileage} onValueChange={setMileage} error={s.errors.mileage} />
        <TextField label="비용" inputMode="numeric" suffix="원" value={cost} onValueChange={setCost} error={s.errors.cost} />
      </div>
      <TextField label="메모" multiline value={note} onValueChange={setNote} limit={1000} error={s.errors.note} />
      <FileAttach label="영수증" value={receipt} onChange={setReceipt} error={s.errors.file_id} />
      <p className="shu-hint">차량 관리의 정비 이력에 남고, 비용은 재무에 차량 정비 지출로 등록됩니다.</p>
    </ShuttlePanel>
  );
}

/** 정비 일정 탭: 월간 달력, 날짜별 정비 일정, 등록・수정・삭제・완료 */
export default function ShuttleMaintenanceTab() {
  const toast = useToast();
  const opts = useApiData("/api/coach/shuttle/maintenance/options");
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
  const [month, setMonth] = useState(today.slice(0, 7));
  const [day, setDay] = useState(today);
  const [dialog, setDialog] = useState(null); // {type: "form"|"complete", item}
  const res = useApiData(`/api/coach/shuttle/maintenance?start=${month}-01&end=${monthEnd(month)}`);
  const items = res.data?.items ?? [];
  const byDay = {};
  for (const it of items) (byDay[it.date] ??= []).push(it);
  const dayItems = byDay[day] ?? [];

  const remove = async (it) => {
    const ok = await Modal.confirm({ title: "정비 일정 삭제", description: it.title, confirmTone: "error", confirmProps: { children: "삭제" } });
    if (!ok) return;
    try {
      await api(`/api/coach/shuttle/maintenance/${it.event_id}`, { method: "DELETE" });
      toast({ tone: "success", message: "삭제했습니다." });
      res.reload();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  const done = (msg) => {
    setDialog(null);
    toast({ tone: "success", message: msg });
    res.reload();
  };

  return (
    <div className="ds-stack ds-stack--card">
      <div className="mbr-toolbar">
        <PeriodNav label="달 선택" mode="month" value={month} onChange={setMonth} today />
        <Button variant="primary" icon={LuPlus} onClick={() => setDialog({ type: "form" })} disabled={!opts.data}>
          정비 일정 등록
        </Button>
      </div>
      {(res.error || opts.error) && <Banner tone="error" title={res.error || opts.error} action={{ label: "다시 시도", onClick: res.reload }} />}
      <MonthGrid
        month={month}
        label="정비 일정 달력"
        day={(d) => {
          const its = byDay[d] ?? [];
          return { selected: d === day, dots: its.map((it) => ({ tone: it.done ? "green" : "amber" })), label: its.length ? `정비 ${its.length}건` : undefined };
        }}
        onPick={setDay}
      />
      <span className="mbr-legend">
        <span>
          <span className="mbr-dot" data-tone="amber" />
          예정
        </span>
        <span>
          <span className="mbr-dot" data-tone="green" />
          완료
        </span>
      </span>
      <div className="ds-stack ds-stack--item">
        <SectionTitle title={`${day} 정비`} meta={`${dayItems.length}건`} />
        <List variant="cards" empty={<EmptyState size="sm" title="이 날짜에 정비 일정이 없습니다." />}>
          {dayItems.map((it) => (
            <ListItem
              key={it.key}
              title={it.item_names.join(", ") || it.title}
              subtitle={[it.vehicle_label, it.shop_name, it.memo, it.done && `주행 ${num(it.done.mileage)}km · ${won(it.done.cost)}`].filter(Boolean).join(" · ")}
              subMeta={<Status tone={it.done ? "success" : "warning"}>{it.done ? "완료" : "예정"}</Status>}
              trailing={
                !it.done && !it.repeat ? (
                  <span className="shu-inline">
                    <Button variant="secondary" size="sm" onClick={() => setDialog({ type: "complete", item: it })}>
                      완료
                    </Button>
                    <Menu
                      trigger={<Button variant="ghost" size="sm">관리</Button>}
                      items={[
                        { label: "수정", onClick: () => setDialog({ type: "form", item: it }) },
                        { label: "삭제", danger: true, onClick: () => remove(it) },
                      ]}
                    />
                  </span>
                ) : !it.done ? (
                  <Button variant="secondary" size="sm" onClick={() => setDialog({ type: "complete", item: it })}>
                    완료
                  </Button>
                ) : undefined
              }
            />
          ))}
        </List>
      </div>
      {dialog?.type === "form" && opts.data && (
        <EventForm item={dialog.item} day={day} opts={opts.data} onClose={() => setDialog(null)} onSaved={() => done("저장했습니다.")} />
      )}
      {dialog?.type === "complete" && <CompleteForm item={dialog.item} today={today} onClose={() => setDialog(null)} onSaved={() => done("정비 이력을 남겼습니다.")} />}
    </div>
  );
}
