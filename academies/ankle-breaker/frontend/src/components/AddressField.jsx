import { useRef } from "react";
import { useDaumPostcodePopup } from "react-daum-postcode";
import { LuSearch } from "react-icons/lu";
import { Button, TextField } from "../design-system";

/**
 * 주소 입력 (00_COMMON.md 주소 입력): 기본 주소는 주소 검색으로만 넣고, 아래 세부 주소는 사용자가 직접 적는다.
 * 모든 주소 입력란은 이 컴포넌트를 쓴다. 저장은 address · address_detail 두 값.
 */
export default function AddressField({
  label = "주소",
  address,
  detail,
  onAddressChange,
  onDetailChange,
  error,
  detailError,
  required = false,
}) {
  const openPostcode = useDaumPostcodePopup();
  const detailWrap = useRef(null);

  const search = () =>
    openPostcode({
      onComplete: (d) => {
        onAddressChange(d.roadAddress || d.address);
        // 주소를 고르면 세부 주소 칸으로 넘어간다
        setTimeout(() => detailWrap.current?.querySelector("input")?.focus(), 0);
      },
    });

  return (
    <div className="ds-stack ds-stack--item">
      <div className="address-field__row">
        <TextField
          label={label}
          value={address}
          onValueChange={onAddressChange}
          error={error}
          placeholder="주소 검색으로 입력"
          readOnly
          required={required}
        />
        <Button variant="outline" icon={LuSearch} onClick={search}>
          주소 검색
        </Button>
      </div>
      <div ref={detailWrap}>
        <TextField
          aria-label={`${label} 세부 주소`}
          value={detail}
          onValueChange={onDetailChange}
          error={detailError}
          placeholder="세부 주소 (동・호수 등)"
          limit={255}
        />
      </div>
    </div>
  );
}
