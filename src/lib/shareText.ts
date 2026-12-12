// Texte zum Teilen (Einladung per Code). Kurz, ohne Emojis, mit allem, was der andere braucht.
// Die Einkaufsliste baut `shoppingText` in components/mealplan/planUtils.ts. Getestet in shareText.test.ts.

import { SHARE_BRAND } from './shareCard'

/** Einladung für Freunde: Name der App, eigener Code und wo man ihn eingibt. */
export function inviteText(code: string | null | undefined): string {
  const c = (code ?? '').trim().toUpperCase()
  if (!c) return `Trainier mit mir – in der App „${SHARE_BRAND}“.`
  return [
    `Trainier mit mir – in der App „${SHARE_BRAND}“.`,
    `Mein Code: ${c}`,
    'Eingeben unter Community › Freund hinzufügen.',
  ].join('\n')
}
