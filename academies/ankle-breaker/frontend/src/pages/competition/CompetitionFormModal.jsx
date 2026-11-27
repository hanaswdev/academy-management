import { useState } from "react";
import { Banner, DatePicker, Dropdown, Modal, TextField, nfc, useHolidays } from "../../design-system";
import FileAttach from "../../components/FileAttach";
import { STATUS_OPTIONS, TYPE_OPTIONS } from "../../constants/competition";
import { useAuth } from "../../hooks/useAuth";
import { ApiError, api } from "../../utils/api";
import { attachValue, resolveAttach } from "../../utils/files";

const num = (v) => Number(String(v ?? "").replace(/,/g, "")) || 0;

/** 대회・시합 등록・수정 (12 기본 정보). 담당 지점의 수입・일정・셔틀로 잇는다. */
export default function CompetitionFormModal({ competition, options, onClose, onSaved, footerAction }) {
  const isNew = !competition;
  const { session } = useAuth();
  const { holidays, onViewChange } = useHolidays("/api/holidays");
  const c = competition;
  const [values, setValues] = useState({
    branch_id: String(c?.branch_id ?? session.currentBranchId ?? ""),
    type: c?.type ?? "tournament",
    name: c?.name ?? "",
    start_date: c?.start_date ?? "",
    end_date: c?.end_date ?? "",
    venue: c?.venue ?? "",
    opponent: c?.opponent ?? "",
    staff_ids: (c?.staff_ids ?? []).map(String),
    fee: c ? String(c.fee || "") : "",
    companion_fee: c ? String(c.companion_fee || "") : "",
    bank_account: c?.bank_account ?? "",
    rules: c?.rules ?? "",
    live_url: c?.live_url ?? "",
    supplies: c?.supplies ?? "",
    notice: c?.notice ?? "",
    result_rank: c?.result_rank ?? "",
    status: c?.status ?? "preparing",
  });
  const [bracket, setBracket] = useState(attachValue(c?.bracket));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (key) => (v) => {
    setValues((s) => ({ ...s, [key]: v }));
    setErrors((s) => ({ ...s, [key]: undefined }));
  };
  const date = { holidays, onViewChange };

  const save = async () => {
    const next = {};
    if (!values.name.trim()) next.name = "대회(시합)명을 입력하세요.";
    if (!values.start_date) next.start_date = "시작일을 선택하세요.";
    if (!values.end_date) next.end_date = "종료일을 선택하세요.";
    else if (values.start_date && values.end_date < values.start_date) next.end_date = "종료일은 시작일과 같거나 뒤여야 합니다.";
    if (values.live_url.trim() && !/^https?:\/\//.test(values.live_url.trim())) next.live_url = "http:// 또는 https://로 시작하는 주소를 입력하세요.";
    setErrors(next);
    if (Object.keys(next).length) {
      setFormError("입력값을 확인하세요. 표시된 항목을 고쳐 주세요.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const body = {
        ...values,
        branch_id: Number(values.branch_id),
        staff_ids: values.staff_ids.map(Number),
        fee: num(values.fee),
        companion_fee: num(values.companion_fee),
        ...Object.fromEntries(["name", "venue", "opponent", "bank_account", "rules", "supplies", "notice", "result_rank"].map((k) => [k, nfc(values[k].trim())])),
        live_url: values.live_url.trim(),
        bracket_file_id: await resolveAttach("competition_bracket", bracket),
      };
      const { data } = isNew ? await api("/api/competition/competitions", { method: "POST", body }) : await api(`/api/competition/competitions/${c.id}`, { method: "PUT", body });
      onSaved(data, isNew);
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={(why) => why !== "confirm" && onClose()} title={isNew ? "대회・시합 등록" : "기본 정보 수정"} size="lg" actions={2} onConfirm={save} confirmProps={{ children: isNew ? "등록" : "저장", loading: saving }} note={!isNew && footerAction}>
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}
        <div className="comp-form-row comp-form-row--3">
          <Dropdown label="유형" options={TYPE_OPTIONS} value={values.type} onChange={set("type")} />
          <TextField label="대회(시합)명" value={values.name} onValueChange={set("name")} error={errors.name} limit={100} required />
          <Dropdown
            label="담당 지점"
            hint="참가비 수입・학원일정・셔틀 정원을 이 지점으로"
            options={(options?.branches ?? []).map((b) => ({ value: String(b.id), label: b.name }))}
            value={values.branch_id}
            onChange={set("branch_id")}
            error={errors.branch_id}
          />
        </div>
        <div className="comp-form-row comp-form-row--3">
          <DatePicker label="시작일" value={values.start_date} onChange={(v) => setValues((s) => ({ ...s, start_date: v ?? "", end_date: s.end_date && s.end_date >= (v ?? "") ? s.end_date : (v ?? "") }))} error={errors.start_date} required {...date} />
          <DatePicker label="종료일" value={values.end_date} min={values.start_date || undefined} onChange={(v) => set("end_date")(v ?? "")} error={errors.end_date} required {...date} />
          <TextField label="장소" value={values.venue} onValueChange={set("venue")} error={errors.venue} limit={200} />
        </div>
        <div className="comp-form-row">
          <Dropdown
            label="인솔자"
            multiple
            searchable
            placeholder="선택"
            options={(options?.staff ?? []).map((s) => ({ value: String(s.id), label: s.name }))}
            value={values.staff_ids}
            onChange={set("staff_ids")}
            error={errors.staff_ids}
          />
          {values.type === "match" ? (
            <TextField label="상대팀" value={values.opponent} onValueChange={set("opponent")} error={errors.opponent} limit={100} />
          ) : (
            <p className="comp-hint comp-align">대회는 상대팀을 경기(일정)마다 입력합니다.</p>
          )}
        </div>
        <div className="comp-form-row comp-form-row--3">
          <TextField label="참가비" inputMode="numeric" suffix="원" value={values.fee} onValueChange={set("fee")} error={errors.fee} />
          <TextField label="동반자 참가비" inputMode="numeric" suffix="원" value={values.companion_fee} onValueChange={set("companion_fee")} error={errors.companion_fee} />
          <TextField label="입금 계좌" placeholder="은행 계좌 예금주" hint="참가비 안내 메시지 #{입금계좌}" value={values.bank_account} onValueChange={set("bank_account")} error={errors.bank_account} limit={200} />
        </div>
        <TextField label="경기규칙" multiline placeholder="예: 7분 4Q (데드타임 4Q 1분) / 작전타임 전반 1, 후반 1, 연장 1" value={values.rules} onValueChange={set("rules")} error={errors.rules} limit={2000} />
        <div className="comp-form-row">
          <TextField label="라이브중계 URL" placeholder="https://" value={values.live_url} onValueChange={set("live_url")} error={errors.live_url} limit={500} />
          <FileAttach label="대진표" value={bracket} onChange={setBracket} error={errors.bracket_file_id} />
        </div>
        <TextField label="선수 준비물" placeholder="예: 물통, 가벼운 간식, 농구화, 유니폼" value={values.supplies} onValueChange={set("supplies")} error={errors.supplies} limit={1000} />
        <TextField label="공지사항" multiline rows={5} value={values.notice} onValueChange={set("notice")} error={errors.notice} limit={5000} />
        {!isNew && (
          <div className="comp-form-row">
            <TextField label="결과(순위)" placeholder="예: 우승 / 준우승 / 예선 탈락" value={values.result_rank} onValueChange={set("result_rank")} error={errors.result_rank} limit={50} />
            <Dropdown label="상태" hint="준비중・진행중・종료는 날짜로 바뀝니다" options={STATUS_OPTIONS} value={values.status} onChange={set("status")} />
          </div>
        )}
      </div>
    </Modal>
  );
}
