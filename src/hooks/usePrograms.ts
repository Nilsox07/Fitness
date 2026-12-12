// Trainingspläne lesen und ändern (gespeichert in profiles.prefs, siehe src/lib/programs.ts).
// Jede Änderung rechnet auf dem aktuellsten Stand und schreibt `schedule` (Rhythmus des aktiven
// Plans) mit, damit ältere App-Versionen, andere Geräte und der Server weiter funktionieren.

import { useCallback, useMemo, useRef } from 'react'
import { useUserPrefs } from './usePrefsSync'
import { usePlans } from './usePlans'
import {
  LEGACY_PROGRAM_NAME,
  addDayToProgram,
  materialize,
  newProgramId,
  programsPatch,
  resolvePrograms,
  scheduleDayIds,
  upsertProgram,
  type Program,
} from '../lib/programs'
import type { Schedule } from '../lib/schedule'

type Change = (list: Program[], activeId: string | null) => { list: Program[]; activeId: string | null }

export function usePrograms() {
  const { prefs, save, ready, source } = useUserPrefs()
  const { data: plans } = usePlans()
  const state = useMemo(() => resolvePrograms(prefs, plans), [prefs, plans])
  const plansRef = useRef(plans)
  plansRef.current = plans
  const derivedRef = useRef(state.derived)
  derivedRef.current = state.derived

  /** Pläne ändern – der abgeleitete „Mein Plan“ wird dabei (mit fester ID) übernommen. */
  const commit = useCallback(
    (fn: Change) =>
      save((cur) => {
        const st = resolvePrograms(cur, plansRef.current)
        const next = fn(materialize(st), st.active?.id ?? null)
        return programsPatch(next.list, next.activeId)
      }),
    [save],
  )

  /** Einen Plan aktivieren – der bisherige wird pausiert. */
  const activate = useCallback((id: string) => commit((list) => ({ list, activeId: id })), [commit])

  /** Plan speichern (neu oder geändert), optional gleich aktivieren. */
  const upsert = useCallback(
    (p: Program, makeActive = false) =>
      commit((list, a) => ({ list: upsertProgram(list, p), activeId: makeActive ? p.id : a })),
    [commit],
  )

  /** Nur den Plan löschen – die Trainingstage bleiben. War er aktiv, wird der erste übrige aktiv. */
  const remove = useCallback(
    (id: string) => commit((list, a) => ({ list: list.filter((p) => p.id !== id), activeId: a === id ? null : a })),
    [commit],
  )

  /** Neuen Trainingstag in den aktiven Plan aufnehmen (der abgeleitete Plan enthält ohnehin alle). */
  const addDayToActive = useCallback(
    (dayId: string) =>
      derivedRef.current
        ? Promise.resolve()
        : save((cur) => {
            const st = resolvePrograms(cur, plansRef.current)
            if (st.derived || !st.active) return {}
            const a = st.active
            return programsPatch(
              st.programs.map((p) => (p.id === a.id ? addDayToProgram(p, dayId) : p)),
              a.id,
            )
          }),
    [save],
  )

  /** Rhythmus des aktiven Plans setzen (z. B. Wochenziel in den Einstellungen). */
  const setActiveSchedule = useCallback(
    (schedule: Schedule | null) =>
      save((cur) => {
        const st = resolvePrograms(cur, plansRef.current)
        // Noch abgeleitet: nur den Rhythmus schreiben – „Mein Plan“ liest ihn von dort
        if (st.derived) return { schedule }
        const a = st.active
        if (!a) {
          const p: Program = {
            id: newProgramId(),
            name: LEGACY_PROGRAM_NAME,
            dayIds: (plansRef.current ?? []).map((x) => x.id),
            schedule,
          }
          return programsPatch([p], p.id)
        }
        const next = { ...a, schedule, dayIds: [...new Set([...a.dayIds, ...scheduleDayIds(schedule)])] }
        return programsPatch(upsertProgram(st.programs, next), a.id)
      }),
    [save],
  )

  return {
    ...state,
    /** Einstellungen und Trainingstage geladen */
    ready: ready && plans !== undefined,
    source,
    activate,
    upsert,
    remove,
    addDayToActive,
    setActiveSchedule,
  }
}
