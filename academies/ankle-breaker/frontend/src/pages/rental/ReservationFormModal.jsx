import { useEffect, useState } from "react";
import { Banner, Chip, DatePicker, DescriptionList, Dropdown, Modal, TextField, TimePicker, formatTel, nfc } from "../../design-system";
import { PURPOSE_OPTIONS, UNITS, hoursText, won } from "../../constants/rental";
import { ApiError, api } from "../../utils/api";

const num = (v) => {
  const s = String(v ?? "").replace(/,/g, "").trim();
  return s === "" || s === "-" ? 0 : Number(s);
};

/**
 * 대관 예약 등록・수정 (10). 입력 순서: 예약자 → 용도 → 코트 → 날짜 → 이용 시간(가격표) → 시작 시각 → 인원 → 조정 → 노트.
 * 금액은 화면에서 미리 계산해 보여주고, 서버가 다시 계산해 저장한다. 결제는 지금 오프라인만.
 */
export default function ReservationFormModal({ reservation, options, defaultDate, onClose, onSaved }) {
  const isNew = !reservation;
  const [values, setValues] = useState({
    reservee_name: reservation?.reservee_name ?? "",
    reservee_phone: reservation?.reservee_phone ?? "",
    purpose: reservation?.purpose ?? "game",
    court_id: reservation?.court_id ? String(reservation.court_id) : "",
    rental_date: reservation?.rental_date ?? defaultDate,
    rental_price_id: reservation?.rental_price_id ? String(reservation.rental_price_id) : "",
    start_time: reservation?.start_time ?? "",
    headcount: reservation?.headcount ? String(reservation.headcount) : "",
    adjust_amount: reservation?.adjust_amount ? String(reservation.adjust_amount) : "",
    adjust_reason: reservation?.adjust_reason ?? "",
    note: reservation?.note ?? "",
  });
  const [prices, setPrices] = useState({ key: null, items: [] });
  const [suggest, setSuggest] = useState([]);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (key) => (v) => {
    setValues((s) => ({ ...s, [key]: v }));
    setErrors((s) => ({ ...s, [key]: undefined }));
  };

  // 코트・용도・날짜가 정해지면 그 날 쓰는 가격(이용 시간)을 불러온다
  const priceKey = values.court_id && values.rental_date ? `${values.court_id}|${values.purpose}|${values.rental_date}` : null;
  useEffect(() => {
    if (!priceKey) return undefined;
    let alive = true;
    const [court, purpose, day] = priceKey.split("|");
    api(`/api/rental/price-options?court_id=${court}&purpose=${purpose}&date=${day}`)
      .then(({ data }) => alive && setPrices({ key: priceKey, items: data }))
      .catch(() => alive && setPrices({ key: priceKey, items: [] }));
    return () => {
      alive = false;
    };
  }, [priceKey]);

  // 예약자 이름・번호로 예전 예약자 찾기
  const q = values.reservee_name.trim();
  useEffect(() => {
    if (!isNew || q.length < 1) return undefined;
    let alive = true;
    const t = setTimeout(() => {
      api(`/api/rental/reservee-suggestions?q=${encodeURIComponent(q)}`)
        .then(({ data }) => alive && setSuggest(data))
        .catch(() => {});
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q, isNew]);

  const priceItems = prices.key === priceKey ? prices.items : [];
  const keepOld = reservation && String(reservation.rental_price_id) === values.rental_price_id && !priceItems.some((p) => String(p.id) === values.rental_price_id);
  const priceOptions = [
    ...(keepOld ? [{ value: String(reservation.rental_price_id), label: `${hoursText(reservation.hours)} · ${won(reservation.unit_price)}/${UNITS[reservation.unit]} (예약 당시 가격)` }] : []),
    ...priceItems.map((p) => ({ value: String(p.id), label: `${hoursText(p.hours)} · ${won(p.price)}/${UNITS[p.unit]}` })),
  ];
  const price = priceItems.find((p) => String(p.id) === values.rental_price_id) ?? (keepOld ? { hours: reservation.hours, price: reservation.unit_price, unit: reservation.unit } : null);
  const courts = options.courts.filter((c) => c.is_active || String(c.id) === values.court_id);
  const courtOptions = courts.map((c) => ({ value: String(c.id), label: `${c.parent_id ? "└ " : ""}${c.name} · ${c.sport_name}${c.court_type_name ? ` ${c.court_type_name}` : ""}` }));

  // 금액 미리 계산 (10 총 가격・예약금・잔금)
  const base = price ? price.price * (price.unit === "person" ? num(values.headcount) : 1) : 0;
  const total = base + num(values.adjust_amount);
  const rate = options.settings.deposit_rate;
  const deposit = reservation?.deposit_paid_on ? reservation.deposit_amount : Math.floor((total * rate) / 100);
  let endTime = "";
  if (price && values.start_time) {
    const [h, m] = values.start_time.split(":").map(Number);
    const end = h * 60 + m + price.hours * 60;
    endTime = end >= 24 * 60 ? "자정 넘음" : `${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`;
  }
  const weekday = values.rental_date ? new Date(`${values.rental_date}T00:00`).getDay() : null;
  const isoWd = weekday === 0 ? 7 : weekday;
  const dayHours = options.hours.filter((h) => h.weekday === isoWd);

  const save = async () => {
    const next = {};
    if (!values.reservee_name.trim()) next.reservee_name = "예약자 이름을 입력하세요.";
    if (!values.reservee_phone.trim()) next.reservee_phone = "연락처를 입력하세요.";
    if (!values.court_id) next.court_id = "코트를 선택하세요.";
    if (!values.rental_date) next.rental_date = "날짜를 선택하세요.";
    if (!values.rental_price_id) next.rental_price_id = "이용 시간을 선택하세요.";
    if (!values.start_time) next.start_time = "시작 시각을 선택하세요.";
    if (price?.unit === "person" && !(num(values.headcount) > 0)) next.headcount = "1인 단위 가격은 인원 수가 필요합니다.";
    if (num(values.adjust_amount) && !values.adjust_reason.trim()) next.adjust_reason = "조정 사유를 입력하세요.";
    if (total < 0) next.adjust_amount = "총 가격이 0원보다 작아집니다.";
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
        reservee_name: nfc(values.reservee_name.trim()),
        court_id: Number(values.court_id),
        rental_price_id: Number(values.rental_price_id),
        headcount: num(values.headcount) || null,
        adjust_amount: num(values.adjust_amount),
        adjust_reason: nfc(values.adjust_reason.trim()),
        note: nfc(values.note.trim()),
      };
      const { data } = isNew
        ? await api("/api/rental/reservations", { method: "POST", body })
        : await api(`/api/rental/reservations/${reservation.id}`, { method: "PUT", body });
      onSaved(data, isNew);
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={(why) => why !== "confirm" && onClose()}
      title={isNew ? "대관 예약 등록" : "대관 예약 수정"}
      size="lg"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: isNew ? "등록" : "저장", loading: saving }}
    >
      <div className="rental-form">
        <div className="ds-stack">
          {formError && <Banner tone="error" title={formError} />}
          <div className="ds-stack ds-stack--text">
            <div className="rental-form-row">
              <TextField label="예약자 이름" value={values.reservee_name} onValueChange={set("reservee_name")} error={errors.reservee_name} limit={50} required />
              <TextField label="연락처" inputMode="tel" value={values.reservee_phone} onValueChange={set("reservee_phone")} error={errors.reservee_phone} required />
            </div>
            {isNew && suggest.length > 0 && (
              <div className="rental-chips" aria-label="예전 예약자">
                {suggest.map((s) => (
                  <Chip
                    key={`${s.name}|${s.phone}`}
                    size="sm"
                    onClick={() => {
                      setValues((v) => ({ ...v, reservee_name: s.name, reservee_phone: s.phone }));
                      setSuggest([]);
                    }}
                  >
                    {s.name} · {formatTel(s.phone)} ({s.count}회)
                  </Chip>
                ))}
              </div>
            )}
          </div>
          <div className="rental-form-row">
            <Dropdown label="용도" options={PURPOSE_OPTIONS} value={values.purpose} onChange={(v) => setValues((s) => ({ ...s, purpose: v, rental_price_id: "" }))} />
            <Dropdown
              label="코트"
              placeholder={courtOptions.length ? "선택" : "등록된 코트 없음"}
              options={courtOptions}
              value={values.court_id}
              onChange={(v) => setValues((s) => ({ ...s, court_id: v ?? "", rental_price_id: "" }))}
              error={errors.court_id}
              required
            />
          </div>
          <div className="rental-form-row">
            <DatePicker
              label="날짜"
              value={values.rental_date}
              onChange={(v) => setValues((s) => ({ ...s, rental_date: v ?? "", rental_price_id: keepOld ? s.rental_price_id : "" }))}
              error={errors.rental_date}
              hint={options.hours.length ? (dayHours.length ? `대관 가능: ${dayHours.map((h) => `${h.start_time}~${h.end_time}`).join(", ")}` : "이 요일은 대관 시간이 없습니다") : undefined}
              required
            />
            <Dropdown
              label="이용 시간"
              placeholder={!priceKey ? "코트・날짜를 먼저 고르세요" : priceOptions.length ? "선택" : "가격표에 없음"}
              options={priceOptions}
              value={values.rental_price_id}
              onChange={(v) => set("rental_price_id")(v ?? "")}
              error={errors.rental_price_id}
              required
            />
          </div>
          <div className="rental-form-row">
            <TimePicker label="시작 시각" value={values.start_time} minuteStep={30} onChange={set("start_time")} error={errors.start_time} hint={endTime ? `종료 ${endTime}` : undefined} required />
            <TextField
              label="인원 수"
              inputMode="numeric"
              suffix="명"
              value={values.headcount}
              onValueChange={set("headcount")}
              error={errors.headcount}
              required={price?.unit === "person"}
              hint={price?.unit === "person" ? "1인 단위 가격: 비용 × 인원 수" : undefined}
            />
          </div>
          <div className="rental-form-row">
            <TextField label="조정 금액" placeholder="할인은 -5000" hint="할인(−)・추가 요금(+)" suffix="원" value={values.adjust_amount} onValueChange={(v) => set("adjust_amount")(v.replace(/[^0-9-]/g, "").replace(/(?!^)-/g, ""))} error={errors.adjust_amount} />
            <TextField label="조정 사유" value={values.adjust_reason} onValueChange={set("adjust_reason")} error={errors.adjust_reason} limit={255} required={Boolean(num(values.adjust_amount))} />
          </div>
          <TextField label="노트" value={values.note} onValueChange={set("note")} error={errors.note} limit={500} />
        </div>
        <aside className="ds-stack ds-stack--item rental-form__side">
          <span className="ds-field__label">금액</span>
          <DescriptionList
            items={[
              { label: "기본 금액", value: price ? `${won(base)}${price.unit === "person" ? ` (${won(price.price)} × ${num(values.headcount)}명)` : ""}` : "-" },
              { label: "조정", value: num(values.adjust_amount) ? won(num(values.adjust_amount)) : "-" },
              { label: "총 가격", value: <strong>{won(total)}</strong> },
              { label: "예약금", value: `${won(deposit)}${reservation?.deposit_paid_on ? " (받음)" : ` (${rate}%)`}` },
              { label: "잔금", value: won(total - deposit) },
            ]}
          />
          <p className="rental-hint">결제는 지금 오프라인(현장・계좌 입금)만 받습니다. 입금을 받으면 예약 상세에서 입금 확인을 누르세요.</p>
        </aside>
      </div>
    </Modal>
  );
}
