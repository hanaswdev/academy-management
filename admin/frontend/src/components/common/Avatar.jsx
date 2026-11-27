import clsx from "clsx";
import "./Avatar.css";

export default function Avatar({ name, src, size = "sm", badge }) {
  const initial = (name || "?").trim().charAt(0).toUpperCase();
  return (
    <span className={clsx(badge ? "avatar-badge" : "avatar", `avatar--${size}`)} aria-hidden>
      {src ? <img src={src} alt="" /> : initial}
    </span>
  );
}
