"""메시지 공통 모듈 (27_MESSAGE_TEMPLATES.md, 26_MESSAGE_HISTORY.md, 00_COMMON.md §6.3).

다른 기능은 트리거 코드로 발송을 요청한다:
    message_service.send("RENTAL_DEPOSIT_PAID", branch_id,
                         [{"name": "홍길동", "phone": "01012345678", "variables": {"예약자": "홍길동", ...}}],
                         source_type="rental_reservation", source_id=123, automatic=True)
- automatic=True(자동 발송)는 템플릿의 auto_send가 꺼져 있으면 보내지 않는다(None). 화면의 "보내기"는 automatic=False.
- 공통 변수(학원명・지점명・지점연락처)는 여기서 채운다. 변수가 빠지거나 비면 보내지 않고 실패로 기록한다.
- 모든 발송은 message_logs에 남는다. 발송 실패가 원래 작업을 되돌리지 않도록 예외를 밖으로 던지지 않는다
  (설정이 없을 때 화면에서 직접 보낸 경우만 오류로 알린다).
"""
import json
import logging
import re
from datetime import datetime, timedelta, timezone

from flask import g

from handler.db_handler import get_db
from handler.response_handler import ApiError, iso
from services import solapi_client
from services.solapi_client import SolapiError
from utils.forms import Form

logger = logging.getLogger(__name__)

CHANNELS = {"ata": "알림톡", "bms": "브랜드 메시지", "sms": "문자"}
LOG_CHANNELS = {"ata": "알림톡", "bms": "브랜드 메시지", "sms": "SMS", "lms": "LMS"}
STATUSES = {
    "queued": "접수",
    "sent": "성공",
    "failed": "실패",
    "fallback_sent": "대체발송 성공",
    "scheduled": "예약",
    "cancelled": "예약취소",
}
REVIEW = {"none": "미등록", "pending": "검수중", "approved": "승인", "rejected": "반려"}
TARGETING = {"M": "마케팅 수신 동의자", "N": "채널 친구 + 마케팅 수신 동의자", "I": "채널 친구"}
COMMON_VARIABLES = ("학원명", "지점명", "지점연락처")
# 단가(원, 예상 비용용). 실제 단가는 솔라피 요금제를 따른다.
UNIT_COST = {"ata": 13, "bms": 20, "sms": 18, "lms": 45}
VAR_RE = re.compile(r"#\{([^{}]+)\}")
TRIGGER_RE = re.compile(r"^[A-Z][A-Z0-9_]{2,49}$")
RETENTION_DAYS = 730
AD_QUIET_HOURS = (21, 8)  # 광고성은 21:00 ~ 08:00 금지
KST = timezone(timedelta(hours=9))


def _variables_in(content, buttons):
    names = VAR_RE.findall(content or "")
    for b in buttons or []:
        for k in ("url_mobile", "url_pc", "linkMo", "linkPc"):
            names += VAR_RE.findall(b.get(k) or "")
    return list(dict.fromkeys(n.strip() for n in names))


# ── 템플릿 ───────────────────────────────────────────────────────────────

def _template(r):
    return {
        "id": r["id"],
        "trigger_code": r["trigger_code"],
        "title": r["title"],
        "channel": r["channel"],
        "feature": r["feature"],
        "description": r["description"],
        "content": r["content"],
        "buttons": r["buttons"] or [],
        "variables": list(r["variables"]),
        "solapi_template_id": r["solapi_template_id"],
        "review_status": r["review_status"],
        "targeting": r["targeting"],
        "fallback_enabled": r["fallback_enabled"],
        "fallback_content": r["fallback_content"],
        "auto_send": r["auto_send"],
        "is_active": r["is_active"],
        "synced_at": iso(r["synced_at"]),
        "log_count": r.get("log_count", 0),
        "ready": _ready(r)[0],
        "not_ready_reason": _ready(r)[1],
    }


def _ready(t):
    """보낼 수 있는 상태인지와 이유"""
    if not t["is_active"]:
        return False, "비활성 템플릿입니다."
    if t["channel"] == "ata":
        if not t["solapi_template_id"]:
            return False, "솔라피 템플릿 ID가 없습니다(검수 후 등록)."
        if t["review_status"] != "approved":
            return False, "카카오 검수 승인 전입니다."
    if not (t["content"] or "").strip():
        return False, "본문이 없습니다."
    if t["channel"] == "bms" and not t["targeting"]:
        return False, "브랜드 메시지 타게팅을 정하세요."
    return True, None


