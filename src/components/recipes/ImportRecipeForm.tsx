import { useEffect, useRef, useState } from 'react'
import { ClipboardPaste, ExternalLink, Image as ImageIcon, Link2, Loader2, TriangleAlert } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { useAddRecipe } from '../../hooks/useRecipes'
import { importRecipe, recipeFromScreenshot, type ImportedRecipe } from '../../lib/ai'
import { useAiGate } from '../../hooks/usePremium'
import { PlusBadge } from '../premium/PlusBadge'
import { errText } from '../../lib/errorText'

/** Bild verkleinern (spart KI-Kosten und Upload-Zeit). */
function fileToDataUrl(file: File, maxDim = 1280): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Bild konnte nicht gelesen werden'))
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        const ctx = canvas.getContext('2d')
        if (!ctx) return resolve(reader.result as string)
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', 0.82))
      }
      img.onerror = () => resolve(reader.result as string)
      img.src = reader.result as string
    }
    reader.readAsDataURL(file)
  })
}

type Phase = 'idle' | 'loading-post' | 'reading' | 'done'

/**
 * Rezept aus TikTok, Instagram, YouTube, Pinterest oder einer Rezeptseite übernehmen:
 * Link (oder ganzen geteilten Text) einfügen, alternativ Screenshot. Startet sofort,
 * wenn der Inhalt über das Teilen-Menü kam.
 */
