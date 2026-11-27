import { useState } from "react";
import { LuArrowDown, LuArrowUp, LuPlus, LuTrash2 } from "react-icons/lu";
import {
  Banner,
  Button,
  Card,
  Dropdown,
  EmptyState,
  IconButton,
  List,
  ListItem,
  Modal,
  SkeletonPreset,
  Status,
  Switch,
  Tabs,
  TextField,
  TimePicker,
  nfc,
  useToast,
} from "../../design-system";
import AddressField from "../../components/AddressField";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import { ShuttlePanel } from "./ShuttleParts";
import { DIRECTION_ITEMS, WEEKDAY_LABELS, WEEKDAY_OPTIONS, place, useSubmit } from "./ShuttleUtils";

const NONE = "";
const emptyStop = () => ({ key: Math.random().toString(36).slice(2), location: "", location_detail: "", registration_ids: [] });

/** 운행 만들기・고치기: 차량・요일・출발 시간・구분・운전자・동승자, 정류장 순서와 학생 배정 */
function RouteForm({ route, options, onClose, onSaved, onDelete }) {
  const [v, setV] = useState(() => ({
    vehicle_id: String(route?.vehicle_id ?? options.vehicles[0]?.id ?? NONE),
    weekday: String(route?.weekday ?? 1),
    depart_time: route?.depart_time ?? "15:00",
    direction: route?.direction ?? "pickup",
    driver_id: String(route?.driver_id ?? NONE),
    assistant_id: String(route?.assistant_id ?? NONE),
    memo: route?.memo ?? "",
    is_active: route?.is_active ?? true,
  }));
  const [stops, setStops] = useState(() =>
    route?.stops?.length
      ? route.stops.map((s) => ({ key: String(s.id), location: s.location, location_detail: s.location_detail ?? "", registration_ids: s.riders.map((x) => x.registration_id) }))
      : [emptyStop()],
  );
  const [s, run] = useSubmit(onSaved);
  const set = (k) => (val) => setV((o) => ({ ...o, [k]: val }));

  const assignable = useApiData(`/api/coach/shuttle/routes/assignable?weekday=${v.weekday}&direction=${v.direction}${route?.id ? `&route_id=${route.id}` : ""}`);
  const regs = assignable.data;

  const vehicle = options.vehicles.find((x) => String(x.id) === v.vehicle_id);
  const assigned = stops.flatMap((x) => x.registration_ids);
  const count = assigned.length;
  const staffOptions = [{ value: NONE, label: "선택 안 함" }, ...options.staff.map((x) => ({ value: String(x.id), label: x.name }))];
  const regById = Object.fromEntries((regs ?? []).map((r) => [r.id, r]));

  const setStop = (i, patch) => setStops((all) => all.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const move = (i, d) =>
    setStops((all) => {
      const next = [...all];
      [next[i], next[i + d]] = [next[i + d], next[i]];
      return next;
    });
  const pickRiders = (i, ids) => {
    const nums = ids.map(Number);
    const stop = stops[i];
    const patch = { registration_ids: nums };
    // 정류장 위치가 비었으면 처음 고른 학생의 셔틀 위치로 채운다
    if (!stop.location && nums.length && regById[nums[0]]) {
      patch.location = regById[nums[0]].location;
      patch.location_detail = regById[nums[0]].location_detail ?? "";
    }
    setStop(i, patch);
  };

  const save = () =>
    run(async () => {
      const body = {
        ...v,
        vehicle_id: v.vehicle_id ? Number(v.vehicle_id) : null,
        weekday: Number(v.weekday),
        driver_id: v.driver_id ? Number(v.driver_id) : null,
        assistant_id: v.assistant_id ? Number(v.assistant_id) : null,
        memo: nfc(v.memo.trim()) || null,
        stops: stops.map((x) => ({ location: nfc(x.location.trim()), location_detail: nfc(x.location_detail.trim()) || null, registration_ids: x.registration_ids })),
      };
      const path = route?.id ? `/api/coach/shuttle/routes/${route.id}` : "/api/coach/shuttle/routes";
      return (await api(path, { method: route?.id ? "PUT" : "POST", body })).data;
    });

  return (
    <ShuttlePanel title={route?.id ? "운행 수정" : "운행 추가"} confirm="저장" onConfirm={save} busy={s.saving} onClose={onClose} size="lg" dirty>
      {assignable.error && <Banner tone="error" title={assignable.error} />}
      {s.error && <Banner tone="error" title={s.error} description={Object.entries(s.errors).filter(([k]) => k.startsWith("stops")).map(([, m]) => m).join(" ") || undefined} />}
      {vehicle?.seats && count > vehicle.seats && <Banner tone="warning" title="승차정원 초과" description={`배정 학생 ${count}명이 승차정원 ${vehicle.seats}명을 넘습니다. 저장은 할 수 있습니다.`} />}
      <div className="mbr-form-row">
        <Dropdown label="차량" required options={options.vehicles.map((x) => ({ value: String(x.id), label: x.label, description: x.seats ? `정원 ${x.seats}명` : undefined }))} value={v.vehicle_id} onChange={set("vehicle_id")} error={s.errors.vehicle_id} />
        <Dropdown label="요일" required options={WEEKDAY_OPTIONS} value={v.weekday} onChange={set("weekday")} error={s.errors.weekday} />
      </div>
      <div className="mbr-form-row">
        <TimePicker label="출발 시간" required value={v.depart_time} onChange={set("depart_time")} minuteStep={5} error={s.errors.depart_time} />
        <div className="ds-field">
          <span className="ds-field__label">구분</span>
          <Tabs variant="segment" label="구분" items={DIRECTION_ITEMS} value={v.direction} onChange={set("direction")} />
        </div>
      </div>
      <div className="mbr-form-row">
        <Dropdown label="운전자" options={staffOptions} value={v.driver_id} onChange={set("driver_id")} error={s.errors.driver_id} />
        <Dropdown label="동승자" options={staffOptions} value={v.assistant_id} onChange={set("assistant_id")} error={s.errors.assistant_id} />
      </div>
      <TextField label="메모" value={v.memo} onValueChange={set("memo")} limit={255} />
      <Switch label="운행 사용" description="끄면 주간 운행에 보이지 않습니다. 지난 운행 기록은 남습니다." checked={v.is_active} onChange={set("is_active")} />

      <div className="mbr-toolbar">
        <span className="shu-strong">정류장 순서 · 학생 {count}명</span>
        <Button variant="secondary" size="sm" icon={LuPlus} onClick={() => setStops((all) => [...all, emptyStop()])}>
          정류장 추가
        </Button>
      </div>
      <p className="shu-hint">
        {WEEKDAY_LABELS[Number(v.weekday) - 1]}요일 {v.direction === "pickup" ? "등원" : "귀가"} 셔틀 등록이 있고 수강 중인 멤버만 고를 수 있습니다. 셔틀 등록은 회원관리 멤버 상세에서 합니다.
      </p>
      {stops.map((st, i) => {
        const taken = new Set(stops.filter((_, j) => j !== i).flatMap((x) => x.registration_ids));
        const regOptions = (regs ?? []).map((r) => ({
          value: String(r.id),
          label: `${r.member_name} · ${r.ride_time}`,
          description: [place(r.location, r.location_detail), r.other_route ? "다른 운행에 배정됨" : taken.has(r.id) ? "다른 정류장에 배정됨" : null].filter(Boolean).join(" · "),
          disabled: r.other_route || taken.has(r.id),
        }));
        // 배정했지만 지금은 고를 수 없는 학생(수강 종료 등)도 보이게
        for (const id of st.registration_ids) {
          if (!regById[id]) {
            const old = route?.stops?.flatMap((x) => x.riders).find((x) => x.registration_id === id);
            regOptions.push({ value: String(id), label: `${old?.name ?? "알 수 없음"} (수강 종료)`, description: "수강 중이 아니거나 등록 기간이 끝나 운행에 나오지 않습니다." });
          }
        }
        return (
          <Card
            key={st.key}
            variant="subtle"
            title={`${i + 1}번 정류장`}
            actions={
              <span className="shu-inline">
                <IconButton icon={LuArrowUp} label="위로" disabled={i === 0} onClick={() => move(i, -1)} />
                <IconButton icon={LuArrowDown} label="아래로" disabled={i === stops.length - 1} onClick={() => move(i, 1)} />
                <IconButton icon={LuTrash2} label="정류장 빼기" onClick={() => setStops((all) => all.filter((_, j) => j !== i))} />
              </span>
            }
          >
            <div className="ds-stack">
              <AddressField
                label="정류장 위치"
                address={st.location}
                detail={st.location_detail}
                onAddressChange={(x) => setStop(i, { location: x })}
                onDetailChange={(x) => setStop(i, { location_detail: x })}
                error={s.errors[`stops.${i}.location`]}
                required
              />
              <Dropdown
                label="학생"
                multiple
                display="chips"
                searchable
                placeholder={regs ? "학생 선택" : "불러오는 중…"}
                options={regOptions}
                value={st.registration_ids.map(String)}
                onChange={(ids) => pickRiders(i, ids)}
                error={s.errors[`stops.${i}.registration_ids`]}
              />
            </div>
          </Card>
        );
      })}
      {route?.id && (
        <span>
          <Button variant="danger" icon={LuTrash2} onClick={onDelete}>
            운행 삭제
          </Button>
        </span>
      )}
    </ShuttlePanel>
  );
}

/** 운행 관리(원장・매니저): 요일별 운행 목록, 추가・수정・삭제 */
export default function ShuttleRouteManager({ options, onClose }) {
  const toast = useToast();
  const res = useApiData("/api/coach/shuttle/routes");
  const [editing, setEditing] = useState(null);
  const routes = res.data ?? [];

  const remove = async (r) => {
    const ok = await Modal.confirm({
      title: "운행 삭제",
      description: "운행 기록이 있으면 삭제하지 않고 사용 안 함으로 바꿉니다.",
      confirmTone: "error",
      confirmProps: { children: "삭제" },
    });
    if (!ok) return;
    try {
      const { data } = await api(`/api/coach/shuttle/routes/${r.id}`, { method: "DELETE" });
      toast({ tone: "success", message: data.deleted ? "운행을 삭제했습니다." : "운행 기록이 있어 사용 안 함으로 바꿨습니다." });
      setEditing(null);
      res.reload();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };

  return (
    <ShuttlePanel title="운행 관리" description="차량 + 요일 + 출발 시간 단위로 운행을 만들고 학생을 정류장에 배정합니다." onClose={onClose} size="lg">
      <div className="mbr-toolbar">
        <span className="shu-hint">운행 {routes.length}개</span>
        <Button variant="primary" icon={LuPlus} onClick={() => setEditing({})} disabled={!options.vehicles.length}>
          운행 추가
        </Button>
      </div>
      {!options.vehicles.length && <Banner tone="warning" title="등록된 차량이 없습니다." description="차량 관리에서 차량을 먼저 등록합니다." />}
      {res.error && <Banner tone="error" title={res.error} action={{ label: "다시 시도", onClick: res.reload }} />}
      {!res.data && !res.error ? (
        <SkeletonPreset preset="list" rows={4} />
      ) : (
        <List variant="cards" empty={<EmptyState size="sm" title="등록된 운행이 없습니다." />}>
          {routes.map((r) => (
            <ListItem
              key={r.id}
              title={`${r.weekday_label} ${r.depart_time} ${r.direction_label} · ${r.vehicle_label}`}
              meta={`${r.rider_count}명`}
              subtitle={[r.stops_text || "정류장 없음", r.driver_name && `운전 ${r.driver_name}`, r.assistant_name && `동승 ${r.assistant_name}`, r.warning].filter(Boolean).join(" · ")}
              subMeta={r.is_active ? (r.warning ? <Status tone="warning">정원 초과</Status> : undefined) : <Status tone="gray">사용 안 함</Status>}
              chevron
              onClick={() => setEditing(r)}
            />
          ))}
        </List>
      )}
      {editing && (
        <RouteForm
          route={editing.id ? editing : null}
          options={options}
          onClose={() => setEditing(null)}
          onDelete={() => remove(editing)}
          onSaved={(r) => {
            setEditing(null);
            res.reload();
            toast({ tone: r.warning ? "warning" : "success", message: r.warning ? `저장했습니다. ${r.warning}` : "저장했습니다." });
          }}
        />
      )}
    </ShuttlePanel>
  );
}
