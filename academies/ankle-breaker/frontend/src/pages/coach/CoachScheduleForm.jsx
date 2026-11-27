import { useState } from "react";
import { LuTrash2 } from "react-icons/lu";
import { Banner, Chip, DatePicker, DescriptionList, Dropdown, IconButton, Modal, Switch, TextField, TimePicker, nfc } from "../../design-system";
import { ApiError, api } from "../../utils/api";
import { dayLabel, toDate } from "../schedule/dates";

const NONE = "";
const ALL = "all";
// 1 월 ~ 7 일 (서버 repeat_weekdays)
const WEEKDAYS = [
  [1, "월"],
  [2, "화"],
  [3, "수"],
  [4, "목"],
  [5, "금"],
  [6, "토"],
  [7, "일"],
];
const isoWeekday = (d) => toDate(d).getDay() || 7;

function initial(s, defaultDate) {
  if (!s) {
    return {
      type: "available",
      title: "",
      branch: ALL,
      all_day: false,
      start_date: defaultDate,
      end_date: defaultDate,
      start_time: "14:00",
      end_time: "18:00",
      repeat: false,
      repeat_weekdays: [isoWeekday(defaultDate)],
      repeat_until: NONE,
      memo: "",
    };
  }
  const repeat = s.repeat_weekdays.length > 0;
  return {
    type: s.type,
    title: s.title ?? "",
    branch: s.branch_id ? String(s.branch_id) : ALL,
    all_day: s.all_day,
    start_date: s.start_date,
    end_date: repeat ? s.start_date : s.end_date,
    start_time: s.start_time ?? "14:00",
    end_time: s.end_time ?? "18:00",
    repeat,
    repeat_weekdays: repeat ? s.repeat_weekdays : [isoWeekday(s.start_date)],
    repeat_until: repeat ? (s.end_date ?? NONE) : NONE,
    memo: s.memo ?? "",
  };
}

