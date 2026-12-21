export function BookFields({ book }: { book?: { title: string; author: string; synopsis?: string | null } }) {
  return (
    <>
      <label className="block space-y-1">
        <span>Título</span>
        <input className="field" name="title" defaultValue={book?.title} maxLength={180} required />
      </label>
      <label className="block space-y-1">
        <span>Autor</span>
        <input className="field" name="author" defaultValue={book?.author} maxLength={120} required />
      </label>
      <label className="block space-y-1">
        <span>Sinopse (opcional)</span>
        <textarea className="field" name="synopsis" defaultValue={book?.synopsis ?? ''} maxLength={2000} rows={3} />
      </label>
    </>
  );
}
