import { SectionTitle, Table } from "../../design-system";

const num = (v, unit) => (v == null ? "-" : `${v}${unit}`);

/** 멤버 상세 > 레슨 상세 정보 (24_COACH_STUDENTS.md 레슨 기록 · 신체 기록). lessons = get_member().lessons */
export default function MemberLessons({ lessons }) {
  return (
    <div className="ds-stack ds-stack--item">
      <SectionTitle title="레슨 상세 정보" meta="코칭스태프 > 수강생에서 작성한 기록" />
      <Table
        label="레슨 상세 정보"
        columns={[
          { key: "date", label: "날짜" },
          { key: "height_cm", label: "신장", align: "right", render: (r) => num(r.height_cm, "cm") },
          { key: "weight_kg", label: "체중", align: "right", render: (r) => num(r.weight_kg, "kg") },
          { key: "subject_name", label: "과목", render: (r) => r.subject_name ?? "-" },
          { key: "step_name", label: "step", render: (r) => r.step_name ?? "-" },
          { key: "score", label: "score", align: "right", render: (r) => r.score ?? "-" },
          { key: "note", label: "note", render: (r) => r.note ?? "" },
        ]}
        rows={lessons ?? []}
        rowKey={(r) => r.id}
        empty="레슨 기록이 없습니다."
      />
    </div>
  );
}
