import { useEffect, useMemo, useState } from "react";
import { LuPlus, LuUndo2 } from "react-icons/lu";
import { Banner, Button, Loading, Modal, Tabs, Tag, useToast } from "../../design-system";
import { STAT_FIELDS, periodLabel, pointsOf } from "../../constants/competition";
import { api } from "../../utils/api";

const FIELDS = STAT_FIELDS.map(([k]) => k);
const empty = () => Object.fromEntries(FIELDS.map((k) => [k, 0]));
const key = (pid, period) => `${pid}|${period}`;
const sumStats = (list) => list.reduce((a, s) => Object.fromEntries(FIELDS.map((k) => [k, (a[k] ?? 0) + (s[k] ?? 0)])), empty());

// 빠른 입력 버튼: 누르면 해당 항목이 1씩 오른다(성공은 시도도 함께)
const QUICK = [
  { label: "3점 성공", add: { fg3a: 1, fg3m: 1 }, tone: "primary" },
  { label: "3점 실패", add: { fg3a: 1 } },
  { label: "2점 성공", add: { fg2a: 1, fg2m: 1 }, tone: "primary" },
  { label: "2점 실패", add: { fg2a: 1 } },
  { label: "자유투 성공", add: { fta: 1, ftm: 1 }, tone: "primary" },
  { label: "자유투 실패", add: { fta: 1 } },
  { label: "공격리바운드", add: { oreb: 1 } },
  { label: "수비리바운드", add: { dreb: 1 } },
  { label: "어시스트", add: { ast: 1 } },
  { label: "스틸", add: { stl: 1 } },
  { label: "블록", add: { blk: 1 } },
  { label: "턴오버", add: { tov: 1 } },
  { label: "파울", add: { pf: 1 } },
];
const MODES = [
  { value: "quick", label: "빠른 입력" },
  { value: "table", label: "표 입력" },
  { value: "total", label: "경기 합계" },
];

/**
 * 기록지 (12): 팀 스코어(쿼터・연장) + 선수 쿼터 기록. 득점・합계・승패는 자동 계산.
 * 모바일은 "선수 버튼 + 기록 버튼(+1)"으로 빠르게 누른다. 저장 전까지는 화면에만 있다.
 */
