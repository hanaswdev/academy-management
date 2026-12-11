"""운영현황(30_DASHBOARD.md). 다른 기능의 데이터를 조회만 한다.

- 지점: 현재 지점, 원장은 전 지점 합산(branches 여러 개).
- 위젯・알림은 로그인한 사용자의 메뉴 권한으로 거른다(메뉴 code).
- 토스 정산(PG 정산 조회 실패)은 결제를 붙일 때 더한다.
"""
import logging
from datetime import date, datetime, timedelta

from flask import g

from handler.db_handler import get_db
from services import finance_service, schedule_service
from services.menu_service import can_access, is_owner
from utils.clock import KST, now as kst_now, today as kst_today

log = logging.getLogger(__name__)
TOP = 5


def _d(v):
    return v.isoformat() if v else None


def _hm(t):
    return t.strftime("%H:%M") if t else None


def _month_start(d, back=0):
    y, m = divmod(d.year * 12 + d.month - 1 - back, 12)
    return date(y, m + 1, 1)


def _month_end(d):
    return _month_start(d, -1) - timedelta(days=1)


def _same_day_prev_month(d):
    first = _month_start(d, 1)
    return min(d.replace(year=first.year, month=first.month, day=1) + timedelta(days=d.day - 1), _month_end(first))


def _can(code, branches):
    return any(can_access(g.current_user, b, code) for b in branches)


def branches_for(branch_id, all_branches):
    """보기 대상 지점. 전 지점 합산은 원장만."""
    if all_branches and is_owner(g.current_user):
        return [b["id"] for b in g.branches]
    return [branch_id]


def _branch_names(branches):
    return {b["id"]: b["name"] for b in g.branches if b["id"] in branches}


# ── 1. 오늘 할 일 ────────────────────────────────────────────────────────

def _alert(key, label, menu, link, items, count=None):
    return {"key": key, "label": label, "menu": menu, "link": link, "count": len(items) if count is None else count, "items": items[:TOP]}


def _safe(fn, *a):
    try:
        return fn(*a)
    except Exception:  # 다른 기능의 오류가 운영현황 전체를 막지 않게 한다
        log.exception("dashboard source failed: %s", getattr(fn, "__name__", fn))
        return []


def _receivable_alert(branches):
    rec = finance_service.receivables(branches)
    items = [{"title": f"{i['source']} · {i['target']}", "sub": f"{i['description']} · {i['amount']:,}원 · {i['base_label']} {i['base_date']}",
              "link": i["link"]} for i in rec["items"]]
    a = _alert("receivable", "미수금", "dashboard_finance", "/dashboard/finance", items)
    a["amount"] = rec["total"]
    return a


