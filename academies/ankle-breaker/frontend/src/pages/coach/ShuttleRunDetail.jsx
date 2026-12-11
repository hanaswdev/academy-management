import { useState } from "react";
import { LuPhone, LuUndo2 } from "react-icons/lu";
import { Banner, Button, Checkbox, Dropdown, EmptyState, List, ListItem, SkeletonPreset, Status, Switch, Tag, useToast } from "../../design-system";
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

/** 운행 상세(수업 회차 하나 × 방향 — 수업 전 등원・수업 뒤 하원): 학생 목록, 안전수칙 확인 → 운행 시작 → 탑승・하차・미탑승 → 운행 종료 */
export default function ShuttleRunDetail({ sessionId, direction = "pickup", options, onClose, onChanged }) {
  const toast = useToast();
  const path = `/api/coach/shuttle/runs/${sessionId}/${direction}`;
  const res = useApiData(path);
  const [override, setOverride] = useState(null);
  const [dialog, setDialog] = useState(null); // safety | end
  const [notify, setNotify] = useState(false);
  const [busy, setBusy] = useState(null);
  const [vehicleId, setVehicleId] = useState("");
  const data = override ?? res.data;
  const date = data?.date;
  const today = options.today;

  const update = (d, msg) => {
    setOverride(d);
    setDialog(null);
    onChanged();
    if (msg) toast({ tone: "success", message: msg });
  };
  const start = async () => {
    setBusy("start");
    try {
      const body = data.need_vehicle ? { vehicle_id: vehicleId ? Number(vehicleId) : null } : {};
      update((await api(`${path}/start`, { method: "POST", body })).data, "운행을 시작했습니다.");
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

  const title = data ? `${data.run_time} ${data.direction_label} · ${data.class_name}` : "운행";
  const running = data?.run_status === "running";
  const riders = data?.riders ?? [];
  const count = riders.filter((x) => !x.removed).length;
  const counts = ["boarded", "dropped", "absent"].map((k) => riders.filter((x) => x.status === k).length);
  const vehicleOptions = options.vehicles.map((v) => ({ value: String(v.id), label: v.label, description: v.seats ? `${v.seats}인승` : undefined }));

  return (
    <ShuttlePanel title={title} description={data ? `${date} (${data.weekday_label}) · ${data.class_time} 수업 ${data.direction === "dropoff" ? "후" : "전"}` : undefined} onClose={onClose} size="lg">
      {res.error && <Banner tone="error" title={res.error} action={{ label: "다시 시도", onClick: res.reload }} />}
      {!data && !res.error && <SkeletonPreset preset="list" rows={4} />}
      {data && (
        <div className="ds-stack ds-stack--card">
          <div className="ds-stack ds-stack--item">
            <span className="shu-inline">
              <Status tone={RUN_STATUS_TONES[data.run_status]}>{data.run_status_label}</Status>
              {data.mine && <Tag size="sm" tone="primary">내 운행</Tag>}
              <span className="shu-hint">
                {[data.driver_name && `코치 ${data.driver_name}`, data.vehicle_label, `학생 ${count}명`, data.seats && `정원 ${data.seats}명`]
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
            !data.cancelled &&
            data.run_status === "planned" &&
            (date > today ? (
              <p className="shu-hint">운행 날짜가 되면 안전수칙 확인과 운행 시작을 할 수 있습니다.</p>
            ) : (
              <Button variant="primary" size="lg" fullWidth onClick={() => setDialog("safety")}>
                안전수칙 확인
              </Button>
            ))}
          {data.cancelled && data.run_status !== "running" && data.run_status !== "ended" && <Banner tone="info" title="휴강한 수업이라 운행하지 않습니다." />}
          {data.run_status === "ready" && !data.closure && data.need_vehicle && (
            <Dropdown label="차량" required placeholder="운행할 차량 선택" options={vehicleOptions} value={vehicleId} onChange={(v) => setVehicleId(v ?? "")} />
          )}
          {data.run_status === "ready" && !data.closure && (
            <Button variant="primary" size="lg" fullWidth loading={busy === "start"} disabled={data.need_vehicle && !vehicleId} onClick={start}>
              운행 시작
            </Button>
          )}
          {running && (
            <Switch checked={notify} onChange={setNotify} label="하차 알림 보내기" description={`하차를 누르면 보호자에게 하차 알림(SHUTTLE_DROPPED)을 보냅니다. 장소는 ${data.direction === "dropoff" ? "드랍 장소" : "학원"}로 갑니다.`} />
          )}

          <List variant="card" title={`학생 ${count}명`} empty={<EmptyState size="sm" title="셔틀 학생이 없습니다." description="이 회차에 수강이 잡힌 셔틀 등록 학생이 없습니다." />}>
            {riders.map((x) => (
              <ListItem
                key={x.member_id}
                title={x.name}
                subtitle={[
                  place(x.location, x.location_detail),
                  x.guardian_phone ? `보호자${x.guardian_name ? ` ${x.guardian_name}` : ""} ${tel(x.guardian_phone)}` : x.phone ? `본인 ${tel(x.phone)}` : null,
                  x.memo,
                  riderTimes(x),
                ]
                  .filter(Boolean)
                  .join(" · ")}
                trailing={
                  <span className="shu-inline">
                    {x.removed && <Tag size="sm" tone="gray">수업에서 빠짐</Tag>}
                    {x.status && <Status tone={RIDER_TONES[x.status]}>{x.status_label}</Status>}
                    {x.call_phone && <Button variant="outline" icon={LuPhone} iconPosition="only" href={`tel:${x.call_phone}`} aria-label={`${x.name} 연락처 전화`} />}
                  </span>
                }
              >
                {running && (
                  <span className="shu-actions">
                    <RiderActions x={x} busy={busy} onAct={act} />
                  </span>
                )}
              </ListItem>
            ))}
          </List>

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
