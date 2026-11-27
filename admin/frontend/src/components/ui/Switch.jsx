import { Switch as S } from "radix-ui";
import "./Switch.css";

export default function Switch(props) {
  return (
    <S.Root className="switch" {...props}>
      <S.Thumb className="switch__thumb" />
    </S.Root>
  );
}
