// Alle Zeilen einer Abfrage holen, auch wenn es mehr als eine Seite sind: Supabase liefert je Abfrage
// höchstens 1.000 Zeilen. Seitenweise nach ID (Keyset), bis eine Seite nichts Neues mehr bringt – so klappt
// es auch bei kleinerem Server-Limit oder wenn ein Mock Sortierung/Filter ignoriert.

type Err = { code?: string; message?: string } | null

/** Was wir vom Supabase-Abfrage-Baustein brauchen. */
export interface PagedQuery<T> extends PromiseLike<{ data: (T & { id: string })[] | null; error: Err }> {
  order: (col: string) => PagedQuery<T>
  limit: (n: number) => PagedQuery<T>
  gt: (col: string, v: string) => PagedQuery<T>
}

export const PAGE_SIZE = 1000

/** `build` muss bei jedem Aufruf eine frische Abfrage liefern (ohne eigene Sortierung/Begrenzung). */
export async function fetchAll<T>(build: () => unknown, maxPages = 1000): Promise<(T & { id: string })[]> {
  const out: (T & { id: string })[] = []
  const seen = new Set<string>()
  let lastId: string | null = null
  for (let page = 0; page < maxPages; page++) {
    let q = (build() as PagedQuery<T>).order('id').limit(PAGE_SIZE)
    if (lastId != null) q = q.gt('id', lastId)
    const { data, error } = await q
    if (error) throw error
    const fresh = (data ?? []).filter((r) => !seen.has(r.id) && (lastId == null || r.id > lastId))
    if (!fresh.length) break
    for (const r of fresh) {
      seen.add(r.id)
      out.push(r)
      if (lastId == null || r.id > lastId) lastId = r.id
    }
  }
  return out
}
