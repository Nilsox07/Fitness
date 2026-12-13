// Screenshot einer Vorschau-Seite: node scripts/shots/shoot.cjs <seite> <ausgabe.png> [--dark] [--click="CSS"] [--h=844] [--scale=1]
// Vorher den Vorschau-Server starten (siehe README.md).
const { chromium } = require('playwright')
const [page, out, ...rest] = process.argv.slice(2)
const opt = Object.fromEntries(
  rest.map((a) => {
    const [k, ...v] = a.replace(/^--/, '').split('=')
    return [k, v.length ? v.join('=') : true]
  }),
)
;(async () => {
  const b = await chromium.launch()
  const p = await b.newPage({
    viewport: { width: 390, height: Number(opt.h ?? 844) },
    deviceScaleFactor: Number(opt.scale ?? 1),
  })
  p.on('pageerror', (e) => console.log('Fehler:', e.message))
  await p.goto(
    `http://localhost:${process.env.SHOTS_PORT || 5211}/?p=${page}${opt.q ? `&${opt.q}` : ''}${opt.dark ? '#dark' : ''}`,
  )
  await p.waitForFunction(() => document.querySelector('#root')?.children.length, null, { timeout: 60000 })
  await p.waitForTimeout(600)
  if (opt.click) {
    await p.locator(opt.click).first().click()
    await p.waitForTimeout(500)
  }
  await p.screenshot({ path: out })
  await b.close()
  console.log('gespeichert:', out)
})()