def _sql_alerts(cur, branches, today, now):
    out = []
    b = branches

    # 예약금 미입금: 예약대기로 24시간 이상
    cur.execute(
        """SELECT id, reservee_name, rental_date, start_time, created_at FROM ankle_breaker.rental_reservations
            WHERE branch_id = ANY(%s) AND status = 'pending' AND deposit_paid_on IS NULL AND created_at <= %s
            ORDER BY created_at""",
        (b, now - timedelta(hours=24)),
    )
    out.append(_alert("rental_deposit", "예약금 미입금", "rental_reservations", "/rental/reservations",
                      [{"title": r["reservee_name"], "sub": f"이용 {r['rental_date']} {_hm(r['start_time'])} · 예약 {r['created_at'].astimezone(KST):%m-%d %H:%M}"}
                       for r in cur.fetchall()]))

    # 재등록 대상: 남은 회차 2회 이하(결제완료・입금대기, 체험 제외, 대표 등록 기준)
    cur.execute(
        """SELECT e.id, m.id AS member_id, m.name, e.end_date,
                  count(*) FILTER (WHERE es.status IN ('active', 'carryover_pending', 'extend_pending')
                                    AND es.attendance IS NULL
                                    AND (cs.id IS NULL OR cs.session_date > %(t)s OR cs.status = 'scheduled' AND cs.session_date = %(t)s)) AS remaining
             FROM ankle_breaker.enrollments e
             JOIN ankle_breaker.members m ON m.id = e.member_id
             JOIN ankle_breaker.enrollment_sessions es ON es.enrollment_id = e.id
             LEFT JOIN ankle_breaker.class_sessions cs ON cs.id = es.session_id
            WHERE e.branch_id = ANY(%(b)s) AND NOT e.is_trial AND e.status IN ('waiting_payment', 'paid')
              AND NOT EXISTS (SELECT 1 FROM ankle_breaker.enrollments n
                               WHERE n.member_id = e.member_id AND n.id <> e.id AND NOT n.is_trial
                                 AND n.status IN ('waiting_payment', 'paid') AND n.start_date > e.start_date)
            GROUP BY e.id, m.id, m.name, e.end_date
           HAVING count(*) FILTER (WHERE es.status IN ('active', 'carryover_pending', 'extend_pending') AND es.attendance IS NULL
                                    AND (cs.id IS NULL OR cs.session_date > %(t)s OR cs.status = 'scheduled' AND cs.session_date = %(t)s)) <= 2
            ORDER BY e.end_date""",
        {"b": b, "t": today},
    )
    out.append(_alert("reenroll", "재등록 대상", "member_members", "/member/members",
                      [{"title": r["name"], "sub": f"남은 회차 {r['remaining']}회 · 종료 {r['end_date']}", "link": f"/member/members?member={r['member_id']}"}
                       for r in cur.fetchall()]))

    # 체험 후 미등록(최근 14일에 체험 종료)
    cur.execute(
        """SELECT m.id, m.name, max(e.end_date) AS trial_on
             FROM ankle_breaker.enrollments e JOIN ankle_breaker.members m ON m.id = e.member_id
            WHERE e.branch_id = ANY(%(b)s) AND e.is_trial AND e.status <> 'cancelled'
              AND e.end_date < %(t)s AND e.end_date >= %(since)s
              AND NOT EXISTS (SELECT 1 FROM ankle_breaker.enrollments n WHERE n.member_id = m.id AND NOT n.is_trial AND n.status <> 'cancelled')
            GROUP BY m.id, m.name ORDER BY trial_on DESC""",
        {"b": b, "t": today, "since": today - timedelta(days=14)},
    )
    out.append(_alert("trial_no_enroll", "체험 후 미등록", "member_members", "/member/members",
                      [{"title": r["name"], "sub": f"체험 {r['trial_on']}", "link": f"/member/members?member={r['id']}"} for r in cur.fetchall()]))

    # 상담 후속 연락
    cur.execute(
        """SELECT id, counselor_name, student_name, next_contact_on FROM ankle_breaker.counsels
            WHERE branch_id = ANY(%s) AND next_contact_on <= %s AND status IN ('consulting', 'trial_scheduled')
            ORDER BY next_contact_on""",
        (b, today),
    )
    out.append(_alert("counsel_followup", "상담 후속 연락", "member_counsel", "/member/counsel",
                      [{"title": f"{r['counselor_name']} · {r['student_name']}", "sub": f"다음 연락일 {r['next_contact_on']}"} for r in cur.fetchall()]))

    # 차량 보험 만기 임박(30일 이내, 그 차량의 최신 보험)
    cur.execute(
        """SELECT DISTINCT ON (v.id) v.id, v.plate_no, v.model, i.insurer, i.end_date
             FROM ankle_breaker.vehicles v JOIN ankle_breaker.vehicle_insurances i ON i.vehicle_id = v.id
            WHERE v.branch_id = ANY(%s) AND v.is_active
            ORDER BY v.id, i.end_date DESC""",
        (b,),
    )
    ins = [r for r in cur.fetchall() if r["end_date"] <= today + timedelta(days=30)]
    out.append(_alert("insurance", "차량 보험 만기 임박", "vehicle_management", "/vehicle/management",
                      [{"title": f"{r['model'] or ''} {r['plate_no']}".strip(), "sub": f"{r['insurer'] or '보험'} · 만기 {r['end_date']}{' (지남)' if r['end_date'] < today else ''}"}
                       for r in sorted(ins, key=lambda r: r["end_date"])]))

    # 현수막 철거 예정(3일 이내 / 지남)
    cur.execute(
        """SELECT i.id, i.remove_on, i.location, bn.title FROM ankle_breaker.banner_installations i
             JOIN ankle_breaker.banners bn ON bn.id = i.banner_id
            WHERE i.branch_id = ANY(%s) AND i.status = 'active' AND i.removed_on IS NULL AND i.remove_on <= %s
            ORDER BY i.remove_on""",
        (b, today + timedelta(days=3)),
    )
    out.append(_alert("banner_remove", "현수막 철거 예정", "promotion_banners", "/promotion/banners",
                      [{"title": r["title"], "sub": f"{r['location'] or '-'} · 철거 {r['remove_on']}{' (지남)' if r['remove_on'] < today else ''}"} for r in cur.fetchall()]))

    # 이월 기한 임박(7일 이내)
    cur.execute(
        """SELECT es.id, es.carryover_deadline, m.id AS member_id, m.name FROM ankle_breaker.enrollment_sessions es
             JOIN ankle_breaker.enrollments e ON e.id = es.enrollment_id JOIN ankle_breaker.members m ON m.id = e.member_id
            WHERE e.branch_id = ANY(%s) AND es.status = 'carryover_pending' AND es.carryover_deadline <= %s
            ORDER BY es.carryover_deadline""",
        (b, today + timedelta(days=7)),
    )
    out.append(_alert("carryover", "이월 기한 임박", "member_members", "/member/members",
                      [{"title": r["name"], "sub": f"이월 기한 {r['carryover_deadline']}", "link": f"/member/members?member={r['member_id']}"} for r in cur.fetchall()]))

    # 유니폼 수령 대기(입고 7일 이상 미전달)
    cur.execute(
        """SELECT r.id, m.name, r.uniform_type, r.item, vo.arrived_on FROM ankle_breaker.uniform_requests r
             JOIN ankle_breaker.members m ON m.id = r.member_id
             JOIN ankle_breaker.uniform_vendor_orders vo ON vo.id = r.vendor_order_id
            WHERE r.branch_id = ANY(%s) AND r.status = 'arrived' AND vo.arrived_on <= %s ORDER BY vo.arrived_on""",
        (b, today - timedelta(days=7)),
    )
    out.append(_alert("uniform_pickup", "유니폼 수령 대기", "uniform", "/uniform",
                      [{"title": r["name"], "sub": f"{r['uniform_type']} · 입고 {r['arrived_on']}"} for r in cur.fetchall()]))

    # 메시지 발송 실패(최근 24시간, 대체 발송도 실패)
    cur.execute(
        """SELECT l.id, l.recipient_name, l.created_at, l.template_title AS template_name FROM ankle_breaker.message_logs l
            WHERE l.branch_id = ANY(%s) AND l.status = 'failed' AND NOT l.is_test
              AND COALESCE(l.fallback_status, 'failed') = 'failed' AND l.created_at >= %s
            ORDER BY l.created_at DESC""",
        (b, now - timedelta(hours=24)),
    )
    out.append(_alert("message_failed", "메시지 발송 실패", "message_history", "/message/history",
                      [{"title": r["recipient_name"] or "-", "sub": f"{r['template_name'] or '메시지'} · {r['created_at'].astimezone(KST):%m-%d %H:%M}"} for r in cur.fetchall()]))
    return out