_TPL_SELECT = """
    SELECT t.*, (SELECT count(*) FROM ankle_breaker.message_logs l WHERE l.template_id = t.id) AS log_count
      FROM ankle_breaker.message_templates t
"""


def list_templates():
    with get_db() as cur:
        cur.execute(_TPL_SELECT + " ORDER BY t.sort_order, t.id")
        return [_template(r) for r in cur.fetchall()]


def _get_template(cur, template_id=None, trigger_code=None):
    if template_id is not None:
        cur.execute(_TPL_SELECT + " WHERE t.id = %s", (template_id,))
    else:
        cur.execute(_TPL_SELECT + " WHERE t.trigger_code = %s", (trigger_code,))
    row = cur.fetchone()
    if not row:
        raise ApiError(404, "NOT_FOUND", "템플릿을 찾을 수 없습니다.")
    return row


def get_template(template_id):
    with get_db() as cur:
        return _template(_get_template(cur, template_id))


def _buttons(f, data):
    raw = data.get("buttons") if isinstance(data, dict) else None
    if raw in (None, ""):
        return []
    if not isinstance(raw, list) or len(raw) > 5:
        f.errors["buttons"] = "버튼은 5개까지입니다."
        return []
    out = []
    for b in raw:
        if not isinstance(b, dict) or not str(b.get("name") or "").strip():
            f.errors["buttons"] = "버튼 이름을 입력하세요."
            return []
        url = str(b.get("url_mobile") or "").strip()
        if url and not (url.startswith(("http://", "https://")) or url.startswith("#{")):
            f.errors["buttons"] = "버튼 링크는 http(s):// 또는 #{변수}로 시작해야 합니다."
            return []
        out.append({"name": str(b["name"]).strip()[:28], "type": "WL", "url_mobile": url, "url_pc": str(b.get("url_pc") or url).strip()})
    return out


def _template_values(data, row=None):
    f = Form(data)
    v = {
        "title": f.text("title", "제목", 100, required=True),
        "channel": f.choice("channel", "종류", tuple(CHANNELS), default=row["channel"] if row else "ata"),
        "feature": f.text("feature", "사용 기능", 50),
        "description": f.text("description", "상황 설명", 255),
        "content": f.text("content", "본문", 2000) or "",
        "buttons": _buttons(f, data),
        "solapi_template_id": f.text("solapi_template_id", "솔라피 템플릿 ID", 100),
        "targeting": data.get("targeting") or None,
        "fallback_enabled": f.flag("fallback_enabled", True),
        "fallback_content": f.text("fallback_content", "대체 문구", 2000),
        "auto_send": f.flag("auto_send", False),
        "is_active": f.flag("is_active", True),
    }
    if v["targeting"] not in (None, *TARGETING):
        f.errors["targeting"] = "타게팅을 선택하세요."
    if v["channel"] != "bms":
        v["targeting"] = None
    if v["channel"] != "ata":
        v["solapi_template_id"] = None
        v["fallback_enabled"] = False
        v["fallback_content"] = None
    f.check()
    # 알림톡 본문・버튼은 솔라피에서 불러온 값을 고치지 않는다(검수본과 같아야 발송됨)
    if row and v["channel"] == "ata" and row["solapi_template_id"] and row["solapi_template_id"] == v["solapi_template_id"] and row["synced_at"]:
        v["content"], v["buttons"] = row["content"], row["buttons"] or []
    v["variables"] = _variables_in(v["content"], v["buttons"])
    return v


_TPL_COLS = ("title", "channel", "feature", "description", "content", "buttons", "variables", "solapi_template_id",
             "targeting", "fallback_enabled", "fallback_content", "auto_send", "is_active")


def _tpl_params(v):
    return [json.dumps(v[c], ensure_ascii=False) if c == "buttons" else v[c] for c in _TPL_COLS]


def create_template(data):
    f = Form(data)
    code = (data.get("trigger_code") or "").strip().upper() if isinstance(data, dict) else ""
    if not TRIGGER_RE.match(code):
        f.errors["trigger_code"] = "영문 대문자・숫자・밑줄로 3~50자(예: CAMP_NOTICE)."
    f.check()
    v = _template_values(data)
    with get_db() as cur:
        cur.execute("SELECT 1 FROM ankle_breaker.message_templates WHERE trigger_code = %s", (code,))
        if cur.fetchone():
            raise ApiError(409, "CONFLICT", "이미 있는 트리거 코드입니다.", {"trigger_code": "이미 있는 트리거 코드입니다."})
        cols = ("trigger_code", *_TPL_COLS, "sort_order")
        cur.execute(
            f"""INSERT INTO ankle_breaker.message_templates ({', '.join(cols)})
                VALUES ({', '.join(['%s'] * len(cols))}) RETURNING id""",
            [code, *_tpl_params(v), 1000],
        )
        return _template(_get_template(cur, cur.fetchone()["id"]))


