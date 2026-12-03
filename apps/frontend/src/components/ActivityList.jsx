import { Link } from "react-router-dom";

import Icon from "./Icon";

export default function ActivityList({
  items = [],
  emptyLabel = "Nenhuma atividade registrada ainda.",
}) {
  if (items.length === 0) {
    return <p className="page-header__subtitle">{emptyLabel}</p>;
  }

  return items.map((item) => {
    const content = (
      <>
        <span className={`activity__icon activity__icon--${item.meta.tone}`}>
          <Icon name={item.meta.icon} size={16} />
        </span>
        <div>
          <p className="activity__title">{item.title}</p>
          <p className="activity__subtitle">{item.subtitle}</p>
        </div>
        <span className="activity__time">{item.time}</span>
      </>
    );

    if (item.link) {
      return (
        <Link className="activity" to={item.link} key={item.id}>
          {content}
        </Link>
      );
    }

    return (
      <div className="activity" key={item.id}>
        {content}
      </div>
    );
  });
}