export default function RecordSheetModal({ competitionId, game, onClose }) {
  const toast = useToast();
  const [sheet, setSheet] = useState(null);
  const [periods, setPeriods] = useState(["1", "2", "3", "4"]);
  const [team, setTeam] = useState({ ours: {}, theirs: {} });
  const [stats, setStats] = useState({});
  const [history, setHistory] = useState([]);
  const [period, setPeriod] = useState("1");
  const [player, setPlayer] = useState(null);
  const [mode, setMode] = useState("quick");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const url = `/api/competition/competitions/${competitionId}/games/${game.id}/sheet`;

  const apply = (data) => {
    setSheet(data);
    setPeriods(data.periods);
    setTeam({ ours: { ...data.team.ours }, theirs: { ...data.team.theirs } });
    setStats(Object.fromEntries(data.stats.map((s) => [key(s.player_id, s.period), Object.fromEntries(FIELDS.map((k) => [k, s[k]]))])));
    setHistory([]);
    setDirty(false);
  };
  useEffect(() => {
    let alive = true;
    api(url)
      .then(({ data }) => alive && apply(data))
      .catch((err) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, [url]);

  const players = sheet?.players ?? [];
  const get = (pid, p) => stats[key(pid, p)] ?? empty();
  const change = (pid, p, next) => {
    setHistory((h) => [...h.slice(-50), stats]);
    setStats((s) => ({ ...s, [key(pid, p)]: next }));
    setDirty(true);
  };
  const quick = (add) => {
    if (!player) return toast({ tone: "warning", message: "선수를 먼저 고르세요." });
    const cur = get(player, period);
    change(player, period, Object.fromEntries(FIELDS.map((k) => [k, cur[k] + (add[k] ?? 0)])));
  };
  const undo = () => {
    if (!history.length) return;
    setStats(history[history.length - 1]);
    setHistory((h) => h.slice(0, -1));
    setDirty(true);
  };
  const setCell = (pid, field, raw) => {
    const n = Math.max(0, Number(String(raw).replace(/[^0-9]/g, "")) || 0);
    change(pid, period, { ...get(pid, period), [field]: n });
  };
  const setScore = (side, p, raw) => {
    const v = String(raw).replace(/[^0-9]/g, "");
    setTeam((t) => ({ ...t, [side]: { ...t[side], [p]: v === "" ? undefined : Number(v) } }));
    setDirty(true);
  };

  const periodPoints = (p) => players.reduce((a, pl) => a + pointsOf(get(pl.id, p)), 0);
  const ours = periods.reduce((a, p) => a + (team.ours[p] ?? 0), 0);
  const theirs = periods.reduce((a, p) => a + (team.theirs[p] ?? 0), 0);
  const hasScore = periods.some((p) => team.ours[p] != null || team.theirs[p] != null);
  const result = hasScore ? (ours > theirs ? "승" : ours < theirs ? "패" : "무") : null;
  const playerTotal = periods.reduce((a, p) => a + periodPoints(p), 0);
  const mismatch = hasScore && playerTotal > 0 && playerTotal !== ours;
  const invalid = useMemo(
    () => Object.entries(stats).find(([, s]) => s.fg3m > s.fg3a || s.fg2m > s.fg2a || s.ftm > s.fta),
    [stats],
  );

  const save = async () => {
    if (invalid) return toast({ tone: "error", message: "성공 수가 시도 수보다 큰 칸이 있습니다." });
    setSaving(true);
    try {
      const body = {
        team: Object.fromEntries(["ours", "theirs"].map((side) => [side, Object.fromEntries(periods.filter((p) => team[side][p] != null).map((p) => [p, team[side][p]]))])),
        stats: Object.entries(stats).map(([k, s]) => {
          const [pid, p] = k.split("|");
          return { player_id: Number(pid), period: p, ...s };
        }),
      };
      const { data } = await api(url, { method: "PUT", body });
      apply(data);
      toast({ tone: "success", message: "기록지를 저장했습니다." });
    } catch (err) {
      toast({ tone: "error", message: err.message });
    } finally {
      setSaving(false);
    }
  };
  const close = async () => {
    if (dirty && !(await Modal.confirm({ title: "저장하지 않은 기록이 있습니다", description: "닫으면 저장하지 않은 기록이 사라집니다.", confirmTone: "error", confirmProps: { children: "닫기" } }))) return;
    onClose();
  };
  const addOT = () => {
    const n = periods.filter((p) => p.startsWith("OT")).length + 1;
    setPeriods((ps) => [...ps, `OT${n}`]);
    setPeriod(`OT${n}`);
  };

  const title = `기록지 · ${[game.round, game.title, game.opponent && `vs ${game.opponent}`].filter(Boolean).join(" ")}`;
  return (
    <Modal
      open
      onClose={(why) => (why === "confirm" ? undefined : close())}
      title={title}
      size="xl"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: dirty ? "저장" : "저장됨", loading: saving, disabled: !dirty }}
      cancelProps={{ children: "닫기" }}
    >
      {error && <Banner tone="error" title={error} />}
      {!sheet ? (
        !error && <Loading loading type="spinner" />
      ) : (
        <div className="ds-stack">
          {/* 팀 스코어 */}
          <div className="comp-score" role="table" aria-label="팀 스코어">
            <div className="comp-score__row comp-score__head" role="row" style={{ "--n": periods.length }}>
              <span role="columnheader">팀</span>
              {periods.map((p) => (
                <span key={p} role="columnheader">{periodLabel(p)}</span>
              ))}
              <span role="columnheader">합계</span>
              <span role="columnheader">결과</span>
            </div>
            {[["ours", "앵클브레이커"], ["theirs", game.opponent || "상대팀"]].map(([side, name]) => (
              <div key={side} className="comp-score__row" role="row" style={{ "--n": periods.length }}>
                <span role="rowheader" className="comp-strong">{name}</span>
                {periods.map((p) => (
                  <input
                    key={p}
                    className="comp-score__input"
                    inputMode="numeric"
                    aria-label={`${name} ${periodLabel(p)} 점수`}
                    value={team[side][p] ?? ""}
                    onChange={(e) => setScore(side, p, e.target.value)}
                  />
                ))}
                <span className="comp-strong comp-num">{side === "ours" ? ours : theirs}</span>
                <span>{result ? (side === "ours" ? result : result === "승" ? "패" : result === "패" ? "승" : "무") : "-"}</span>
              </div>
            ))}
          </div>
          <div className="comp-toolbar">
            <Button size="sm" variant="outline" onClick={() => { setTeam((t) => ({ ...t, ours: Object.fromEntries(periods.map((p) => [p, periodPoints(p)])) })); setDirty(true); }}>
              우리 팀 점수를 선수 득점으로 채우기
            </Button>
            <Button size="sm" variant="ghost" icon={LuPlus} onClick={addOT}>
              연장 추가
            </Button>
            {mismatch && <Tag tone="amber">팀 점수 {ours}점 ≠ 선수 득점 합 {playerTotal}점</Tag>}
          </div>

          <div className="comp-toolbar comp-toolbar--bar">
            <Tabs variant="segment" label="쿼터" items={periods.map((p) => ({ value: p, label: periodLabel(p) }))} value={period} onChange={setPeriod} />
            <Tabs variant="segment" label="입력 방식" items={MODES} value={mode} onChange={setMode} />
          </div>

          {mode === "quick" && (
            <div className="ds-stack ds-stack--item">
              <div className="comp-players" role="group" aria-label="선수">
                {players.map((p) => (
                  <button key={p.id} type="button" className={player === p.id ? "comp-player is-on" : "comp-player"} aria-pressed={player === p.id} onClick={() => setPlayer(p.id)}>
                    <span className="comp-player__no">{p.back_number ?? "-"}</span>
                    <span>{p.name}</span>
                    <span className="comp-player__pts">{pointsOf(get(p.id, period))}점</span>
                  </button>
                ))}
                {players.length === 0 && <p className="comp-hint">참가 선수가 없습니다. 로스터・참가비 탭에서 로스터를 불러오세요.</p>}
              </div>
              <div className="comp-actions" role="group" aria-label="기록">
                {QUICK.map((q) => (
                  <button key={q.label} type="button" className={q.tone ? "comp-action is-score" : "comp-action"} onClick={() => quick(q.add)} disabled={!player}>
                    +1 {q.label}
                  </button>
                ))}
                <Button variant="outline" icon={LuUndo2} onClick={undo} disabled={!history.length}>
                  되돌리기
                </Button>
              </div>
            </div>
          )}

          {(mode === "table" || mode === "quick") && (
            <div className="comp-stat-wrap">
              <table className="ds-table ds-table--line-horizontal comp-stat" aria-label={`${periodLabel(period)} 선수 기록`}>
                <thead>
                  <tr>
                    <th scope="col">선수</th>
                    {STAT_FIELDS.map(([k, , short]) => (
                      <th key={k} scope="col" className="is-num">{short}</th>
                    ))}
                    <th scope="col" className="is-num">득점</th>
                  </tr>
                </thead>
                <tbody>
                  {players.map((p) => {
                    const s = get(p.id, period);
                    const bad = s.fg3m > s.fg3a || s.fg2m > s.fg2a || s.ftm > s.fta;
                    return (
                      <tr key={p.id} className={bad ? "is-bad" : undefined}>
                        <th scope="row">{p.back_number ?? "-"} {p.name}{p.position ? ` · ${p.position}` : ""}</th>
                        {FIELDS.map((k) => (
                          <td key={k} className="is-num">
                            {mode === "table" ? (
                              <input className="comp-cell" inputMode="numeric" aria-label={`${p.name} ${k}`} value={s[k] || ""} onChange={(e) => setCell(p.id, k, e.target.value)} />
                            ) : (
                              s[k] || ""
                            )}
                          </td>
                        ))}
                        <td className="is-num comp-strong">{pointsOf(s)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {mode === "total" && (
            <div className="comp-stat-wrap">
              <table className="ds-table ds-table--line-horizontal comp-stat" aria-label="경기 합계">
                <thead>
                  <tr>
                    <th scope="col">선수</th>
                    {STAT_FIELDS.map(([k, , short]) => (
                      <th key={k} scope="col" className="is-num">{short}</th>
                    ))}
                    <th scope="col" className="is-num">득점</th>
                  </tr>
                </thead>
                <tbody>
                  {players.map((p) => {
                    const s = sumStats(periods.map((pr) => get(p.id, pr)));
                    return (
                      <tr key={p.id}>
                        <th scope="row">{p.back_number ?? "-"} {p.name}</th>
                        {FIELDS.map((k) => (
                          <td key={k} className="is-num">{s[k] || ""}</td>
                        ))}
                        <td className="is-num comp-strong">{pointsOf(s)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="comp-hint">
            득점 = 3점 × 3 + 2점 × 2 + 자유투. 성공 수는 시도 수보다 클 수 없습니다. 기록은 "저장"을 눌러야 남습니다.
          </p>
        </div>
      )}
    </Modal>
  );
}
