import { useState } from 'react'
import { useCreateExercise, useExercises } from './useExercises'
import { useQueryClient } from '@tanstack/react-query'
import { nextPlanPosition, useCreatePlan, usePlans } from './usePlans'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { getLinks, setLinks, type LibraryExercise } from '../lib/exerciseLibrary'
import { planStarter } from '../lib/starterSets'
import { uniquePlanName, type PlanPreset } from '../lib/planBuilder'

export interface Built {
  id: string
  /** tatsächlich vergebener Name (bei Doppelung mit Nummer) */
  name: string
}

/**
 * Legt einen fertigen Plan in einem Rutsch an: aus einer Vorlage (fehlende Übungen
 * kommen aus der Bibliothek) oder aus einer Liste eigener Übungen.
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

  async function fromExercises(wanted: string, ids: string[]): Promise<Built> {
    const name = uniquePlanName(wanted, taken())
    const plan = await createPlan.mutateAsync({ name, position: nextPlanPosition(plans) })
    if (ids.length) {
      // Alle Übungen in einem Rutsch – klappt das nicht, den halben Plan wieder entfernen
      const { error } = await supabase
        .from('plan_exercises')
        .insert(ids.map((exercise_id, position) => ({ user_id: user!.id, plan_id: plan.id, exercise_id, position })))
      if (error) {
        await supabase.from('plans').delete().eq('id', plan.id)
        await qc.invalidateQueries({ queryKey: ['plans'] })
        throw error
      }
      await qc.invalidateQueries({ queryKey: ['plans'] })
    }
    return { id: plan.id as string, name }
  }

  async function fromPreset(preset: PlanPreset, library: LibraryExercise[]): Promise<Built> {
    setBusy(preset.id)
    try {
      const prep = planStarter(preset.template, mine ?? [], [], library, getLinks())
      const idByLib = new Map(prep.existing)
      const links: Record<string, string> = {}
      for (const c of prep.create) {
        const created = await createEx.mutateAsync(c.input)
        idByLib.set(c.lib, created.id)
        links[created.id] = c.lib
      }
      if (Object.keys(links).length) setLinks(links)
      const libs = prep.plans[0]?.libs ?? []
      const ids = libs.map((l) => idByLib.get(l)).filter((x): x is string => !!x)
      return await fromExercises(preset.name, ids)
    } finally {
      setBusy(null)
    }
  }

  async function fromList(name: string, ids: string[], key = 'list'): Promise<Built> {
    setBusy(key)
    try {
      return await fromExercises(name, ids)
    } finally {
      setBusy(null)
    }
  }

  return { fromPreset, fromList, busy, ready: !!mine && !!plans }
}
