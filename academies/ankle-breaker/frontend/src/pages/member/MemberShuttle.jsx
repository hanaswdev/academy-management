import { useState } from "react";
import { LuPlus } from "react-icons/lu";
import { Banner, Button, DatePicker, Dropdown, List, ListItem, Menu, Modal, Tabs, TextField, TimePicker, nfc, useToast } from "../../design-system";
import AddressField from "../../components/AddressField";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import { DIRECTION_ITEMS, WEEKDAY_OPTIONS, place, useSubmit } from "../coach/ShuttleUtils";

/** 셔틀 등록 추가・수정: 요일, 등원/귀가, 시간, 위치(+세부 주소), 기간, 메모 */
function RegistrationForm({ member, reg, onClose, onSaved }) {
  const [v, setV] = useState(() => ({
    weekday: String(reg?.weekday ?? 1),
    direction: reg?.direction ?? "pickup",
    ride_time: reg?.ride_time ?? "",
    // 새 등록은 멤버 주소를 기본 위치로 (19 주소 = 셔틀 픽업・드롭 위치 기본값)
    location: reg?.location ?? member.address ?? "",
    location_detail: reg?.location_detail ?? (reg ? "" : member.address_detail ?? ""),
    start_date: reg?.start_date ?? "",
    end_date: reg?.end_date ?? "",
    memo: reg?.memo ?? "",
  }));
  const [s, run] = useSubmit(onSaved);
  const set = (k) => (val) => setV((o) => ({ ...o, [k]: val ?? "" }));
  const save = () =>
    run(async () => {
      const body = {
        ...v,
        weekday: Number(v.weekday),
        ride_time: v.ride_time || null,
        location: nfc(v.location.trim()),
        location_detail: nfc(v.location_detail.trim()) || null,
        start_date: v.start_date || null,
        end_date: v.end_date || null,
        memo: nfc(v.memo.trim()) || null,
      };
      const path = reg ? `/api/coach/shuttle/registrations/${reg.id}` : `/api/coach/shuttle/members/${member.id}/registrations`;
      return (await api(path, { method: reg ? "PUT" : "POST", body })).data;
    });
  return (
    <Modal
      open
      onClose={(why) => why !== "confirm" && onClose()}
      title={reg ? "셔틀 등록 수정" : "셔틀 등록"}
      description={member.name}
      size="md"
      actions={2}
      dirty
      onConfirm={save}
      confirmProps={{ children: "저장", loading: s.saving }}
    >
      <div className="ds-stack">
        {s.error && <Banner tone="error" title={s.error} />}
        <div className="mbr-form-row">
          <Dropdown label="요일" required options={WEEKDAY_OPTIONS} value={v.weekday} onChange={set("weekday")} error={s.errors.weekday} />
          <TimePicker label="시간" required value={v.ride_time} onChange={set("ride_time")} minuteStep={5} error={s.errors.ride_time} />
        </div>
        <div className="ds-field">
          <span className="ds-field__label">구분</span>
          <Tabs variant="segment" label="구분" items={DIRECTION_ITEMS} value={v.direction} onChange={set("direction")} />
        </div>
        <AddressField
          label={v.direction === "pickup" ? "픽업 위치" : "드롭 위치"}
          address={v.location}
          detail={v.location_detail}
          onAddressChange={set("location")}
          onDetailChange={set("location_detail")}
          error={s.errors.location}
          detailError={s.errors.location_detail}
          required
        />
        <div className="mbr-form-row">
          <DatePicker label="시작일" value={v.start_date} onChange={set("start_date")} error={s.errors.start_date} />
          <DatePicker label="종료일" value={v.end_date} onChange={set("end_date")} min={v.start_date || undefined} error={s.errors.end_date} />
        </div>
        <TextField label="메모" value={v.memo} onValueChange={set("memo")} limit={255} placeholder="예: 정문 앞 하차" />
        <p className="mbr-hint">기간을 비우면 계속 이용합니다. 운행 배정은 셔틀 화면의 운행 관리에서 합니다. 요일・구분을 바꾸면 운행 배정이 풀립니다.</p>
      </div>
    </Modal>
  );
}

/** 멤버 상세 > 정보: 셔틀 등록(요일별 등원・귀가) */
export default function MemberShuttle({ member, onChanged }) {
  const toast = useToast();
  const res = useApiData(`/api/coach/shuttle/members/${member.id}/registrations`);
  const [editing, setEditing] = useState(null); // {} = 새 등록
  const items = res.data?.items ?? [];

  const remove = async (r) => {
    const ok = await Modal.confirm({
      title: "셔틀 등록 삭제",
      description: `${r.weekday_label}요일 ${r.direction_label} ${r.ride_time} — 운행 배정도 함께 풀립니다.`,
      confirmTone: "error",
      confirmProps: { children: "삭제" },
    });
    if (!ok) return;
    try {
      await api(`/api/coach/shuttle/registrations/${r.id}`, { method: "DELETE" });
      toast({ tone: "success", message: "삭제했습니다." });
      res.reload();
      onChanged();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };

  return (
    <div className="ds-stack ds-stack--item">
      {res.error && <Banner tone="error" title={res.error} action={{ label: "다시 시도", onClick: res.reload }} />}
      <List
        variant="card"
        title="셔틀"
        actions={
          <Button variant="secondary" size="sm" icon={LuPlus} onClick={() => setEditing({})}>
            셔틀 등록
          </Button>
        }
        empty={<p className="mbr-hint">{res.data ? "셔틀 등록이 없습니다." : "불러오는 중…"}</p>}
        note={res.data && !res.data.assignable ? "수강 중(체험 포함)인 멤버만 운행에 배정됩니다." : undefined}
      >
        {items.map((r) => (
          <ListItem
            key={r.id}
            title={`${r.weekday_label} · ${r.direction_label} ${r.ride_time}`}
            meta={r.route ? `${r.route.depart_time} 운행${r.route.is_active ? "" : "(사용 안 함)"}` : "운행 미배정"}
            subtitle={[
              place(r.location, r.location_detail),
              r.start_date || r.end_date ? `${r.start_date ?? ""} ~ ${r.end_date ?? ""}` : null,
              r.memo,
            ]
              .filter(Boolean)
              .join(" · ")}
            trailing={
              <Menu
                trigger={<Button variant="ghost" size="sm">관리</Button>}
                items={[
                  { label: "수정", onClick: () => setEditing(r) },
                  { label: "삭제", danger: true, onClick: () => remove(r) },
                ]}
              />
            }
          />
        ))}
      </List>
      {editing && (
        <RegistrationForm
          member={member}
          reg={editing.id ? editing : null}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            toast({ tone: "success", message: "저장했습니다." });
            res.reload();
            onChanged();
          }}
        />
      )}
    </div>
  );
}
