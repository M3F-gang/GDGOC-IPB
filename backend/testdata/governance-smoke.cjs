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
    const customer = await open('1', '/pelanggan')
    const freelancer = await open('2', '/freelancer')
    const button = (page, name) => page.getByRole('button', { name })
    await button(customer, 'Mengerti').click()
    await button(customer, /Lanjutkan|Buka proyek/).first().click()
    await button(customer, /Milestone & Persetujuan/).first().click()
    const customerAgreement = customer.getByRole('region', { name: 'Persetujuan kesepakatan' })
    const freelancerAgreement = freelancer.getByRole('region', { name: 'Persetujuan kesepakatan' })
    await customerAgreement.getByLabel('Milestone A').selectOption('2')
    await customerAgreement.getByRole('button', { name: 'Simpan penugasan' }).click()
    await customerAgreement.getByRole('button', { name: 'Buat versi kesepakatan' }).click()
    await customerAgreement.locator('p').filter({ hasText: 'Versi 1' }).waitFor()
    await customerAgreement.getByText('Tinjau isi kesepakatan').click()
    await customerAgreement.getByText('Milestone A', { exact: true }).last().waitFor()
    await customerAgreement.getByRole('button', { name: 'Setujui versi 1' }).click()
    await freelancerAgreement.getByRole('button', { name: 'Setujui versi 1' }).click()
    await customerAgreement.getByText('Disetujui semua pihak', { exact: false }).waitFor()
    for (const page of [customer, freelancer]) {
      await page.setViewportSize({ width: 390, height: 844 })
      await page.waitForTimeout(500)
      const overflow = await page.evaluate(() => ({
        width: innerWidth, scroll: document.documentElement.scrollWidth,
        elements: [...document.querySelectorAll('*')].filter(el => el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0).slice(0, 15).map(el => [el.tagName, String(el.className), el.clientWidth, el.scrollWidth])
      }))
      assert.ok(overflow.scroll <= overflow.width, JSON.stringify(overflow))
    }
    assert.deepEqual(errors, [])
  } finally { await browser.close() }
}
run().catch(error => { console.error(error); process.exitCode = 1 })
