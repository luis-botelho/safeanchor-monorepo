import { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";

import ErrorState from "../components/ErrorState";
import LoadingFallback from "../components/LoadingFallback";
import PageHeader, { BackLink } from "../components/PageHeader";
import { canReviewMaintenance } from "../services/maintenanceReviewRules";
import { useCreateReviewViewModel } from "../viewmodels/useCreateReviewViewModel";

const RATINGS = [1, 2, 3, 4, 5];

export default function CreateReviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const model = useCreateReviewViewModel(id);

  useEffect(() => {
    if (!model.success) return undefined;

    const timer = setTimeout(() => navigate("/maintenance"), 1200);
    return () => clearTimeout(timer);
  }, [model.success, navigate]);

  if (model.isLoading && !model.item) {
    return <LoadingFallback label="Carregando manutenção" />;
  }

  if (!model.item) {
    return (
      <ErrorState
        title="Manutenção não encontrada"
        message={
          model.error || "Esta manutenção não está disponível para a sua conta."
        }
      />
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    await model.submit();
  }

  return (
    <div>
      <BackLink to="/maintenance" label="Voltar para manutenções" />
      <PageHeader
        eyebrow="Avaliação verificada"
        title="Avaliar manutenção"
        subtitle={`${model.item.title} · ${model.item.vesselName}`}
      />

      {!canReviewMaintenance(model.item) ? (
        <section className="card card--padding">
          <p className="page-header__subtitle">
            Esta manutenção ainda não pode ser avaliada. A avaliação fica
            disponível depois que o serviço é concluído com um prestador
            responsável, e apenas uma vez por manutenção.
          </p>
        </section>
      ) : (
        <section className="card card--padding">
          <form className="stack" onSubmit={handleSubmit}>
            <span className="field__label" id="review-rating-label">
              Nota
            </span>
            <div
              role="radiogroup"
              aria-labelledby="review-rating-label"
              style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
            >
              {RATINGS.map((value) => (
                <button
                  key={value}
                  type="button"
                  className={`btn btn--sm ${model.rating === value ? "btn--primary" : "btn--ghost"}`}
                  aria-pressed={model.rating === value}
                  aria-label={`Nota ${value} de 5`}
                  onClick={() => model.setRating(value)}
                >
                  {value}
                </button>
              ))}
            </div>

            <label className="field__label" htmlFor="review-comment">
              Comentário (opcional)
            </label>
            <textarea
              id="review-comment"
              className="textarea"
              rows={4}
              maxLength={1000}
              placeholder="Conte como foi o serviço"
              value={model.comment}
              onChange={(event) => model.setComment(event.target.value)}
            />

            <button
              type="submit"
              className="btn btn--primary"
              disabled={model.isLoading || model.success}
            >
              {model.isLoading ? "Enviando..." : "Enviar avaliação"}
            </button>

            {model.error && (
              <p className="alert alert--error" role="alert">
                {model.error}
              </p>
            )}
            {model.success && (
              <p className="alert alert--success" role="status">
                Avaliação enviada. Obrigado!
              </p>
            )}
          </form>
        </section>
      )}
    </div>
  );
}
