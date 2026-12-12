import { useCallback } from 'react'
import { useUserPrefs } from './usePrefsSync'
import type { ActivePlan } from '../lib/activePlan'

/** Aktiver Essensplan (geräteübergreifend in den Einstellungen). */
export function useActivePlan() {
  const { prefs, save, ready } = useUserPrefs()
  const setPlan = useCallback((p: ActivePlan | null) => save({ activeMealPlan: p }), [save])
  return { plan: prefs.activeMealPlan, setPlan, ready }
}
