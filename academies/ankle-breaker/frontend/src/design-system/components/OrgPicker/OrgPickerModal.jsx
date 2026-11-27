import { useEffect, useState } from "react";
import { useIsPhone } from "../../hooks";
import { BottomSheet } from "../BottomSheet/BottomSheet";
import { Button } from "../Button/Button";
import { Loading } from "../Loading/Loading";
import { Modal } from "../Modal/Modal";
import { OrgPicker } from "./OrgPicker";
import { sameValue } from "./orgIndex";

// PC 큰 모달 — 세 칸 320 × 3 + 사이 16 × 2 + 몸통 여백 20 × 2 · 높이는 화면 높이의 80%(640 까지)
const WIDTH = 1032;
const HEIGHT = "min(640px, round(down, 80vh, 1px))";

/** OrgPickerModal — 조직도에서 고르는 창. PC 큰 모달(1032 · 세 칸) · 폰 꽉 찬 시트(좁은 꼴 + 아래 「완료」).
 * 안에서 고른 값은 「완료」 때만 onConfirm 으로 넘기고 닫음 · 취소 · ✕ · 바탕 · Esc 는 값을 그대로 두고 닫음(바꾼 채 닫으면 확인 모달) — props 는 d.ts */
export function OrgPickerModal({
  open,
  onClose,
  onConfirm,
  title,
  value,
  nodes,
  multiple = true,
  ref,
  ...rest
}) {
  const phone = useIsPhone();
  const empty = multiple ? [] : null;
  const [draft, setDraft] = useState(value ?? empty);
  // 열 때마다 받은 값에서 시작
  useEffect(() => {
    if (open) setDraft(value ?? empty);
  }, [open]);
  const dirty = open && !sameValue(draft, value ?? empty);
  const confirm = () => onConfirm?.(draft);
  const body = nodes ? (
    <OrgPicker
      {...rest}
      ref={ref}
      nodes={nodes}
      multiple={multiple}
      value={draft}
      onChange={setDraft}
      fill
    />
  ) : (
    <Loading loading type="skeleton" preset="list" />
  );
  if (phone)
    return (
      <BottomSheet
        open={open}
        onClose={onClose}
        title={title}
        height="full"
        dirty={dirty}
        footer={
          <Button
            fullWidth
            onClick={() => {
              confirm();
              onClose?.("confirm");
            }}
          >
            완료
          </Button>
        }
      >
        {body}
      </BottomSheet>
    );
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      width={WIDTH}
      height={HEIGHT}
      actions={2}
      onConfirm={confirm}
      confirmProps={{ children: "완료" }}
      dirty={dirty}
    >
      {body}
    </Modal>
  );
}
