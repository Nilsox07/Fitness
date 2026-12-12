import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { GripVertical, LayoutGrid, MinusCircle, PlusCircle, SlidersHorizontal } from 'lucide-react'
import { TabHeader } from '../components/ui/TabHeader'
import { PremiumSheet } from '../components/ui/PremiumSheet'
import { renderWidget } from '../components/today/Widgets'
import { enter } from '../components/home/motion'
import { Label } from '../components/ui/f2'
import { useToday } from '../hooks/useToday'
import { useHealthDaily, useHealthSleep } from '../hooks/useHealth'
import { useSleepPlan } from '../hooks/useRecovery'
import type { Capabilities } from '../lib/health'
import { useUserPrefs } from '../hooks/usePrefsSync'
import { usePrefs } from '../lib/prefs'
import {
  LAYOUT_VERSION,
  addableWidgets,
  mergeLayout,
  bentoLayout,
  upgradeLayout,
  timeOk,
  moveItem,
  visibleLayout,
  widgetDef,
  widgetEmpty,
  type Modules,
  type WidgetId,
} from '../lib/dashboard'
import { TrainingHero, TodayBuddy } from '../components/today/TodayParts'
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
  const layout = visibleLayout(prefs.dashboard, mods, t.caps)
    .filter((id) => timeOk(id, hour))
    .filter((id) => !healthReady || !widgetEmpty(id, t, !!sleepPlan))
  const shapes = bentoLayout(layout, widgetDef)
  // Neuer, schlanker Standard: eine alte (volle) Reihenfolge einmal zurücksetzen
  const { save } = useUserPrefs()
  useEffect(() => {
    if (!ready || prefs.dashboardVersion >= LAYOUT_VERSION) return
    void save({ dashboardVersion: LAYOUT_VERSION, dashboard: upgradeLayout(prefs.dashboard, prefs.dashboardVersion) })
  }, [ready, prefs.dashboardVersion, prefs.dashboard, save])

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
      <TodayBuddy style={enter(2)} />
      {/* Was jetzt ansteht (Check-in, Supplemente, Essen …) vor den Zahlen – erscheint nur, wenn etwas offen ist */}
      <NextUpCard t={t} skip={['workout']} style={enter(3)} />
      <section className="space-y-2.5" style={enter(4)} aria-label="Dein Tag">
        <div className="flex items-baseline justify-between px-1">
          <Label>Dein Tag</Label>
          <button className="text-[13px] font-semibold text-brand active:opacity-60" onClick={() => setEditing(true)}>
            Anpassen
          </button>
        </div>
        <div className="grid grid-cols-[1.1fr_1fr] gap-3">
          {layout.map((id, i) => (
            <div
              key={id}
              className={`anim-rise empty:hidden ${shapes[i] === 'full' ? 'col-span-2' : shapes[i] === 'tall' ? 'row-span-2' : ''}`}
              style={{ animationDelay: `${200 + i * 60}ms` }}
            >
              {renderWidget(id, t, shapes[i])}
            </div>
          ))}
        </div>
        {layout.length === 0 && (
          <p className="card text-center text-sm text-cocoa-light">Noch keine Widgets – füge welche hinzu.</p>
        )}
      </section>
      {editing && <EditSheet caps={t.caps} onClose={() => setEditing(false)} />}
    </div>
  )
}

