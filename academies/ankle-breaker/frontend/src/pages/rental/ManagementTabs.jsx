import { useState } from "react";
import { LuCheck, LuCopyPlus, LuMapPin, LuPencil, LuPlus, LuTrash2, LuX } from "react-icons/lu";
import {
  Banner,
  Button,
  Card,
  Dropdown,
  IconButton,
  Modal,
  SectionTitle,
  Status,
  Switch,
  Table,
  Tag,
  TextField,
  TimePicker,
  nfc,
  useToast,
} from "../../design-system";
import { SortableArea, SortableItem } from "../../components/Sortable";
import { PRICE_STATES, PRICE_STATE_TONES, PURPOSES, PURPOSE_OPTIONS, UNITS, won } from "../../constants/rental";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import FloorPlan from "../courts/FloorPlan";
import PriceFormModal from "./PriceFormModal";

const ALL = "";
const WEEKDAYS = ["월", "화", "수", "목", "금", "토", "일"];

/** 가격표 (09 코트 렌탈 가격표 목록) */
export function PricesTab() {
  const toast = useToast();
  const prices = useApiData("/api/rental/prices");
  const courts = useApiData("/api/rental/courts");
  const [court, setCourt] = useState(ALL);
  const [purpose, setPurpose] = useState(ALL);
  const [showPast, setShowPast] = useState(false);
  const [editing, setEditing] = useState(null); // {price?} | {copyFrom}
  const [mapCourt, setMapCourt] = useState(null);
  const courtList = courts.data?.courts ?? [];
  const plan = courts.data?.floor_plan;

  const rows = (prices.data ?? []).filter(
    (p) => (!court || String(p.court_id) === court) && (!purpose || p.purpose === purpose) && (showPast || p.state !== "past"),
  );
  const remove = async (p) => {
    const ok = await Modal.confirm({ title: "이 가격을 삭제할까요?", confirmTone: "error", confirmProps: { children: "삭제" } });
    if (!ok) return;
    try {
      await api(`/api/rental/prices/${p.id}`, { method: "DELETE" });
      setEditing(null);
      toast({ tone: "success", message: "삭제했습니다." });
      prices.reload();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };

  const columns = [
    { key: "court_name", label: "코트 이름", render: (p) => <span className="rental-strong">{p.court_name}{p.court_active ? "" : " (비활성)"}</span> },
    { key: "sport_name", label: "종목" },
    { key: "court_type_name", label: "코트 종류", render: (p) => p.court_type_name || "-" },
    {
      key: "map",
      label: "코트 보기",
      render: (p) =>
        p.has_map && plan ? (
          <Button
            size="sm"
            variant="outline"
            icon={LuMapPin}
            onClick={(e) => {
              e.stopPropagation();
              setMapCourt(p);
            }}
          >
            도면에 표시
          </Button>
        ) : (
          <span className="rental-muted">-</span>
        ),
    },
    { key: "purpose", label: "용도", render: (p) => PURPOSES[p.purpose] },
    { key: "hours", label: "시간(hr)", align: "right", render: (p) => p.hours },
    { key: "price", label: "비용", align: "right", render: (p) => won(p.price) },
    { key: "unit", label: "과금 단위", render: (p) => UNITS[p.unit] },
    {
      key: "effective_from",
      label: "적용 시작일",
      render: (p) => (
        <span className="rental-two">
          <span>{p.effective_from}</span>
          <Status tone={p.is_active ? PRICE_STATE_TONES[p.state] : "gray"}>{p.is_active ? PRICE_STATES[p.state] : "사용 안 함"}</Status>
        </span>
      ),
    },
    { key: "note", label: "노트", render: (p) => p.note || "-" },
    {
      key: "copy",
      label: "",
      align: "right",
      render: (p) => (
        <IconButton
          icon={LuCopyPlus}
          size="sm"
          label="이 가격을 바탕으로 새 가격 추가"
          onClick={(e) => {
            e.stopPropagation();
            setEditing({ copyFrom: p });
          }}
        />
      ),
    },
  ];

  return (
    <section className="ds-stack ds-stack--item" aria-label="가격표">
      {(prices.error || courts.error) && <Banner tone="error" title={prices.error || courts.error} />}
      <SectionTitle
        title="코트 렌탈 가격표"
        meta={`${rows.length}개`}
        actions={
          <span className="rental-toolbar">
            <Dropdown aria-label="코트" options={[{ value: ALL, label: "전체 코트" }, ...courtList.map((c) => ({ value: String(c.id), label: c.name }))]} value={court} onChange={setCourt} />
            <Dropdown aria-label="용도" options={[{ value: ALL, label: "전체 용도" }, ...PURPOSE_OPTIONS]} value={purpose} onChange={setPurpose} />
            <Switch label="지난 가격 포함" checked={showPast} onChange={setShowPast} />
            <Button variant="primary" icon={LuPlus} onClick={() => setEditing({})} disabled={!courtList.length}>
              가격 추가
            </Button>
          </span>
        }
      />
      {!courts.loading && !courtList.length && <Banner tone="info" title="등록된 코트가 없습니다" description="시설 > 코트에서 코트를 먼저 등록하세요." />}
      <Table label="가격표" columns={columns} rows={rows} rowKey={(p) => p.id} onRowClick={(p) => setEditing({ price: p })} empty={prices.loading ? "불러오는 중…" : "등록된 가격이 없습니다."} />
      <p className="rental-note">
        같은 코트・용도・시간은 적용 시작일이 가장 최근인 가격을 씁니다. 가격을 바꿀 때는 ＋ 버튼으로 새 적용 시작일의 가격을 더하면 이미 받은 예약 금액은 그대로입니다. 가격표에 없는 시간은 예약할 수 없습니다.
      </p>

      {editing && (
        <PriceFormModal
          price={editing.price}
          copyFrom={editing.copyFrom}
          courts={courtList}
          onClose={() => setEditing(null)}
          footerAction={
            editing.price &&
            editing.price.reservation_count === 0 && (
              <Button variant="ghost" size="sm" icon={LuTrash2} onClick={() => remove(editing.price)}>
                삭제
              </Button>
            )
          }
          onSaved={() => {
            setEditing(null);
            toast({ tone: "success", message: "저장했습니다." });
            prices.reload();
          }}
        />
      )}
      {mapCourt && (
        <Modal open onClose={() => setMapCourt(null)} title={`${mapCourt.court_name} 위치`} size="lg" actions={1} confirmProps={{ children: "닫기" }}>
          <FloorPlan plan={plan} courts={courtList} highlightId={mapCourt.court_id} />
        </Modal>
      )}
    </section>
  );
}

/** 대관 가능 시간 (요일별 여러 시간대) */
export function HoursTab() {
  const toast = useToast();
  const hours = useApiData("/api/rental/hours");
  const [draft, setDraft] = useState(null); // null이면 서버 값
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const ranges = draft ?? hours.data ?? [];
  const edit = (next) => {
    setDraft(next);
    setErrors({});
  };

  const save = async () => {
    setSaving(true);
    try {
      const { data } = await api("/api/rental/hours", { method: "PUT", body: { ranges } });
      setDraft(null);
      hours.reload();
      toast({ tone: "success", message: `대관 가능 시간을 저장했습니다(${data.length}개 시간대).` });
    } catch (err) {
      setErrors(err.fields ?? {});
      toast({ tone: "error", message: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="ds-stack ds-stack--item" aria-label="대관 가능 시간">
      <SectionTitle
        title="대관 가능 시간"
        actions={
          <span className="rental-toolbar">
            {draft && (
              <Button variant="outline" onClick={() => edit(null)}>
                되돌리기
              </Button>
            )}
            <Button variant="primary" onClick={save} loading={saving} disabled={!draft}>
              저장
            </Button>
          </span>
        }
      />
      <Card>
        <div className="rental-hours">
          {WEEKDAYS.map((w, i) => {
            const wd = i + 1;
            const day = ranges.map((r, idx) => ({ ...r, idx })).filter((r) => r.weekday === wd);
            return (
              <div key={w} className="rental-hours__row">
                <span className={wd >= 6 ? "rental-hours__day is-weekend" : "rental-hours__day"}>{w}</span>
                <div className="rental-hours__ranges">
                  {day.length === 0 && <span className="rental-muted">대관 없음</span>}
                  {day.map((r) => (
                    <span key={r.idx} className="rental-hours__range">
                      <TimePicker size="sm" aria-label={`${w}요일 시작`} value={r.start_time} minuteStep={30} onChange={(v) => edit(ranges.map((x, j) => (j === r.idx ? { ...x, start_time: v } : x)))} />
                      <span aria-hidden="true">~</span>
                      <TimePicker size="sm" aria-label={`${w}요일 종료`} value={r.end_time} minuteStep={30} onChange={(v) => edit(ranges.map((x, j) => (j === r.idx ? { ...x, end_time: v } : x)))} />
                      <IconButton icon={LuX} size="sm" label={`${w}요일 시간대 빼기`} onClick={() => edit(ranges.filter((_, j) => j !== r.idx))} />
                    </span>
                  ))}
                  {errors[`weekday.${wd}`] && <span className="rental-error">{errors[`weekday.${wd}`]}</span>}
                </div>
                <Button size="sm" variant="ghost" icon={LuPlus} onClick={() => edit([...ranges, { weekday: wd, start_time: "10:00", end_time: "14:00" }])}>
                  시간대
                </Button>
              </div>
            );
          })}
        </div>
      </Card>
      <p className="rental-note">예약할 때 이 시간대 안에서만 받습니다. 아무 시간대도 정하지 않으면 시간 제한 없이 받습니다. 그룹 수업 시간표와의 충돌 검사는 수업시간표 기능을 만들 때 더합니다.</p>
    </section>
  );
}

/** 안내문 한 줄: 보기 ↔ 고치기 */
function NoticeRow({ n, index, onSave, onDelete, handle, rowRef, style, dragging }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(n.content);
  const [error, setError] = useState(null);
  const save = async (patch) => {
    try {
      await onSave(n, patch);
      setEditing(false);
      setError(null);
    } catch (err) {
      setError(err.fields?.content ?? err.message);
    }
  };
  return (
    <li ref={rowRef} style={style} className={["rental-notice", !n.is_active && "is-off", dragging && "is-dragging"].filter(Boolean).join(" ")}>
      {handle}
      <span className="rental-notice__num">{index}</span>
      {editing ? (
        <span className="rental-notice__edit">
          <TextField size="sm" aria-label="내용" value={text} onValueChange={setText} error={error} limit={255} />
          <IconButton icon={LuCheck} size="sm" label="저장" onClick={() => (nfc(text.trim()) ? save({ content: nfc(text.trim()) }) : setError("내용을 입력하세요."))} />
          <IconButton
            icon={LuX}
            size="sm"
            label="취소"
            onClick={() => {
              setEditing(false);
              setText(n.content);
              setError(null);
            }}
          />
        </span>
      ) : (
        <span className="rental-notice__text">{n.content}</span>
      )}
      <span className="rental-notice__actions">
        {!editing && <IconButton icon={LuPencil} size="sm" label="고치기" onClick={() => setEditing(true)} />}
        <Switch aria-label="사용" checked={n.is_active} onChange={(on) => save({ is_active: on })} />
        <IconButton icon={LuTrash2} size="sm" label="삭제" onClick={() => onDelete(n)} />
      </span>
    </li>
  );
}

function NoticeList({ title, type, notices, onChanged, description }) {
  const toast = useToast();
  const [text, setText] = useState("");
  const list = notices.filter((n) => n.notice_type === type);
  // 사용 중인 항목만 번호
  const numbers = new Map(list.filter((n) => n.is_active).map((n, i) => [n.id, i + 1]));
  const run = async (path, options) => {
    await api(path, options);
    onChanged();
  };
  const safe = (fn) => async (...a) => {
    try {
      await fn(...a);
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  const add = safe(async () => {
    const v = nfc(text.trim());
    if (!v) return;
    await run("/api/rental/notices", { method: "POST", body: { notice_type: type, content: v } });
    setText("");
  });
  return (
    <section className="ds-stack ds-stack--item" aria-label={title}>
      <SectionTitle title={title} meta={description} />
      <Card>
        <div className="ds-stack ds-stack--item">
          <SortableArea ids={list.map((n) => n.id)} onReorder={safe((ids) => run("/api/rental/notices/order", { method: "PUT", body: { notice_type: type, ids } }))}>
            <ol className="rental-notices">
              {list.map((n) => {
                const index = numbers.get(n.id) ?? "-";
                return (
                  <SortableItem
                    key={n.id}
                    id={n.id}
                    label={n.content}
                    render={({ handle, ref, style, dragging }) => (
                      <NoticeRow
                        n={n}
                        index={index}
                        handle={handle}
                        rowRef={ref}
                        style={style}
                        dragging={dragging}
                        onSave={(row, patch) => run(`/api/rental/notices/${row.id}`, { method: "PUT", body: { content: row.content, is_active: row.is_active, ...patch } })}
                        onDelete={safe(async (row) => {
                          const ok = await Modal.confirm({ title: "이 항목을 삭제할까요?", confirmTone: "error", confirmProps: { children: "삭제" } });
                          if (ok) await run(`/api/rental/notices/${row.id}`, { method: "DELETE" });
                        })}
                      />
                    )}
                  />
                );
              })}
            </ol>
          </SortableArea>
          <div className="rental-add">
            <TextField size="sm" aria-label={`새 ${title} 항목`} placeholder="새 항목" value={text} onValueChange={setText} limit={255} onKeyDown={(e) => e.key === "Enter" && add()} />
            <Button size="sm" variant="secondary" icon={LuPlus} onClick={add}>
              추가
            </Button>
          </div>
        </div>
      </Card>
    </section>
  );
}

/** 체육관 이용 규칙・대관 절차 안내 (메시지 #{이용규칙} #{대관절차}) */
export function NoticesTab() {
  const notices = useApiData("/api/rental/notices");
  const data = notices.data ?? [];
  return (
    <div className="ds-stack ds-stack--section">
      {notices.error && <Banner tone="error" title={notices.error} />}
      <NoticeList title="체육관 이용 규칙" type="rule" notices={data} onChanged={notices.reload} description="메시지 #{이용규칙}" />
      <NoticeList title="대관 절차 안내" type="procedure" notices={data} onChanged={notices.reload} description="메시지 #{대관절차}" />
      <p className="rental-note">사용 중인 항목만 번호를 붙여 대관 안내 메시지에 들어갑니다. 손잡이를 끌어 순서를 바꿉니다.</p>
    </div>
  );
}

/** 대관 설정: 보증금 비율, 문의 번호, 입금 계좌, 예약금 미입금 표시 시간 */
export function SettingsTab() {
  const toast = useToast();
  const settings = useApiData("/api/rental/settings");
  const [values, setValues] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const s = settings.data;
  const v = values ?? (s ? { deposit_rate: String(s.deposit_rate), inquiry_phone: s.inquiry_phone ?? "", bank_account: s.bank_account ?? "", deposit_overdue_hours: String(s.deposit_overdue_hours) } : null);
  const set = (key) => (x) => {
    setValues({ ...v, [key]: x });
    setErrors((e) => ({ ...e, [key]: undefined }));
  };
  const save = async () => {
    setSaving(true);
    try {
      await api("/api/rental/settings", { method: "PUT", body: { ...v, bank_account: nfc(v.bank_account.trim()) } });
      setValues(null);
      settings.reload();
      toast({ tone: "success", message: "저장했습니다." });
    } catch (err) {
      setErrors(err.fields ?? {});
      toast({ tone: "error", message: err.message });
    } finally {
      setSaving(false);
    }
  };
  if (!v) return null;
  return (
    <section className="ds-stack ds-stack--item" aria-label="대관 설정">
      <SectionTitle
        title="대관 설정"
        actions={
          <Button variant="primary" onClick={save} loading={saving} disabled={!values}>
            저장
          </Button>
        }
      />
      <Card>
        <div className="ds-stack">
          <div className="rental-form-row">
            <TextField label="보증금(예약금) 비율" inputMode="decimal" suffix="%" hint="예약금 = 총 가격 × 비율(원 단위 내림)" value={v.deposit_rate} onValueChange={set("deposit_rate")} error={errors.deposit_rate} required />
            <TextField label="예약금 미입금 표시" inputMode="numeric" suffix="시간" hint="예약대기로 이 시간이 지나면 강조합니다" value={v.deposit_overdue_hours} onValueChange={set("deposit_overdue_hours")} error={errors.deposit_overdue_hours} />
          </div>
          <div className="rental-form-row">
            <TextField label="대관 문의 번호" inputMode="tel" value={v.inquiry_phone} onValueChange={set("inquiry_phone")} error={errors.inquiry_phone} />
            <TextField label="입금 계좌" placeholder="예: 은행 123-456-789 예금주" hint="메시지 #{입금계좌}" value={v.bank_account} onValueChange={set("bank_account")} error={errors.bank_account} limit={200} />
          </div>
        </div>
      </Card>
      <p className="rental-note">
        <Tag size="sm">안내</Tag> 비율을 바꾸면 새 예약부터 적용됩니다. 이미 받은 예약금은 바뀌지 않습니다.
      </p>
    </section>
  );
}
