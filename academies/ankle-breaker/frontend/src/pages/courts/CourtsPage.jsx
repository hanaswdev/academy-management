import { useState } from "react";
import { LuImageUp, LuInfo, LuMapPin, LuPencil, LuPlus, LuSettings2 } from "react-icons/lu";
import {
  Banner,
  Button,
  Card,
  Dropdown,
  EmptyState,
  IconButton,
  SectionTitle,
  Status,
  Switch,
  Table,
  Tag,
  useToast,
} from "../../design-system";
import { useApiData } from "../../hooks/useApiData";
import CourtFormModal from "./CourtFormModal";
import FloorPlan from "./FloorPlan";
import FloorPlanModal from "./FloorPlanModal";
import SportsModal from "./SportsModal";
import "./CourtsPage.css";

const ALL = "all";
const meter = (v) => (v == null ? "-" : `${v.toLocaleString()}m`);

/** 시설 > 코트 (docs/specs/05_COURTS.md). 코트・도면은 현재 지점, 종목・종류는 학원 공통 */
export default function CourtsPage() {
  const toast = useToast();
  const [includeInactive, setIncludeInactive] = useState(true);
  const [sportFilter, setSportFilter] = useState(ALL);
  const courts = useApiData(`/api/courts${includeInactive ? "?include_inactive=true" : ""}`);
  const plan = useApiData("/api/courts/floor-plan");
  const sports = useApiData("/api/courts/sports");
  const [highlightId, setHighlightId] = useState(null);
  const [editing, setEditing] = useState(null); // null | {} | court
  const [planOpen, setPlanOpen] = useState(false);
  const [sportsOpen, setSportsOpen] = useState(false);

  const all = courts.data ?? [];
  // 종목으로 거를 때 상위 코트가 다른 종목이어도 하위 코트는 보인다
  const rows = sportFilter === ALL ? all : all.filter((c) => String(c.sport_id) === sportFilter);
  const highlighted = all.find((c) => c.id === highlightId);
  const floorPlan = plan.data;

  const columns = [
    {
      key: "name",
      label: "코트명",
      render: (c) => (
        <span className={c.parent_id ? "court-name is-child" : "court-name"}>
          {c.name}
        </span>
      ),
    },
    { key: "parent_name", label: "상위 코트", render: (c) => c.parent_name || "-" },
    { key: "sport_name", label: "종목" },
    { key: "court_type_name", label: "종류", render: (c) => c.court_type_name || "-" },
    { key: "width_m", label: "가로규격", align: "right", render: (c) => meter(c.width_m) },
    { key: "length_m", label: "세로규격", align: "right", render: (c) => meter(c.length_m) },
    { key: "description", label: "설명", render: (c) => c.description || "-" },
    {
      key: "map",
      label: "위치보기",
      render: (c) =>
        c.map && floorPlan ? (
          <Button
            size="sm"
            variant={highlightId === c.id ? "secondary" : "outline"}
            icon={LuMapPin}
            aria-pressed={highlightId === c.id}
            onClick={() => setHighlightId((id) => (id === c.id ? null : c.id))}
          >
            도면에 표시
          </Button>
        ) : (
          <span className="court-muted">{c.map ? "도면 없음" : "위치 없음"}</span>
        ),
    },
    {
      key: "is_active",
      label: "활성화",
      render: (c) => (c.is_active ? <Status tone="success">활성</Status> : <Status tone="gray">비활성</Status>),
    },
    {
      key: "actions",
      label: "",
      align: "right",
      render: (c) => <IconButton icon={LuPencil} size="sm" label={`${c.name} 수정`} onClick={() => setEditing(c)} />,
    },
  ];

  const sportOptions = (sports.data ?? []).map((s) => ({ value: String(s.id), label: s.name }));
  const loadError = courts.error || plan.error || sports.error;

  return (
    <div className="ds-stack ds-stack--section">
      {loadError && (
        <Banner
          tone="error"
          title={loadError}
          action={{
            label: "다시 시도",
            onClick: () => {
              courts.reload();
              plan.reload();
              sports.reload();
            },
          }}
        />
      )}

      <section className="ds-stack ds-stack--item" aria-label="마스터 도면">
        <SectionTitle
          title="마스터 도면"
          meta={floorPlan?.original_filename}
          actions={
            <span className="court-toolbar">
              {highlighted && (
                <Tag size="sm" tone="primary">
                  {highlighted.name} 위치 강조 중
                </Tag>
              )}
              <Button variant="outline" icon={LuImageUp} onClick={() => setPlanOpen(true)}>
                {floorPlan ? "도면 교체" : "도면 등록"}
              </Button>
            </span>
          }
        />
        <Card>
          {floorPlan ? (
            <div className="ds-stack ds-stack--item">
              <FloorPlan plan={floorPlan} courts={all} highlightId={highlightId} />
              <p className="court-note">
                코트를 등록・수정할 때 도면 위에서 드래그해 사각형으로 위치를 지정합니다. 좌표는 도면 크기에 대한 비율(%)로 저장됩니다.
              </p>
            </div>
          ) : (
            !plan.loading && (
              <EmptyState
                icon={LuImageUp}
                title="등록된 도면이 없습니다"
                description="체육관 도면 이미지(jpg · png · webp)를 등록하면 코트 위치를 도면에 표시할 수 있습니다."
                action={{ label: "도면 등록", variant: "outline", onClick: () => setPlanOpen(true) }}
              />
            )
          )}
        </Card>
      </section>

      <section className="ds-stack ds-stack--item" aria-label="코트 목록">
        <SectionTitle
          title="코트 목록"
          meta={`${rows.length}개`}
          actions={
            <span className="court-toolbar">
              <Dropdown
                aria-label="종목"
                options={[{ value: ALL, label: "전체 종목" }, ...sportOptions]}
                value={sportFilter}
                onChange={setSportFilter}
              />
              <Switch label="비활성 포함" checked={includeInactive} onChange={setIncludeInactive} />
              <Button variant="outline" icon={LuSettings2} onClick={() => setSportsOpen(true)}>
                종목・종류 관리
              </Button>
              <Button variant="primary" icon={LuPlus} onClick={() => setEditing({})}>
                코트 등록
              </Button>
            </span>
          }
        />
        <Table
          label="코트 목록"
          columns={columns}
          rows={rows}
          rowKey={(c) => c.id}
          empty={courts.loading ? "불러오는 중…" : "등록된 코트가 없습니다."}
        />
        <Banner
          tone="info"
          icon={LuInfo}
          title="예약 충돌 규칙"
          description="상위 코트가 사용 중이면 하위 코트도 사용할 수 없고, 하위 코트 중 하나라도 사용 중이면 상위 코트도 사용할 수 없습니다. 비활성 코트는 수업 배치와 렌탈 예약에서 선택할 수 없습니다."
        />
      </section>

      {editing && (
        <CourtFormModal
          court={editing.id ? editing : null}
          courts={all}
          sports={sports.data ?? []}
          plan={floorPlan}
          onClose={() => setEditing(null)}
          onSaved={(saved, isNew) => {
            setEditing(null);
            toast({ tone: "success", message: isNew ? `${saved.name} 코트를 등록했습니다.` : "저장했습니다." });
            courts.reload();
            sports.reload();
          }}
        />
      )}
      {planOpen && (
        <FloorPlanModal
          plan={floorPlan}
          onClose={() => setPlanOpen(false)}
          onSaved={() => {
            setPlanOpen(false);
            toast({ tone: "success", message: "도면을 저장했습니다." });
            plan.reload();
          }}
        />
      )}
      {sportsOpen && (
        <SportsModal
          sports={sports.data ?? []}
          onChanged={sports.reload}
          onClose={() => {
            setSportsOpen(false);
            courts.reload();
          }}
        />
      )}
    </div>
  );
}
