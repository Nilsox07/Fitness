import { useState } from 'react'
import { Link2, PenLine, Sparkles } from 'lucide-react'
import { PremiumSheet } from '../ui/PremiumSheet'
import { GroupList, GroupRow } from '../ui/GroupList'
import { Toggle } from '../profile/ui'
import { useAuth } from '../../lib/auth'
import { useAddRecipe } from '../../hooks/useRecipes'
import { recipeFromText, type ImportedRecipe, type Recipe } from '../../lib/ai'
import { ImportRecipeForm } from './ImportRecipeForm'
import { useAiGate } from '../../hooks/usePremium'
import { PlusBadge } from '../premium/PlusBadge'
import { errText } from '../../lib/errorText'

export type CreateMode = 'menu' | 'ai' | 'manual' | 'link'

/** Bottom-Sheet: neues Rezept per KI erzeugen oder selbst eintragen. */
export function RecipeCreateSheet({
  initial = 'menu',
  initialText = '',
  initialError = null,
  aiEnabled,
  onClose,
  onImported,
}: {
  initial?: CreateMode
  /** Geteilter Text/Link (Teilen-Menü) für den Import */
  initialText?: string
  initialError?: string | null
  aiEnabled: boolean
  onClose: () => void
  /** Erkanntes Import-Rezept in der großen Ansicht zeigen */
  onImported?: (r: ImportedRecipe) => void
}) {
  const [mode, setMode] = useState<CreateMode>(
    (initial === 'ai' || initial === 'link') && !aiEnabled ? 'menu' : initial,
  )
  const gate = useAiGate()
  const lock = gate.locked ? <PlusBadge /> : undefined
  const title =
    mode === 'ai'
      ? 'Rezept mit KI'
      : mode === 'manual'
        ? 'Rezept eintragen'
        : mode === 'link'
          ? 'Rezept übernehmen'
          : 'Neues Rezept'

  return (
    <PremiumSheet
      title={title}
      onClose={onClose}
      onBack={mode !== 'menu' && initial === 'menu' ? () => setMode('menu') : undefined}
      bodyClassName="space-y-3"
    >
      {mode === 'menu' && (
        <GroupList>
          {aiEnabled && (
            <GroupRow
              icon={<Link2 size={18} />}
              title="Von TikTok, Insta & Co."
              subtitle="Link oder Screenshot – wird übernommen"
              right={lock}
              onClick={() => gate.requirePlus() && setMode('link')}
            />
          )}
          {aiEnabled && (
            <GroupRow
              icon={<Sparkles size={18} />}
              title="Mit KI erstellen"
              subtitle="Beschreib, worauf du Lust hast"
              right={lock}
              onClick={() => gate.requirePlus() && setMode('ai')}
            />
          )}
          <GroupRow
            icon={<PenLine size={18} />}
            title="Selbst eintragen"
            subtitle="Titel, Nährwerte, Zutaten, Zubereitung"
            onClick={() => setMode('manual')}
          />
        </GroupList>
      )}
      {mode === 'ai' && <AiRecipeForm onDone={onClose} />}
      {mode === 'manual' && <ManualRecipeForm onDone={onClose} />}
      {mode === 'link' && (
        <ImportRecipeForm
          initialText={initialText}
          initialError={initialError}
          onDone={onClose}
          onRecognized={onImported}
        />
      )}
    </PremiumSheet>
  )
}

function useAuthorName() {
  const { user } = useAuth()
  return user?.email?.split('@')[0] ?? null
}

function ErrorLine({ msg }: { msg: string | null }) {
  if (!msg) return null
  return <p className="text-sm text-red-500 dark:text-red-400">{msg}</p>
}

