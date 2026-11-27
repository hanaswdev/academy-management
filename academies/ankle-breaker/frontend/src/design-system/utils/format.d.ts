/** 문자열은 NFC 로 통일 (입력 · 저장 · 비교 전) */
export declare const nfc: <T>(s: T) => T;

/** 전화번호 하이픈 — 02 · 01x · 0xx · 15xx */
export declare function formatTel(v: string): string;

/** 정수 — 천 단위 쉼표 */
export declare const formatInt: (v: string) => string;

/** 소수 — 둘째 자리까지 */
export declare function formatDec(v: string): string;

/** 날짜 입력 — 숫자 8자리 → YYYY.MM.DD */
export declare const formatDateInput: (v: string) => string;
