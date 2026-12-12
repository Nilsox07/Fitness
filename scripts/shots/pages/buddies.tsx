// Alle Buddy-Stufen und Skins nebeneinander.
import { show } from '../shell'
import { Buddy } from '../../../src/components/buddy/Buddy'
import { SKINS } from '../../../src/lib/cosmetics'

show(
  <div className="space-y-2">
    {SKINS.map((s) => (
      <div key={s.id} className="flex items-end gap-1">
        <span className="w-14 text-[10px]">{s.id}</span>
        {[0, 1, 2, 3, 4, 5].map((st) => (
          <Buddy key={st} size={52} stage={st} skin={s.id} mood="happy" />
        ))}
      </div>
    ))}
  </div>,
)
