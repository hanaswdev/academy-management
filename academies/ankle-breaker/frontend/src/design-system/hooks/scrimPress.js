// 스크림(.ds-scrim) 누름 — 스크림에서 시작해 스크림에서 끝난 누름(click)에만 닫는다.
// 닫는 스크림은 곧바로 pointer-events: none 이 되므로, 누름이 시작될 때 닫으면 같은 누름의 pointerup · click 이 뒤 요소에 닿는다.
// 누름이 끝날 때 닫으면 그 누름은 스크림에서 끝나고 뒤로 새지 않는다.
// 패널 안에서 시작해 스크림에서 끝난 끌기(글 고르기)는 click 대상이 스크림이어도 시작 자리가 패널이므로 닫지 않는다.
// 시작 자리는 실제로 누른 요소 하나다 — 겹친 스크림(확인 모달 위 확인 모달)에서 바깥 스크림 처리기로 번져도 같은 값을 본다.
// 이 파일은 다른 모듈을 import 하지 않는다(check-logic 이 node 로 바로 읽는다).
let pressed = null;

/** <div className="ds-scrim" {...scrimPress(() => open && close("scrim"))}> */
export function scrimPress(close) {
  return {
    onPointerDown: (e) => {
      pressed = e.target;
    },
    onClick: (e) => {
      if (e.target === e.currentTarget && pressed === e.currentTarget) close();
    },
  };
}
