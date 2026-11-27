import { useState } from "react";
import { LuPhone, LuUndo2 } from "react-icons/lu";
import { Banner, Button, Checkbox, EmptyState, List, ListItem, SkeletonPreset, Status, Switch, Tag, useToast } from "../../design-system";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import { RulesList } from "./ShuttleInfoTabs";
import { ShuttlePanel } from "./ShuttleParts";
import { RIDER_TONES, RUN_STATUS_TONES, hm, place, tel, useSubmit } from "./ShuttleUtils";

const riderTimes = (x) =>
  [x.boarded_at && `탑승 ${hm(x.boarded_at)}`, x.dropped_at && `하차 ${hm(x.dropped_at)}`, x.status === "absent" && x.absent_at && `미탑승 ${hm(x.absent_at)}`, x.notified_at && "알림 보냄"]
    .filter(Boolean)
    .join(" · ");

/** 운행 전 안전수칙 확인(운행별 1회) */
function SafetyConfirm({ path, onClose, onDone }) {
  const rules = useApiData("/api/coach/shuttle/safety-rules");
  const [s, run] = useSubmit(onDone);
  return (
    <ShuttlePanel
      title="안전수칙 확인"
      description="운행 전 안전수칙을 확인합니다. 확인 기록은 운행마다 한 번 남습니다."
      confirm="확인 완료"
      onConfirm={() => run(async () => (await api(`${path}/safety`, { method: "POST" })).data)}
      busy={s.saving}
      disabled={!rules.data}
      onClose={onClose}
      size="lg"
    >
      {s.error && <Banner tone="error" title={s.error} />}
      {rules.error && <Banner tone="error" title={rules.error} />}
      {rules.data ? <RulesList rules={rules.data} /> : <SkeletonPreset preset="card" rows={4} />}
    </ShuttlePanel>
  );
}

/** 운행 종료: 차량 내부 잔류 아동 확인 필수, 하차 기록 없는 학생이 있으면 종료 불가 */
function EndConfirm({ path, data, onClose, onDone }) {
  const [checked, setChecked] = useState(false);
  const [s, run] = useSubmit(onDone);
  const left = data.not_dropped;
  return (
    <ShuttlePanel
      title="운행 종료"
      confirm="운행 종료"
      onConfirm={() => run(async () => (await api(`${path}/end`, { method: "POST", body: { inside_checked: checked } })).data)}
      busy={s.saving}
      disabled={!checked || left.length > 0}
      onClose={onClose}
      size="sm"
    >
      {s.error && <Banner tone="error" title={s.error} />}
      {left.length > 0 && <Banner tone="error" title="하차 기록이 없는 학생이 있습니다." description={`${left.join(", ")} — 하차 체크 후 종료할 수 있습니다.`} />}
      <Checkbox
        checked={checked}
        onChange={setChecked}
        label="차량 내부 잔류 아동 확인"
        description="맨 뒷좌석까지 차량 안에 남은 아동이 없는지 직접 확인했습니다(안전수칙 11번)."
      />
    </ShuttlePanel>
  );
}

function RiderActions({ x, busy, onAct }) {
  const b = (action, label, variant) => (
    <Button key={action} variant={variant} loading={busy === `${x.member_id}:${action}`} onClick={() => onAct(x, action)}>
      {label}
    </Button>
  );
  const undo = (
    <Button key="reset" variant="ghost" icon={LuUndo2} loading={busy === `${x.member_id}:reset`} onClick={() => onAct(x, "reset")}>
      취소
    </Button>
  );
  if (!x.status) return [b("board", "탑승", "secondary"), b("absent", "미탑승", "outline")];
  if (x.status === "boarded") return [b("drop", "하차", "secondary"), undo];
  if (x.status === "absent") return [b("board", "탑승", "secondary"), undo];
  return [undo];
}