def _vehicle_alert(branches, today):
    from services import shuttle_service

    items = []
    with get_db() as cur:
        for b in branches:
            for v in shuttle_service._vehicles(cur, b):
                due, _unknown = shuttle_service._due_items(cur, v, today)
                for i in due:
                    items.append({"title": f"{v['label']} · {i['name']}", "sub": i["reason"]})
                if v["open_issues"]:
                    items.append({"title": f"{v['label']} · 점검 이상", "sub": f"해결 안 된 이상 {v['open_issues']}건"})
    return _alert("vehicle", "차량 정비 필요", "coach_shuttle", "/coach/shuttle", items)


def _module_alerts(branches, today, now):
    from services import coach_schedule_service, coach_students_service, facility_inspection_service

    out = []
    unchecked = []
    for b in branches:
        unchecked += _safe(coach_students_service.unchecked, b, now)
    out.append(_alert("attendance", "출석 미체크", "coach_students", "/coach/students",
                      [{"title": f"{u['title']}", "sub": f"{u['date']} {u['start_time']} · {u.get('coach_name') or '-'} · 미체크 {u['unchecked']}명",
                        "link": f"/coach/students?date={u['date']}&session={u['session_id']}"} for u in unchecked]))
    fac = []
    for b in branches:
        fac += [{"title": f"{x['location_name']} · {x['title']}", "sub": f"미완료 · {x['period_label']}"} for x in _safe(facility_inspection_service.overdue, b, today)]
        fac += [{"title": f"{x.get('location_name') or ''} · {x.get('title') or x.get('item_title') or '항목'}".strip(" ·"), "sub": f"이상 있음 · {x.get('note') or ''}".rstrip(" ·")}
                for x in _safe(facility_inspection_service.recent_issues, b, today)]
    out.append(_alert("facility", "시설 점검 미완료・이상", "coach_facility_inspection", "/coach/facility-inspection", fac))
    out.append(_safe(_vehicle_alert, branches, today) or _alert("vehicle", "차량 정비 필요", "coach_shuttle", "/coach/shuttle", []))
    off = []
    for b in branches:
        off += _safe(coach_schedule_service.off_conflicts, b, today, today + timedelta(days=14))
    out.append(_alert("coach_off", "코치 휴무 충돌", "class_schedule", "/class/schedule",
                      [{"title": f"{x['coach_name']} · {x['title']}", "sub": f"{x['date']} {x['start_time']} 휴무와 겹침"} for x in off]))
    return out


