import { useState } from "react";
import { LuCamera, LuTriangleAlert, LuUndo2 } from "react-icons/lu";
import {
  BottomSheet,
  Button,
  DescriptionList,
  Dropdown,
  List,
  ListItem,
  Modal,
  Tabs,
  Tag,
  TextField,
  nfc,
  useIsPhone,
  useToast,
} from "../../design-system";
import FileAttach, { FileLink } from "../../components/FileAttach";
import { FREQUENCIES, frequencyText } from "../../constants/facility";
import { api } from "../../utils/api";
import { attachValue, resolveAttach } from "../../utils/files";
import { checkedText, hm, itemTags, won } from "./FacilityInspectionUtils";

const PHOTO_ACCEPT = ".jpg,.jpeg,.png,.webp";
const PHOTO_HINT = "jpg · png · webp, 10MB 이하";
const RESULT_ITEMS = [
  { value: "ok", label: "이상 없음" },
  { value: "issue", label: "이상 있음" },
];
const METHOD_OPTIONS = [
  { value: "", label: "선택 안 함" },
  { value: "card", label: "카드" },
  { value: "transfer", label: "계좌이체" },
  { value: "cash", label: "현금" },
  { value: "toss", label: "토스(온라인)" },
];
const METHOD_LABELS = Object.fromEntries(METHOD_OPTIONS.map((o) => [o.value, o.label]));

/** 폰은 아래 시트, PC는 가운데 창 */
export function FacilityPanel({ open, onClose, title, confirm, onConfirm, busy, dirty, children }) {
  const isPhone = useIsPhone();
  if (isPhone) {
    return (
      <BottomSheet
        open={open}
        onClose={onClose}
        title={title}
        dirty={dirty}
        footer={
          confirm ? (
            <Button variant="primary" size="xl" fullWidth loading={busy} onClick={onConfirm}>
              {confirm}
            </Button>
          ) : null
        }
      >
        <div className="ds-stack">{children}</div>
      </BottomSheet>
    );
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="md"
      dirty={dirty}
      actions={confirm ? 2 : 1}
      onConfirm={confirm ? onConfirm : () => onClose("confirm")}
      confirmProps={confirm ? { children: confirm, loading: busy } : { children: "닫기", variant: "outline" }}
    >
      {children}
    </Modal>
  );
}

/** 체크 기록 보기(누가 · 언제 · 이상 · 사진 · 비용) */
export function CheckDetail({ check, day }) {
  const rows = [
    { label: "결과", value: <Tag tone={check.result === "issue" ? "red" : "green"}>{check.result === "issue" ? "이상 있음" : "이상 없음"}</Tag> },
    { label: "체크", value: checkedText(check, day) + (check.late ? " · 지연" : "") },
  ];
  if (check.note) rows.push({ label: "메모", value: <span className="fi-note">{check.note}</span> });
  if (check.photo) rows.push({ label: "사진", value: <FileLink file={check.photo} /> });
  if (check.cost) rows.push({ label: "비용", value: `${won(check.cost)}${check.cost_method ? ` · ${METHOD_LABELS[check.cost_method]}` : ""}` });
  return <DescriptionList items={rows} />;
}

/**
 * 항목 하나: 체크 기록 보기・취소, 또는 체크(이상 있음・메모・사진・비용).
 * item = 화면 항목, day = 오늘(YYYY-MM-DD). onSaved(board)
 */