/** 운행 상세: 정류장 순서대로 학생, 안전수칙 확인 → 운행 시작 → 탑승・하차・미탑승 → 운행 종료 */
export default function ShuttleRunDetail({ routeId, date, today, onClose, onChanged }) {
  const toast = useToast();
  const path = `/api/coach/shuttle/routes/${routeId}/runs/${date}`;
  const res = useApiData(path);
  const [override, setOverride] = useState(null);
  const [dialog, setDialog] = useState(null); // safety | end
  const [notify, setNotify] = useState(false);
  const [busy, setBusy] = useState(null);
  const data = override ?? res.data;

  const update = (d, msg) => {
    setOverride(d);
    setDialog(null);
    onChanged();
    if (msg) toast({ tone: "success", message: msg });
  };
  const start = async () => {
    setBusy("start");
    try {
      update((await api(`${path}/start`, { method: "POST" })).data, "운행을 시작했습니다.");
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
    setBusy(null);
  };
  const act = async (x, action) => {
    setBusy(`${x.member_id}:${action}`);
    try {
      const d = (await api(`${path}/riders/${x.member_id}`, { method: "POST", body: { action, notify: action === "drop" && notify } })).data;
      update(d);
      if (d.sent?.error) toast({ tone: "warning", message: `하차 알림은 보내지 못했습니다: ${d.sent.error}` });
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
    setBusy(null);
  };

  const title = data ? `${data.depart_time} ${data.direction_label} · ${data.vehicle_label}` : "운행";
  const running = data?.run_status === "running";
  const count = data ? data.stops.reduce((n, s) => n + s.riders.length, 0) : 0;
  const counts = data
    ? ["boarded", "dropped", "absent"].map((k) => data.stops.reduce((n, s) => n + s.riders.filter((x) => x.status === k).length, 0))
    : [0, 0, 0];

  return (
    <ShuttlePanel title={title} description={`${date} · ${data?.weekday_label ?? ""}요일`} onClose={onClose} size="lg">
      {res.error && <Banner tone="error" title={res.error} action={{ label: "다시 시도", onClick: res.reload }} />}
      {!data && !res.error && <SkeletonPreset preset="list" rows={4} />}
      {data && (
        <div className="ds-stack ds-stack--card">
          <div className="ds-stack ds-stack--item">
            <span className="shu-inline">
              <Status tone={RUN_STATUS_TONES[data.run_status]}>{data.run_status_label}</Status>
              {data.mine && <Tag size="sm" tone="primary">내 운행</Tag>}
              <span className="shu-hint">
                {[data.driver_name && `운전 ${data.driver_name}`, data.assistant_name && `동승 ${data.assistant_name}`, `학생 ${count}명`, data.seats && `정원 ${data.seats}명`]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </span>
            {data.run_status !== "planned" && (
              <span className="shu-hint">
                {[
                  data.safety_checked_at && `안전수칙 확인 ${hm(data.safety_checked_at)}${data.safety_checked_by_name ? ` ${data.safety_checked_by_name}` : ""}`,
                  data.started_at && `출발 ${hm(data.started_at)}`,
                  data.ended_at && `종료 ${hm(data.ended_at)}${data.ended_by_name ? ` ${data.ended_by_name}` : ""}`,
                  data.inside_checked_at && `잔류 아동 확인 ${hm(data.inside_checked_at)}`,
                  `탑승 ${counts[0]} · 하차 ${counts[1]} · 미탑승 ${counts[2]}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            )}
          </div>
          {data.warning && <Banner tone="warning" title="승차정원 초과" description={data.warning} />}

          {data.closure && <Banner tone="info" title="휴원일이라 운행하지 않습니다." description={`학원일정: ${data.closure}. 운행하려면 학원일정에서 휴원을 지우거나 시간을 바꾸세요.`} />}
          {!data.closure &&
            data.run_status === "planned" &&
            (date > today ? (
              <p className="shu-hint">운행 날짜가 되면 안전수칙 확인과 운행 시작을 할 수 있습니다.</p>
            ) : (
              <Button variant="primary" size="lg" fullWidth onClick={() => setDialog("safety")}>
                안전수칙 확인
              </Button>
            ))}
          {data.run_status === "ready" && !data.closure && (
            <Button variant="primary" size="lg" fullWidth loading={busy === "start"} onClick={start}>
              운행 시작
            </Button>
          )}
          {running && (
            <Switch checked={notify} onChange={setNotify} label="하차 알림 보내기" description="하차를 누르면 보호자에게 하차 알림(SHUTTLE_DROPPED)을 보냅니다." />
          )}

          {data.stops.length === 0 && <EmptyState size="sm" title="정류장이 없습니다." description="운행 관리에서 정류장과 학생을 배정합니다." />}
          {data.stops.map((s) => (
            <List key={s.id ?? "extra"} variant="card" title={s.seq ? `${s.seq}. ${place(s.location, s.location_detail)}` : s.location}>
              {s.riders.length === 0 && <ListItem title={<span className="shu-hint">배정된 학생 없음</span>} />}
              {s.riders.map((x) => {
                const phone = x.guardian_phone || x.phone;
                return (
                  <ListItem
                    key={x.member_id}
                    title={x.name}
                    meta={x.ride_time ?? undefined}
                    subtitle={[
                      x.guardian_phone ? `보호자${x.guardian_name ? ` ${x.guardian_name}` : ""} ${tel(x.guardian_phone)}` : x.phone ? `본인 ${tel(x.phone)}` : null,
                      place(x.location, x.location_detail) !== place(s.location, s.location_detail) ? place(x.location, x.location_detail) : null,
                      x.memo,
                      riderTimes(x),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    trailing={
                      <span className="shu-inline">
                        {x.status && <Status tone={RIDER_TONES[x.status]}>{x.status_label}</Status>}
                        {phone && <Button variant="outline" icon={LuPhone} iconPosition="only" href={`tel:${phone}`} aria-label={`${x.name} 보호자 전화`} />}
                      </span>
                    }
                  >
                    {running && (
                      <span className="shu-actions">
                        <RiderActions x={x} busy={busy} onAct={act} />
                      </span>
                    )}
                  </ListItem>
                );
              })}
            </List>
          ))}

          {running && (
            <Button variant="contrast" size="lg" fullWidth onClick={() => setDialog("end")}>
              운행 종료
            </Button>
          )}
          {data.run_status === "ended" && <p className="shu-hint">하차 확인 기록은 도로교통법 제53조에 따라 보관합니다.</p>}
        </div>
      )}
      {dialog === "safety" && <SafetyConfirm path={path} onClose={() => setDialog(null)} onDone={(d) => update(d, "안전수칙 확인을 기록했습니다.")} />}
      {dialog === "end" && data && <EndConfirm path={path} data={data} onClose={() => setDialog(null)} onDone={(d) => update(d, "운행을 종료했습니다.")} />}
    </ShuttlePanel>
  );
}
