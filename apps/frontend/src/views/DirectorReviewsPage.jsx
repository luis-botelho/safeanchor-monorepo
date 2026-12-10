import { useEffect, useState } from "react";

import Icon from "../components/Icon";
import LoadingFallback from "../components/LoadingFallback";
import PageHeader from "../components/PageHeader";
import Rating from "../components/Rating";
import { useDirectorReviewsViewModel } from "../viewmodels/useDirectorReviewsViewModel";

export default function DirectorReviewsPage() {
  const model = useDirectorReviewsViewModel();
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    if (model.reviews.length === 0) {
      setSelectedId(null);
      return;
    }

    if (!model.reviews.some((item) => item.id === selectedId)) {
      setSelectedId(model.reviews[0].id);
    }
  }, [model.reviews, selectedId]);

  if (model.loading && model.reviews.length === 0) {
    return <LoadingFallback label="Carregando avaliações" />;
  }

  const selected = model.reviews.find((item) => item.id === selectedId);

  function updateStatus(status) {
    if (selected) {
      model.setStatus(selected.id, status);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Diretoria · Reputação"
        title="Avaliações verificadas"
        subtitle="Leia denúncias e decida publicar ou esconder uma avaliação. Cada alteração entra na auditoria."
        actions={
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => model.refresh(model.filters)}
          >
            <Icon name="back" size={16} />
            Recarregar
          </button>
        }
      />

      {model.error && (
        <p className="alert alert--error" role="alert">
          {model.error}
        </p>
      )}
      {model.notice && (
        <p className="alert alert--success" role="status">
          {model.notice}
        </p>
      )}

      <section className="card card--padding director-panel">
        <div className="field">
          <label className="field__label" htmlFor="director-review-status">
            Status
          </label>
          <select
            id="director-review-status"
            className="select"
            value={model.filters.status}
            onChange={(event) =>
              model.applyFilters({ ...model.filters, status: event.target.value })
            }
          >
            <option value="">Todas</option>
            <option value="PUBLISHED">Publicadas</option>
            <option value="HIDDEN">Escondidas</option>
          </select>
        </div>
      </section>

      <div className="director-split">
        <section className="card director-panel">
          <div className="card--padding">
            <h2 className="section-title">{model.reviews.length} avaliações</h2>
          </div>
          {model.reviews.length === 0 ? (
            <div className="card--padding">
              <p className="page-header__subtitle">
                Nenhuma avaliação com esse filtro.
              </p>
            </div>
          ) : (
            <div className="director-list">
              {model.reviews.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  className={`director-list__item${item.id === selectedId ? " director-list__item--active" : ""}`}
                  onClick={() => setSelectedId(item.id)}
                >
                  <strong>
                    {item.rating}/5 · {item.authorLabel}
                  </strong>
                  <small>
                    {item.providerName || "Prestador não identificado"} ·{" "}
                    {item.status === "HIDDEN" ? "Escondida" : "Publicada"}
                  </small>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="card card--padding director-panel">
          {!selected ? (
            <p className="page-header__subtitle">
              Selecione uma avaliação para analisar.
            </p>
          ) : (
            <>
              <h2 className="section-title">Detalhe da avaliação</h2>
              <p className="director-meta">
                {new Date(selected.createdAt).toLocaleString("pt-BR")}
                {" · "}
                {selected.status === "HIDDEN" ? "Escondida" : "Publicada"}
              </p>
              <div className="director-answers">
                <div>
                  <strong>Nota</strong>
                  <span>
                    <Rating value={selected.rating} size={14} />
                  </span>
                </div>
                <div>
                  <strong>Autor</strong>
                  <span>{selected.authorLabel}</span>
                </div>
                <div>
                  <strong>Prestador</strong>
                  <span>{selected.providerName || "Não identificado"}</span>
                </div>
                <div>
                  <strong>Comentário</strong>
                  <span>{selected.comment || "Sem comentário"}</span>
                </div>
              </div>

              <h3 className="progress__label" style={{ margin: "16px 0 8px" }}>
                Denúncias
              </h3>
              {selected.reports?.length ? (
                <div className="director-answers">
                  {selected.reports.map((report) => (
                    <div key={report.id}>
                      <strong>
                        {new Date(report.createdAt).toLocaleString("pt-BR")}
                        {report.resolvedAt
                          ? ` · resolvida em ${new Date(report.resolvedAt).toLocaleString("pt-BR")}`
                          : ""}
                      </strong>
                      <span>{report.reason}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="page-header__subtitle">Nenhuma denúncia registrada.</p>
              )}

              <button
                type="button"
                className="btn btn--primary"
                style={{ marginTop: 16 }}
                disabled={model.saving}
                onClick={() =>
                  updateStatus(selected.status === "HIDDEN" ? "PUBLISHED" : "HIDDEN")
                }
              >
                <Icon name={selected.status === "HIDDEN" ? "check" : "alert"} size={16} />
                {model.saving
                  ? "Salvando…"
                  : selected.status === "HIDDEN"
                    ? "Publicar"
                    : "Esconder"}
              </button>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
