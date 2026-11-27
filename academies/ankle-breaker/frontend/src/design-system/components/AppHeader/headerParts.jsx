import { LuChevronLeft, LuHouse } from "react-icons/lu";
import { closeInApp, inApp } from "../../utils";
import { IconButton } from "../Button/Button";

/** 왼쪽 칸 — lead(직접 넣은 버튼 · 메뉴 ≡ · 닫기 ✕ 등) > onBack(‹) */
export const Lead = ({ lead, onBack }) =>
  lead ??
  (onBack ? (
    <IconButton
      icon={LuChevronLeft}
      label="뒤로"
      onClick={onBack}
      className="ds-header__back"
    />
  ) : null);
/** 홈 버튼을 둘지 — 앱 밖 서비스 첫 화면에서는 갈 곳이 없어 감춘다 */
export const hasHome = (onHome, atHome) => !!onHome && !(atHome && !inApp);
/** 홈 — 서비스 첫 화면이 아니면 서비스 홈(onHome) · 첫 화면(atHome)이면 앱 홈(앱 안) */
export function HomeButton({ onHome, atHome }) {
  return (
    <IconButton
      icon={LuHouse}
      label={atHome ? "앱 홈으로" : "홈으로"}
      className="ds-header__home"
      onClick={() => (atHome ? closeInApp() : onHome?.())}
    />
  );
}