export default function FacilityCheckSheet({ item, day, onClose, onSaved }) {
  const toast = useToast();
  const [result, setResult] = useState("ok");
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState(attachValue(null));
  const [cost, setCost] = useState("");
  const [method, setMethod] = useState("");
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const needed = item.frequency === "as_needed";
  const done = !needed && item.check;
  const dirty = Boolean(note || photo.picked.length || cost);

  const save = async () => {
    const errs = {};
    if (item.photo_required && !photo.picked.length) errs.photo = "사진을 올리세요.";
    if (result === "issue" && !note.trim()) errs.note = "이상 내용을 입력하세요.";
    const amount = cost.replace(/[^0-9]/g, "");
    if (cost && !Number(amount)) errs.cost = "금액을 입력하세요.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const photoId = await resolveAttach("facility_check_photo", photo);
      const body = { item_id: item.id, result, note: nfc(note.trim()) || null, photo_file_id: photoId };
      if (item.item_type === "order" && amount) Object.assign(body, { cost: Number(amount), cost_method: method || null });
      const { data } = await api("/api/coach/facility/checks", { method: "POST", body });
      toast({ tone: "success", message: result === "issue" ? "이상 있음으로 체크" : "체크 완료" });
      onSaved(data);
    } catch (err) {
      if (err.fields) setErrors({ ...err.fields, photo: err.fields.photo_file_id });
      toast({ tone: "error", message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const undo = async (check) => {
    const ok = await Modal.confirm({
      title: "체크 취소",
      description: check.cost ? "체크와 함께 등록한 지출도 지웁니다." : `${item.title} 체크를 취소합니다.`,
      confirmTone: "error",
      confirmProps: { children: "체크 취소" },
    });
    if (!ok) return;
    try {
      const { data } = await api(`/api/coach/facility/checks/${check.id}`, { method: "DELETE" });
      toast({ tone: "success", message: "체크 취소" });
      onSaved(data);
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };

  const tags = itemTags(item);
  const head = (
    <div className="ds-stack ds-stack--item">
      <div className="ds-row ds-row--wrap">
        <Tag size="sm">{item.base_weekday || item.base_day ? frequencyText(item) : FREQUENCIES[item.frequency]}</Tag>
        {tags.map((t) => (
          <Tag key={t.key} size="sm" tone={t.tone}>
            {t.label}
          </Tag>
        ))}
        {item.late && (
          <Tag size="sm" tone="red" icon={LuTriangleAlert}>
            지연
          </Tag>
        )}
      </div>
      {item.note && <p className="fi-note">{item.note}</p>}
      {item.waste?.length > 0 && <p className="fi-note">오늘 배출: {item.waste.join(" · ")}</p>}
    </div>
  );

  if (done) {
    return (
      <FacilityPanel open onClose={onClose} title={item.title}>
        {head}
        <CheckDetail check={item.check} day={day} />
        {item.check.can_undo && (
          <Button variant="outline" icon={LuUndo2} onClick={() => undo(item.check)}>
            체크 취소
          </Button>
        )}
      </FacilityPanel>
    );
  }

  return (
    <FacilityPanel open onClose={onClose} title={item.title} confirm="체크" onConfirm={save} busy={busy} dirty={dirty}>
      {head}
      {needed && item.checks?.length > 0 && (
        <List title="오늘 체크">
          {item.checks.map((c) => (
            <ListItem
              key={c.id}
              title={c.result === "issue" ? "이상 있음" : "이상 없음"}
              meta={`${c.checked_by_name ?? ""} ${hm(c.checked_at)}`}
              subtitle={c.note || undefined}
              trailing={
                c.can_undo ? (
                  <Button size="sm" variant="ghost" icon={LuUndo2} onClick={() => undo(c)}>
                    취소
                  </Button>
                ) : undefined
              }
            />
          ))}
        </List>
      )}
      <Tabs variant="segment" fullWidth label="결과" items={RESULT_ITEMS} value={result} onChange={setResult} />
      <TextField
        label={result === "issue" ? "이상 내용" : "메모"}
        multiline
        limit={500}
        value={note}
        onValueChange={setNote}
        placeholder={result === "issue" ? "예: 세면대 배수 느림" : "선택 입력"}
        error={errors.note}
        required={result === "issue"}
      />
      <FileAttach
        label={
          <span className="ds-row ds-row--text">
            <LuCamera size={16} aria-hidden="true" />
            {item.photo_required ? "사진(필수)" : "사진"}
          </span>
        }
        value={photo}
        onChange={setPhoto}
        accept={PHOTO_ACCEPT}
        hint={PHOTO_HINT}
        error={errors.photo}
      />
      {item.item_type === "order" && (
        <>
          <TextField
            label="비용"
            inputMode="numeric"
            suffix="원"
            value={cost}
            onValueChange={(v) => setCost(v.replace(/[^0-9]/g, "") ? Number(v.replace(/[^0-9]/g, "")).toLocaleString("ko-KR") : "")}
            hint="입력하면 지출(소모품)로 등록"
            error={errors.cost}
          />
          {cost && <Dropdown label="결제 수단" options={METHOD_OPTIONS} value={method} onChange={setMethod} />}
        </>
      )}
    </FacilityPanel>
  );
}