def alerts(branch_id, all_branches=False):
    branches = branches_for(branch_id, all_branches)
    today, now = kst_today(), kst_now()
    items = []
    if _can("dashboard_finance", branches):
        items.append(_safe(_receivable_alert, branches) or _alert("receivable", "미수금", "dashboard_finance", "/dashboard/finance", []))
    with get_db() as cur:
        items += _sql_alerts(cur, branches, today, now)
    items += _module_alerts(branches, today, now)
    order = ["receivable", "rental_deposit", "reenroll", "trial_no_enroll", "counsel_followup", "attendance", "facility", "vehicle",
             "insurance", "banner_remove", "carryover", "uniform_pickup", "message_failed", "coach_off"]
    visible = [a for a in items if a["count"] > 0 and _can(a["menu"], branches)]
    visible.sort(key=lambda a: order.index(a["key"]) if a["key"] in order else 99)
    return {"items": visible, "updated_at": now.isoformat()}


# ── 2. 핵심 지표 ─────────────────────────────────────────────────────────

def _active_students(cur, branches, day):
    """결제완료(수강완료 포함) 수강 기간 안의 멤버. 입금대기・체험 제외(2026-11-27 결정)"""
    cur.execute(
        """SELECT count(DISTINCT e.member_id) AS n FROM ankle_breaker.enrollments e
            WHERE e.branch_id = ANY(%s) AND NOT e.is_trial AND e.status IN ('paid', 'completed')
              AND e.start_date <= %s AND e.end_date >= %s""",
        (branches, day, day),
    )
    return cur.fetchone()["n"]


def _new_members(cur, branches, start, end):
    cur.execute(
        """SELECT count(*) AS n FROM (
             SELECT e.member_id, min(e.paid_on) AS first_paid FROM ankle_breaker.enrollments e
              WHERE e.branch_id = ANY(%s) AND NOT e.is_trial AND e.paid_on IS NOT NULL
              GROUP BY e.member_id) x
            WHERE x.first_paid BETWEEN %s AND %s""",
        (branches, start, end),
    )
    return cur.fetchone()["n"]


