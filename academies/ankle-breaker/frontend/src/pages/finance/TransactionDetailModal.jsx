import { useNavigate } from "react-router-dom";
import { DescriptionList, Link, Modal, Status, Tag, useToast } from "../../design-system";
import { METHODS, TX_STATUSES, TX_STATUS_TONES, TX_TYPES, TX_TYPE_TONES, won } from "../../constants/finance";
import { openFile } from "../../utils/files";

/** 자동 등록 거래・취소한 거래 보기 (고칠 수 없음). 자동 등록은 "원래 화면"으로 간다. */
export default function TransactionDetailModal({ tx, onClose }) {
  const navigate = useNavigate();
  const toast = useToast();
  const items = [
    { label: "거래일", value: tx.tx_date },
    { label: "구분", value: <Tag size="sm" tone={TX_TYPE_TONES[tx.type]}>{TX_TYPES[tx.type]}</Tag> },
    { label: "카테고리", value: tx.category_name },
    { label: "금액", value: `${won(tx.amount)}원` },
    { label: "결제 수단", value: METHODS[tx.method] ?? "-" },
    { label: "거래처", value: tx.counterparty || "-" },
    { label: "출처", value: tx.source_label ?? "수동" },
    { label: "상태", value: <Status tone={TX_STATUS_TONES[tx.status]}>{TX_STATUSES[tx.status]}</Status> },
    { label: "등록자", value: tx.created_by_name },
  ];
  if (tx.memo) items.push({ label: "메모", value: tx.memo });
  if (tx.file) {
    items.push({
      label: "증빙 파일",
      value: (
        <Link
          href="#"
          onClick={(e) => {
            e.preventDefault();
            openFile(tx.file.id).catch((err) => toast({ tone: "error", message: err.message }));
          }}
        >
          {tx.file.original_filename}
        </Link>
      ),
    });
  }
  const canGo = tx.auto && tx.source_link;
  return (
    <Modal
      open
      onClose={(why) => why !== "confirm" && onClose()}
      title={tx.description}
      description={tx.auto ? "자동 등록 거래는 원래 화면에서 고치면 반영됩니다." : "취소한 거래는 고칠 수 없습니다."}
      size="sm"
      actions={canGo ? 2 : 1}
      onConfirm={() => (canGo ? navigate(tx.source_link) : onClose())}
      confirmProps={{ children: canGo ? "원래 화면으로" : "닫기" }}
      cancelProps={{ children: "닫기" }}
    >
      <DescriptionList items={items} />
    </Modal>
  );
}