def update_template(template_id, data):
    with get_db() as cur:
        row = _get_template(cur, template_id)
        v = _template_values(data, row)
        changed_id = v["solapi_template_id"] != row["solapi_template_id"]
        cur.execute(
            f"UPDATE ankle_breaker.message_templates SET {', '.join(f'{c} = %s' for c in _TPL_COLS)}"
            + (", review_status = 'none', synced_at = NULL" if changed_id else "")
            + " WHERE id = %s",
            [*_tpl_params(v), template_id],
        )
        return _template(_get_template(cur, template_id))


def delete_template(template_id):
    with get_db() as cur:
        row = _get_template(cur, template_id)
        if row["log_count"]:
            raise ApiError(409, "CONFLICT", "발송 기록이 있는 템플릿은 지울 수 없습니다. 비활성화하세요.")
        cur.execute("DELETE FROM ankle_breaker.message_templates WHERE id = %s", (template_id,))


# ── 솔라피 알림톡 템플릿 불러오기 ─────────────────────────────────────────

def _review(status):
    s = (status or "").upper()
    if s in ("APPROVED", "APR"):
        return "approved"
    if s in ("REJECTED", "REJ"):
        return "rejected"
    return "pending" if s else "none"


def _solapi_buttons(t):
    out = []
    for b in t.get("buttons") or []:
        out.append({
            "name": b.get("buttonName") or b.get("name") or "",
            "type": b.get("buttonType") or "WL",
            "url_mobile": b.get("linkMo") or b.get("linkMobile") or "",
            "url_pc": b.get("linkPc") or "",
        })
    return out


def solapi_templates():
    """솔라피에 등록된 알림톡 템플릿(이 학원 발신 프로필 것만)"""
    c = solapi_client.require("api_key", "pf_id")
    try:
        items = solapi_client.kakao_templates()
    except SolapiError as e:
        raise ApiError(502, "SOLAPI_ERROR", f"솔라피 템플릿을 불러오지 못했습니다: {e.message}") from e
    out = []
    for t in items:
        if t.get("channelId") and c["pf_id"] and t["channelId"] != c["pf_id"] and t.get("channelGroupId") != c["pf_id"]:
            continue
        out.append({
            "template_id": t.get("templateId"),
            "name": t.get("name"),
            "content": t.get("content") or "",
            "buttons": _solapi_buttons(t),
            "status": t.get("status"),
            "review_status": _review(t.get("status")),
            "variables": _variables_in(t.get("content"), _solapi_buttons(t)),
        })
    return out


def sync_templates():
    """솔라피 템플릿 ID가 있는 알림톡 템플릿의 본문・버튼・검수 상태를 솔라피 값으로 맞춘다."""
    remote = {t["template_id"]: t for t in solapi_templates()}
    updated, missing = 0, []
    with get_db() as cur:
        cur.execute("SELECT id, trigger_code, solapi_template_id FROM ankle_breaker.message_templates WHERE channel = 'ata' AND solapi_template_id IS NOT NULL")
        for r in cur.fetchall():
            t = remote.get(r["solapi_template_id"])
            if not t:
                missing.append(r["trigger_code"])
                continue
            cur.execute(
                """UPDATE ankle_breaker.message_templates
                      SET content = %s, buttons = %s, variables = %s, review_status = %s, synced_at = now() WHERE id = %s""",
                (t["content"], json.dumps(t["buttons"], ensure_ascii=False), t["variables"], t["review_status"], r["id"]),
            )
            updated += 1
    return {"updated": updated, "missing": missing, "templates": list_templates()}


# ── 발송 ─────────────────────────────────────────────────────────────────

def _common_vars(branch_id):
    with get_db() as cur:
        cur.execute(
            """SELECT b.id, b.name, b.phone, s.head_branch_id
                 FROM admin.branches b LEFT JOIN ankle_breaker.academy_settings s ON true WHERE b.id = %s""",
            (branch_id,),
        )
        b = cur.fetchone()
    academy = getattr(g, "academy", None) or {}
    if not b:
        return {"학원명": academy.get("name", "")}
    head = b["id"] == b["head_branch_id"]
    return {
        "학원명": academy.get("name", ""),
        "지점명": "본점" if head else b["name"],
        "지점연락처": b["phone"] or academy.get("phone") or "",
    }