export function ImportRecipeForm({
  initialText = '',
  initialError = null,
  onDone,
  onRecognized,
}: {
  initialText?: string
  /** Fehler aus dem Lade-Bildschirm (dann nicht automatisch neu starten) */
  initialError?: string | null
  onDone: () => void
  /** Erkanntes Rezept an die große Detail-Ansicht übergeben (statt Vorschau hier) */
  onRecognized?: (r: ImportedRecipe) => void
}) {
  const { user } = useAuth()
  const addRecipe = useAddRecipe()
  const [text, setText] = useState(initialText)
  const [phase, setPhase] = useState<Phase>('idle')
  const [error, setError] = useState<string | null>(initialError)
  const [recipe, setRecipe] = useState<ImportedRecipe | null>(null)
  const started = useRef(false)
  const busy = phase === 'loading-post' || phase === 'reading'
  const gate = useAiGate()

  async function run(input: string) {
    const value = input.trim()
    if (!value || busy || !gate.requirePlus()) return
    setError(null)
    setRecipe(null)
    try {
      show(await importRecipe(value, setPhase))
    } catch (e) {
      setError(errText(e, 'Import fehlgeschlagen'))
      setPhase('idle')
    }
  }

  function show(r: ImportedRecipe) {
    setPhase('done')
    if (onRecognized) onRecognized(r)
    else setRecipe(r)
  }

  async function fromScreenshot(file: File | undefined) {
    if (!file || busy || !gate.requirePlus()) return
    setError(null)
    setRecipe(null)
    setPhase('reading')
    try {
      show(await recipeFromScreenshot(await fileToDataUrl(file)))
    } catch (e) {
      setError(errText(e, 'Screenshot konnte nicht gelesen werden'))
      setPhase('idle')
    }
  }

  // Über das Teilen-Menü geöffnet → direkt loslegen.
  useEffect(() => {
    if (started.current || !initialText.trim() || initialError) return
    started.current = true
    void run(initialText)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialText])

  async function paste() {
    try {
      const t = await navigator.clipboard.readText()
      if (t) {
        setText(t)
        void run(t)
      }
    } catch {
      setError('Einfügen nicht erlaubt – bitte lange ins Feld tippen und „Einfügen" wählen.')
    }
  }

  async function save() {
    if (!recipe) return
    setError(null)
    try {
      await addRecipe.mutateAsync({
        title: recipe.title,
        servings: recipe.servings,
        ingredients: recipe.ingredients,
        steps: recipe.url ? [...recipe.steps, `Original: ${recipe.source} – ${recipe.url}`] : recipe.steps,
        kcal: recipe.nutrition.kcal,
        protein: recipe.nutrition.protein,
        carbs: recipe.nutrition.carbs,
        fat: recipe.nutrition.fat,
        fiber: recipe.nutrition.fiber,
        sugar: recipe.nutrition.sugar,
        sat_fat: recipe.nutrition.sat_fat,
        salt: recipe.nutrition.salt,
        shared: false,
        author_name: user?.email?.split('@')[0] ?? null,
      })
      onDone()
    } catch (e) {
      setError(errText(e, 'Speichern fehlgeschlagen'))
    }
  }

  return (
    <div className="space-y-3">
      {!recipe && (
        <>
          <p className="text-sm text-cocoa-light">
            Link von TikTok, Instagram, YouTube, Pinterest oder einer Rezeptseite einfügen – oder die Bildunterschrift
            selbst.
          </p>
          <div className="relative">
            <Link2 size={18} className="pointer-events-none absolute left-3.5 top-3.5 text-cocoa-muted" />
            <textarea
              className="input min-h-[5.5rem] resize-none rounded-2xl pl-10 text-base"
              placeholder="https://www.tiktok.com/@… oder Rezepttext"
              value={text}
              onChange={(e) => setText(e.target.value)}
              disabled={busy}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button className="btn gap-1.5 bg-cream text-cocoa" onClick={paste} disabled={busy}>
              <ClipboardPaste size={16} /> Einfügen
            </button>
            <label
              className={`btn cursor-pointer gap-1.5 bg-cream text-cocoa ${busy ? 'pointer-events-none opacity-60' : ''}`}
              onClick={gate.guard}
            >
              <ImageIcon size={16} /> Screenshot
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  void fromScreenshot(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
            </label>
          </div>
          <button
            className="btn-primary w-full gap-1.5 py-3.5"
            onClick={() => run(text)}
            disabled={busy || !text.trim()}
          >
            {busy && <Loader2 size={16} className="animate-spin" />}
            {phase === 'loading-post' ? 'Lade Beitrag…' : phase === 'reading' ? 'Lese Rezept…' : 'Rezept übernehmen'}
            {gate.locked && <PlusBadge onDark />}
          </button>
        </>
      )}

      {error && <p className="text-sm text-red-500 dark:text-red-400">{error}</p>}

      {recipe && (
        <div className="anim-fade space-y-3">
          <div className="card space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="font-semibold">{recipe.title}</div>
              <span className="shrink-0 rounded-[8px] bg-sand px-2 py-0.5 text-[11px] font-semibold text-cocoa-light">
                {recipe.source}
              </span>
            </div>
            <div className="tabular text-xs text-cocoa-light">
              {recipe.nutrition.kcal} kcal · E {recipe.nutrition.protein} / K {recipe.nutrition.carbs} / F{' '}
              {recipe.nutrition.fat} g pro Portion · {recipe.servings} Portion(en)
            </div>
            {recipe.guessed && (
              <p className="flex gap-1.5 rounded-xl bg-sand p-2 text-xs text-cocoa">
                <TriangleAlert size={14} className="mt-px shrink-0 text-gold" />
                Im Beitrag standen keine vollständigen Mengen – Buddy hat ein typisches Rezept ergänzt. Bitte kurz
                prüfen.
              </p>
            )}
            {recipe.ingredients.length > 0 && (
              <div>
                <div className="text-sm font-semibold">Zutaten</div>
                <ul className="list-disc pl-5 text-sm">
                  {recipe.ingredients.map((it, i) => (
                    <li key={i}>{it}</li>
                  ))}
                </ul>
              </div>
            )}
            {recipe.steps.length > 0 && (
              <div>
                <div className="text-sm font-semibold">Zubereitung</div>
                <ol className="list-decimal space-y-1 pl-5 text-sm">
                  {recipe.steps.map((st, i) => (
                    <li key={i}>{st}</li>
                  ))}
                </ol>
              </div>
            )}
            {recipe.url && (
              <a
                href={recipe.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand"
              >
                <ExternalLink size={12} /> Original ansehen
              </a>
            )}
          </div>
          <button className="btn-primary w-full py-3.5" onClick={save} disabled={addRecipe.isPending}>
            {addRecipe.isPending ? 'Speichert…' : 'In meine Rezepte speichern'}
          </button>
          <button
            className="w-full text-center text-sm text-cocoa-light"
            onClick={() => {
              setRecipe(null)
              setPhase('idle')
            }}
          >
            Anderen Link probieren
          </button>
        </div>
      )}
    </div>
  )
}
