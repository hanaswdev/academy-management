import clsx from "clsx";
import "./PageLayout.css";

export default function PageLayout({ title, description, actions, narrow, children }) {
  return (
    <div className={clsx("page", narrow && "page--narrow")}>
      <div className="page-header">
        <div className="page-header__text">
          <h1 className="page-header__title">{title}</h1>
          {description && <p className="page-header__description">{description}</p>}
        </div>
        {actions && <div className="page-header__actions">{actions}</div>}
      </div>
      {children}
    </div>
  );
}
