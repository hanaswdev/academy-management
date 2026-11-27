"""파일 (00_COMMON.md §5).

개인정보 파일은 private_uploads에 두고 권한을 확인한 뒤 GET /api/files/{id}로만 내려준다.
권한: 파일의 지점에 접근할 수 있고, 그 지점에서 파일의 메뉴(menu_code) 권한이 있어야 한다.
"""
from handler.db_handler import get_db
from handler.response_handler import ApiError, iso
from services.menu_service import can_access
from utils import uploads

# feature → (메뉴 code, 지점별 여부)
FEATURES = {
    "vehicle_school_bus": ("vehicle_management", True),
    "vehicle_insurance": ("vehicle_management", True),
    "vehicle_receipt": ("vehicle_management", True),
    "finance_receipt": ("dashboard_finance", True),
    "banner_file": ("promotion_banners", True),
    "brochure_file": ("promotion_brochures", True),
    "competition_bracket": ("competition_matches", False),  # 대회는 학원 공통
    "curriculum_image": ("class_curriculum", False),  # 커리큘럼 과목 대표사진(학원 공통)
    "carryover_proof": ("member_members", True),  # 이월 증빙 서류(19, 개인정보)
    "vehicle_check_photo": ("coach_shuttle", True),  # 셔틀 차량 점검 이상 사진(21)
    "shuttle_receipt": ("coach_shuttle", True),  # 셔틀 정비 완료 영수증(21)
    "facility_check_photo": ("coach_facility_inspection", True),  # 시설 점검 사진(22)
}


# 원래 메뉴 말고도 열 수 있는 메뉴. 셔틀에서 올린 정비 영수증은 차량관리 권한으로도 연다(2026-11-27 결정)
ALSO_READABLE_BY = {"shuttle_receipt": ("vehicle_management",)}


def serialize(row):
    if not row:
        return None
    return {
        "id": row["id"],
        "original_filename": row["original_filename"],
        "content_type": row["content_type"],
        "size_bytes": row["size_bytes"],
        "created_at": iso(row.get("created_at")),
    }


def upload(staff, branch_id, feature, file):
    spec = FEATURES.get(feature)
    if not spec:
        raise ApiError(400, "VALIDATION_ERROR", "알 수 없는 파일 종류입니다.", {"feature": "알 수 없는 파일 종류입니다."})
    menu_code, per_branch = spec
    if not can_access(staff, branch_id, menu_code):
        raise ApiError(403, "FORBIDDEN", "이 메뉴에 접근할 권한이 없습니다.")
    scope = branch_id if per_branch else "common"
    path, content_type, size = uploads.save_private_file(file, feature, scope=scope)
    with get_db() as cur:
        cur.execute(
            """
            INSERT INTO ankle_breaker.files
                   (branch_id, feature, menu_code, path, original_filename, content_type, size_bytes, created_by)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING *
            """,
            (branch_id if per_branch else None, feature, menu_code, path,
             file.filename[:255], content_type, size, staff["id"]),
        )
        return serialize(cur.fetchone())


def get_file(file_id):
    with get_db() as cur:
        cur.execute("SELECT * FROM ankle_breaker.files WHERE id = %s", (file_id,))
        return cur.fetchone()


def check_attachable(file_id, feature, branch_id):
    """다른 기능・지점의 파일을 붙이지 못하게 한다. 문제없으면 file_id(또는 None)를 돌려준다. feature는 하나 또는 튜플"""
    if file_id in (None, ""):
        return None
    row = get_file(file_id) if isinstance(file_id, int) else None
    if not row or row["feature"] not in (feature if isinstance(feature, tuple) else (feature,)) or (row["branch_id"] is not None and row["branch_id"] != branch_id):
        raise ApiError(400, "VALIDATION_ERROR", "첨부 파일이 올바르지 않습니다.", {"file_id": "첨부 파일이 올바르지 않습니다."})
    return row["id"]


def resolve_download(staff, accessible_branches, current_branch_id, file_id):
    """내려받을 수 있으면 (절대 경로, 행)을 돌려준다."""
    row = get_file(file_id)
    if not row:
        raise ApiError(404, "NOT_FOUND", "파일을 찾을 수 없습니다.")
    branch_id = row["branch_id"] or current_branch_id
    if row["branch_id"] is not None and not any(b["id"] == row["branch_id"] for b in accessible_branches):
        raise ApiError(403, "FORBIDDEN", "이 파일을 볼 권한이 없습니다.")
    menus = (row["menu_code"],) + ALSO_READABLE_BY.get(row["feature"], ())
    if not any(can_access(staff, branch_id, m) for m in menus):
        raise ApiError(403, "FORBIDDEN", "이 파일을 볼 권한이 없습니다.")
    path = uploads.private_abs_path(row["path"])
    if not path:
        raise ApiError(404, "NOT_FOUND", "파일을 찾을 수 없습니다.")
    return path, row
