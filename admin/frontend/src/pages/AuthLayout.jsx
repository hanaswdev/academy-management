import "./AuthLayout.css";

export default function AuthLayout({ title, description, children, footer }) {
  return (
    <div className="auth-layout">
      <div className="auth-card">
        <div className="auth-card__brand">
          <span className="auth-card__logo" aria-hidden>
            A
          </span>
          <span>Academy Admin</span>
        </div>
        <div className="auth-card__heading">
          <h1 className="auth-card__title">{title}</h1>
          {description && <p className="auth-card__description">{description}</p>}
        </div>
        {children}
        {footer && <div className="auth-card__footer">{footer}</div>}
      </div>
    </div>
  );
}
