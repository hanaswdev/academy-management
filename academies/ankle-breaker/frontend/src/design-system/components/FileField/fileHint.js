/** accept 로 만드는 기본 도움말 — image/* 이미지 · video/* 동영상 · audio/* 소리 · .ext 대문자 · 「 · 」로 잇고 「 파일」 · multiple 이면 「 · 여러 개」 */
export function fileHint(accept, multiple = false) {
  if (!accept) return "";
  const kinds = accept
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) =>
      t === "image/*"
        ? "이미지"
        : t === "video/*"
          ? "동영상"
          : t === "audio/*"
            ? "소리"
            : t.startsWith(".")
              ? t.slice(1).toUpperCase()
              : t,
    );
  if (!kinds.length) return "";
  return `${kinds.join(" · ")} 파일${multiple ? " · 여러 개" : ""}`;
}
