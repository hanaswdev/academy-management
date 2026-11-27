import { Checkbox as C } from "radix-ui";
import { HiCheck } from "react-icons/hi2";
import "./Checkbox.css";

export default function Checkbox({ label, ...props }) {
  return (
    <label className="form-check">
      <C.Root className="checkbox" {...props}>
        <C.Indicator className="checkbox__indicator">
          <HiCheck />
        </C.Indicator>
      </C.Root>
      {label}
    </label>
  );
}
