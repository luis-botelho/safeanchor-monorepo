import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
  getUpcomingMaintenance,
  getMaintenanceHistory,
  getPriorityTone,
} from "../services/maintenanceService";
import PageHeader from "../components/PageHeader";
import StatusBadge from "../components/StatusBadge";
import Icon from "../components/Icon";
import ErrorState from "../components/ErrorState";
import { ListSkeleton } from "../components/PageSkeletons";

export default function MaintenancePage() {
  const [upcoming, setUpcoming] = useState([]);
  const [history, setHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    let active = true;

    setIsLoading(true);
    setError("");

    Promise.all([getUpcomingMaintenance(), getMaintenanceHistory()])
      .then(([open, done]) => {
        if (!active) return;

        setUpcoming(open);
        setHistory(done);
      })
      .catch((error) => {
        if (active) {
          setError(error.message || "Não foi possível carregar as manutenções.");
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => load(), [load]);

  if (isLoading) {
    return <ListSkeleton label="Carregando manutenções" rows={5} />;
  }

  if (error) {
    return <ErrorState title="Não foi possível carregar as manutenções" message={error} onRetry={load} />;
  }

  return (
    <div>
      <PageHeader
        eyebrow="Gestão de manutenção"
        title="Manutenção"
        subtitle="Acompanhe as manutenções preventivas e corretivas de toda a frota em um só lugar."
        actions={
          <Link className="btn btn--ghost" to="/maintenance/new">
            <Icon name="plus" size={17} />
            Agendar manutenção
          </Link>
        }
      />

      <section className="card" style={{ marginBottom: 18 }}>
        <div className="card--padding">
          <div className="section-title">
            <h2>Abertas e agendadas</h2>
          </div>
        </div>
        {upcoming.length === 0 ? (
          <div className="card--padding">
            <p className="page-header__subtitle">Nenhuma manutenção aberta.</p>
          </div>
        ) : (
          upcoming.map((item) => (
            <div className="mnt" key={item.id}>
              <span
                className={`mnt__icon ${item.status === "Em andamento" ? "mnt--andamento" : ""}`}
              >
                <Icon name="wrench" size={19} />
              </span>
              <div>
                <p className="mnt__title">{item.title}</p>
                <p className="mnt__meta">
                  <span>{item.vesselName}</span>
                  <StatusBadge label={item.status} tone={item.statusTone} />
                  {item.priority !== "—" && (
                    <StatusBadge label={item.priority} tone={getPriorityTone(item.priority)} />
                  )}
                </p>
              </div>
              <div className="mnt__due">
                <span className="mnt__due-date">{item.date}</span>
                <span className="mnt__due-label">prazo</span>
              </div>
            </div>
          ))
        )}
      </section>

      <section className="card">
        <div className="card--padding">
          <div className="section-title">
            <h2>Histórico concluído</h2>
          </div>
        </div>
        {history.length === 0 ? (
          <div className="card--padding">
            <p className="page-header__subtitle">Nenhuma manutenção concluída.</p>
          </div>
        ) : (
          history.map((item) => (
            <div className="mnt mnt--concluida" key={item.id}>
              <span className="mnt__icon">
                <Icon name="check" size={18} />
              </span>
              <div>
                <p className="mnt__title">{item.title}</p>
                <p className="mnt__meta">
                  <span>{item.vesselName}</span>
                  <StatusBadge label={item.status} tone={item.statusTone} />
                  <span>{item.category}</span>
                </p>
              </div>
              <div className="mnt__due">
                <span className="mnt__due-date">{item.date}</span>
                <span className="mnt__due-label">{item.cost}</span>
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