/** 개인 일정 등록・수정 (23). 유형・날짜(기간)・시각(하루 종일)・매주 반복(요일 + 종료일)・지점・메모 */
export function PersonalFormModal({ schedule, coachId, defaultDate, types, branches, onClose, onSaved, onDelete }) {
  const isNew = !schedule;
  const [v, setV] = useState(() => initial(schedule, defaultDate));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (key) => (value) => {
    setV((s) => ({ ...s, [key]: value }));
    setErrors((s) => ({ ...s, [key]: undefined }));
  };
  const toggleDay = (n) =>
    setV((s) => ({
      ...s,
      repeat_weekdays: s.repeat_weekdays.includes(n) ? s.repeat_weekdays.filter((x) => x !== n) : [...s.repeat_weekdays, n].sort(),
    }));
  const setStart = (d) => {
    setV((s) => ({
      ...s,
      start_date: d,
      end_date: d && s.end_date && s.end_date < d ? d : s.end_date,
    }));
    setErrors((s) => ({ ...s, start_date: undefined }));
  };

  const validate = () => {
    const next = {};
    if (!v.start_date) next.start_date = "날짜를 선택하세요.";
    if (!v.repeat && v.end_date && v.start_date && v.end_date < v.start_date) next.end_date = "종료일은 시작일보다 같거나 늦어야 합니다.";
    if (v.repeat && !v.repeat_weekdays.length) next.repeat_weekdays = "반복 요일을 선택하세요.";
    if (v.repeat && v.repeat_until && v.repeat_until < v.start_date) next.repeat_until = "반복 종료일은 시작일보다 같거나 늦어야 합니다.";
    if (!v.all_day) {
      if (!v.start_time) next.start_time = "시작 시각을 선택하세요.";
      if (!v.end_time) next.end_time = "종료 시각을 선택하세요.";
      else if (v.start_time && v.end_time <= v.start_time) next.end_time = "종료 시각은 시작 시각보다 늦어야 합니다.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const save = async () => {
    if (!validate()) {
      setFormError("입력값을 확인하세요.");
      return;
    }
    setSaving(true);
    setFormError(null);
    const body = {
      coach_id: coachId,
      type: v.type,
      title: nfc(v.title.trim()),
      memo: nfc(v.memo.trim()),
      branch_id: v.branch === ALL ? null : Number(v.branch),
      all_day: v.all_day,
      start_date: v.start_date,
      end_date: v.repeat ? v.repeat_until || null : v.end_date || v.start_date,
      start_time: v.all_day ? null : v.start_time,
      end_time: v.all_day ? null : v.end_time,
      repeat_weekdays: v.repeat ? v.repeat_weekdays : [],
    };
    try {
      const { data } = isNew
        ? await api("/api/coach/schedule/personal", { method: "POST", body })
        : await api(`/api/coach/schedule/personal/${schedule.id}`, { method: "PUT", body });
      onSaved(data, isNew);
    } catch (err) {
      if (err instanceof ApiError && err.fields) {
        const f = { ...err.fields };
        if (v.repeat && f.end_date) f.repeat_until = f.end_date;
        setErrors(f);
      }
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const typeHint = {
    available: "개인 레슨을 잡을 때 참고합니다. 이미 잡힌 수업・레슨은 빼고 보여줍니다.",
    unavailable: "이 시간에는 개인 레슨을 등록할 수 없고, 학원일정에 코치 휴무로 보입니다.",
    etc: "메모성 일정입니다. 레슨 등록에 영향이 없습니다.",
  }[v.type];

  return (
    <Modal
      open
      onClose={(why) => why !== "confirm" && onClose()}
      title={isNew ? "개인 일정 등록" : "개인 일정 수정"}
      size="md"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: isNew ? "등록" : "저장", loading: saving }}
      trail={!isNew && <IconButton icon={LuTrash2} size="sm" label="삭제" onClick={() => onDelete(schedule)} />}
    >
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}
        <div className="sch-form-row">
          <Dropdown label="유형" hint={typeHint} options={types} value={v.type} onChange={set("type")} error={errors.type} required />
          <TextField label="제목" placeholder="예: 병원 진료" value={v.title} onValueChange={set("title")} error={errors.title} limit={100} />
        </div>
        <Dropdown
          label="지점"
          options={[{ value: ALL, label: "전 지점" }, ...branches.map((b) => ({ value: String(b.id), label: b.name }))]}
          value={v.branch}
          onChange={(x) => set("branch")(x ?? ALL)}
          error={errors.branch_id}
        />
        <Switch label="하루 종일" checked={v.all_day} onChange={set("all_day")} />
        {!v.all_day && (
          <div className="sch-form-row">
            <TimePicker label="시작 시각" value={v.start_time} onChange={set("start_time")} minuteStep={10} error={errors.start_time} required />
            <TimePicker label="종료 시각" value={v.end_time} onChange={set("end_time")} minuteStep={10} error={errors.end_time} required />
          </div>
        )}
        <Switch label="매주 반복" description="고른 요일마다 반복합니다." checked={v.repeat} onChange={set("repeat")} />
        <div className="sch-form-row">
          <DatePicker label={v.repeat ? "반복 시작일" : "시작일"} value={v.start_date} onChange={setStart} error={errors.start_date} required />
          {v.repeat ? (
            <DatePicker
              label="반복 종료일"
              placeholder="종료일 없음"
              value={v.repeat_until}
              onChange={(x) => set("repeat_until")(x ?? NONE)}
              min={v.start_date || undefined}
              error={errors.repeat_until}
            />
          ) : (
            <DatePicker label="종료일" value={v.end_date} onChange={set("end_date")} min={v.start_date || undefined} error={errors.end_date} />
          )}
        </div>
        {v.repeat && (
          <div className="ds-stack ds-stack--item">
            <div className="ds-row ds-row--wrap" role="group" aria-label="반복 요일">
              {WEEKDAYS.map(([n, label]) => (
                <Chip key={n} size="md" selected={v.repeat_weekdays.includes(n)} check onClick={() => toggleDay(n)}>
                  {label}
                </Chip>
              ))}
            </div>
            {errors.repeat_weekdays && <p className="csc-error">{errors.repeat_weekdays}</p>}
          </div>
        )}
        <TextField label="메모" multiline value={v.memo} onValueChange={set("memo")} error={errors.memo} limit={500} />
      </div>
    </Modal>
  );
}

/** 고칠 수 없는 개인 일정(다른 코치) 보기 */
export function PersonalViewModal({ item, onClose }) {
  return (
    <Modal open onClose={onClose} title={item.title} size="sm" actions={1} onConfirm={onClose} confirmProps={{ children: "닫기" }}>
      <DescriptionList
        items={[
          { label: "날짜", value: item.start_date === item.end_date ? dayLabel(item.start_date, true) : `${dayLabel(item.start_date)} ~ ${dayLabel(item.end_date)}` },
          ...item.details,
        ]}
      />
    </Modal>
  );
}