def branch_phone(branch_id):
    """지점 연락처(없으면 학원 대표 번호)"""
    return _common_vars(branch_id).get("지점연락처", "")


def _render(text, values):
    return VAR_RE.sub(lambda m: str(values.get(m.group(1).strip(), "")), text or "")


def _is_lms(text):
    return len((text or "").encode("euc-kr", errors="replace")) > 90


def _mask(phone):
    p = (phone or "").replace("-", "")
    if len(p) < 7:
        return p
    return f"{p[:3]}-****-{p[-4:]}"


def _insert_log(cur, **v):
    cols = list(v)
    cur.execute(
        f"INSERT INTO ankle_breaker.message_logs ({', '.join(cols)}) VALUES ({', '.join(['%s'] * len(cols))}) RETURNING id",
        [json.dumps(v[c], ensure_ascii=False) if c in ("buttons", "variables") else v[c] for c in cols],
    )
    return cur.fetchone()["id"]


def _update_log(cur, log_id, **v):
    cur.execute(
        f"UPDATE ankle_breaker.message_logs SET {', '.join(f'{k} = %s' for k in v)} WHERE id = %s",
        [*v.values(), log_id],
    )


def _bms_buttons(buttons):
    """브랜드 메시지(자유형) 버튼: kakaoOptions.bms.buttons, 웹 링크(WL)만. 텍스트형 버튼 이름은 14자까지."""
    out = []
    for b in buttons or []:
        url = b.get("url_mobile") or ""
        if not url.startswith(("http://", "https://")):
            continue
        out.append({"name": (b.get("name") or "")[:14], "linkType": "WL", "linkMobile": url, "linkPc": b.get("url_pc") or url})
    return out


def _payload(t, creds, phone, text, values, buttons):
    """솔라피 메시지 한 건"""
    if t["channel"] == "ata":
        variables = {f"#{{{k}}}": str(values.get(k, "")) for k in t["variables"]}
        fallback = _render(t["fallback_content"], values) if t["fallback_content"] else text
        msg = {
            "to": phone, "from": creds["sender"], "type": "ATA", "text": fallback,
            "kakaoOptions": {"pfId": creds["pf_id"], "templateId": t["solapi_template_id"], "variables": variables,
                             "disableSms": not (t["fallback_enabled"] and creds["sender"])},
        }
        return msg, "ata"
    if t["channel"] == "bms":
        bms = {"targeting": t["targeting"], "chatBubbleType": "TEXT"}
        links = _bms_buttons(buttons)
        if links:
            bms["buttons"] = links
        return {
            "to": phone, "from": creds["sender"], "type": "BMS_FREE", "text": text,
            "kakaoOptions": {"pfId": creds["pf_id"], "bms": bms},
        }, "bms"
    lms = _is_lms(text)
    return {"to": phone, "from": creds["sender"], "type": "LMS" if lms else "SMS", "text": text,
            **({"subject": t["title"][:40]} if lms else {})}, ("lms" if lms else "sms")


def _ad_quiet_now():
    h = datetime.now(KST).hour
    return h >= AD_QUIET_HOURS[0] or h < AD_QUIET_HOURS[1]


