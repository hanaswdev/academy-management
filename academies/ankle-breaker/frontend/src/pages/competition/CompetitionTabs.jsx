import { useState } from "react";
import { LuDownload, LuFileText, LuMegaphone, LuPlus, LuTrash2, LuUsers, LuWallet } from "react-icons/lu";
import {
  Banner,
  Button,
  Checkbox,
  DatePicker,
  DescriptionList,
  Dropdown,
  IconButton,
  Link,
  Menu,
  Modal,
  SectionTitle,
  Status,
  Switch,
  Table,
  Tag,
  TextField,
  TimePicker,
  formatTel,
  nfc,
  useToast,
} from "../../design-system";
import {
  FEE_STATUSES,
  FEE_TONES,
  KINDS,
  KIND_OPTIONS,
  KIND_TONES,
  PAY_METHOD_OPTIONS,
  PHASES,
  PHASE_OPTIONS,
  POSITION_OPTIONS,
  won,
} from "../../constants/competition";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import { openFile } from "../../utils/files";
import RecordSheetModal from "./RecordSheetModal";

const today = () => new Date().toLocaleDateString("sv-SE");
const dt = (s) => (s ? new Date(s).toLocaleString("ko-KR", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }) : "");

function useRun(onOk) {
  const toast = useToast();
  return async (path, options, message) => {
    try {
      const res = await api(path, options);
      onOk?.(res.data);
      if (message) toast({ tone: "success", message });
      return res.data;
    } catch (err) {
      toast({ tone: "error", message: err.message });
      return null;
    }
  };
}

/** 기본 정보 */
export function InfoTab({ c }) {
  const toast = useToast();
  const items = [
    { label: "기간", value: `${c.start_date} ~ ${c.end_date} (${c.days}일)` },
    { label: "장소", value: c.venue || "-" },
    { label: "담당 지점", value: c.branch_name },
    { label: "인솔자", value: c.staff_names.join(", ") || "-" },
    ...(c.type === "match" ? [{ label: "상대팀", value: c.opponent || "-" }] : []),
    { label: "참가비", value: `${won(c.fee)} · 동반자 ${won(c.companion_fee)}` },
    { label: "입금 계좌", value: c.bank_account || "-" },
    { label: "경기규칙", value: c.rules ? <span className="comp-pre">{c.rules}</span> : "-" },
    { label: "라이브중계", value: c.live_url ? <Link href={c.live_url} target="_blank" rel="noopener noreferrer">{c.live_url}</Link> : "-" },
    {
      label: "대진표",
      value: c.bracket ? (
        <Link href="#" onClick={(e) => { e.preventDefault(); openFile(c.bracket.id).catch((err) => toast({ tone: "error", message: err.message })); }}>
          {c.bracket.original_filename}
        </Link>
      ) : "-",
    },
    { label: "선수 준비물", value: c.supplies || "-" },
    { label: "공지사항", value: c.notice ? <span className="comp-pre">{c.notice}</span> : "-" },
    { label: "결과(순위)", value: c.result_rank || "-" },
  ];
  return <DescriptionList items={items} />;
}

