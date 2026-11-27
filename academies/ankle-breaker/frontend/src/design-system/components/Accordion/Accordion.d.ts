import type { ReactNode, JSX, CSSProperties, Ref, HTMLAttributes } from "react";
import type { Icon } from "../../types";

export interface AccordionProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  | "className"
  | "items"
  | "variant"
  | "size"
  | "multiple"
  | "defaultOpen"
  | "style"
> {
  ref?: Ref<HTMLDivElement>;
  className?: string;
  items: {
    id: string;
    title: ReactNode;
    summary?: ReactNode;
    icon?: Icon;
    content: ReactNode;
  }[];
  variant?: "contained" | "flush";
  size?: "md" | "lg";
  multiple?: boolean;
  defaultOpen?: string[];
  style?: CSSProperties;
}

export declare function Accordion(props: AccordionProps): JSX.Element;
