-- 스태프 소속 지점 (코치/스태프는 여러 지점에 소속될 수 있다). 지점은 admin.branches를 참조한다.
-- 원장(owner)은 소속과 관계없이 학원의 모든 지점에 접근한다.

CREATE TABLE ankle_breaker.staff_branches (
    staff_id    BIGINT      NOT NULL REFERENCES ankle_breaker.staff (id) ON DELETE CASCADE,
    branch_id   BIGINT      NOT NULL REFERENCES admin.branches (id),
    is_primary  BOOLEAN     NOT NULL DEFAULT false,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (staff_id, branch_id)
);

CREATE INDEX staff_branches_branch_idx ON ankle_breaker.staff_branches (branch_id);
CREATE UNIQUE INDEX staff_branches_primary_uq ON ankle_breaker.staff_branches (staff_id) WHERE is_primary;