def _trial_conversion(cur, branches, start, end):
    cur.execute(
        """SELECT count(DISTINCT t.member_id) AS trials,
                  count(DISTINCT t.member_id) FILTER (WHERE EXISTS (
                      SELECT 1 FROM ankle_breaker.enrollments n WHERE n.member_id = t.member_id AND NOT n.is_trial
                         AND n.status NOT IN ('cancelled') AND n.created_at >= t.created_at)) AS converted
             FROM ankle_breaker.enrollments t
            WHERE t.branch_id = ANY(%s) AND t.is_trial AND t.status <> 'cancelled' AND t.start_date BETWEEN %s AND %s""",
        (branches, start, end),
    )
    r = cur.fetchone()
    return (r["converted"] * 100 // r["trials"]) if r["trials"] else None, r["trials"]


def _reenroll_rate(cur, branches, start, end):
    cur.execute(
        """SELECT count(DISTINCT e.member_id) AS ended,
                  count(DISTINCT e.member_id) FILTER (WHERE EXISTS (
                      SELECT 1 FROM ankle_breaker.enrollments n WHERE n.member_id = e.member_id AND n.id <> e.id AND NOT n.is_trial
                         AND n.status NOT IN ('cancelled') AND n.start_date > e.start_date)) AS renewed
             FROM ankle_breaker.enrollments e
            WHERE e.branch_id = ANY(%s) AND NOT e.is_trial AND e.status IN ('paid', 'completed') AND e.end_date BETWEEN %s AND %s""",
        (branches, start, end),
    )
    r = cur.fetchone()
    return (r["renewed"] * 100 // r["ended"]) if r["ended"] else None, r["ended"]


def _attendance_rate(cur, branches, start, end, now):
    """24의 출석률: (출석 + 지각) ÷ 진행한 회차(끝났거나 체크함), 옮긴 회차 제외"""
    cur.execute(
        """SELECT count(*) FILTER (WHERE es.attendance IN ('present', 'late')) AS attended, count(*) AS held
             FROM ankle_breaker.enrollment_sessions es
             JOIN ankle_breaker.enrollments e ON e.id = es.enrollment_id
             JOIN ankle_breaker.class_sessions cs ON cs.id = es.session_id
            WHERE e.branch_id = ANY(%s) AND es.status = 'active' AND cs.status <> 'cancelled'
              AND cs.session_date BETWEEN %s AND %s
              AND (es.attendance IS NOT NULL OR (cs.session_date + cs.end_time) <= %s)""",
        (branches, start, end, now.astimezone(KST).replace(tzinfo=None)),
    )
    r = cur.fetchone()
    return (r["attended"] * 100 // r["held"]) if r["held"] else None


def _kpi(key, label, value, unit, prev=None, help_text="", link=None, menu=None):
    return {"key": key, "label": label, "value": value, "unit": unit, "previous": prev, "help": help_text, "link": link, "menu": menu}


def kpis(branch_id, all_branches=False):
    branches = branches_for(branch_id, all_branches)
    today, now = kst_today(), kst_now()
    m0, pm0 = _month_start(today), _month_start(today, 1)
    pm_same = _same_day_prev_month(today)
    out = []
    with get_db() as cur:
        if _can("member_members", branches):
            out.append(_kpi("students", "수강생 수", _active_students(cur, branches, today), "명", _active_students(cur, branches, pm_same),
                            "오늘 수강 기간 안에 있는 결제완료 멤버(입금대기・체험 제외). 지난달 같은 날과 비교", "/member/members", "member_members"))
            out.append(_kpi("new", "이번 달 신규 등록", _new_members(cur, branches, m0, today), "명", _new_members(cur, branches, pm0, pm_same),
                            "이번 달에 첫 수강료 결제를 확인한 멤버. 지난달 같은 기간과 비교", "/member/members", "member_members"))
            conv, n = _trial_conversion(cur, branches, today - timedelta(days=91), today)
            pconv, _ = _trial_conversion(cur, branches, today - timedelta(days=182), today - timedelta(days=92))
            out.append(_kpi("conversion", "체험 → 등록 전환율", conv, "%", pconv, f"최근 3개월 체험한 멤버({n}명) 중 수강 등록한 비율. 직전 3개월과 비교",
                            "/member/members", "member_members"))
            rr, ended = _reenroll_rate(cur, branches, m0, _month_end(today))
            prr, _ = _reenroll_rate(cur, branches, pm0, _month_end(pm0))
            out.append(_kpi("reenroll", "재등록률", rr, "%", prr, f"이번 달 수강이 끝나는 멤버({ended}명) 중 다음 수강을 등록한 비율. 지난달과 비교",
                            "/member/members", "member_members"))
            out.append(_kpi("attendance", "이번 달 출석률", _attendance_rate(cur, branches, m0, today, now), "%",
                            _attendance_rate(cur, branches, pm0, _month_end(pm0), now),
                            "이번 달 진행한 회차의 (출석 + 지각) ÷ 진행 회차. 보강・이월로 옮긴 회차 제외. 지난달과 비교", "/coach/students", "member_members"))
    if _can("dashboard_finance", branches):
        s = finance_service.summary(branches, m0, _month_end(today))
        cur_m, prev_m = s["monthly"][-1], s["monthly"][-2]
        out.append(_kpi("income", "이번 달 수입", cur_m["income"], "원", prev_m["income"], "수입・지출(28)의 완료 거래 합계. 지난달과 비교", "/dashboard/finance", "dashboard_finance"))
        out.append(_kpi("expense", "이번 달 지출", cur_m["expense"], "원", prev_m["expense"], "수입・지출(28)의 완료 거래 합계. 지난달과 비교", "/dashboard/finance", "dashboard_finance"))
        out.append(_kpi("net", "이번 달 순이익", cur_m["net"], "원", prev_m["net"], "수입 − 지출. 지난달과 비교", "/dashboard/finance", "dashboard_finance"))
        out.append(_kpi("receivable", "미수금", s["receivable"]["amount"], "원", None, f"받을 돈 {s['receivable']['count']}건 합계(수강・대관・대회・유니폼)",
                        "/dashboard/finance", "dashboard_finance"))
    return {"items": out, "updated_at": now.isoformat()}


# ── 3. 오늘 일정 ─────────────────────────────────────────────────────────

def today_items(branch_id, all_branches=False):
    branches = branches_for(branch_id, all_branches)
    today = kst_today()
    names = _branch_names(branches) if len(branches) > 1 else {}
    kinds = [k["key"] for k in schedule_service.kinds() if k["key"] not in ("waste", "banner", "brochure")]
    items = []
    for b in branches:
        res = schedule_service.list_schedule(b, today, today, kinds)
        for it in res["items"]:
            it["branch_name"] = names.get(b)
            items.append(it)
        try:
            from services import shuttle_service

            for r in shuttle_service.riders_on(b, today):
                items.append({"key": f"shuttle:{r.get('key') or r['session_id']}", "kind": "shuttle",
                              "title": f"셔틀 {r.get('direction_label') or '등원'} · {r['class_name']}",
                              "sub": f"{r['driver_name']} · 학생 {len(r['riders'])}명", "start_time": r.get("run_time") or r["class_time"],
                              "end_time": None, "all_day": False,
                              "link": "/coach/shuttle", "branch_name": names.get(b)})
        except Exception:
            log.exception("dashboard shuttle failed")
    sids = [it["source_id"] for it in items if it.get("source_type") == "class_session"]
    if sids:
        with get_db() as cur:
            cur.execute(
                """SELECT es.session_id, count(*) AS total, count(es.attendance) AS checked FROM ankle_breaker.enrollment_sessions es
                    WHERE es.session_id = ANY(%s) AND es.status = 'active' GROUP BY es.session_id""",
                (sids,),
            )
            prog = {r["session_id"]: r for r in cur.fetchall()}
        for it in items:
            p = prog.get(it.get("source_id")) if it.get("source_type") == "class_session" else None
            if it.get("source_type") == "class_session":
                it["attendance"] = {"checked": p["checked"], "total": p["total"]} if p else {"checked": 0, "total": 0}
                it["link"] = f"/coach/students?date={today.isoformat()}&session={it['source_id']}"
    labels = {k["key"]: k["label"] for k in schedule_service.kinds()}
    labels["shuttle"] = "셔틀 운행"
    for it in items:
        it["kind_label"] = labels.get(it["kind"], it["kind"])
    items.sort(key=lambda it: (not it.get("all_day"), it.get("start_time") or "", it.get("title") or ""))
    return {"date": today.isoformat(), "items": items}


# ── 4. 차트 ──────────────────────────────────────────────────────────────

def _months(today, n=12):
    return [_month_start(today, i) for i in range(n - 1, -1, -1)]


def _finance_chart(branches, today):
    names = _branch_names(branches)
    s = finance_service.summary(branches, _month_start(today), _month_end(today))
    out = {"monthly": s["monthly"], "by_branch": []}
    if len(branches) > 1:
        for b in branches:
            sb = finance_service.summary([b], _month_start(today), _month_end(today))
            out["by_branch"].append({"branch_id": b, "name": names.get(b), "monthly": sb["monthly"]})
    return out


def _students_chart(cur, branches, today):
    rows = []
    for m in _months(today):
        end = min(_month_end(m), today)
        rows.append({"month": m.strftime("%Y-%m"), "students": _active_students(cur, branches, end),
                     "new": _new_members(cur, branches, m, _month_end(m))})
        cur.execute(
            """SELECT count(DISTINCT e.member_id) AS n FROM ankle_breaker.enrollments e
                WHERE e.branch_id = ANY(%s) AND NOT e.is_trial AND e.status IN ('paid', 'completed', 'refunded')
                  AND e.end_date BETWEEN %s AND %s
                  AND NOT EXISTS (SELECT 1 FROM ankle_breaker.enrollments n WHERE n.member_id = e.member_id AND n.id <> e.id
                                    AND NOT n.is_trial AND n.status NOT IN ('cancelled') AND n.end_date > e.end_date)""",
            (branches, m, _month_end(m)),
        )
        rows[-1]["ended"] = cur.fetchone()["n"]
    return rows


def _counsel_chart(cur, branches, today):
    from services.counsel_service import SOURCES

    cur.execute(
        """SELECT source, count(*) AS counsels, count(*) FILTER (WHERE status = 'registered') AS registered
             FROM ankle_breaker.counsels WHERE branch_id = ANY(%s) AND counseled_at >= %s GROUP BY source ORDER BY counsels DESC""",
        (branches, datetime.combine(today - timedelta(days=91), datetime.min.time(), KST)),
    )
    return [{"source": r["source"], "label": SOURCES.get(r["source"], r["source"]), "counsels": r["counsels"], "registered": r["registered"]}
            for r in cur.fetchall()]


def _class_fill_chart(cur, branches, today):
    cur.execute(
        """SELECT gc.id, gc.name, gc.level, gc.capacity, count(DISTINCT cs.id) AS sessions, count(es.id) AS seats
             FROM ankle_breaker.group_classes gc
             JOIN ankle_breaker.class_sessions cs ON cs.group_class_id = gc.id AND cs.status <> 'cancelled'
                  AND cs.session_date BETWEEN %s AND %s
             LEFT JOIN ankle_breaker.enrollment_sessions es ON es.session_id = cs.id AND es.status = 'active'
            WHERE gc.branch_id = ANY(%s) AND gc.capacity IS NOT NULL
            GROUP BY gc.id, gc.name, gc.level, gc.capacity ORDER BY gc.name, gc.id""",
        (today - timedelta(days=28), today + timedelta(days=28), branches),
    )
    from services.group_class_service import LEVELS

    out = []
    for r in cur.fetchall():
        avg = round(r["seats"] / r["sessions"], 1) if r["sessions"] else 0
        out.append({"class_id": r["id"], "label": f"{r['name']} {LEVELS.get(r['level'], '')}".strip(),
                    "average": avg, "capacity": r["capacity"], "rate": round(avg * 100 / r["capacity"]) if r["capacity"] else None})
    return out


def charts(branch_id, all_branches=False):
    branches = branches_for(branch_id, all_branches)
    today = kst_today()
    out = {}
    if _can("dashboard_finance", branches):
        out["finance"] = _finance_chart(branches, today)
    with get_db() as cur:
        if _can("member_members", branches):
            out["students"] = _students_chart(cur, branches, today)
        if _can("member_counsel", branches):
            out["counsel"] = _counsel_chart(cur, branches, today)
        if _can("class_group", branches) or _can("class_schedule", branches):
            out["class_fill"] = _class_fill_chart(cur, branches, today)
    return out


def overview(branch_id, all_branches=False):
    """한 번에: 알림・지표・오늘 일정・차트"""
    return {
        "alerts": alerts(branch_id, all_branches)["items"],
        "kpis": kpis(branch_id, all_branches)["items"],
        "today": today_items(branch_id, all_branches),
        "charts": charts(branch_id, all_branches),
        "all_branches": bool(all_branches and is_owner(g.current_user)),
        "can_all": is_owner(g.current_user),
        "updated_at": kst_now().isoformat(),
    }
