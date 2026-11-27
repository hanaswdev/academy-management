import type { Holiday } from "../components/DatePicker/Calendar";

export interface UseHolidays {
  /** 불러온 해들의 공휴일을 합친 목록 */
  holidays: Holiday[];
  /** DatePicker · Calendar onViewChange 로 넘김 — 보는 해를 한 번 더 불러옴 */
  onViewChange: (year: number, month?: number) => void;
  status: "idle" | "loading" | "ok" | "error";
  error?: string;
  /** 불러온 해 */
  years: number[];
}

/**
 * useHolidays — 서버의 `${endpoint}?year=YYYY` 를 해마다 한 번 불러 DatePicker 에 넘긴다(올해는 처음에 바로)
 *   const { holidays, onViewChange } = useHolidays("/api/holidays");
 *   <DatePicker holidays={holidays} onViewChange={onViewChange} />
 */
export declare function useHolidays(endpoint?: string): UseHolidays;