def send(trigger_code, branch_id, recipients, source_type=None, source_id=None, automatic=False,
         sent_by=None, is_test=False, resend_of_id=None, raise_config_error=False, scheduled_at=None):
    """발송하고 로그 id 목록을 돌려준다. 자동 발송이 꺼진 템플릿이면 None.

    scheduled_at(aware datetime, 미래)을 주면 '예약'으로만 기록하고, 스케줄러(messages-tick)가 그 시각에 보낸다.
    """
    if scheduled_at is not None and scheduled_at <= datetime.now(timezone.utc):
        scheduled_at = None
    with get_db() as cur:
        t = _get_template(cur, trigger_code=trigger_code)
    if automatic and not (t["auto_send"] and t["is_active"]):
        return None
    common = _common_vars(branch_id) if branch_id else {}
    actor = sent_by if sent_by is not None else (getattr(g, "current_user", None) or {}).get("id")
    ready, reason = _ready(t)
    creds, config_error = None, None
    try:
        need = ("api_key", "sender") if t["channel"] == "sms" else ("api_key", "pf_id")
        creds = solapi_client.require(*need)
    except ApiError as e:
        if raise_config_error:
            raise
        config_error = e.message
    if t["channel"] == "bms" and _ad_quiet_now() and not is_test and scheduled_at is None:
        ready, reason = False, "광고성 메시지는 21:00 ~ 08:00에 보낼 수 없습니다."

    log_ids, batch = [], []
    with get_db() as cur:
        for rcp in recipients:
            values = {**common, **{k: v for k, v in (rcp.get("variables") or {}).items() if v is not None}}
            text = _render(t["content"], values)
            buttons = [{**b, "url_mobile": _render(b.get("url_mobile"), values), "url_pc": _render(b.get("url_pc"), values)} for b in t["buttons"] or []]
            phone = re.sub(r"[^0-9]", "", rcp.get("phone") or "")
            missing = [k for k in t["variables"] if not str(values.get(k, "")).strip()]
            fail = None
            if not ready:
                fail = ("NOT_READY", reason)
            elif config_error:
                fail = ("NOT_CONFIGURED", config_error)
            elif not re.match(r"^01[0-9]{8,9}$", phone):
                fail = ("BAD_PHONE", "휴대폰 번호가 올바르지 않습니다.")
            elif missing:
                fail = ("MISSING_VARIABLE", f"변수 값 없음: {', '.join(missing)}")
            channel = t["channel"] if t["channel"] != "sms" else ("lms" if _is_lms(text) else "sms")
            log_id = _insert_log(
                cur, branch_id=branch_id, template_id=t["id"], trigger_code=t["trigger_code"], template_title=t["title"],
                channel=channel, member_id=rcp.get("member_id"), recipient_name=rcp.get("name"), recipient_phone=phone or None,
                subject=t["title"][:100] if channel == "lms" else None, content=text, buttons=buttons, variables=values,
                source_type=source_type, source_id=source_id,
                status="failed" if fail else ("scheduled" if scheduled_at else "queued"), scheduled_at=scheduled_at,
                fail_code=fail[0] if fail else None, fail_reason=fail[1][:255] if fail else None,
                resend_of_id=resend_of_id, is_test=is_test, sent_by=actor, cost=None,
            )
            log_ids.append(log_id)
            if not fail and not scheduled_at:
                msg, _ch = _payload(t, creds, phone, text, values, buttons)
                batch.append((log_id, msg))
    if batch:
        _dispatch(batch)
    return log_ids


def _dispatch(batch):
    """솔라피로 보내고 로그에 그룹・메시지 ID를 적는다. 실패해도 예외를 던지지 않는다."""
    now = datetime.now(timezone.utc)
    for log_id, m in batch:
        m["customFields"] = {"logId": str(log_id)}  # 결과 조회 때 로그와 맞추는 키
    try:
        body = solapi_client.send_many([m for _, m in batch])
    except (SolapiError, ApiError) as e:
        code, msg = getattr(e, "code", "SOLAPI_ERROR"), getattr(e, "message", str(e))
        with get_db() as cur:
            for log_id, _ in batch:
                _update_log(cur, log_id, status="failed", fail_code=str(code)[:50], fail_reason=msg[:255])
        return
    group_id = (body.get("groupInfo") or {}).get("groupId")
    ok = body.get("messageList") or []
    failed = body.get("failedMessageList") or []
    with get_db() as cur:
        for i, (log_id, _) in enumerate(batch):
            item = ok[i] if i < len(ok) else None
            # 접수 실패 목록은 받는 번호로 맞춘다
            fail = next((f for f in failed if f.get("to") == batch[i][1]["to"]), None) if not item else None
            if fail:
                _update_log(cur, log_id, status="failed", solapi_group_id=group_id, fail_code=str(fail.get("statusCode"))[:50],
                            fail_reason=(fail.get("statusMessage") or "")[:255], sent_at=now)
            else:
                _update_log(cur, log_id, status="queued", solapi_group_id=group_id,
                            solapi_message_id=(item or {}).get("messageId"), sent_at=now)


def cancel_scheduled(source_type, source_id, trigger_codes=None):
    """원래 기록이 취소・변경되면 예약 발송을 취소한다(26 예약취소)."""
    with get_db() as cur:
        cur.execute(
            """UPDATE ankle_breaker.message_logs SET status = 'cancelled'
                WHERE status = 'scheduled' AND source_type = %s AND source_id = %s
                  AND (%s::text[] IS NULL OR trigger_code = ANY(%s))""",
            (source_type, source_id, trigger_codes, trigger_codes),
        )
        return cur.rowcount


