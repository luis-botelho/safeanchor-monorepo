import SubmitButton from "./SubmitButton";

export default function VesselForm({ title, viewModel, onSuccess, button }) {
  return (
    <form
      className="stack"
      onSubmit={async (event) => {
        event.preventDefault();

        const success = await viewModel.submit();

        if (success) {
          onSuccess?.();
        }
      }}
    >
      <h1 className="vessel-hero__title">{title}</h1>

      <label className="field__label" htmlFor="vessel-name">
        Nome
      </label>
      <input
        id="vessel-name"
        className="input"
        type="text"
        placeholder="Nome"
        value={viewModel.name}
        onChange={(event) => viewModel.setName(event.target.value)}
      />

      <label className="field__label" htmlFor="vessel-type">
        Tipo
      </label>
      <input
        id="vessel-type"
        className="input"
        type="text"
        placeholder="Tipo (ex.: Lancha)"
        value={viewModel.type}
        onChange={(event) => viewModel.setType(event.target.value)}
      />

      <label className="field__label" htmlFor="vessel-status">
        Status
      </label>
      <input
        id="vessel-status"
        className="input"
        type="text"
        placeholder="Status (ex.: OPERACIONAL)"
        value={viewModel.status}
        onChange={(event) => viewModel.setStatus(event.target.value)}
      />

      <label className="field__label" htmlFor="vessel-category">
        Categoria (opcional)
      </label>
      <input
        id="vessel-category"
        className="input"
        type="text"
        placeholder="Categoria (opcional)"
        value={viewModel.category}
        onChange={(event) => viewModel.setCategory(event.target.value)}
      />

      <label className="field__label" htmlFor="vessel-length">
        Comprimento (opcional)
      </label>
      <input
        id="vessel-length"
        className="input"
        type="text"
        placeholder="Comprimento (opcional)"
        value={viewModel.length}
        onChange={(event) => viewModel.setLength(event.target.value)}
      />

      <label className="field__label" htmlFor="vessel-year">
        Ano (opcional)
      </label>
      <input
        id="vessel-year"
        className="input"
        type="text"
        placeholder="Ano (opcional)"
        value={viewModel.year}
        onChange={(event) => viewModel.setYear(event.target.value)}
      />

      <label className="field__label" htmlFor="vessel-engine">
        Motor (opcional)
      </label>
      <input
        id="vessel-engine"
        className="input"
        type="text"
        placeholder="Motor (opcional)"
        value={viewModel.engine}
        onChange={(event) => viewModel.setEngine(event.target.value)}
      />

      <SubmitButton
        busy={viewModel.isLoading}
        idleLabel={button}
        busyLabel="Salvando..."
      />

      {viewModel.error && (
        <p className="field__error" role="alert">
          {viewModel.error}
        </p>
      )}
      {viewModel.successMessage && (
        <p className="badge badge--success">{viewModel.successMessage}</p>
      )}
    </form>
  );
}
