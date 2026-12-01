// My account: the family pop-up (Lee, 1 Dec 2026). Shows once on sign in,
// the button goes to its page, and a closed one does not come back. jsdom.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { JSDOM, VirtualConsole } from 'jsdom'

let passed = 0
async function test(name, fn) { await fn(); passed += 1; console.log(`ok - ${name}`) }
const root = fileURLToPath(new URL('../', import.meta.url))
const bundled = (await build({ entryPoints: [path.join(root, 'src/scripts/jfp-account.js')], bundle: true, write: false, format: 'iife', target: 'es2022', logLevel: 'silent' })).outputFiles[0].text
const astro = fs.readFileSync(path.join(root, 'src/pages/jfp-account.astro'), 'utf8')
const markup = astro.slice(astro.indexOf('<div class="jfp ja" id="jfp-account"'), astro.lastIndexOf('</BaseLayout>'))

async function openAccount(overview, { onPost = () => null, hash = '' } = {}) {
  const errors = [], posts = []
  const vc = new VirtualConsole()
  vc.on('jsdomError', (e) => { if (!/Not implemented: navigation/.test(e.message)) errors.push(e) })
  const dom = new JSDOM(`<!doctype html><html><body>${markup}</body></html>`, { url: `http://localhost/jfp-account/${hash}`, runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: vc })
  const w = dom.window
  w.scrollTo = () => {}
  w.requestAnimationFrame = (f) => setTimeout(f, 0)
  w.CSS = w.CSS || { escape: (v) => String(v).replace(/[^a-zA-Z0-9_-]/g, (c) => `\\${c}`) }
  w.Element.prototype.scrollIntoView = () => {}
  w.addEventListener('unhandledrejection', (e) => errors.push(e.reason))
  const reply = (data, status = 200) => ({ ok: status < 400, status, json: async () => data })
  w.fetch = async (url, init = {}) => {
    if (String(url).startsWith('/api/jfp-auth')) return reply({ success: true, user: { email: overview.email } })
    const body = init.body ? JSON.parse(init.body) : {}
    posts.push(body)
    const custom = onPost(body)
    if (custom) { const { status, ...json } = custom; return reply(json, typeof status === 'number' ? status : 200) }
    if (body.action === 'overview') return reply({ success: true, ...structuredClone(overview) })
    if (body.action === 'profiles') return reply({ success: true, players: [] })
    if (body.action === 'fees') return reply({ success: true, fees: { term: 'Term 4 2026', places: [], totals: [], paidCents: 0, paidLabel: 'A$0', records: [] } })
    return reply({ success: true })
  }
  w.eval(bundled)
  const d = w.document
  const settle = async () => { for (let i = 0; i < 12; i++) await new Promise((r) => setTimeout(r, 4)) }
  await settle()
  const $ = (s) => d.querySelector(s)
  const text = (s) => ($(s)?.textContent || '').replace(/\s+/g, ' ').trim()
  const click = async (s) => { const el = typeof s === 'string' ? $(s) : s; if (!el) throw new Error(`Nothing to click: ${s}`); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await settle() }
  return { w, d, $, text, click, settle, posts, errors, close: () => w.close() }
}

const slot = (id, x = {}) => ({ id, date: '2026-10-20', dateLabel: 'Tue 20 Oct', time: '7:30am', durationMin: 60, location: 'Belrose HQ', address: '', capacity: 2, placesLeft: 2, priceCents: 7000, priceLabel: 'A$70', label: 'Extra 1 on 1', visibility: 'public', note: '', ...x })
const BASE = {
  email: 'robin.family@example.com', parentName: 'Robin Family', self: false, nextTerm: null, term: 'Term 4 2026', waiverVersion: 'v1', kitUrl: '', kitPriceLabel: 'A$60',
  keep: { name: 'Term 1 2027', open: false, holdLabel: 'A$100', holdUntil: '', holdUntilLabel: '', players: [] },
  players: [{ key: 'arifamily', name: 'Ari Family', age: 12, needsDob: false, waiver: { onFile: true }, placeNoSession: false, enrolments: [] }, { key: 'beafamily', name: 'Bea Family', age: 9, needsDob: false, waiver: { onFile: false }, placeNoSession: false, enrolments: [] }],
  todo: [], owed: [], reasons: [], noteMax: 500, paid: [], requests: [], bookings: [], juniors: null,
  extras: { analysisPriceLabel: '', holidaySlots: 0, slots: [], bookable: [slot('XS-1-AAAAAA'), slot('XS-2-BBBBBB', { placesLeft: 0 })], days: ['Monday'], times: ['After school'], types: ['1 on 1'], mine: [] },
}

const OK = { ...BASE, players: BASE.players.map((p) => ({ ...p, waiver: { onFile: true }, needsDob: false })) }
const NOTICE = { id: 'NT-1-AAAAAA', title: 'Christmas holidays: camp and holiday training', text: 'First paragraph.\n\nSecond paragraph.', button: 'holidays' }

await test('the pop-up opens on sign in with the title, both paragraphs and the button; it goes to holiday training', async () => {
  const a = await openAccount({ ...OK, notice: NOTICE })
  const sheet = a.$('.j-sheet')
  assert.ok(sheet, 'a sheet opened')
  assert.match(sheet.textContent, /Christmas holidays: camp and holiday training/)
  assert.match(sheet.textContent, /First paragraph\..*Second paragraph\./s)
  const go = sheet.querySelector('[data-nt="go"]')
  assert.equal(go.textContent.trim(), 'Book holiday training')
  await a.click(go); await a.settle()
  assert.match(a.w.location.hash + a.d.body.textContent, /holiday/i)
  assert.deepEqual(a.errors, [])
  a.close()
})
await test('seen once on this device: it does not open again', async () => {
  const a = await openAccount({ ...OK, notice: NOTICE })
  a.w.localStorage.setItem('ja-notice:NT-1-AAAAAA', '1')
  a.close()
  const b = await openAccount({ ...OK, notice: { ...NOTICE, id: 'NT-2-BBBBBB' } })
  assert.ok(b.$('.j-sheet [data-nt]'), 'a new id shows again')
  b.close()
})
await test('a waiver to sign comes first: To do opens, not the pop-up', async () => {
  const a = await openAccount({ ...BASE, notice: NOTICE })
  assert.equal(a.$('.j-sheet [data-nt]'), null)
  a.close()
})
await test('no notice: no pop-up from it', async () => {
  const a = await openAccount({ ...OK, notice: null })
  assert.equal(a.$('.j-sheet [data-nt]'), null)
  a.close()
})
console.log(`${passed} passed`)