def dispatch_due(limit=200):
    """예약 시각이 된 메시지를 보낸다(스케줄러가 매분 부름). 그 사이 템플릿이 준비 안 되면 실패로 기록."""
    with get_db() as cur:
        cur.execute(
            """SELECT * FROM ankle_breaker.message_logs
                WHERE status = 'scheduled' AND scheduled_at <= now() ORDER BY scheduled_at, id LIMIT %s FOR UPDATE SKIP LOCKED""",
            (limit,),
        )
        rows = cur.fetchall()
        if not rows:
            return 0
        cur.execute(
            "UPDATE ankle_breaker.message_logs SET status = 'queued' WHERE id = ANY(%s)", ([r["id"] for r in rows],)
        )
    batch = []
    for r in rows:
        with get_db() as cur:
            try:
                t = _get_template(cur, r["template_id"]) if r["template_id"] else None
            except ApiError:
                t = None
        fail = None
        if not t:
            fail = ("NOT_READY", "템플릿이 없습니다.")
        else:
            ready, reason = _ready(t)
            if not ready:
                fail = ("NOT_READY", reason)
            elif t["channel"] == "bms" and _ad_quiet_now():
                fail = ("QUIET_HOURS", "광고성 메시지는 21:00 ~ 08:00에 보낼 수 없습니다.")
        creds = None
        if not fail:
            try:
                creds = solapi_client.require(*(("api_key", "sender") if t["channel"] == "sms" else ("api_key", "pf_id")))
            except ApiError as e:
                fail = ("NOT_CONFIGURED", e.message)
        if fail:
            with get_db() as cur:
                _update_log(cur, r["id"], status="failed", fail_code=fail[0], fail_reason=fail[1][:255])
            continue
        msg, _ch = _payload(t, creds, r["recipient_phone"], r["content"], r["variables"] or {}, r["buttons"] or [])
        batch.append((r["id"], msg))
    if batch:
        _dispatch(batch)
    return len(rows)


def tick():
    """스케줄러 한 번: 예약 발송 → 결과 받기. 매시 정각에는 2년 지난 기록 파기."""
    sent = dispatch_due()
    updated = refresh_results()
    anonymized = anonymize_old() if datetime.now(KST).minute == 0 else 0
    return {"dispatched": sent, "results": updated, "anonymized": anonymized}


def _result_status(m, channel):
    """솔라피 메시지 결과 → (상태, 대체발송 상태, 실패 코드, 사유)"""
    code = str(m.get("statusCode") or "")
    if code.startswith(("2", "3")) or not code:
        return "queued", None, None, None
    sent_type = (m.get("type") or "").upper()
    replaced = bool(m.get("replacement")) or (channel in ("ata", "bms") and sent_type in ("SMS", "LMS"))
    if code == "4000":
        return ("fallback_sent", "sent", None, None) if replaced else ("sent", None, None, None)
    return "failed", ("failed" if replaced else None), code, (m.get("reason") or m.get("statusMessage") or "")[:255]


def refresh_results(branch_ids=None, limit=200):
    """접수(queued) 상태 로그의 결과를 솔라피에서 받아 갱신한다."""
    with get_db() as cur:
        cur.execute(
            """SELECT id, channel, solapi_group_id, solapi_message_id, recipient_phone FROM ankle_breaker.message_logs
                WHERE status = 'queued' AND solapi_group_id IS NOT NULL
                  AND (%s::bigint[] IS NULL OR branch_id = ANY(%s))
                ORDER BY id LIMIT %s""",
            (branch_ids, branch_ids, limit),
        )
        rows = cur.fetchall()
    groups = {}
    for r in rows:
        groups.setdefault(r["solapi_group_id"], []).append(r)
    updated = 0
    for gid, logs in groups.items():
        try:
            body = solapi_client.group_messages(gid)
        except (SolapiError, ApiError) as e:
            logger.warning("solapi result %s: %s", gid, getattr(e, "code", e))
            continue
        ml = body.get("messageList") or {}
        msgs = list(ml.values()) if isinstance(ml, dict) else list(ml)
        by_id = {m.get("messageId"): m for m in msgs}
        by_log = {str((m.get("customFields") or {}).get("logId")): m for m in msgs if (m.get("customFields") or {}).get("logId")}
        by_to = {}
        for m in msgs:
            by_to.setdefault(m.get("to"), []).append(m)
        with get_db() as cur:
            for r in logs:
                # 접수 응답에 메시지 ID가 없을 수 있어 로그 ID(customFields) → 받는 번호(한 건일 때) 순으로 맞춘다
                m = by_id.get(r["solapi_message_id"]) or by_log.get(str(r["id"]))
                if not m:
                    same = by_to.get(r["recipient_phone"]) or []
                    m = same[0] if len(same) == 1 and len(logs) == 1 else None
                if not m:
                    continue
                if not r["solapi_message_id"] and m.get("messageId"):
                    _update_log(cur, r["id"], solapi_message_id=m["messageId"])
                status, fb, code, reason = _result_status(m, r["channel"])
                if status == "queued":
                    _update_log(cur, r["id"], result_checked_at=datetime.now(timezone.utc))
                    continue
                _update_log(cur, r["id"], status=status, fallback_status=fb, fail_code=code, fail_reason=reason,
                            cost=UNIT_COST.get(r["channel"]), result_checked_at=datetime.now(timezone.utc))
                updated += 1
    return updated