function AiRecipeForm({ onDone }: { onDone: () => void }) {
  const addRecipe = useAddRecipe()
  const author = useAuthorName()
  const [prompt, setPrompt] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [recipe, setRecipe] = useState<Recipe | null>(null)
  const [shared, setShared] = useState(false)
  const gate = useAiGate()

  async function generate() {
    if (!prompt.trim() || busy || !gate.requirePlus()) return
    setBusy(true)
    setError(null)
    try {
      setRecipe(await recipeFromText(prompt.trim()))
    } catch (e) {
      setError(errText(e, 'KI-Fehler beim Rezept'))
    } finally {
      setBusy(false)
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
        steps: recipe.steps,
        kcal: recipe.nutrition.kcal,
        protein: recipe.nutrition.protein,
        carbs: recipe.nutrition.carbs,
        fat: recipe.nutrition.fat,
        fiber: recipe.nutrition.fiber,
        sugar: recipe.nutrition.sugar,
        sat_fat: recipe.nutrition.sat_fat,
        salt: recipe.nutrition.salt,
        shared,
        author_name: author,
      })
      onDone()
    } catch (e) {
      setError(errText(e, 'Speichern fehlgeschlagen'))
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <input
          className="input rounded-2xl text-base"
          placeholder="z. B. schnelles Proteinfrühstück"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && generate()}
          autoFocus
        />
        <button
          className={`flex shrink-0 items-center gap-1.5 ${recipe ? 'btn bg-cream text-cocoa' : 'btn-primary'}`}
          onClick={generate}
          disabled={busy || !prompt.trim()}
        >
          <Sparkles size={16} />
          {busy ? 'Denkt…' : recipe ? 'Neu' : 'Los'}
        </button>
      </div>
      <ErrorLine msg={error} />

      {recipe && (
        <div className="card anim-fade space-y-2">
          <div className="text-[17px] font-bold">{recipe.title}</div>
          <div className="tabular text-xs text-cocoa-light">
            {recipe.nutrition.kcal} kcal · E {recipe.nutrition.protein} / K {recipe.nutrition.carbs} / F{' '}
            {recipe.nutrition.fat} g pro Portion · {recipe.servings} Portion(en)
          </div>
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
        </div>
      )}

      {recipe && (
        <>
          <SharedToggle shared={shared} onChange={setShared} />
          <button className="btn-primary w-full py-3.5" onClick={save} disabled={addRecipe.isPending}>
            {addRecipe.isPending ? 'Speichert…' : 'Rezept speichern'}
          </button>
        </>
      )}
    </div>
  )
}

function SharedToggle({ shared, onChange }: { shared: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="card flex items-center gap-3 py-3">
      <span className="min-w-0 flex-1 text-[15px] font-semibold">Mit Freunden teilen</span>
      <Toggle checked={shared} onChange={onChange} label="Mit Freunden teilen" />
    </div>
  )
}

const lines = (s: string) =>
  s
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)

function num(s: string): number {
  const n = Number(s.replace(',', '.'))
  return Number.isFinite(n) && n >= 0 ? n : 0
}

function ManualRecipeForm({ onDone }: { onDone: () => void }) {
  const addRecipe = useAddRecipe()
  const author = useAuthorName()
  const [title, setTitle] = useState('')
  const [servings, setServings] = useState('1')
  const [kcal, setKcal] = useState('')
  const [protein, setProtein] = useState('')
  const [carbs, setCarbs] = useState('')
  const [fat, setFat] = useState('')
  const [ingredients, setIngredients] = useState('')
  const [steps, setSteps] = useState('')
  const [shared, setShared] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save() {
    if (!title.trim()) {
      setError('Bitte einen Titel eingeben.')
      return
    }
    setError(null)
    try {
      await addRecipe.mutateAsync({
        title: title.trim(),
        servings: Math.max(1, Math.round(num(servings)) || 1),
        ingredients: lines(ingredients),
        steps: lines(steps),
        kcal: Math.round(num(kcal)),
        protein: Math.round(num(protein)),
        carbs: Math.round(num(carbs)),
        fat: Math.round(num(fat)),
        fiber: 0,
        sugar: 0,
        sat_fat: 0,
        salt: 0,
        shared,
        author_name: author,
      })
      onDone()
    } catch (e) {
      setError(errText(e, 'Speichern fehlgeschlagen'))
    }
  }

  const numField = (label: string, value: string, set: (v: string) => void) => (
    <label className="block">
      <span className="label">{label}</span>
      <input
        className="input tabular rounded-2xl"
        inputMode="decimal"
        value={value}
        onChange={(e) => set(e.target.value)}
        placeholder="0"
      />
    </label>
  )

  return (
    <div className="space-y-3">
      <label className="block">
        <span className="label">Titel</span>
        <input
          className="input rounded-2xl text-base"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          autoFocus
        />
      </label>
      <div className="grid grid-cols-2 gap-2">
        {numField('Portionen', servings, setServings)}
        {numField('kcal / Portion', kcal, setKcal)}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {numField('Eiweiß g', protein, setProtein)}
        {numField('KH g', carbs, setCarbs)}
        {numField('Fett g', fat, setFat)}
      </div>
      <label className="block">
        <span className="label">Zutaten (eine pro Zeile)</span>
        <textarea className="input min-h-[5rem]" value={ingredients} onChange={(e) => setIngredients(e.target.value)} />
      </label>
      <label className="block">
        <span className="label">Zubereitung (ein Schritt pro Zeile)</span>
        <textarea className="input min-h-[5rem]" value={steps} onChange={(e) => setSteps(e.target.value)} />
      </label>
      <SharedToggle shared={shared} onChange={setShared} />
      <ErrorLine msg={error} />
      <button className="btn-primary w-full py-3.5" onClick={save} disabled={addRecipe.isPending}>
        {addRecipe.isPending ? 'Speichert…' : 'Rezept speichern'}
      </button>
    </div>
  )
}
