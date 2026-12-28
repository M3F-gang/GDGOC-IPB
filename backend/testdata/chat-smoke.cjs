const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const url = process.argv[2]

async function test() {
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || undefined })
  const errors = []
  try {
    async function open(id, path) {
      const context = await browser.newContext({ viewport: { width: 1440, height: 960 } })
      await context.addCookies([{ name: 'tb_session', value: id, url, httpOnly: true }])
      const page = await context.newPage()
      page.setDefaultTimeout(12000)
      page.on('pageerror', e => errors.push(e.message))
      await page.goto(url + path)
      return page
    }
    const customer = await open('1', '/pelanggan')
    const freelancer = await open('2', '/freelancer')
    const button = (p, name) => p.getByRole('button', { name })
    await button(customer, 'Mengerti').click()
    await button(customer, /Lanjutkan|Buka proyek/).first().click()
    await button(customer, /Chat & Penawaran/).first().click()
    await button(freelancer, /Chat Pelanggan/).first().click()
    const pages = [customer, freelancer]
    const consent = p => p.getByRole('checkbox', { name: /Saya setuju Gemini/ })
    for (const p of pages) {
      await p.getByText('Catatan 204', { exact: true }).waitFor()
      await consent(p).click()
    }
    const streams = pages.map(p => p.waitForRequest(r => r.url().endsWith('/analyses/1/events')))
    await button(customer, 'Analisis AI').click()
    await Promise.all(streams)
    for (const p of pages) {
      const result = p.getByRole('region', { name: 'Rekomendasi AI' })
      await result.getByText('Rp1.000.000').waitFor()
      const details = result.locator('summary').first()
      await details.focus()
      await details.press('Enter')
      assert.ok(await result.getByText('Perubahan minor', { exact: true }).first().isVisible())
    }
    await button(freelancer, 'Analisis ulang').click()
    await freelancer.getByRole('progressbar').waitFor()
    await freelancer.getByText('Rp1.000.000', { exact: true }).first().waitFor()
    await customer.reload()
    await button(customer, /Lanjutkan|Buka proyek/).first().click()
    await button(customer, /Chat & Penawaran/).first().click()
    await customer.getByRole('region', { name: 'Rekomendasi AI' }).waitFor()
    for (const p of pages) {
      await p.setViewportSize({ width: 390, height: 844 })
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    }
    await consent(customer).click()
    await button(freelancer, 'Analisis ulang').waitFor({ state: 'hidden' })
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
}
test().catch(e => { console.error(e); process.exitCode = 1 })
