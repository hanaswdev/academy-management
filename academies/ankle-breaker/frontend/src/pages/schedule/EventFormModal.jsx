import { useState } from "react";
import { Banner, DatePicker, Dropdown, Modal, Switch, TextField, TimePicker, nfc, useHolidays } from "../../design-system";
import { AUDIENCE_OPTIONS, EVENT_TYPE_OPTIONS, REPEAT_OPTIONS } from "../../constants/schedule";
import { ApiError, api } from "../../utils/api";
import { addDays, toDate } from "./dates";

const NONE = "";
const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / 86400000);

/** 수정할 때 처음 값. this・following은 고른 회차의 날짜로 바꿔 보여준다 */
function initialValues(event, scope, occurrence, defaultDate) {
  if (!event) {
    return {
      type: "event",
      title: "",
      all_day: true,
      start_date: defaultDate,
      end_date: defaultDate,
      start_time: "10:00",
      end_time: "11:00",
      repeat_rule: "none",
      repeat_until: NONE,
      audience: "all",
      audience_staff_ids: [],
      vehicle_id: NONE,
      maintenance_item_ids: [],
      shop_id: NONE,
      content: "",
    };
  }
  const shift = scope !== "all" && occurrence ? daysBetween(event.start_date, occurrence) : 0;
  return {
    type: event.type,
    title: event.title,
    all_day: event.all_day,
    start_date: addDays(event.start_date, shift),
    end_date: addDays(event.end_date, shift),
    start_time: event.start_time ?? "10:00",
    end_time: event.end_time ?? "11:00",
    repeat_rule: scope === "this" ? "none" : event.repeat_rule,
    repeat_until: scope === "this" ? NONE : (event.repeat_until ?? NONE),
    audience: event.audience,
    audience_staff_ids: event.audience_staff_ids.map(String),
    vehicle_id: event.vehicle_id ? String(event.vehicle_id) : NONE,
    maintenance_item_ids: event.maintenance_item_ids.map(String),
    shop_id: event.shop_id ? String(event.shop_id) : NONE,
    content: event.content ?? "",
  };
}

/**
 * 학원 일정 등록・수정 (29_SCHEDULE.md). 반복 일정 수정은 scope(this/following/all)와 회차 날짜(occurrence)를 함께 보낸다.
 */
