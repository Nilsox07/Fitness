import { useState } from 'react'
import { useCreateExercise, useExercises } from './useExercises'
import { useQueryClient } from '@tanstack/react-query'
import { nextPlanPosition, useCreatePlan, usePlans } from './usePlans'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { getLinks, setLinks, type LibraryExercise } from '../lib/exerciseLibrary'
import { STARTER_TEMPLATES, planStarter } from '../lib/starterSets'
import { uniquePlanName } from '../lib/planBuilder'
import { templateItems, type DraftDay } from '../lib/newPlan'

export interface Built {
  id: string
  /** tatsächlich vergebener Name (bei Doppelung mit Nummer) */
  name: string
}

/**
 * Legt Trainingstage in einem Rutsch an: aus Vorlagen (fehlende Übungen kommen aus der
 * Bibliothek) oder aus einer Liste eigener Übungen.
 */
export function usePlanBuilder() {
  const { data: mine } = useExercises()
  const { data: plans } = usePlans()
  const createEx = useCreateExercise()
  const createPlan = useCreatePlan()
  const qc = useQueryClient()
  const { user } = useAuth()
  const [busy, setBusy] = useState<string | null>(null)

  const taken = () => (plans ?? []).map((p) => p.name)

  /** Trainingstag samt Übungen – klappen die Übungen nicht, den halben Tag wieder entfernen. */
  async function insertDay(name: string, position: number, ids: string[]): Promise<string> {
    const plan = await createPlan.mutateAsync({ name, position })
    if (ids.length) {
      const { error } = await supabase
        .from('plan_exercises')
        .insert(ids.map((exercise_id, i) => ({ user_id: user!.id, plan_id: plan.id, exercise_id, position: i })))
      if (error) {
        await supabase.from('plans').delete().eq('id', plan.id)
        throw error
      }
    }
    return plan.id as string
  }

  /**
   * Trainingstage aus dem Entwurf anlegen (vorhandene bleiben) – liefert die IDs in Reihenfolge. Übungen, die in
   * mehreren Vorlagen vorkommen, entstehen nur einmal. Klappt etwas nicht, verschwinden halbe Trainingstage wieder.
   */
  async function buildDays(days: DraftDay[], library: LibraryExercise[] | null): Promise<string[]> {
    setBusy('days')
    const made: string[] = []
    try {
      const templates = days
        .map((d) => ({ name: d.key, exercises: templateItems(d) }))
        .filter((t) => t.exercises.length)
      const idByLib = new Map<string, string>()
      if (templates.length) {
        if (!library) throw new Error('Vorlagen sind noch nicht geladen')
        const prep = planStarter({ ...STARTER_TEMPLATES[0], plans: templates }, mine ?? [], [], library, getLinks())
        for (const [lib, id] of prep.existing) idByLib.set(lib, id)
        const links: Record<string, string> = {}
        for (const c of prep.create) {
          const created = await createEx.mutateAsync(c.input)
          idByLib.set(c.lib, created.id)
          links[created.id] = c.lib
        }
        if (Object.keys(links).length) setLinks(links)
      }
      const names = taken()
      let position = nextPlanPosition(plans)
      const out: string[] = []
      for (const d of days) {
        if (d.from.kind === 'own') {
          out.push(d.from.id)
          continue
        }
        const ids =
          d.from.kind === 'list'
            ? d.from.ids
            : (d.from.kind === 'items' ? d.from.items : d.from.exercises.map((ex) => ({ ex })))
                .map((i) => ('id' in i ? i.id : idByLib.get(i.ex.lib)))
                .filter((x): x is string => !!x)
        const name = uniquePlanName(d.name, names)
        names.push(name)
        const id = await insertDay(name, position++, [...new Set(ids)])
        made.push(id)
        out.push(id)
      }
      return out
    } catch (e) {
      if (made.length) await supabase.from('plans').delete().in('id', made)
      throw e
    } finally {
      await qc.invalidateQueries({ queryKey: ['plans'] })
      setBusy(null)
    }
  }

  async function fromList(name: string, ids: string[], key = 'list'): Promise<Built> {
    setBusy(key)
    try {
      const unique = uniquePlanName(name, taken())
      return { id: await insertDay(unique, nextPlanPosition(plans), ids), name: unique }
    } finally {
      await qc.invalidateQueries({ queryKey: ['plans'] })
      setBusy(null)
    }
  }

  return { buildDays, fromList, busy, ready: !!mine && !!plans }
}
