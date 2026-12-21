export function Search({ action, q }: { action: string; q?: string }) {
  return (
    <form action={action} role="search" className="flex gap-3">
      <label className="flex-1">
        <span className="sr-only">Buscar por título ou autor</span>
        <input className="field" type="search" name="q" defaultValue={q} maxLength={100} placeholder="Título ou autor" />
      </label>
      <button className="btn">Buscar</button>
    </form>
  );
}
