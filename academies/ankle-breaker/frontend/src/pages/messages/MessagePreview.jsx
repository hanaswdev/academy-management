import { Fragment } from "react";
import { CHANNELS, VAR_RE } from "../../constants/messages";

/** 본문을 변수 값으로 채워 보여준다. 값이 없는 변수는 #{이름} 그대로 강조한다. */
function Filled({ text, values }) {
  const parts = [];
  let last = 0;
  for (const m of (text ?? "").matchAll(VAR_RE)) {
    parts.push(text.slice(last, m.index));
    const v = values?.[m[1].trim()];
    parts.push(v ? <mark key={m.index} className="msg-var is-filled">{v}</mark> : <mark key={m.index} className="msg-var">{m[0]}</mark>);
    last = m.index + m[0].length;
  }
  parts.push(text?.slice(last) ?? "");
  return parts.map((p, i) => <Fragment key={i}>{p}</Fragment>);
}

/** 휴대폰 말풍선 미리보기 (27 미리보기) */
export default function MessagePreview({ channel, title, content, buttons = [], values }) {
  const kakao = channel === "ata" || channel === "bms";
  return (
    <div className="msg-preview" aria-label="미리보기">
      <div className="msg-preview__head">{kakao ? `카카오톡 · ${CHANNELS[channel]}` : "문자 메시지"}</div>
      <div className={kakao ? "msg-bubble is-kakao" : "msg-bubble"}>
        {kakao && channel === "ata" && <div className="msg-bubble__title">{title || "알림톡"}</div>}
        <div className="msg-bubble__body">{content ? <Filled text={content} values={values} /> : <span className="msg-muted">본문이 없습니다.</span>}</div>
        {buttons.length > 0 && (
          <div className="msg-bubble__buttons">
            {buttons.map((b, i) => (
              <span key={i} className="msg-bubble__button">
                {b.name || "버튼"}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
