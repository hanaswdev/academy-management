import clsx from "clsx";
import { Select as S } from "radix-ui";
import { HiCheck, HiChevronDown } from "react-icons/hi2";
import "./Select.css";

const EMPTY = "__all__";

/** options: [{ value, label }]. `value=""` is supported via an internal sentinel. */
export default function Select({ value, onValueChange, options, placeholder, full, className, id, invalid, ...props }) {
  return (
    <S.Root value={value === "" ? EMPTY : value} onValueChange={(v) => onValueChange(v === EMPTY ? "" : v)} {...props}>
      <S.Trigger
        id={id}
        className={clsx("select-trigger", full && "select-trigger--full", className)}
        aria-invalid={invalid || undefined}
      >
        <S.Value placeholder={placeholder} />
        <S.Icon className="select-trigger__icon">
          <HiChevronDown />
        </S.Icon>
      </S.Trigger>
      <S.Portal>
        <S.Content className="select-content" position="popper" sideOffset={4}>
          <S.Viewport>
            {options.map((o) => (
              <S.Item key={o.value || EMPTY} value={o.value === "" ? EMPTY : o.value} className="select-item">
                <S.ItemText>{o.label}</S.ItemText>
                <S.ItemIndicator className="select-item__check">
                  <HiCheck />
                </S.ItemIndicator>
              </S.Item>
            ))}
          </S.Viewport>
        </S.Content>
      </S.Portal>
    </S.Root>
  );
}