# ── 발송 기록 ─────────────────────────────────────────────────────────────

def _log(r, full=False):
    return {
        "id": r["id"],
        "branch_id": r["branch_id"],
        "created_at": iso(r["created_at"]),
        "sent_at": iso(r["sent_at"]),
        "scheduled_at": iso(r["scheduled_at"]),
        "trigger_code": r["trigger_code"],
        "template_id": r["template_id"],
        "template_title": r["template_title"],
        "channel": r["channel"],
        "recipient_name": r["recipient_name"],
        "recipient_phone": r["recipient_phone"] if full else _mask(r["recipient_phone"]),
        "source_type": r["source_type"],
        "source_id": r["source_id"],
        "status": r["status"],
        "fail_code": r["fail_code"],
        "fail_reason": r["fail_reason"],
        "fallback_status": r["fallback_status"],
        "is_test": r["is_test"],
        "sent_by_name": r["sent_by_name"] if r["sent_by"] else "시스템",
        "resend_of_id": r["resend_of_id"],
        "anonymized": r["anonymized_at"] is not None,
        **({"subject": r["subject"], "content": r["content"], "buttons": r["buttons"] or []} if full else {}),
    }


_LOG_FROM = """
      FROM ankle_breaker.message_logs l LEFT JOIN ankle_breaker.staff s ON s.id = l.sent_by
"""


def _log_filters(branch_id, start, end, f):
    where = ["l.branch_id = %(b)s", "l.created_at >= %(start)s", "l.created_at < %(end)s"]
    p = {"b": branch_id, "start": start, "end": end + timedelta(days=1)}
    if f.get("channel") in LOG_CHANNELS:
        where.append("l.channel = %(channel)s")
        p["channel"] = f["channel"]
    if f.get("trigger_code"):
        where.append("l.trigger_code = %(trigger)s")
        p["trigger"] = f["trigger_code"]
    if f.get("status") in STATUSES:
        where.append("l.status = %(status)s")
        p["status"] = f["status"]
    if f.get("q"):
        where.append("(l.recipient_name ILIKE %(q)s OR l.recipient_phone LIKE %(qd)s)")
        p["q"] = f"%{f['q']}%"
        p["qd"] = f"%{re.sub(r'[^0-9]', '', f['q']) or '__none__'}%"
    return " AND ".join(where), p


def list_logs(branch_id, start, end, f, page=1, size=20):
    if start is None or end is None or end < start:
        raise ApiError(400, "VALIDATION_ERROR", "조회 기간을 확인하세요.")
    where, p = _log_filters(branch_id, start, end, f)
    size = max(1, min(100, size))
    with get_db() as cur:
        cur.execute(
            f"""SELECT count(*) AS n,
                       count(*) FILTER (WHERE l.status IN ('sent', 'fallback_sent')) AS ok,
                       count(*) FILTER (WHERE l.status = 'failed') AS failed,
                       count(*) FILTER (WHERE l.status = 'queued') AS queued
                  {_LOG_FROM} WHERE {where}""",
            p,
        )
        agg = cur.fetchone()
        cur.execute(
            f"""SELECT l.channel, count(*) AS n,
                       count(*) FILTER (WHERE l.status IN ('sent', 'fallback_sent', 'queued')) AS billable
                  {_LOG_FROM} WHERE {where} GROUP BY l.channel""",
            p,
        )
        rows = cur.fetchall()
        by_channel = {r["channel"]: r["n"] for r in rows}
        # 예상 비용 = 종류별 단가 × (성공・접수 건수). 대체 발송은 문자 단가가 더 들 수 있다.
        estimated = sum(UNIT_COST.get(r["channel"], 0) * r["billable"] for r in rows)
        cur.execute(
            f"SELECT l.*, s.name AS sent_by_name {_LOG_FROM} WHERE {where} ORDER BY l.created_at DESC, l.id DESC LIMIT %(limit)s OFFSET %(offset)s",
            {**p, "limit": size, "offset": (max(1, page) - 1) * size},
        )
        items = [_log(r) for r in cur.fetchall()]
    done = agg["ok"] + agg["failed"]
    return {
        "items": items,
        "total": agg["n"],
        "page": page,
        "size": size,
        "stats": {
            "total": agg["n"],
            "sent": agg["ok"],
            "failed": agg["failed"],
            "queued": agg["queued"],
            "success_rate": round(agg["ok"] * 100 / done, 1) if done else None,
            "by_channel": by_channel,
            "estimated_cost": estimated,
        },
    }


