import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { useNewInspectionViewModel } from "../viewmodels/useInspectionViewModel";
import { defaultChecklist } from "../services/inspectionService";
import { BackLink } from "../components/PageHeader";
import Icon from "../components/Icon";
import SubmitButton from "../components/SubmitButton";

export default function NewInspectionPage() {
  const navigate = useNavigate();
  const { vessels, isSubmitting, error, handleSubmit, inspectionTypes } =
    useNewInspectionViewModel();

  const [vesselId, setVesselId] = useState("");
  const [type, setType] = useState("routine");
  const [scheduledDate, setScheduledDate] = useState("");
  const [scheduledTime, setScheduledTime] = useState("");
  const [inspector, setInspector] = useState("");
  const [notes, setNotes] = useState("");
  const [validationError, setValidationError] = useState("");

  async function onSubmit(e) {
    e.preventDefault();
    setValidationError("");

    const vessel = vessels.find((v) => v.id === vesselId);
    if (!vessel) {
      setValidationError("Selecione uma embarcação.");
      return;
    }

    const scheduledAt = new Date(`${scheduledDate}T${scheduledTime}`);

    if (Number.isNaN(scheduledAt.getTime())) {
      setValidationError("Informe uma data e um horário válidos.");
      return;
    }

    const result = await handleSubmit({
      vesselId: vessel.id,
      type,
      scheduledAt: scheduledAt.toISOString(),
      inspector,
      notes,
      checklist: defaultChecklist,
    });

    if (result) {
      navigate(`/inspections/${result.id}`);
    }
  }

  return (
    <div>
      <BackLink to="/inspections" label="Voltar para inspeções" />

      <h1 className="vessel-hero__title">Agendar inspeção</h1>
      <p className="page-header__subtitle" style={{ marginTop: 4 }}>
        Selecione a embarcação, o tipo de inspeção e o horário desejado.
      </p>

      {(error || validationError) && (
        <div className="alert alert--error alert--spaced" role="alert">
          {error || validationError}
        </div>
      )}

      <form onSubmit={onSubmit} style={{ marginTop: 18 }}>
        <div className="card card--padding">
          <div className="section-title">
            <h2>Embarcação</h2>
          </div>
          <label className="field__label" htmlFor="inspection-vessel">
            Embarcação
          </label>
          <select
            id="inspection-vessel"
            className="input"
            value={vesselId}
            onChange={(e) => setVesselId(e.target.value)}
            required
          >
            <option value="">Selecione uma embarcação</option>
            {vessels.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name} — {v.type} {v.length}
              </option>
            ))}
          </select>
        </div>

        <div className="card card--padding" style={{ marginTop: 12 }}>
          <div className="section-title">
            <h2>Tipo de inspeção</h2>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {inspectionTypes.map((t) => (
              <button
                key={t.value}
                type="button"
                className={`btn btn--sm ${type === t.value ? "btn--primary" : "btn--ghost"}`}
                aria-pressed={type === t.value}
                onClick={() => setType(t.value)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="card card--padding" style={{ marginTop: 12 }}>
          <div className="section-title">
            <h2>Data e horário</h2>
          </div>
          <div style={{ display: "flex", gap: 12 }}>
            <div style={{ flex: 1 }}>
              <label className="field__label" htmlFor="inspection-date">
                Data
              </label>
              <input
                id="inspection-date"
                className="input"
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                required
                style={{ width: "100%" }}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label className="field__label" htmlFor="inspection-time">
                Horário
              </label>
              <input
                id="inspection-time"
                className="input"
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                required
                style={{ width: "100%" }}
              />
            </div>
          </div>
        </div>

        <div className="card card--padding" style={{ marginTop: 12 }}>
          <div className="section-title">
            <h2>Inspetor</h2>
          </div>
          <label className="field__label" htmlFor="inspection-inspector">
            Inspetor responsável
          </label>
          <input
            id="inspection-inspector"
            className="input"
            placeholder="Nome do inspetor responsável"
            value={inspector}
            onChange={(e) => setInspector(e.target.value)}
            required
          />
        </div>

        <div className="card card--padding" style={{ marginTop: 12 }}>
          <div className="section-title">
            <h2>Observações</h2>
          </div>
          <label className="field__label" htmlFor="inspection-notes">
            Observações
          </label>
          <textarea
            id="inspection-notes"
            className="input"
            placeholder="Detalhes sobre a inspeção..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            style={{ resize: "vertical" }}
          />
        </div>

        {(!vesselId || !scheduledDate || !scheduledTime || !inspector) && (
          <p className="field__hint">
            Preencha embarcação, data, horário e inspetor para agendar.
          </p>
        )}

        <div style={{ marginTop: 18, display: "flex", gap: 10 }}>
          <SubmitButton
            busy={isSubmitting}
            idleLabel="Agendar inspeção"
            busyLabel="Agendando..."
            disabled={!vesselId || !scheduledDate || !scheduledTime || !inspector}
          >
            <Icon name="check" size={16} />
          </SubmitButton>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => navigate("/inspections")}
          >
            Cancelar
          </button>
        </div>
      </form>
    </div>
  );
}
