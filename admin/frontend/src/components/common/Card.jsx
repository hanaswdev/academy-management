import clsx from "clsx";
import "./Card.css";

export default function Card({ title, description, actions, footer, padded, clip, className, children }) {
  return (
    <section className={clsx("card", padded && "card--padded", clip && "card--clip", className)}>
      {(title || actions) && (
        <div className="card__header">
          <div className="card__heading">
            {title && <h2 className="card__title">{title}</h2>}
            {description && <p className="card__description">{description}</p>}
          </div>
          {actions && <div className="card__actions">{actions}</div>}
        </div>
      )}
      {children}
      {footer && <div className="card__footer">{footer}</div>}
    </section>
  );
}

export function CardBody({ children, className }) {
  return <div className={clsx("card__body", className)}>{children}</div>;
}
