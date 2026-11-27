// 들여쓰기 — 순수 함수(check:logic 이 바로 읽는다)

/**
 * Tab · Shift+Tab 한 번의 글 바꿈 — { from, to, insert }(바꿀 자리와 새 글) · { start, end }(바꾼 뒤 고른 자리)
 * 한 줄 안 Tab 은 커서 자리에 unit 을 넣고, 여러 줄을 고르거나 Shift+Tab 이면 고른 줄마다 앞에 더하거나 뺀다
 */
export function indentText(
  text,
  start,
  end,
  { outdent = false, unit = "  " } = {},
) {
  const multi = text.slice(start, end).includes("\n");
  if (!outdent && !multi) {
    const at = start + unit.length;
    return { from: start, to: end, insert: unit, start: at, end: at };
  }
  const from = text.lastIndexOf("\n", start - 1) + 1;
  // 고른 끝이 줄 첫머리면 그 줄은 빼고 셈(위 줄들만 고른 것)
  const last = end > start && text[end - 1] === "\n" ? end - 1 : end;
  const nl = text.indexOf("\n", last);
  const to = nl === -1 ? text.length : nl;
  let first = 0;
  let total = 0;
  const lines = text
    .slice(from, to)
    .split("\n")
    .map((line, i) => {
      if (outdent) {
        const m = line.match(new RegExp(`^(\\t| {1,${unit.length}})`));
        const d = m ? m[0].length : 0;
        if (i === 0) first = -d;
        total -= d;
        return line.slice(d);
      }
      if (i === 0) first = unit.length;
      total += unit.length;
      return unit + line;
    });
  return {
    from,
    to,
    insert: lines.join("\n"),
    start: Math.max(from, start + first),
    end: Math.max(from, end + total),
  };
}
