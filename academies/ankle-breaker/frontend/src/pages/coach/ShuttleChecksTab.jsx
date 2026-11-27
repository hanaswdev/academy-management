import { useState } from "react";
import { LuCheck, LuTriangleAlert, LuUndo2 } from "react-icons/lu";
import { Banner, Button, DatePicker, Dropdown, EmptyState, List, ListItem, Modal, SkeletonPreset, Status, TextField, nfc, useToast } from "../../design-system";
import FileAttach, { FileLink } from "../../components/FileAttach";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import { attachValue, resolveAttach } from "../../utils/files";
import { ShuttlePanel } from "./ShuttleParts";
import { FREQ_LABELS, hm, num, toInt, useSubmit } from "./ShuttleUtils";

const PHOTO_ACCEPT = ".jpg,.jpeg,.png,.webp";
const PHOTO_HINT = "jpg · png · webp, 10MB 이하";

/** 이상 있음: 메모(필수)・사진・주행거리 */
function IssueForm({ vehicle, item, date, onClose, onSaved }) {
  const [note, setNote] = useState("");
  const [mileage, setMileage] = useState("");
  const [photo, setPhoto] = useState(attachValue(null));
  const [s, run] = useSubmit(onSaved);
  const save = () =>
    run(async () => {
      const photo_file_id = await resolveAttach("vehicle_check_photo", photo);
      return (
        await api("/api/coach/shuttle/checks", {
          method: "POST",
          body: { vehicle_id: vehicle.id, item_id: item.item_id, check_date: date, result: "issue", note: nfc(note.trim()), mileage: toInt(mileage), photo_file_id },
        })
      ).data;
    });
  return (
    <ShuttlePanel title="이상 있음" description={`${vehicle.label} · ${item.name}`} confirm="저장" onConfirm={save} busy={s.saving} onClose={onClose} dirty={Boolean(note)}>
      {s.error && <Banner tone="error" title={s.error} />}
      <TextField label="이상 내용" multiline value={note} onValueChange={setNote} limit={500} error={s.errors.note} required />
      <FileAttach label="사진" value={photo} onChange={setPhoto} accept={PHOTO_ACCEPT} hint={PHOTO_HINT} error={s.errors.file_id} />
      <TextField label="현재 주행거리" inputMode="numeric" suffix="km" value={mileage} onValueChange={setMileage} error={s.errors.mileage} hint={`차량 주행거리 ${num(vehicle.current_mileage)}km`} />
      <p className="shu-hint">이상 있음은 운영현황 알림으로 남고, 해결하면 알림이 사라집니다.</p>
    </ShuttlePanel>
  );
}

const checkText = (c) =>
  [c.result === "issue" ? `이상: ${c.note}` : "정상", c.checked_by_name, c.check_date && hm(c.checked_at), c.mileage != null && `${num(c.mileage)}km`, c.resolved_at && "해결됨"]
    .filter(Boolean)
    .join(" · ");