/** 일정 한 행 등록・수정 */
function TimelineFormModal({ c, item, onClose, onSaved, footerAction }) {
  const [v, setV] = useState({
    event_date: item?.event_date ?? c.start_date,
    event_time: item?.event_time ?? "",
    kind: item?.kind ?? "game",
    title: item?.title ?? "",
    description: item?.description ?? "",
    opponent: item?.opponent ?? "",
    court_name: item?.court_name ?? "",
    round: item?.round ?? "",
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k) => (x) => {
    setV((s) => ({ ...s, [k]: x }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const save = async () => {
    if (!v.title.trim()) return setErrors({ title: "내용을 입력하세요." });
    setSaving(true);
    try {
      const body = { ...v, ...Object.fromEntries(["title", "description", "opponent", "court_name", "round"].map((k) => [k, nfc(v[k].trim())])), event_time: v.event_time || null };
      const { data } = item
        ? await api(`/api/competition/competitions/${c.id}/timeline/${item.id}`, { method: "PUT", body })
        : await api(`/api/competition/competitions/${c.id}/timeline`, { method: "POST", body });
      onSaved(data);
    } catch (err) {
      setErrors(err.fields ?? { title: err.message });
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal open onClose={(why) => why !== "confirm" && onClose()} title={item ? "일정 수정" : "일정 추가"} size="md" actions={2} onConfirm={save} confirmProps={{ children: item ? "저장" : "추가", loading: saving }} note={item && footerAction}>
      <div className="ds-stack">
        <div className="comp-form-row comp-form-row--3">
          <DatePicker label="날짜" value={v.event_date} min={c.start_date} max={c.end_date} onChange={(x) => set("event_date")(x ?? "")} error={errors.event_date} required />
          <TimePicker label="시간" value={v.event_time} minuteStep={5} onChange={set("event_time")} error={errors.event_time} />
          <Dropdown label="구분" options={KIND_OPTIONS} value={v.kind} onChange={set("kind")} />
        </div>
        <TextField label="내용" placeholder={v.kind === "game" ? "예: B코트" : "예: 경기장 도착"} value={v.title} onValueChange={set("title")} error={errors.title} limit={100} required />
        <TextField label="설명" value={v.description} onValueChange={set("description")} error={errors.description} limit={255} />
        {v.kind === "game" && (
          <div className="comp-form-row comp-form-row--3">
            <TextField label="상대팀" value={v.opponent} onValueChange={set("opponent")} limit={100} />
            <TextField label="경기장(코트)" value={v.court_name} onValueChange={set("court_name")} limit={50} />
            <TextField label="라운드" placeholder="예선 / 8강 / 4강 / 결승" value={v.round} onValueChange={set("round")} limit={20} />
          </div>
        )}
      </div>
    </Modal>
  );
}

/** 일정・기록지: 날짜별 타임라인, 경기 행은 기록지 작성 */
export function TimelineTab({ c }) {
  const timeline = useApiData(`/api/competition/competitions/${c.id}/timeline`);
  const [editing, setEditing] = useState(null); // {} | item
  const [sheet, setSheet] = useState(null);
  const run = useRun(() => {
    setEditing(null);
    timeline.reload();
  });
  const rows = timeline.data ?? [];
  const columns = [
    { key: "event_date", label: "날짜" },
    { key: "event_time", label: "시간", render: (t) => t.event_time || "-" },
    { key: "kind", label: "구분", render: (t) => <Tag size="sm" tone={KIND_TONES[t.kind]}>{KINDS[t.kind]}</Tag> },
    { key: "title", label: "내용", render: (t) => <span className="comp-strong">{t.title}</span> },
    {
      key: "description",
      label: "설명",
      render: (t) =>
        t.kind === "game" ? [t.round, t.opponent && `vs ${t.opponent}`, t.court_name, t.description].filter(Boolean).join(" · ") || "-" : t.description || "-",
    },
    {
      key: "sheet",
      label: "기록지",
      render: (t) =>
        t.kind === "game" ? (
          <span className="comp-toolbar">
            {t.result && (
              <Tag size="sm" tone={t.result === "승" ? "blue" : t.result === "패" ? "red" : "gray"}>
                {t.our_score}:{t.their_score} {t.result}
              </Tag>
            )}
            <Button size="sm" variant="outline" icon={LuFileText} onClick={(e) => { e.stopPropagation(); setSheet(t); }}>
              {t.result ? "기록지" : "기록지 작성"}
            </Button>
          </span>
        ) : null,
    },
  ];
  return (
    <section className="ds-stack ds-stack--item" aria-label="일정">
      <SectionTitle
        title="일정"
        meta={`${rows.length}개`}
        actions={
          <Button variant="secondary" icon={LuPlus} onClick={() => setEditing({})}>
            일정 추가
          </Button>
        }
      />
      <Table label="일정" columns={columns} rows={rows} rowKey={(t) => t.id} onRowClick={setEditing} empty={timeline.loading ? "불러오는 중…" : "일정이 없습니다. 집결・웜업・경기를 차례로 더하세요."} />
      <p className="comp-note">구분이 "경기"인 행만 기록지를 씁니다. 여러 날 대회는 날짜별로 나눠 적습니다. 첫날 첫 "이동/집결" 시간은 대회 공지의 #{"{집결시간}"}에 들어갑니다.</p>
      {editing && (
        <TimelineFormModal
          c={c}
          item={editing.id ? editing : null}
          onClose={() => setEditing(null)}
          onSaved={() => run(`/api/competition/competitions/${c.id}/timeline`, {}, "저장했습니다.")}
          footerAction={
            <Button variant="ghost" size="sm" icon={LuTrash2} onClick={() => run(`/api/competition/competitions/${c.id}/timeline/${editing.id}`, { method: "DELETE" }, "삭제했습니다.")}>
              삭제
            </Button>
          }
        />
      )}
      {sheet && (
        <RecordSheetModal
          competitionId={c.id}
          game={sheet}
          onClose={() => {
            setSheet(null);
            timeline.reload();
          }}
        />
      )}
    </section>
  );
}

/** 참가비 납부 확인 */
function FeeModal({ target, amount, onClose, onConfirm }) {
  const [paidOn, setPaidOn] = useState(today());
  const [method, setMethod] = useState("transfer");
  return (
    <Modal open onClose={(why) => why !== "confirm" && onClose()} title={`${target} 참가비 납부 확인`} description={`${won(amount)}을 받았는지 확인합니다. 납부일에 대회 참가비 수입으로 등록됩니다.`} size="sm" actions={2} onConfirm={() => onConfirm({ fee_status: "completed", paid_on: paidOn, method })} confirmProps={{ children: "납부 확인", disabled: !paidOn }}>
      <div className="ds-stack">
        <DatePicker label="납부일" value={paidOn} max={today()} onChange={(v) => setPaidOn(v ?? "")} required />
        <Dropdown label="납부 수단" options={PAY_METHOD_OPTIONS} value={method} onChange={setMethod} />
      </div>
    </Modal>
  );
}

/** 선수 백넘버・포지션・셔틀 */
function PlayerModal({ c, p, onClose, onSaved, footerAction }) {
  const [back, setBack] = useState(p.back_number == null ? "" : String(p.back_number));
  const [pos, setPos] = useState(p.position ?? "");
  const [shuttle, setShuttle] = useState(p.uses_shuttle);
  return (
    <Modal
      open
      onClose={(why) => why !== "confirm" && onClose()}
      title={p.name}
      size="sm"
      actions={2}
      onConfirm={() => onSaved(api(`/api/competition/competitions/${c.id}/players/${p.id}`, { method: "PUT", body: { back_number: back === "" ? null : Number(back), position: pos || null, uses_shuttle: shuttle } }))}
      confirmProps={{ children: "저장" }}
      note={footerAction}
    >
      <div className="ds-stack">
        {p.ineligible && <Banner tone="warning" title="대회 시작일 기준 참가 조건에서 벗어났습니다" description={p.ineligible} />}
        <div className="comp-form-row">
          <TextField label="백넘버" inputMode="numeric" value={back} onValueChange={setBack} />
          <Dropdown label="포지션" placeholder="선택" clearable options={POSITION_OPTIONS} value={pos} onChange={(v) => setPos(v ?? "")} />
        </div>
        <Switch label="셔틀 탑승" checked={shuttle} onChange={setShuttle} />
      </div>
    </Modal>
  );
}

function CompanionModal({ c, players, item, onClose, onSaved, footerAction }) {
  const [v, setV] = useState({ player_id: String(item?.player_id ?? players[0]?.id ?? ""), name: item?.name ?? "", phone: item?.phone ?? "", uses_shuttle: item?.uses_shuttle ?? false });
  const [error, setError] = useState(null);
  const set = (k) => (x) => setV((s) => ({ ...s, [k]: x }));
  return (
    <Modal
      open
      onClose={(why) => why !== "confirm" && onClose()}
      title={item ? "동반자 수정" : "동반자 추가"}
      size="sm"
      actions={2}
      onConfirm={() => {
        if (!v.name.trim()) return setError("동반자명을 입력하세요.");
        const body = { ...v, player_id: Number(v.player_id), name: nfc(v.name.trim()) };
        onSaved(item ? api(`/api/competition/competitions/${c.id}/companions/${item.id}`, { method: "PUT", body }) : api(`/api/competition/competitions/${c.id}/companions`, { method: "POST", body }));
      }}
      confirmProps={{ children: item ? "저장" : "추가" }}
      note={item && footerAction}
    >
      <div className="ds-stack">
        <Dropdown label="선수" options={players.map((p) => ({ value: String(p.id), label: `${p.back_number ?? "-"} ${p.name}` }))} value={v.player_id} onChange={set("player_id")} />
        <div className="comp-form-row">
          <TextField label="동반자명" value={v.name} onValueChange={(x) => { set("name")(x); setError(null); }} error={error} limit={50} required />
          <TextField label="연락처" inputMode="tel" value={v.phone} onValueChange={set("phone")} />
        </div>
        <Switch label="셔틀 탑승" checked={v.uses_shuttle} onChange={set("uses_shuttle")} />
      </div>
    </Modal>
  );
}

/** 로스터・참가비: 로스터 불러오기, 참가 선수・동반자, 납부 확인, 셔틀 인원, 공지・참가비 안내 보내기 */
export function PlayersTab({ c, onChanged }) {
  const toast = useToast();
  const data = useApiData(`/api/competition/competitions/${c.id}/players`);
  const rosters = useApiData("/api/competition/rosters");
  const [rosterId, setRosterId] = useState("");
  const [modal, setModal] = useState(null);
  const d = data.data;
  const after = () => {
    setModal(null);
    data.reload();
    onChanged();
  };
  const run = useRun(after);
  const wrap = async (promise, message) => {
    try {
      await promise;
      after();
      toast({ tone: "success", message });
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  const fee = (kind, row, amount, label) => {
    const items = [];
    if (row.fee_status !== "completed" && amount) items.push({ label: "납부 확인", icon: LuWallet, onClick: () => setModal({ kind: "fee", feeKind: kind, row, amount, label }) });
    if (row.fee_status !== "exempt") items.push({ label: "면제", onClick: () => run(`/api/competition/competitions/${c.id}/fees/${kind}/${row.id}`, { method: "PUT", body: { fee_status: "exempt" } }, "면제로 바꿨습니다.") });
    if (row.fee_status !== "waiting") items.push({ label: row.fee_status === "completed" ? "납부 확인 되돌리기" : "납부 전으로", onClick: () => run(`/api/competition/competitions/${c.id}/fees/${kind}/${row.id}`, { method: "PUT", body: { fee_status: "waiting" } }, "납부 전으로 바꿨습니다.") });
    return (
      <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} role="presentation">
        <Menu
          trigger={
            <Button size="sm" variant="ghost">
              <Status tone={FEE_TONES[row.fee_status]}>{FEE_STATUSES[row.fee_status]}</Status>
            </Button>
          }
          items={items}
        />
      </span>
    );
  };
  const send = async (kind, label) => {
    const ok = await Modal.confirm({ title: `${label}를 보낼까요?`, description: kind === "notice" ? "참가 선수 모두(보호자 번호가 있으면 보호자)에게 보냅니다." : "참가비 납부 전인 선수(보호자)에게 보냅니다.", confirmProps: { children: "보내기" } });
    if (!ok) return;
    const r = await run(`/api/competition/competitions/${c.id}/messages/${kind}`, { method: "POST", body: {} });
    if (r) toast({ tone: r.by_status?.failed ? "warning" : "success", message: `${r.sent}건 보냈습니다${r.by_status?.failed ? ` (실패 ${r.by_status.failed}건, 발송현황 확인)` : ""}.` });
  };

  const players = d?.players ?? [];
  const companions = d?.companions ?? [];
  const pColumns = [
    { key: "back_number", label: "백넘버", align: "right", render: (p) => p.back_number ?? "-" },
    { key: "name", label: "선수명", render: (p) => <span className="comp-two"><span className="comp-strong">{p.name}</span>{p.ineligible && <Tag size="sm" tone="amber">{p.ineligible}</Tag>}</span> },
    { key: "roster_name", label: "로스터", render: (p) => p.roster_name ?? "-" },
    { key: "birth_date", label: "생년월일", render: (p) => p.birth_date ?? "-" },
    { key: "position", label: "포지션", render: (p) => p.position ?? "-" },
    { key: "phone", label: "연락처", render: (p) => (p.phone ? formatTel(p.phone) : p.guardian_phone ? `보호자 ${formatTel(p.guardian_phone)}` : "-") },
    { key: "fee_status", label: "참가비 납부", render: (p) => (c.fee ? fee("player", p, c.fee, p.name) : "-") },
    { key: "has_companion", label: "동반자", render: (p) => (p.has_companion ? "Y" : "N") },
    { key: "uses_shuttle", label: "셔틀", render: (p) => (p.uses_shuttle ? "Y" : "N") },
  ];
  const cColumns = [
    { key: "name", label: "동반자명", render: (x) => <span className="comp-strong">{x.name}</span> },
    { key: "phone", label: "연락처", render: (x) => (x.phone ? formatTel(x.phone) : "-") },
    { key: "player_name", label: "선수명" },
    { key: "back_number", label: "백넘버", align: "right", render: (x) => x.back_number ?? "-" },
    { key: "fee", label: "동반자 참가비", align: "right", render: () => won(c.companion_fee) },
    { key: "fee_status", label: "납부 여부", render: (x) => (c.companion_fee ? fee("companion", x, c.companion_fee, x.name) : "-") },
    { key: "uses_shuttle", label: "셔틀", render: (x) => (x.uses_shuttle ? "Y" : "N") },
  ];
  const sh = d?.shuttle;
  return (
    <div className="ds-stack ds-stack--section">
      {data.error && <Banner tone="error" title={data.error} />}
      <section className="ds-stack ds-stack--item" aria-label="참가 선수">
        <SectionTitle
          title="참가 선수"
          meta={`${players.length}명${d ? ` · 받은 참가비 ${won(d.fees.paid)}` : ""}`}
          actions={
            <span className="comp-toolbar">
              <Dropdown aria-label="로스터" placeholder="로스터 선택" options={(rosters.data ?? []).filter((r) => r.is_active).map((r) => ({ value: String(r.id), label: `${r.name} (${r.player_count}명)` }))} value={rosterId} onChange={(v) => setRosterId(v ?? "")} />
              <Button
                variant="secondary"
                icon={LuDownload}
                disabled={!rosterId}
                onClick={async () => {
                  const r = await run(`/api/competition/competitions/${c.id}/import-roster`, { method: "POST", body: { roster_id: Number(rosterId) } });
                  if (r) toast({ tone: "success", message: r.added ? `${r.added}명을 불러왔습니다.` : "새로 불러온 선수가 없습니다." });
                }}
              >
                로스터 불러오기
              </Button>
              <Menu
                trigger={
                  <Button variant="outline" icon={LuMegaphone} disabled={!players.length}>
                    메시지 보내기
                  </Button>
                }
                items={[
                  { label: "대회 공지(일정・준비물)", onClick: () => send("notice", "대회 공지") },
                  { label: "참가비 계좌 안내", onClick: () => send("fee_guide", "참가비 안내") },
                ]}
              />
            </span>
          }
        />
        <Table label="참가 선수" columns={pColumns} rows={players} rowKey={(p) => p.id} onRowClick={(p) => setModal({ kind: "player", row: p })} empty={data.loading ? "불러오는 중…" : "참가 선수가 없습니다. 로스터를 불러오세요."} />
      </section>
      <section className="ds-stack ds-stack--item" aria-label="동반자">
        <SectionTitle
          title="동반자"
          meta={`${companions.length}명`}
          actions={
            <Button variant="outline" icon={LuUsers} onClick={() => setModal({ kind: "companion" })} disabled={!players.length}>
              동반자 추가
            </Button>
          }
        />
        <Table label="동반자" columns={cColumns} rows={companions} rowKey={(x) => x.id} onRowClick={(x) => setModal({ kind: "companion", row: x })} empty="동반자가 없습니다." />
      </section>
      {sh && (
        <Banner
          tone={sh.seats && sh.total > sh.seats ? "warning" : "info"}
          title={`셔틀 탑승 ${sh.total}명`}
          description={`선수 ${sh.players} + 동반자 ${sh.companions}${sh.players + sh.companions ? ` + 인솔자 ${sh.staff}` : ""}. 담당 지점 셔틀 차량 승차정원 ${sh.seats || "-"}명${sh.seats && sh.total > sh.seats ? " — 정원을 넘습니다." : ""}`}
        />
      )}
      <p className="comp-note">대회 시작일 기준으로 로스터 참가 조건(나이・성별)을 다시 확인해 벗어난 선수를 표시합니다. 참가비 납부 확인은 그날 대회 참가비 수입으로 등록되고, 공지・참가비 안내를 보내면 매니저 체크리스트가 체크됩니다.</p>

      {modal?.kind === "fee" && (
        <FeeModal target={modal.label} amount={modal.amount} onClose={() => setModal(null)} onConfirm={(body) => run(`/api/competition/competitions/${c.id}/fees/${modal.feeKind}/${modal.row.id}`, { method: "PUT", body }, "납부를 확인했습니다.")} />
      )}
      {modal?.kind === "player" && (
        <PlayerModal
          c={c}
          p={modal.row}
          onClose={() => setModal(null)}
          onSaved={(promise) => wrap(promise, "저장했습니다.")}
          footerAction={
            <Button variant="ghost" size="sm" icon={LuTrash2} onClick={() => run(`/api/competition/competitions/${c.id}/players/${modal.row.id}`, { method: "DELETE" }, "출전 명단에서 뺐습니다.")}>
              출전 명단에서 빼기
            </Button>
          }
        />
      )}
      {modal?.kind === "companion" && (
        <CompanionModal
          c={c}
          players={players}
          item={modal.row}
          onClose={() => setModal(null)}
          onSaved={(promise) => wrap(promise, "저장했습니다.")}
          footerAction={
            modal.row && (
              <Button variant="ghost" size="sm" icon={LuTrash2} onClick={() => run(`/api/competition/competitions/${c.id}/companions/${modal.row.id}`, { method: "DELETE" }, "삭제했습니다.")}>
                삭제
              </Button>
            )
          }
        />
      )}
    </div>
  );
}

function CheckList({ title, kind, items, c, onChange, phases }) {
  const [text, setText] = useState("");
  const [phase, setPhase] = useState("departure");
  const run = useRun(onChange);
  const groups = phases ? Object.keys(PHASES).map((p) => [p, items.filter((i) => i.phase === p)]) : [[null, items]];
  const add = () => {
    const t = nfc(text.trim());
    if (!t) return;
    run(`/api/competition/competitions/${c.id}/checklists/${kind}`, { method: "POST", body: { title: t, phase } });
    setText("");
  };
  return (
    <section className="ds-stack ds-stack--item" aria-label={title}>
      <SectionTitle title={title} meta={`${items.filter((i) => i.checked_at).length}/${items.length}`} />
      {groups.map(([p, list]) => (
        <div key={p ?? "all"} className="ds-stack ds-stack--item">
          {p && <span className="ds-field__label">{PHASES[p]}</span>}
          <ul className="comp-checks">
            {list.map((i) => (
              <li key={i.id}>
                <Checkbox
                  label={i.title}
                  description={[i.description ?? i.note, i.checked_at && `${i.checked_by_name ?? ""} ${dt(i.checked_at)}`].filter(Boolean).join(" · ") || undefined}
                  checked={Boolean(i.checked_at)}
                  onChange={(on) => run(`/api/competition/competitions/${c.id}/checklists/${kind}/${i.id}`, { method: "PUT", body: { checked: on } })}
                />
                <IconButton icon={LuTrash2} size="sm" label={`${i.title} 삭제`} onClick={() => run(`/api/competition/competitions/${c.id}/checklists/${kind}/${i.id}`, { method: "DELETE" })} />
              </li>
            ))}
            {list.length === 0 && <li className="comp-hint">항목이 없습니다.</li>}
          </ul>
        </div>
      ))}
      <div className="comp-search">
        {phases && <Dropdown size="sm" aria-label="시점" options={PHASE_OPTIONS} value={phase} onChange={setPhase} />}
        <TextField size="sm" aria-label="새 항목" placeholder="새 항목" value={text} onValueChange={setText} onKeyDown={(e) => e.key === "Enter" && add()} limit={100} />
        <Button size="sm" variant="secondary" icon={LuPlus} onClick={add}>
          추가
        </Button>
      </div>
    </section>
  );
}

/** 체크리스트: 매니저(준비) + 인솔자(출발・경기 전・경기 후) */
export function ChecklistTab({ c }) {
  const data = useApiData(`/api/competition/competitions/${c.id}/checklists`);
  const d = data.data;
  if (!d) return null;
  return (
    <div className="comp-check-grid">
      <CheckList title="매니저 체크리스트" kind="manager" items={d.manager} c={c} onChange={data.reload} />
      <CheckList title="인솔자 체크리스트" kind="leader" items={d.leader} c={c} onChange={data.reload} phases />
    </div>
  );
}