/** Bearbeiten wie bei Banking-Apps: Reihenfolge ziehen, entfernen, hinzufügen. */
function EditSheet({ onClose, caps }: { onClose: () => void; caps: Capabilities | null }) {
  const mods = useModules()
  const navigate = useNavigate()
  const { prefs, save } = useUserPrefs()
  const [items, setItems] = useState<WidgetId[]>(() => visibleLayout(prefs.dashboard, mods, caps))
  const addable = addableWidgets(items, mods, caps)

  function commit(next: WidgetId[]) {
    setItems(next)
    void save({ dashboard: mergeLayout(prefs.dashboard, next, mods, caps) })
  }

  // Ziehen am Griff: beim Überschreiten der halben Zeilenhöhe rückt das Element weiter
  const drag = useRef<{ index: number; startY: number; h: number } | null>(null)
  const [dragging, setDragging] = useState<number | null>(null)
  const [offset, setOffset] = useState(0)

  function onDown(e: ReactPointerEvent<HTMLButtonElement>, index: number) {
    const row = (e.currentTarget.closest('li') as HTMLElement | null)?.getBoundingClientRect()
    drag.current = { index, startY: e.clientY, h: (row?.height ?? 56) + 8 }
    setDragging(index)
    setOffset(0)
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function onMove(e: ReactPointerEvent<HTMLButtonElement>) {
    const d = drag.current
    if (!d) return
    let dy = e.clientY - d.startY
    // Indizes vorher festhalten: der Updater läuft erst später
    const from = d.index
    if (dy > d.h / 2 && from < items.length - 1) {
      setItems((l) => moveItem(l, from, from + 1))
      d.index = from + 1
      d.startY += d.h
      dy -= d.h
    } else if (dy < -d.h / 2 && from > 0) {
      setItems((l) => moveItem(l, from, from - 1))
      d.index = from - 1
      d.startY -= d.h
      dy += d.h
    }
    setDragging(d.index)
    setOffset(dy)
  }
  function onUp() {
    if (!drag.current) return
    drag.current = null
    setDragging(null)
    setOffset(0)
    setItems((l) => {
      void save({ dashboard: mergeLayout(prefs.dashboard, l, mods, caps) })
      return l
    })
  }

  return (
    <PremiumSheet
      title="Heute anpassen"
      subtitle="Ziehen zum Sortieren"
      leading={
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-sand text-cocoa">
          <LayoutGrid size={18} />
        </span>
      }
      onClose={onClose}
      bodyClassName="space-y-5"
      footer={
        <button className="btn-primary w-full py-3" onClick={onClose}>
          Fertig
        </button>
      }
    >
      <ul className="space-y-2" aria-label="Widgets auf Heute">
        {items.map((id, i) => {
          const w = widgetDef(id)
          const isDrag = dragging === i
          return (
            <li
              key={id}
              className={`flex items-center gap-3 rounded-2xl bg-cream p-2.5 pl-3 ${isDrag ? 'relative z-10 shadow-xl ring-1 ring-brand/30' : 'transition-transform'}`}
              style={isDrag ? { transform: `translateY(${offset}px) scale(1.02)` } : undefined}
            >
              <button
                aria-label={`${w.label} entfernen`}
                className="shrink-0 text-red-500 transition active:scale-90"
                onClick={() => commit(items.filter((x) => x !== id))}
              >
                <MinusCircle size={22} />
              </button>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{w.label}</span>
                <span className="block truncate text-xs text-cocoa-light">{w.hint}</span>
              </span>
              <button
                aria-label={`${w.label} verschieben`}
                className="grid h-10 w-9 shrink-0 cursor-grab touch-none place-items-center text-cocoa-muted active:cursor-grabbing"
                onPointerDown={(e) => onDown(e, i)}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={onUp}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowUp' && i > 0) commit(moveItem(items, i, i - 1))
                  if (e.key === 'ArrowDown' && i < items.length - 1) commit(moveItem(items, i, i + 1))
                }}
              >
                <GripVertical size={18} />
              </button>
            </li>
          )
        })}
      </ul>

      {addable.length > 0 && (
        <section className="space-y-2">
          <span className="label">Hinzufügen</span>
          <ul className="space-y-2">
            {addable.map((w) => (
              <li key={w.id}>
                <button
                  className="flex w-full items-center gap-3 rounded-2xl bg-cream p-3 text-left transition active:scale-[0.99]"
                  onClick={() => commit([...items, w.id])}
                >
                  <PlusCircle size={22} className="shrink-0 text-success" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{w.label}</span>
                    <span className="block truncate text-xs text-cocoa-light">{w.hint}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <button
        className="flex w-full items-center gap-3 rounded-2xl bg-cream p-3.5 text-left"
        onClick={() => {
          onClose()
          navigate('/profile?s=modules')
        }}
      >
        <SlidersHorizontal size={18} className="text-brand" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">Bereiche ein- und ausblenden</span>
          <span className="block text-xs text-cocoa-light">Ernährung, Community, Smartwatch</span>
        </span>
      </button>
    </PremiumSheet>
  )
}