def get_log(branch_id, log_id):
    with get_db() as cur:
        cur.execute(f"SELECT l.*, s.name AS sent_by_name {_LOG_FROM} WHERE l.id = %s AND l.branch_id = %s", (log_id, branch_id))
        row = cur.fetchone()
    if not row:
        raise ApiError(404, "NOT_FOUND", "발송 기록을 찾을 수 없습니다.")
    return _log(row, full=True)


def resend(branch_id, log_id, confirm_duplicate=False):
    with get_db() as cur:
        cur.execute("SELECT * FROM ankle_breaker.message_logs WHERE id = %s AND branch_id = %s", (log_id, branch_id))
        row = cur.fetchone()
        if not row:
            raise ApiError(404, "NOT_FOUND", "발송 기록을 찾을 수 없습니다.")
        if row["status"] != "failed":
            raise ApiError(409, "CONFLICT", "실패한 메시지만 다시 보낼 수 있습니다.")
        if row["anonymized_at"] or not row["recipient_phone"]:
            raise ApiError(409, "CONFLICT", "보관 기간이 지나 다시 보낼 수 없습니다.")
        if not row["trigger_code"]:
            raise ApiError(409, "CONFLICT", "템플릿 정보가 없어 다시 보낼 수 없습니다.")
        if row["source_type"] and not confirm_duplicate:
            cur.execute(
                """SELECT 1 FROM ankle_breaker.message_logs WHERE trigger_code = %s AND source_type = %s AND source_id = %s
                      AND status IN ('sent', 'fallback_sent', 'queued') AND NOT is_test LIMIT 1""",
                (row["trigger_code"], row["source_type"], row["source_id"]),
            )
            if cur.fetchone():
                raise ApiError(409, "DUPLICATE", "같은 기록으로 이미 보낸 메시지가 있습니다. 그래도 보낼까요?")
    ids = send(row["trigger_code"], branch_id,
               [{"name": row["recipient_name"], "phone": row["recipient_phone"], "member_id": row["member_id"], "variables": row["variables"] or {}}],
               source_type=row["source_type"], source_id=row["source_id"], resend_of_id=log_id, is_test=row["is_test"],
               raise_config_error=True)
    return get_log(branch_id, ids[0])


def test_send(branch_id, template_id, data):
    """로그인한 스태프 휴대폰으로 테스트 발송(로그는 테스트로 표시)"""
    me = g.current_user
    phone = (data.get("phone") if isinstance(data, dict) else None) or me.get("phone")
    if not phone:
        raise ApiError(400, "VALIDATION_ERROR", "내 정보에 휴대폰 번호가 없습니다. 받을 번호를 입력하세요.", {"phone": "받을 번호를 입력하세요."})
    variables = data.get("variables") if isinstance(data, dict) and isinstance(data.get("variables"), dict) else {}
    with get_db() as cur:
        t = _get_template(cur, template_id)
    ids = send(t["trigger_code"], branch_id, [{"name": me["name"], "phone": phone, "variables": variables}],
               is_test=True, raise_config_error=True)
    return get_log(branch_id, ids[0])


def anonymize_old():
    """보관 2년이 지난 로그의 본문・번호・변수를 지운다(26 보관)."""
    with get_db() as cur:
        cur.execute(
            """UPDATE ankle_breaker.message_logs
                  SET recipient_phone = NULL, content = NULL, variables = NULL, buttons = '[]', anonymized_at = now()
                WHERE anonymized_at IS NULL AND created_at < now() - %s * interval '1 day'""",
            (RETENTION_DAYS,),
        )
        return cur.rowcount


def options():
    return {
        "channels": [{"value": k, "label": v} for k, v in CHANNELS.items()],
        "log_channels": [{"value": k, "label": v} for k, v in LOG_CHANNELS.items()],
        "statuses": [{"value": k, "label": v} for k, v in STATUSES.items()],
        "review": [{"value": k, "label": v} for k, v in REVIEW.items()],
        "targeting": [{"value": k, "label": f"{k} · {v}"} for k, v in TARGETING.items()],
        "common_variables": list(COMMON_VARIABLES),
        "setup": solapi_client.status(),
    }
