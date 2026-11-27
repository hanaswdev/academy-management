/** 줄 안 버튼 · 체크 · 링크를 누르면 줄 누름으로 번지지 않음 */
export const fromRow = (e) => {
  const t = e.target.closest(
    'a, button, input, label, select, textarea, [role="button"], [role="checkbox"], [role="switch"]',
  );
  return !t || t === e.currentTarget;
};
