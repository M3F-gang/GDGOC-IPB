const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const url = process.argv[2]
async function run() {
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || undefined })
  const errors = []
  try {
    async function open(id, path) {
      const context = await browser.newContext({ viewport: { width: 1440, height: 960 } })
      await context.addCookies([{ name: 'tb_session', value: id, url, httpOnly: true }])
      const page = await context.newPage()
      page.setDefaultTimeout(15000)
      page.on('pageerror', error => errors.push(error.message))
      await page.goto(url + path)
      return page
    }
    const client = await open('1', '/pelanggan')
    const freelancer = await open('2', '/freelancer')
    const button = (page, name) => page.getByRole('button', { name })
    await button(client, 'Mengerti').click()
    await button(client, /Lanjutkan|Buka proyek/).first().click()
    await button(client, /Pengamat Klien/).first().click()
    const check = page => page.getByRole('checkbox', { name: /Saya setuju perubahan repository/ })
    await check(client).click()
    await check(freelancer).click()
    await client.getByText('app.go · modified').waitFor()
    await client.getByLabel('Pertanyaan Anda').fill('Apa yang berubah?')
    await button(client, 'Tanyakan').click()
    await client.getByText('Satu file berubah.', { exact: false }).waitFor()
    await client.getByText('Rujukan: app.go').waitFor()
    for (const page of [client, freelancer]) {
      await page.setViewportSize({ width: 390, height: 844 })
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    }
    assert.deepEqual(errors, [])
  } finally { await browser.close() }
}
run().catch(error => { console.error(error); process.exitCode = 1 })