/** 차량 점검 탭: 매일・매주・매월 항목을 기간마다 한 번 체크, 연・다년 항목은 정비 필요만 */
export default function ShuttleChecksTab({ options, onChanged }) {
  const toast = useToast();
  const vehicles = options.vehicles;
  const [vid, setVid] = useState(String(vehicles[0]?.id ?? ""));
  const [date, setDate] = useState(options.today);
  const [mileage, setMileage] = useState("");
  const [issue, setIssue] = useState(null);
  const [busy, setBusy] = useState(null);
  const res = useApiData(vid ? `/api/coach/shuttle/vehicles/${vid}/checks?date=${date}` : null);
  const d = res.data;

  const reload = () => {
    res.reload();
    onChanged();
  };
  const markOk = async (item) => {
    setBusy(item.item_id);
    try {
      await api("/api/coach/shuttle/checks", { method: "POST", body: { vehicle_id: Number(vid), item_id: item.item_id, check_date: date, result: "ok", mileage: toInt(mileage) } });
      reload();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
    setBusy(null);
  };
  const undo = async (check) => {
    const ok = await Modal.confirm({ title: "체크 취소", description: "이 기간의 체크 기록을 지웁니다.", confirmTone: "error", confirmProps: { children: "취소 처리" } });
    if (!ok) return;
    try {
      await api(`/api/coach/shuttle/checks/${check.id}`, { method: "DELETE" });
      reload();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  const resolve = async (check) => {
    try {
      await api(`/api/coach/shuttle/checks/${check.id}/resolve`, { method: "POST" });
      toast({ tone: "success", message: "해결로 표시했습니다." });
      reload();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };

  if (!vehicles.length) return <EmptyState size="sm" title="등록된 차량이 없습니다." description="차량 관리에서 차량을 먼저 등록합니다." />;
  return (
    <div className="ds-stack ds-stack--card">
      <div className="mbr-form-row">
        <Dropdown label="차량" options={vehicles.map((x) => ({ value: String(x.id), label: x.label }))} value={vid} onChange={setVid} />
        <DatePicker label="점검일" value={date} onChange={(x) => x && setDate(x)} max={options.today} />
      </div>
      <TextField
        label="현재 주행거리"
        inputMode="numeric"
        suffix="km"
        value={mileage}
        onValueChange={setMileage}
        hint={d ? `차량 주행거리 ${num(d.vehicle.current_mileage)}km · 입력하면 정상 체크와 함께 갱신합니다.` : undefined}
      />
      {res.error && <Banner tone="error" title={res.error} action={{ label: "다시 시도", onClick: res.reload }} />}
      {!d && !res.error && <SkeletonPreset preset="list" rows={5} />}
      {d && (
        <>
          {d.open_issues.length > 0 && (
            <List variant="card" title={`이상 있음 · ${d.open_issues.length}건`}>
              {d.open_issues.map((c) => (
                <ListItem
                  key={c.id}
                  icon={LuTriangleAlert}
                  title={c.item_name}
                  meta={c.check_date}
                  subtitle={[c.note, c.checked_by_name].filter(Boolean).join(" · ")}
                  trailing={
                    <Button variant="outline" size="sm" onClick={() => resolve(c)}>
                      해결
                    </Button>
                  }
                >
                  {c.photo && <FileLink file={c.photo} />}
                </ListItem>
              ))}
            </List>
          )}
          {d.due.length > 0 && (
            <List variant="card" title="정비 필요" note="정비를 마치면 정비 일정 탭에서 「완료」로 정비 이력을 남깁니다.">
              {d.due.map((x) => (
                <ListItem key={x.id} title={x.name} subtitle={`${x.reason} · 마지막 정비 ${x.last_date}${x.last_mileage != null ? ` (${num(x.last_mileage)}km)` : ""}`} trailing={<Status tone="warning">정비 필요</Status>} />
              ))}
            </List>
          )}
          {d.groups.map((g) => (
            <List key={g.frequency} variant="card" title={`${FREQ_LABELS[g.frequency]} · ${g.period_text}`} actions={<span className="shu-hint">{`${g.done}/${g.total}`}</span>}>
              {g.items.length === 0 && <ListItem title={<span className="shu-hint">항목 없음</span>} />}
              {g.items.map((it) => {
                const c = it.check;
                return (
                  <ListItem
                    key={it.item_id}
                    title={it.name}
                    subtitle={c ? checkText(c) : it.note || "미체크"}
                    trailing={c ? <Status tone={c.result === "issue" ? (c.resolved_at ? "gray" : "error") : "success"}>{c.result === "issue" ? "이상 있음" : "완료"}</Status> : undefined}
                  >
                    <span className="shu-actions">
                      {c ? (
                        <Button variant="ghost" icon={LuUndo2} onClick={() => undo(c)}>
                          체크 취소
                        </Button>
                      ) : (
                        <>
                          <Button variant="secondary" icon={LuCheck} loading={busy === it.item_id} onClick={() => markOk(it)}>
                            정상
                          </Button>
                          <Button variant="outline" icon={LuTriangleAlert} onClick={() => setIssue(it)}>
                            이상 있음
                          </Button>
                        </>
                      )}
                      {c?.photo && <FileLink file={c.photo} />}
                    </span>
                  </ListItem>
                );
              })}
            </List>
          ))}
          {d.unknown_count > 0 && <p className="shu-hint">정비 이력이 없는 연・다년 정비 항목 {d.unknown_count}개는 정비 필요 여부를 계산하지 않습니다.</p>}
        </>
      )}
      {issue && d && (
        <IssueForm
          vehicle={d.vehicle}
          item={issue}
          date={date}
          onClose={() => setIssue(null)}
          onSaved={() => {
            setIssue(null);
            toast({ tone: "success", message: "이상 있음을 기록했습니다." });
            reload();
          }}
        />
      )}
    </div>
  );
}
