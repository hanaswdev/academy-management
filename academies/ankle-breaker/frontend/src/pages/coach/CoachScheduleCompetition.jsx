import { useState } from "react";
import { LuFileText, LuPhone } from "react-icons/lu";
import {
  Banner,
  BottomSheet,
  Button,
  Card,
  CheckboxGroup,
  DescriptionList,
  List,
  ListItem,
  Loading,
  Modal,
  SectionTitle,
  Tag,
  useIsPhone,
  useToast,
} from "../../design-system";
import { KINDS, KIND_TONES, PHASES, TYPES } from "../../constants/competition";
import { useMenus } from "../../context/MenuContext.jsx";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import RecordSheetModal from "../competition/RecordSheetModal";
import { dayLabel } from "../schedule/dates";

const telOf = (p) => p.guardian_phone || p.phone;

/** 인솔자 체크리스트: 단계(출발・경기 전・경기 후)마다 체크. 12의 체크 함수를 그대로 쓴다. */
function Checklist({ cid, items, onChange }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const toggle = async (phaseItems, next) => {
    const before = new Set(phaseItems.filter((i) => i.checked_at).map((i) => String(i.id)));
    const after = new Set(next);
    const changed = phaseItems.find((i) => before.has(String(i.id)) !== after.has(String(i.id)));
    if (!changed || busy) return;
    setBusy(true);
    try {
      const { data } = await api(`/api/coach/schedule/competitions/${cid}/checks/${changed.id}`, {
        method: "PUT",
        body: { checked: after.has(String(changed.id)) },
      });
      onChange(data);
    } catch (err) {
      toast({ tone: "error", message: err.message });
    } finally {
      setBusy(false);
    }
  };
  if (!items.length) return <Banner tone="info" title="인솔자 체크리스트 항목이 없습니다." description="대회・시합 화면에서 항목을 더합니다." />;
  return (
    <div className="ds-stack ds-stack--card">
      {Object.entries(PHASES).map(([phase, label]) => {
        const list = items.filter((i) => i.phase === phase);
        if (!list.length) return null;
        const done = list.filter((i) => i.checked_at).length;
        return (
          <section key={phase} className="ds-stack ds-stack--item" aria-label={label}>
            <SectionTitle title={label} meta={`${done}/${list.length}`} />
            <Card>
              <CheckboxGroup
                aria-label={`${label} 체크리스트`}
                line="horizontal"
                disabled={busy}
                items={list.map((i) => ({
                  value: String(i.id),
                  label: i.title,
                  description: i.checked_at ? `${i.checked_by_name ?? ""} 체크`.trim() : i.note || undefined,
                }))}
                value={list.filter((i) => i.checked_at).map((i) => String(i.id))}
                onChange={(next) => toggle(list, next)}
              />
            </Card>
          </section>
        );
      })}
    </div>
  );
}

/** 대회・시합 상세(일정표・장소・로스터・준비물) + 인솔자 체크리스트. 폰은 아래에서 올라오는 시트 */
export function CompetitionPanel({ cid, onClose }) {
  const isPhone = useIsPhone();
  const { menus } = useMenus();
  const canSheet = menus.some((m) => m.code === "competition_matches");
  const detail = useApiData(`/api/coach/schedule/competitions/${cid}`);
  const [leader, setLeader] = useState(null);
  const [sheet, setSheet] = useState(null);
  const d = detail.data;
  const c = d?.competition;
  const checks = leader ?? d?.leader ?? [];
  const done = checks.filter((i) => i.checked_at).length;
  const title = c ? c.name : "대회・시합";

  const body = !d ? (
    detail.error ? <Banner tone="error" title={detail.error} /> : <Loading />
  ) : (
    <div className="ds-stack ds-stack--section">
      <section className="ds-stack ds-stack--item" aria-label="대회 정보">
        <span className="sch-tags">
          <Tag size="sm" tone="pink">
            {TYPES[c.type]}
          </Tag>
          <Tag size="sm">{`체크 ${done}/${checks.length}`}</Tag>
        </span>
        <Card>
          <DescriptionList
            items={[
              { label: "기간", value: c.start_date === c.end_date ? dayLabel(c.start_date, true) : `${dayLabel(c.start_date)} ~ ${dayLabel(c.end_date)}` },
              { label: "장소", value: c.venue || "-" },
              ...(c.opponent ? [{ label: "상대팀", value: c.opponent }] : []),
              { label: "인솔자", value: c.staff_names.join(", ") || "-" },
              { label: "셔틀", value: d.shuttle.total ? `${d.shuttle.total}명 (좌석 ${d.shuttle.seats})` : "이용 없음" },
              { label: "준비물", value: c.supplies || "-" },
              ...(c.notice ? [{ label: "공지", value: c.notice }] : []),
            ]}
          />
        </Card>
      </section>

      <section className="ds-stack ds-stack--item" aria-label="인솔자 체크리스트">
        <SectionTitle title="인솔자 체크리스트" meta={`${done}/${checks.length}`} />
        <Checklist cid={cid} items={checks} onChange={setLeader} />
      </section>

      <List title="일정표" titlePosition="outside" empty="일정표가 없습니다.">
        {d.timeline.map((t) => (
          <ListItem
            key={t.id}
            title={[t.title, t.opponent && `vs ${t.opponent}`].filter(Boolean).join(" ")}
            meta={<Tag size="sm" tone={KIND_TONES[t.kind]}>{KINDS[t.kind]}</Tag>}
            subtitle={[dayLabel(t.event_date), t.event_time, t.round, t.court_name, t.result && `${t.our_score}:${t.their_score} ${t.result}`].filter(Boolean).join(" · ")}
            trailing={
              t.kind === "game" && canSheet ? (
                <Button size="sm" variant="outline" icon={LuFileText} onClick={() => setSheet(t)}>
                  기록지
                </Button>
              ) : undefined
            }
          />
        ))}
      </List>

      <List title={`로스터 ${d.players.length}명`} titlePosition="outside" empty="참가 선수가 없습니다.">
        {d.players.map((p) => (
          <ListItem
            key={p.id}
            title={`${p.back_number != null ? `#${p.back_number} ` : ""}${p.name}`}
            subtitle={[p.position, p.roster_name, p.uses_shuttle ? "셔틀" : null].filter(Boolean).join(" · ") || undefined}
            trailing={
              telOf(p) ? (
                <Button size="sm" variant="outline" icon={LuPhone} iconPosition="only" href={`tel:${telOf(p)}`} aria-label={`${p.name} 연락처로 전화`} />
              ) : undefined
            }
          />
        ))}
        {d.companions.map((x) => (
          <ListItem
            key={`c${x.id}`}
            title={`${x.name} (동반)`}
            subtitle={[`${x.player_name} 동반`, x.uses_shuttle ? "셔틀" : null].filter(Boolean).join(" · ")}
            trailing={
              x.phone ? (
                <Button size="sm" variant="outline" icon={LuPhone} iconPosition="only" href={`tel:${x.phone}`} aria-label={`${x.name} 연락처로 전화`} />
              ) : undefined
            }
          />
        ))}
      </List>
    </div>
  );

  return (
    <>
      {isPhone ? (
        <BottomSheet open onClose={onClose} title={title} height="full">
          {body}
        </BottomSheet>
      ) : (
        <Modal open onClose={onClose} title={title} size="lg" actions={1} onConfirm={onClose} confirmProps={{ children: "닫기" }}>
          {body}
        </Modal>
      )}
      {sheet && <RecordSheetModal competitionId={cid} game={sheet} onClose={() => { setSheet(null); detail.reload(); }} />}
    </>
  );
}
