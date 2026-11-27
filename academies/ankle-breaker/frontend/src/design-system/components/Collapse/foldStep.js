/** 펼침 · 접힘 다음 단계 — 지금 상태({ mounted 그림 · shown 펼친 꼴 · settled 펼침 끝 })와 open · still(움직임 없음) · unmount 로 다음 상태를 정한다.
 * reflow: 펼친 꼴로 바꾸기 전에 접힌 꼴을 계산시킴 · wait: 움직임이 끝나기를 기다릴 일(settle 펼침 끝 · unmount 걷어 냄) */
export function foldStep(
  { mounted, shown, settled },
  { open, still, unmount },
) {
  const keep = { mounted, shown, settled, reflow: false, wait: null };
  if (open) {
    if (!mounted)
      return { ...keep, mounted: true, shown: still, settled: still };
    if (!shown) return { ...keep, shown: true, settled: still, reflow: true };
    if (!settled)
      return still ? { ...keep, settled: true } : { ...keep, wait: "settle" };
    return keep;
  }
  const closed = { ...keep, shown: false, settled: false };
  if (!unmount || !mounted) return closed;
  return still ? { ...closed, mounted: false } : { ...closed, wait: "unmount" };
}