export default function EventFormModal({ event, scope = "all", occurrence, defaultDate, options, onClose, onSaved }) {
  const isNew = !event;
  const { holidays, onViewChange } = useHolidays("/api/holidays");
  const [values, setValues] = useState(() => initialValues(event, scope, occurrence, defaultDate));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (key) => (v) => {
    setValues((s) => ({ ...s, [key]: v }));
    setErrors((s) => ({ ...s, [key]: undefined }));
  };
  // 시작일을 바꾸면 기간 길이를 그대로 두고 종료일도 옮긴다
  const setStart = (v) => {
    if (!v) return set("start_date")(v);
    setValues((s) => ({ ...s, start_date: v, end_date: addDays(v, Math.max(0, daysBetween(s.start_date, s.end_date))) }));
    setErrors((s) => ({ ...s, start_date: undefined, end_date: undefined }));
  };

  const maint = values.type === "vehicle_maintenance";
  const repeating = values.repeat_rule !== "none";
  const staffOptions = (options?.staff ?? []).map((s) => ({ value: String(s.id), label: s.name }));
  const vehicleOptions = (options?.vehicles ?? []).map((v) => ({ value: String(v.id), label: `${v.model} ${v.plate_no}` }));
  const itemOptions = (options?.maintenance_items ?? []).map((i) => ({ value: String(i.id), label: i.name }));
  const shopOptions = (options?.shops ?? []).map((s) => ({ value: String(s.id), label: s.name }));

  const validate = () => {
    const next = {};
    if (!values.title.trim()) next.title = "제목을 입력하세요.";
    if (!values.start_date) next.start_date = "시작일을 선택하세요.";
    if (!values.end_date) next.end_date = "종료일을 선택하세요.";
    else if (values.start_date && values.end_date < values.start_date) next.end_date = "종료일은 시작일과 같거나 뒤여야 합니다.";
    if (!values.all_day) {
      if (!values.start_time) next.start_time = "시작 시각을 선택하세요.";
      if (!values.end_time) next.end_time = "종료 시각을 선택하세요.";
      else if (values.start_date === values.end_date && values.end_time <= values.start_time)
        next.end_time = "종료 시각은 시작 시각보다 뒤여야 합니다.";
    }
    if (repeating && values.repeat_until && values.repeat_until < values.start_date)
      next.repeat_until = "반복 종료일은 시작일과 같거나 뒤여야 합니다.";
    if (values.audience === "staff" && values.audience_staff_ids.length === 0) next.audience_staff_ids = "대상 스태프를 선택하세요.";
    if (maint && !values.vehicle_id) next.vehicle_id = "차량을 선택하세요.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const save = async () => {
    if (!validate()) {
      setFormError("입력값을 확인하세요. 표시된 항목을 고쳐 주세요.");
      return;
    }
    setSaving(true);
    setFormError(null);
    const body = {
      ...values,
      title: nfc(values.title.trim()),
      content: nfc(values.content.trim()),
      start_time: values.all_day ? null : values.start_time,
      end_time: values.all_day ? null : values.end_time,
      repeat_until: repeating ? values.repeat_until || null : null,
      audience_staff_ids: values.audience_staff_ids.map(Number),
      vehicle_id: maint && values.vehicle_id ? Number(values.vehicle_id) : null,
      maintenance_item_ids: maint ? values.maintenance_item_ids.map(Number) : [],
      shop_id: maint && values.shop_id ? Number(values.shop_id) : null,
    };
    try {
      const query = event && event.repeat_rule !== "none" ? `?scope=${scope}&date=${occurrence ?? event.start_date}` : "";
      const { data } = isNew
        ? await api("/api/schedule-events", { method: "POST", body })
        : await api(`/api/schedule-events/${event.id}${query}`, { method: "PUT", body });
      onSaved(data, isNew);
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const title = isNew ? "일정 등록" : scope === "this" ? "일정 수정 (이 일정만)" : scope === "following" ? "일정 수정 (이후 일정)" : "일정 수정";
  const dateProps = { holidays, onViewChange };

  return (
    <Modal
      open
      onClose={(why) => why !== "confirm" && onClose()}
      title={title}
      size="md"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: isNew ? "등록" : "저장", loading: saving }}
    >
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}
        <div className="sch-form-row">
          <Dropdown label="유형" options={EVENT_TYPE_OPTIONS} value={values.type} onChange={set("type")} error={errors.type} required />
          <TextField label="제목" value={values.title} onValueChange={set("title")} error={errors.title} limit={100} required />
        </div>
        <Switch label="하루 종일" checked={values.all_day} onChange={set("all_day")} />
        <div className="sch-form-row">
          <DatePicker label="시작일" value={values.start_date} onChange={setStart} error={errors.start_date} required {...dateProps} />
          {!values.all_day && (
            <TimePicker label="시작 시각" value={values.start_time} onChange={set("start_time")} minuteStep={5} error={errors.start_time} required />
          )}
        </div>
        <div className="sch-form-row">
          <DatePicker
            label="종료일"
            value={values.end_date}
            onChange={set("end_date")}
            min={values.start_date || undefined}
            error={errors.end_date}
            required
            {...dateProps}
          />
          {!values.all_day && (
            <TimePicker label="종료 시각" value={values.end_time} onChange={set("end_time")} minuteStep={5} error={errors.end_time} required />
          )}
        </div>
        {scope !== "this" && (
          <div className="sch-form-row">
            <Dropdown
              label="반복"
              hint={repeating ? (values.repeat_rule === "weekly" ? "시작일의 요일마다" : "시작일의 날짜마다 (그 날이 없는 달은 건너뜀)") : undefined}
              options={REPEAT_OPTIONS}
              value={values.repeat_rule}
              onChange={set("repeat_rule")}
              error={errors.repeat_rule}
            />
            {repeating && (
              <DatePicker
                label="반복 종료일"
                placeholder="종료일 없음"
                value={values.repeat_until}
                onChange={(v) => set("repeat_until")(v ?? NONE)}
                min={values.start_date || undefined}
                error={errors.repeat_until}
                {...dateProps}
              />
            )}
          </div>
        )}
        <div className="sch-form-row">
          <Dropdown label="대상" options={AUDIENCE_OPTIONS} value={values.audience} onChange={set("audience")} error={errors.audience} />
          {values.audience === "staff" && (
            <Dropdown
              label="대상 스태프"
              multiple
              searchable
              placeholder="선택"
              options={staffOptions}
              value={values.audience_staff_ids}
              onChange={set("audience_staff_ids")}
              error={errors.audience_staff_ids}
              required
            />
          )}
        </div>
        {maint && (
          <>
            <div className="sch-form-row">
              <Dropdown
                label="차량"
                placeholder={vehicleOptions.length ? "선택" : "등록된 차량 없음"}
                options={vehicleOptions}
                value={values.vehicle_id}
                onChange={(v) => set("vehicle_id")(v ?? NONE)}
                error={errors.vehicle_id}
                required
              />
              <Dropdown
                label="정비업체"
                placeholder={shopOptions.length ? "선택" : "등록된 업체 없음"}
                clearable
                options={shopOptions}
                value={values.shop_id}
                onChange={(v) => set("shop_id")(v ?? NONE)}
                error={errors.shop_id}
              />
            </div>
            <Dropdown
              label="정비 항목"
              multiple
              searchable
              placeholder="선택"
              options={itemOptions}
              value={values.maintenance_item_ids}
              onChange={set("maintenance_item_ids")}
              error={errors.maintenance_item_ids}
            />
          </>
        )}
        <TextField label="내용" multiline value={values.content} onValueChange={set("content")} error={errors.content} limit={2000} />
      </div>
    </Modal>
  );
}
