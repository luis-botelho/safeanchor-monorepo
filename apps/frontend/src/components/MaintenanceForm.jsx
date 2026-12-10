import SubmitButton from "./SubmitButton";

export default function MaintenanceForm({
  title,
  viewModel,
  onSuccess,
  button,
}) {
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

      <label className="field__label" htmlFor="mnt-vessel">
        Embarcação
      </label>
      <select
        id="mnt-vessel"
        className="select"
        value={viewModel.vesselId}
        onChange={(event) => viewModel.setVesselId(event.target.value)}
      >
        <option value="">Selecione a embarcação</option>
        {viewModel.vessels.map((vessel) => (
          <option key={vessel.id} value={vessel.id}>
            {vessel.name}
          </option>
        ))}
      </select>

      <label className="field__label" htmlFor="mnt-title">
        Título
      </label>
      <input
        id="mnt-title"
        className="input"
        type="text"
        placeholder="Título"
        value={viewModel.title}
        onChange={(event) => viewModel.setTitle(event.target.value)}
      />

      <label className="field__label" htmlFor="mnt-description">
        Descrição
      </label>
      <input
        id="mnt-description"
        className="input"
        type="text"
        placeholder="Descrição"
        value={viewModel.description}
        onChange={(event) => viewModel.setDescription(event.target.value)}
      />

      <label className="field__label" htmlFor="mnt-type">
        Tipo
      </label>
      <input
        id="mnt-type"
        className="input"
        type="text"
        placeholder="Tipo (ex.: Preventiva)"
        value={viewModel.type}
        onChange={(event) => viewModel.setType(event.target.value)}
      />

      <label className="field__label" htmlFor="mnt-date">
        Data
      </label>
      <input
        id="mnt-date"
        className="input"
        type="date"
        value={viewModel.date}
        onChange={(event) => viewModel.setDate(event.target.value)}
      />

      <label className="field__label" htmlFor="mnt-status">
        Status
      </label>
      <input
        id="mnt-status"
        className="input"
        type="text"
        placeholder="Status (ex.: Pendente)"
        value={viewModel.status}
        onChange={(event) => viewModel.setStatus(event.target.value)}
      />

      <label className="field__label" htmlFor="mnt-provider">
        Prestador responsável
      </label>
      <select
        id="mnt-provider"
        className="select"
        value={viewModel.providerPartyId}
        onChange={(event) => viewModel.setProviderPartyId(event.target.value)}
      >
        <option value="">Sem prestador</option>
        {viewModel.providers.map((provider) => (
          <option key={provider.id} value={provider.id}>
            {provider.name}
          </option>
        ))}
      </select>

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
