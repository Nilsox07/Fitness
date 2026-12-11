// Texte aller Erinnerungen – gemeinsam für Web-Push (api/_notify.js) und die Android-App
// (src/lib/localReminders.ts), damit beide gleich klingen.
// Ton: wie eine kurze Nachricht von einem Kumpel – locker, ehrlich, ohne Motivations-Sprüche.
// Echte Zahlen, ein kleiner nächster Schritt, kein schlechtes Gewissen, keine Lebensmittel vorschreiben,
// Abwechslung (je Tag ein anderer Text).

const pick = (arr, seed) => arr[Math.abs(Math.floor(seed)) % arr.length]
const de = (n, d = 0) => (typeof n === 'string' ? n : Number(n).toLocaleString('de-DE', { maximumFractionDigits: d }))

/**
 * Titel + Text je Art. `seed` (z. B. Tag des Jahres) wählt die Variante.
 * ctx: kcalLeft, drankL, targetL, missing (g Eiweiß), plan, days, weeks, name, dose, end, bedAt, need
 */
export function reminderCopy(kind, ctx = {}, seed = 0) {
  switch (kind) {
    case 'breakfast':
      return pick(
        [
          { title: 'Morgen!', body: 'Schon was gegessen? Schick mir ein Foto, ich trag’s ein.' },
          { title: 'Frühstück?', body: 'Wenn’s das Gleiche wie gestern war: einmal auf „Nochmal“ tippen.' },
          { title: 'Kurze Frage', body: 'Was gab’s zum Frühstück?' },
        ],
        seed,
      )
    case 'lunch':
      return pick(
        [
          { title: 'Mittagspause?', body: 'Was gab’s? Ein Foto reicht.' },
          { title: 'Na, was gegessen?', body: 'Trag’s schnell ein, solange du’s noch weißt.' },
          { title: 'Mittag', body: 'Kurz eintragen – dauert keine zehn Sekunden.' },
        ],
        seed,
      )
    case 'dinner':
      return ctx.kcalLeft > 0
        ? {
            title: `${de(ctx.kcalLeft)} kcal sind heute noch drin`,
            body: pick(
              [
                'Fürs Abendessen ist also noch gut Platz.',
                'Was gibt’s heute Abend?',
                'Trag dein Abendessen ein, dann ist der Tag rund.',
              ],
              seed,
            ),
          }
        : { title: 'Abendessen?', body: 'Trag’s noch ein, dann ist der Tag komplett. Auch wenn’s mehr war – passiert.' }
    case 'water':
      return {
        title: `${de(ctx.drankL, 2)} von ${de(ctx.targetL, 2)} l`,
        body: pick(['Trink mal ein Glas.', 'Kleiner Schluck zwischendurch?', 'Flasche in Reichweite? Dann los.'], seed),
      }
    case 'protein':
      return {
        title: `Noch ${de(ctx.missing)} g Eiweiß offen`,
        body: pick(
          [
            'Mach die nächste Mahlzeit eiweißreich, dann passt’s heute noch.',
            'Ein eiweißreicher Snack und du bist fast da.',
            'Geht noch was? Dann schaffst du das heute.',
          ],
          seed,
        ),
      }
    case 'fasting_open':
      return {
        title: 'Du darfst wieder essen',
        body: ctx.end ? `Dein Fenster ist offen bis ${ctx.end} Uhr. Guten Appetit!` : 'Guten Appetit!',
      }
    case 'fasting_close':
      return { title: 'Noch 30 Minuten', body: 'Dann schließt dein Essensfenster. Noch was essen?' }
    case 'workout':
      return ctx.plan
        ? {
            title: `Heute ist ${ctx.plan} dran`,
            body: pick(
              [
                'Bock? Ich hab alles vorbereitet.',
                'Die Gewichte vom letzten Mal stehen schon drin.',
                'Der Plan steht. Du musst nur hin.',
              ],
              seed,
            ),
          }
        : { title: 'Heute ist Trainingstag', body: 'Auch 30 Minuten zählen. Gehst du?' }
    case 'streak':
      return ctx.danger
        ? {
            title:
              ctx.weeks > 1
                ? `${ctx.weeks} Wochen am Stück – fehlt nur noch 1 Training`
                : 'Noch 1 Training diese Woche',
            body: pick(['Kurze Einheit reicht. Heute?', 'Kein Gym in Sicht? 15 Minuten zuhause zählen auch.'], seed),
          }
        : {
            title: `${ctx.days} Tage Pause`,
            body: pick(
              [
                'Alles gut? Eine kurze Runde bringt dich wieder rein.',
                'Kein Stress. 15 Minuten reichen zum Reinkommen.',
              ],
              seed,
            ),
          }
    case 'supplement':
      return {
        title: `${ctx.name} nicht vergessen`,
        body: ctx.dose ? `${ctx.dose} – schon genommen?` : 'Schon genommen?',
      }
    case 'weigh':
      return pick(
        [
          {
            title: 'Kurz auf die Waage?',
            body: 'Morgens nüchtern ist am genauesten. Ein Tag sagt nix, der Trend schon.',
          },
          { title: 'Wiegen', body: 'Zehn Sekunden, dann ist deine Kurve wieder aktuell.' },
        ],
        seed,
      )
    case 'review':
      return { title: 'Deine Woche ist durch', body: 'Schau mal, wie sie lief – dauert eine Minute.' }
    case 'journal':
      return pick(
        [
          { title: 'Wie war dein Tag?', body: 'Tipp kurz an, was los war. Mit der Zeit siehst du, was dir guttut.' },
          { title: 'Kurz ins Journal?', body: 'Stress, Alkohol, spät am Handy? Ein Tipp reicht.' },
        ],
        seed,
      )
    case 'bedtime':
      return {
        title: 'In 30 Minuten ins Bett',
        body: pick(
          [
            `Um ${ctx.bedAt}, dann kommst du auf ${ctx.need} Schlaf.`,
            `Handy weg, Licht aus – dann reicht’s für ${ctx.need}.`,
          ],
          seed,
        ),
      }
    case 'body':
      return {
        title: 'Zeit für ein neues Foto',
        body: 'Acht Wochen seit dem letzten – mal schauen, was sich getan hat.',
      }
    default:
      return null
  }
}

/** Tag des Jahres als Variante (wechselt täglich, bleibt am Tag gleich). */
export function daySeed(date = new Date()) {
  const start = new Date(date.getFullYear(), 0, 0)
  return Math.floor((date.getTime() - start.getTime()) / 86400000)
}
