import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { LayoutGrid } from 'lucide-react'
import { RecapTeaser } from '../components/recap/RecapEntry'
import { TabHeader } from '../components/ui/TabHeader'
import { WidgetGrid, type AddableWidget } from '../components/today/WidgetGrid'
import { enter } from '../components/home/motion'
import { useToday } from '../hooks/useToday'
import { useHealthDaily, useHealthSleep } from '../hooks/useHealth'
import { useSleepPlan } from '../hooks/useRecovery'
import { useUserPrefs } from '../hooks/usePrefsSync'
import { usePrefs } from '../lib/prefs'
import {
  LAYOUT_VERSION,
  addableWidgets,
  mergeLayout,
  upgradeLayout,
  timeOk,
  visibleLayout,
  widgetEmpty,
  type Modules,
  type SizeMap,
  type WidgetId,
} from '../lib/dashboard'
import { withShownOrder } from '../lib/dashboardDrag'
import { TrainingHero } from '../components/today/TodayParts'
import { NextUpCard } from '../components/today/NextUpCard'
import { ViewSwitch } from '../components/ui/ViewSwitch'
import Progress from './Progress'

export function useModules(): Modules {
  const { showNutrition, showSocial, hasWatch, hasCycle, hasHybrid } = usePrefs()
  return {
    training: true,
    nutrition: showNutrition,
    social: showSocial,
    watch: hasWatch,
    cycle: hasCycle,
    hybrid: hasHybrid,
  }
}

const TODAY_VIEWS = [
  { id: 'heute', label: 'Heute' },
  { id: 'fortschritt', label: 'Fortschritt' },
]

/** „Heute“: frei anpassbares Dashboard (Widgets hinzufügen, entfernen, verschieben). */
export default function Today() {
  const t = useToday()
  const mods = useModules()
  const { prefs, ready } = useUserPrefs()
  const [params, setParams] = useSearchParams()
  const [editing, setEditing] = useState(() => params.has('edit'))
  // ?edit=1 (aus der Suche) öffnet das Anpassen – auch wenn „Heute“ schon offen ist; danach Parameter entfernen
  const wantsEdit = params.has('edit')
  useEffect(() => {
    if (!wantsEdit) return
    setEditing(true)
    setParams(
      (p) => {
        const n = new URLSearchParams(p)
        n.delete('edit')
        return n
      },
      { replace: true },
    )
  }, [wantsEdit, setParams])
  const hour = new Date().getHours()
  // Uhr-Widgets ohne Wert ausblenden – erst wenn die Uhr-Daten geladen sind (sonst springt nichts weg)
  const { data: healthSleep } = useHealthSleep(30)
  const { data: healthDaily } = useHealthDaily(30)
  const sleepPlan = useSleepPlan()
  const healthReady = !mods.watch || (healthSleep !== undefined && healthDaily !== undefined)
  const all = visibleLayout(prefs.dashboard, mods, t.caps)
  const shows = (id: WidgetId) => timeOk(id, hour) && (!healthReady || !widgetEmpty(id, t, !!sleepPlan))
  const layout = all.filter(shows)
  // Neuer, schlanker Standard: eine alte (volle) Reihenfolge einmal zurücksetzen
  const { save } = useUserPrefs()
  useEffect(() => {
    if (!ready || prefs.dashboardVersion >= LAYOUT_VERSION) return
    void save({ dashboardVersion: LAYOUT_VERSION, dashboard: upgradeLayout(prefs.dashboard, prefs.dashboardVersion) })
  }, [ready, prefs.dashboardVersion, prefs.dashboard, save])

  // Neue Reihenfolge (und Größen) der gezeigten Widgets speichern – gerade ausgeblendete behalten ihren Platz
  function saveShown(next: WidgetId[], sizes?: SizeMap) {
    void save({
      dashboard: mergeLayout(prefs.dashboard, withShownOrder(all, layout, next), mods, t.caps),
      ...(sizes ? { dashboardSizes: sizes } : {}),
    })
  }
  const addable: AddableWidget[] = addableWidgets(prefs.dashboard, mods, t.caps).map((w) => ({
    id: w.id,
    label: w.label,
    hint: w.hint,
    note: !timeOk(w.id, hour)
      ? 'Erscheint später am Tag'
      : !shows(w.id)
        ? 'Erscheint, sobald es Werte gibt'
        : undefined,
  }))

  const dateLabel = new Date(t.day + 'T00:00:00').toLocaleDateString('de-DE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })

  const h = new Date().getHours()
  const greeting = h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend'
  // Zweite Ansicht: alles Langfristige (Training, Ernährung, Körper, Schlaf …) an einem Ort
  const showProgress = params.get('view') === 'fortschritt'

  if (showProgress)
    return (
      <div className="space-y-4">
        <TabHeader overline="Deine Entwicklung" title="Fortschritt" style={enter(0)} />
        <ViewSwitch options={TODAY_VIEWS} />
        <Progress embedded />
      </div>
    )

  return (
    <div className="space-y-5">
      <TabHeader
        overline={dateLabel}
        title={greeting}
        style={enter(0)}
        icon={
          <button
            className="grid h-11 w-11 place-items-center rounded-full bg-cream text-cocoa transition active:scale-90"
            onClick={() => setEditing(true)}
            aria-label="Heute anpassen"
          >
            <LayoutGrid size={19} />
          </button>
        }
      />
      <ViewSwitch options={TODAY_VIEWS} />
      <TrainingHero t={t} style={enter(1)} />
      <RecapTeaser style={enter(2)} />
      {/* Was jetzt ansteht (Check-in, Supplemente, Essen …) vor den Zahlen – erscheint nur, wenn etwas offen ist */}
      <NextUpCard t={t} skip={['workout']} style={enter(3)} />
      <WidgetGrid
        style={enter(4)}
        layout={layout}
        sizes={prefs.dashboardSizes ?? {}}
        t={t}
        editing={editing}
        onEditingChange={setEditing}
        onChange={saveShown}
        addable={addable}
      />
    </div>
  )
}
