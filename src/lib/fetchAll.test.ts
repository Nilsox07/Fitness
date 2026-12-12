import { describe, expect, it } from 'vitest'
import { fetchAll } from './fetchAll'

type Row = { id: string; n: number }

/** Nachgebaute Supabase-Abfrage: sortiert nach ID, `gt` und `limit` wie der Server (Limit `cap`). */
function fakeTable(rows: Row[], cap = 1000, honor = true) {
  let calls = 0
  const build = () => {
    calls++
    let gt: string | null = null
    let lim = Infinity
    const q = {
      order: () => q,
      limit: (n: number) => ((lim = n), q),
      gt: (_c: string, v: string) => ((gt = v), q),
      then: (res: (v: { data: Row[]; error: null }) => unknown) => {
        let list = honor ? [...rows].sort((a, b) => (a.id < b.id ? -1 : 1)) : rows
        if (honor && gt != null) list = list.filter((r) => r.id > gt!)
        if (honor) list = list.slice(0, Math.min(lim, cap))
        return Promise.resolve({ data: list, error: null }).then(res)
      },
    }
    return q
  }
  return { build, calls: () => calls }
}

const make = (n: number): Row[] =>
  Array.from({ length: n }, (_, i) => ({ id: `id-${String(i).padStart(6, '0')}`, n: i })).reverse()

describe('fetchAll', () => {
  it('holt mehr als 1.000 Zeilen über mehrere Seiten', async () => {
    const t = fakeTable(make(2500))
    const all = await fetchAll<Row>(t.build)
    expect(all).toHaveLength(2500)
    expect(new Set(all.map((r) => r.id)).size).toBe(2500)
  })

  it('kommt mit kleinerem Server-Limit zurecht', async () => {
    const t = fakeTable(make(450), 100)
    expect(await fetchAll<Row>(t.build)).toHaveLength(450)
  })

  it('leere Tabelle: eine Abfrage, leere Liste', async () => {
    const t = fakeTable([])
    expect(await fetchAll<Row>(t.build)).toEqual([])
    expect(t.calls()).toBe(1)
  })

  it('ignoriert ein Mock Sortierung und Filter, gibt es trotzdem keine Doppelten', async () => {
    const t = fakeTable(make(30), 1000, false)
    const all = await fetchAll<Row>(t.build)
    expect(all).toHaveLength(30)
    expect(t.calls()).toBe(2)
  })

  it('reicht Fehler weiter', async () => {
    const build = () => {
      const q = {
        order: () => q,
        limit: () => q,
        gt: () => q,
        then: (res: (v: { data: null; error: { message: string } }) => unknown) =>
          Promise.resolve({ data: null, error: { message: 'kaputt' } }).then(res),
      }
      return q
    }
    await expect(fetchAll<Row>(build)).rejects.toEqual({ message: 'kaputt' })
  })
})
