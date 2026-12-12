// Übungsfiguren als Standbilder nebeneinander (Entwicklung neuer Figuren).
// ?ids=bench-press,hack-squat (Standard: alle) · ?t=0,0.5 (Zeitpunkte im Zyklus) · ?w=170 (Breite je Bild)
import { show } from '../shell'
import { FIGURES, getFigure } from '../../../src/lib/figure/catalog'
import { renderFigure } from '../../../src/lib/figure/render'
import { sampleFigure } from '../../../src/lib/figure/rig'
import { ExerciseFigure } from '../../../src/components/figure/ExerciseFigure'

const q = new URLSearchParams(location.search)
const ids = (q.get('ids') ?? '').split(',').filter(Boolean)
const list = ids.length ? ids.map((id) => getFigure(id)).filter((e) => e != null) : FIGURES
const ts = (q.get('t') ?? '0,0.5').split(',').map(Number)
const w = Number(q.get('w') ?? 170)

show(
  <div className="space-y-3">
    {/* Stil der Figuren (CSS-Variablen) einmal laden */}
    <div className="hidden">
      <ExerciseFigure figureId="bench-press" thumb />
    </div>
    {list.map((e) => (
      <div key={e.id} className="card space-y-1 p-2">
        <p className="text-[12px] font-semibold text-cocoa">
          {e.name} <span className="text-cocoa-muted">· {e.id}</span>
        </p>
        <div className="flex flex-wrap gap-1">
          {ts.map((t) => (
            <svg
              key={t}
              viewBox="0 0 400 300"
              width={w}
              height={(w * 3) / 4}
              className="xfig rounded-xl bg-sand-light"
              dangerouslySetInnerHTML={{ __html: renderFigure(e.figure, sampleFigure(e.figure, t), e) }}
            />
          ))}
        </div>
      </div>
    ))}
  </div>,
)
