import { useState } from "react";
import { useParams } from "react-router-dom";

import Avatar from "../components/Avatar";
import ErrorState from "../components/ErrorState";
import LoadingFallback from "../components/LoadingFallback";
import PageHeader, { BackLink } from "../components/PageHeader";
import Rating from "../components/Rating";
import { useAuth } from "../context/AuthContext";
import { canReportReview } from "../services/maintenanceReviewRules";
import { useProviderReviewsViewModel } from "../viewmodels/useProviderReviewsViewModel";

function initialsOf(label) {
  return String(label || "?")
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function formatDate(value) {
  return new Date(value).toLocaleDateString("pt-BR");
}

export default function ProviderReputationPage() {
  const { partyId } = useParams();
  const { user } = useAuth();
  const model = useProviderReviewsViewModel(partyId);
  const [reportingId, setReportingId] = useState(null);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (model.isLoading && !model.data) {
    return <LoadingFallback label="Carregando avaliações verificadas" />;
  }

  if (!model.data) {
    return (
      <ErrorState
        title="Reputação indisponível"
        message={model.error || "Não foi possível carregar as avaliações."}
      />
    );
  }

  const { count = 0, average = 0, reviews = [] } = model.data;

  async function sendReport(reviewId) {
    if (!reason.trim()) return;

    setSubmitting(true);
    const ok = await model.report(reviewId, reason.trim());
    setSubmitting(false);

    if (ok) {
      setReportingId(null);
      setReason("");
    }
  }

  return (
    <div>
      <BackLink to="/service-providers" label="Voltar para prestadores" />
      <PageHeader
        eyebrow="Reputação verificada"
        title={model.providerName || "Prestador"}
        subtitle="Avaliações de serviços concluídos e verificados no SafeAnchor. Sem e-mail ou telefone públicos."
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

      <section className="card card--padding">
        <div className="provider-card__meta">
          <Rating value={count === 0 ? 0 : average} size={18} />
          <span className="provider-card__role">
            {count === 0
              ? "Ainda não há avaliações verificadas"
              : `${count} ${count === 1 ? "avaliação verificada" : "avaliações verificadas"}`}
          </span>
        </div>
      </section>

      <section className="card" style={{ marginTop: 18 }}>
        <div className="card--padding">
          <div className="section-title">
            <h2>Avaliações</h2>
          </div>
        </div>
        {reviews.length === 0 ? (
          <div className="card--padding">
            <p className="page-header__subtitle">
              Nenhuma avaliação publicada até agora.
            </p>
          </div>
        ) : (
          reviews.map((review) => (
            <div className="post" key={review.id}>
              <div className="post__header">
                <Avatar initials={initialsOf(review.authorLabel)} size={36} />
                <div>
                  <p className="post__author">{review.authorLabel}</p>
                  <p className="post__author-role">
                    Avaliação verificada em {formatDate(review.createdAt)}
                  </p>
                </div>
                <span className="post__time">
                  <Rating value={review.rating} size={14} />
                </span>
              </div>
              {review.comment && (
                <p className="post__content" style={{ marginTop: 10 }}>
                  {review.comment}
                </p>
              )}

              {canReportReview(review, user?.partyId, partyId) &&
                (reportingId === review.id ? (
                  <div className="stack" style={{ marginTop: 12 }}>
                    <label
                      className="field__label"
                      htmlFor={`review-report-${review.id}`}
                    >
                      Motivo da denúncia
                    </label>
                    <textarea
                      id={`review-report-${review.id}`}
                      className="textarea"
                      rows={3}
                      maxLength={500}
                      placeholder="Explique o problema para a diretoria"
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                    />
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => {
                          setReportingId(null);
                          setReason("");
                        }}
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        className="btn btn--primary btn--sm"
                        disabled={submitting || !reason.trim()}
                        onClick={() => sendReport(review.id)}
                      >
                        {submitting ? "Enviando..." : "Confirmar denúncia"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    style={{ marginTop: 12 }}
                    onClick={() => {
                      setReportingId(review.id);
                      setReason("");
                    }}
                  >
                    Denunciar
                  </button>
                ))}
            </div>
          ))
        )}
      </section>
    </div>
  );
}
