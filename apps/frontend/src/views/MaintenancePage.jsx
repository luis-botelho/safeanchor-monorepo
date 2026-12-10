import { Link } from "react-router-dom";

import { getPriorityTone } from "../services/maintenanceService";
import {
  canCompleteMaintenance,
  canReviewMaintenance,
} from "../services/maintenanceReviewRules";
import { useMaintenanceListViewModel } from "../viewmodels/useMaintenanceListViewModel";
import PageHeader from "../components/PageHeader";
import StatusBadge from "../components/StatusBadge";
import Icon from "../components/Icon";
import ErrorState from "../components/ErrorState";
import { ListSkeleton } from "../components/PageSkeletons";

export default function MaintenancePage() {
  const { upcoming, history, isLoading, error, complete, refresh } =
    useMaintenanceListViewModel();

  if (isLoading) {
    return <ListSkeleton label="Carregando manutenções" rows={5} />;
  }

  if (error && upcoming.length === 0 && history.length === 0) {
    return (
      <ErrorState
        title="Não foi possível carregar as manutenções"
        message={error}
        onRetry={refresh}
      />
    );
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

      {error && (
        <p className="alert alert--error" role="alert">
          {error}
        </p>
      )}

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
                {canCompleteMaintenance(item) && (
                  <div style={{ marginTop: 8 }}>
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => complete(item.id)}
                    >
                      Concluir
                    </button>
                  </div>
                )}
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
                {(item.providerPartyId || canReviewMaintenance(item)) && (
                  <div
                    style={{
                      display: "flex",
                      gap: 8,
                      justifyContent: "flex-end",
                      flexWrap: "wrap",
                      marginTop: 8,
                    }}
                  >
                    {item.providerPartyId && (
                      <Link
                        className="btn btn--ghost btn--sm"
                        to={`/providers/${encodeURIComponent(item.providerPartyId)}`}
                      >
                        Ver prestador
                      </Link>
                    )}
                    {canReviewMaintenance(item) && (
                      <Link
                        className="btn btn--primary btn--sm"
                        to={`/maintenance/${encodeURIComponent(item.id)}/review`}
                      >
                        Avaliar
                      </Link>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
