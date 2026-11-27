import {
  LuCircleAlert,
  LuCircleCheck,
  LuPackage,
  LuSearch,
  LuLock,
  LuLogIn,
  LuMonitor,
  LuWifiOff,
  LuPlus,
  LuRotateCcw,
  LuRefreshCw,
} from "react-icons/lu";
import { cx, toneName } from "../../utils";
import { Button } from "../Button/Button";

const ES = {
  empty: [
    LuPackage,
    "아직 항목이 없습니다",
    "첫 항목을 만들면 이곳에 표시",
    LuPlus,
    "primary",
  ],
  "no-result": [
    LuSearch,
    "결과가 없습니다",
    "철자 확인 또는 필터 해제",
    LuRotateCcw,
    "outline",
  ],
  error: [
    LuCircleAlert,
    "불러오지 못했습니다",
    "잠시 후 다시 시도",
    LuRefreshCw,
    "outline",
  ],
  forbidden: [
    LuLock,
    "볼 수 있는 권한이 없습니다",
    "관리자에게 권한 요청",
    null,
    "outline",
  ],
  login: [
    LuLogIn,
    "로그인이 필요합니다",
    "로그인 후 다시 접속 필요",
    LuLogIn,
    "primary",
  ],
  desktop: [
    LuMonitor,
    "PC 화면이 필요합니다",
    "창을 넓히거나 PC 로 접속 필요",
    null,
    "primary",
  ],
  offline: [
    LuWifiOff,
    "인터넷에 연결되어 있지 않습니다",
    "연결되면 자동으로 다시 불러옴",
    LuRefreshCw,
    "outline",
  ],
  success: [
    LuCircleCheck,
    "완료되었습니다",
    "요청한 작업 처리 완료",
    null,
    "primary",
  ],
};
/** EmptyState — 빈 화면 · 결과 없음 · 오류 · 권한 · 로그인 필요 · PC 화면 필요 · 오프라인 · 완료. fullScreen 은 PageShell 밖 화면 전체 가운데. 아이콘 원은 무채색 · 완료(success)만 tone 으로 칠함 · 행동 버튼은 size 를 따름 — props 는 d.ts */
export function EmptyState({
  kind = "empty",
  size = "md",
  fullScreen = false,
  tone = "success",
  icon,
  title,
  description,
  action,
  className,
  style,
  ref,
  ...rest
}) {
  const [KindIcon, t, d, AIcon, av] = ES[kind];
  const Icon = icon ?? KindIcon;
  return (
    <div
      ref={ref}
      {...rest}
      className={cx(
        "ds-empty",
        `ds-empty--${size}`,
        fullScreen && "ds-empty--screen",
        className,
      )}
      style={style}
      data-tone={kind === "success" ? toneName(tone) : undefined}
      role={kind === "error" ? "alert" : "status"}
    >
      <span className="ds-empty__icon">
        <Icon size={24} aria-hidden="true" />
      </span>
      <b>{title ?? t}</b>
      {description !== false && <span>{description ?? d}</span>}
      {action && (
        <Button
          size={size}
          variant={action.variant ?? av}
          icon={action.icon ?? AIcon ?? undefined}
          onClick={action.onClick}
        >
          {action.label}
        </Button>
      )}
    </div>
  );
}
