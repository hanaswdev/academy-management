import { useState } from "react";
import { LuPlus } from "react-icons/lu";
import { Banner, Button, Dropdown, List, ListItem, Menu, Modal, RadioGroup, TextField, nfc, useToast } from "../../design-system";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import { place, useSubmit } from "../coach/ShuttleUtils";

const USES = [
  { value: "both", label: "픽업 + 드랍", description: "수업 전 데려오고, 수업 뒤 데려다줌" },
  { value: "pickup", label: "픽업만", description: "수업 전 학원으로 데려옴(등원)" },
  { value: "dropoff", label: "드랍만", description: "수업 뒤 데려다줌(하원)" },
];
const useOf = (reg) => (!reg ? "both" : reg.pickup && reg.dropoff ? "both" : reg.dropoff ? "dropoff" : "pickup");
/** 목록 한 줄: 픽업 ○○ · 드랍 ○○ */
const placesText = (r) =>
  [r.pickup && `픽업 ${place(r.location, r.location_detail)}`, r.dropoff && `드랍 ${r.dropoff_location}`].filter(Boolean).join(" · ");

/** 셔틀 등록 추가・수정: 수강 중인 그룹 수업 + 이용(픽업・드랍) + 장소 명칭 + 메모. 요일・시간・기간은 수강 회차에서 온다 */
function RegistrationForm({ member, reg, classes, onClose, onSaved }) {
  const free = classes.filter((c) => !c.registered || c.value === reg?.group_class_id);
  const [v, setV] = useState(() => ({
    group_class_id: String(reg?.group_class_id ?? (free.length === 1 ? free[0].value : "")),
    use: useOf(reg),
    // 장소는 주소 검색 없이 명칭만(예: 나곡초 정문). 예전 등록의 세부 주소는 명칭 뒤에 붙인다
    location: reg ? place(reg.location, reg.location_detail) : "",
    dropoff_location: reg?.dropoff_location ?? "",
    memo: reg?.memo ?? "",
  }));
  const [s, run] = useSubmit(onSaved);
  const set = (k) => (val) => setV((o) => ({ ...o, [k]: val ?? "" }));
  const pickup = v.use !== "dropoff";
  const dropoff = v.use !== "pickup";
  // 드랍을 켤 때 드랍 장소가 비어 있으면 픽업 장소를 그대로 채운다
  const setUse = (use) => setV((o) => ({ ...o, use, dropoff_location: use !== "pickup" && !o.dropoff_location ? o.location : o.dropoff_location }));
  const options = free.map((c) => ({ value: String(c.value), label: c.label, description: c.times }));
  if (reg && !options.some((o) => o.value === String(reg.group_class_id))) {
    options.unshift({ value: String(reg.group_class_id), label: reg.class_name, description: "수강 종료" });
  }
  const save = () =>
    run(async () => {
      const body = {
        group_class_id: v.group_class_id ? Number(v.group_class_id) : null,
        pickup,
        dropoff,
        location: pickup ? nfc(v.location.trim()) : null,
        dropoff_location: dropoff ? nfc(v.dropoff_location.trim()) : null,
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
        <Dropdown
          label="수업"
          required
          placeholder="수업 선택"
          options={options}
          value={v.group_class_id}
          onChange={set("group_class_id")}
          error={s.errors.group_class_id}
        />
        <RadioGroup label="이용" options={USES} value={v.use} onChange={setUse} />
        {pickup && (
          <TextField
            label="픽업 장소"
            required
            value={v.location}
            onValueChange={set("location")}
            limit={255}
            placeholder="예: 나곡초 정문"
            error={s.errors.location}
          />
        )}
        {dropoff && (
          <TextField
            label="드랍 장소"
            required
            value={v.dropoff_location}
            onValueChange={set("dropoff_location")}
            limit={255}
            placeholder="예: 효성해링톤 후문"
            error={s.errors.dropoff_location}
          />
        )}
        <TextField label="메모" value={v.memo} onValueChange={set("memo")} limit={255} placeholder="예: 동생과 함께 탑승" />
        <p className="mbr-hint">요일・시간・기간은 수강 회차를 따릅니다. 보강・이월・휴강도 자동으로 반영되고, 수업 담당 코치가 수업 전에 데려오고 수업 뒤에 데려다줍니다.</p>
      </div>
    </Modal>
  );
}

/** 멤버 상세 > 수강: 셔틀 등록(수업별 등원 픽업・하원 드랍) */
export default function MemberShuttle({ member, onChanged }) {
  const toast = useToast();
  const res = useApiData(`/api/coach/shuttle/members/${member.id}/registrations`);
  const [editing, setEditing] = useState(null); // {} = 새 등록
  const items = res.data?.items ?? [];
  const classes = res.data?.classes ?? [];
  const canAdd = classes.some((c) => !c.registered);

  const remove = async (r) => {
    const ok = await Modal.confirm({
      title: "셔틀 등록 삭제",
      description: `${r.class_name} 셔틀 — 지난 운행 기록은 남습니다.`,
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
          <Button variant="secondary" size="sm" icon={LuPlus} disabled={!canAdd} onClick={() => setEditing({})}>
            셔틀 등록
          </Button>
        }
        empty={<p className="mbr-hint">{res.data ? "셔틀 등록이 없습니다." : "불러오는 중…"}</p>}
        note={res.data && !classes.length ? "수강 중인 그룹 수업이 있어야 셔틀을 등록할 수 있습니다." : undefined}
      >
        {items.map((r) => (
          <ListItem
            key={r.id}
            title={r.class_name}
            meta={r.times ?? "수강 종료"}
            subtitle={[
              placesText(r),
              r.next_date ? `다음 ${r.next_date} · ${r.session_count}회 남음` : "남은 수업 없음",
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
          classes={classes}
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
