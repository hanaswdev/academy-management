import { useState } from "react";
import { Chip, DatePicker, TextField, nfc } from "../../design-system";
import { num, won } from "./promo";

/** 선금・잔금 + 지급일 (지급일을 넣은 금액만 지출로 등록) */
export function MoneyFields({ values, errors, set, category }) {
  const total = (num(values.deposit_amount) ?? 0) + (num(values.balance_amount) ?? 0);
  const unpaid =
    (values.deposit_paid_on ? 0 : (num(values.deposit_amount) ?? 0)) + (values.balance_paid_on ? 0 : (num(values.balance_amount) ?? 0));
  const row = (key, label) => (
    <div className="promo-form-row">
      <TextField label={label} inputMode="numeric" suffix="원" value={values[`${key}_amount`]} onValueChange={set(`${key}_amount`)} error={errors[`${key}_amount`]} />
      <DatePicker
        label={`${label} 지급일`}
        placeholder="미지급"
        value={values[`${key}_paid_on`]}
        onChange={(v) => set(`${key}_paid_on`)(v ?? "")}
        error={errors[`${key}_paid_on`]}
        disabled={!num(values[`${key}_amount`])}
      />
    </div>
  );
  return (
    <div className="ds-stack ds-stack--item">
      {row("deposit", "선금")}
      {row("balance", "잔금")}
      <p className="promo-hint">
        총비용 {won(total)}원{unpaid ? ` · 미지급 ${won(unpaid)}원` : ""}. 지급일을 넣은 금액만 수입・지출에 {category} 지출로 등록됩니다.
      </p>
    </div>
  );
}

/** 주변 학교 태그 입력: Enter・쉼표로 더하고 칩의 ×로 뺀다 */
export function SchoolsField({ value, onChange, error }) {
  const [text, setText] = useState("");
  const add = () => {
    const names = text
      .split(",")
      .map((s) => nfc(s.trim()))
      .filter(Boolean);
    if (names.length) onChange([...new Set([...value, ...names])]);
    setText("");
  };
  return (
    <div className="ds-stack ds-stack--text">
      <TextField
        label="주변 학교"
        placeholder="학교 이름 입력 후 Enter (예: 나곡초)"
        value={text}
        onValueChange={setText}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            add();
          }
        }}
        onBlur={add}
        error={error}
      />
      {value.length > 0 && (
        <div className="promo-chips">
          {value.map((s) => (
            <Chip key={s} variant="input" size="sm" onRemove={() => onChange(value.filter((x) => x !== s))}>
              {s}
            </Chip>
          ))}
        </div>
      )}
    </div>
  );
}

/** 표 칸: 금액 + 지급 여부 */
export function PaidCell({ amount, paidOn }) {
  if (!amount) return <span className="promo-muted">-</span>;
  return (
    <span className="promo-paid">
      <span>{won(amount)}</span>
      <span className={paidOn ? "promo-paid__on" : "promo-paid__due"}>{paidOn ? `지급 ${paidOn}` : "미지급"}</span>
    </span>
  );
}
