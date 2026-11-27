import { LuConstruction } from "react-icons/lu";
import { EmptyState } from "../design-system";

/** 아직 만들지 않은 화면 */
export default function MenuPlaceholderPage() {
  return <EmptyState icon={LuConstruction} title="화면 준비 중" description="이 메뉴의 화면은 아직 만들고 있습니다." />;
}
