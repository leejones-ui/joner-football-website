// Coach pay rules (Lee, 20 Oct 2026), pure: the price of an invoice line from
// a rate card, the group and the register. Amounts here are invented.
//   node scripts/test-jfp-coach-pay-unit.mjs
import assert from 'node:assert/strict'
import { priceLine, pricePayable, checkCard, dueMonday, paidUpfront } from '../api/_jfp-coach-pay.js'
import { editLine, newLine, feesOwed, priceAdded } from '../api/_jfp-coach-invoices.js'
import { checkPlayers, shortNames } from '../api/_jfp-hours.js'

const card = { bands: [4000, 4500, 5500, 6500, 7000, 7500, 8000], weekendExtra: 1000, pathwayFlat: 5000, jjHead: 5000, jjShadow: 4000 }
const group = { id: 'G', label: 'Small group' }
const reg = (n) => { const present = Array.from({ length: n }, (_, i) => ({ rowId: `r${i}`, name: `P${i}` })); return { marked: true, present, paidAway: [], counted: present } }
const line = (o = {}) => ({ kind: 'session', minutes: 60, date: '2026-10-21', groupId: 'G', ...o })
let n = 0
const t = (name, fn) => { fn(); n += 1; console.log(`ok - ${name}`) }

t('players present pick the band; 7 or more is the top band; time counts', () => {
  assert.equal(priceLine(line(), { card, group, register: reg(1) }).cents, 4000)
  assert.equal(priceLine(line(), { card, group, register: reg(7) }).cents, 8000)
  assert.equal(priceLine(line(), { card, group, register: reg(12) }).cents, 8000)
  assert.equal(priceLine(line({ minutes: 90 }), { card, group, register: reg(3) }).cents, 8250)
})
t('absent players do not count; an unmarked register or nobody present waits for Lee', () => {
  assert.equal(priceLine(line(), { card, group, register: { marked: true, present: [], counted: [] } }).cents, null)
  const r = priceLine(line(), { card, group, register: { marked: false, present: [], counted: [] } })
  assert.equal(r.cents, null); assert.equal(r.flags[0].code, 'register')
})
t('weekend: an extra on ordinary JFP sessions only', () => {
  assert.equal(priceLine(line({ date: '2026-10-24' }), { card, group, register: reg(7) }).cents, 9000)
  assert.equal(priceLine(line({ date: '2026-10-25' }), { card, group, register: reg(2) }).cents, 5500)
})
t('Pathway: flat whatever the players, the time or the day', () => {
  const pw = { id: 'P', label: 'Pathway' }
  assert.equal(priceLine(line({ minutes: 45 }), { card, group: pw, register: reg(6) }).cents, 5000)
  assert.equal(priceLine(line({ minutes: 45, date: '2026-10-24' }), { card, group: pw, register: reg(2) }).cents, 5000)
  assert.equal(priceLine(line(), { card: { ...card, pathwayFlat: undefined }, group: pw, register: reg(6) }).cents, null, 'no Pathway rate: never the group rate')
})
t('Joners Juniors: A$50 a session for every coach, any length, no weekend extra, no card needed', () => {
  const jj = { id: 'J', label: 'Joners Juniors' }
  assert.equal(priceLine(line({ date: '2026-10-24' }), { card, group: jj, register: reg(9) }).cents, 5000)
  assert.equal(priceLine(line({ kind: 'juniors', groupId: '', minutes: 90 }), { card, group: null, register: null }).cents, 5000)
  assert.equal(priceLine(line({ kind: 'juniors', groupId: '', minutes: 45 }), { card: null, group: null, register: null }).cents, 5000)
})
t('paid upfront and away still counts; ticked players price it and differ from the register as a flag', () => {
  const r = reg(2); r.counted = [...r.present, { rowId: 'x', name: 'Away', mark: 'Absent' }]
  assert.equal(priceLine(line(), { card, group, register: r }).cents, 5500, '3 players')
  const ticked = priceLine(line({ players: [{ rowId: 'a' }, { rowId: 'b' }, { rowId: 'c' }, { rowId: 'd' }] }), { card, group, register: r })
  assert.equal(ticked.cents, 6500); assert.equal(ticked.flags[0].code, 'register-diff')
  const unmarked = priceLine(line({ players: [{ name: 'A' }] }), { card, group, register: { marked: false, counted: [] } })
  assert.equal(unmarked.cents, 4000); assert.equal(unmarked.flags[0].code, 'register')
  assert.equal(paidUpfront({ paymentType: 'JFP 10 weeks', paymentStatus: 'Paid' }), true)
  assert.equal(paidUpfront({ paymentType: 'JFP Session by session', paymentStatus: 'Paid' }), false)
  assert.equal(paidUpfront({ paymentType: 'JFP Trial', paymentStatus: 'Paid' }), false)
  assert.equal(paidUpfront({ paymentType: 'JFP 10 weeks', paymentStatus: 'Unpaid' }), false)
})
t('ticked players: names from the session list only; typed names allowed; first names made unique', () => {
  const out = checkPlayers([{ rowId: 'r1', name: 'Hacker' }, { rowId: 'zz' }, { name: ' Guest ' }, { rowId: 'r1' }], new Map([['r1', 'Leo']]))
  assert.deepEqual(out, [{ rowId: 'r1', name: 'Leo' }, { rowId: '', name: 'Guest' }])
  const m = shortNames([{ id: 'a', player: 'Leo Smith' }, { id: 'b', player: 'Leo Brown' }, { id: 'c', player: 'Ava Jones' }])
  assert.deepEqual([m.get('a'), m.get('b'), m.get('c')], ['Leo S', 'Leo B', 'Ava'])
})
t('editable lines: a changed amount keeps what was worked out and is flagged; an added line is flagged', () => {
  const l = { hoursId: 'h', date: '2026-10-21', minutes: 60, cents: 4000, description: '1on1: Leo', flags: [] }
  const same = editLine(l, { cents: 4000, description: '1on1: Leo' }, { by: 'c', role: 'coach' })
  assert.equal(same.flags.length, 0)
  const x = editLine(l, { cents: 6000 }, { by: 'c', role: 'coach' })
  assert.equal(x.cents, 6000); assert.equal(x.calcCents, 4000); assert.equal(x.flags[0].code, 'edited')
  assert.ok(editLine(l, { minutes: 0 }, { by: 'c', role: 'coach' }).error)
  const tbc = editLine({ ...l, cents: null, flags: [{ code: 'camp', text: 'x' }] }, { cents: 20000 }, { by: 'a', role: 'admin' })
  assert.deepEqual(tbc.flags.map((f) => f.code), ['edited'])
  assert.ok(newLine({ date: '2026-11-30', description: 'x' }, { by: 'c', role: 'coach', from: '2026-10-19', to: '2026-10-25' }).error)
  assert.equal(newLine({ date: '2026-10-20', description: 'Dev Sesh: Leo', minutes: 60, cents: 7000 }, { by: 'c', role: 'coach', from: '2026-10-19', to: '2026-10-25' }).flags[0].code, 'added')
})
t('camps are TBC; office and Dev Sesh only where agreed; no card, no guess', () => {
  assert.equal(priceLine(line({ kind: 'camp', groupId: '' }), { card, group: null, register: null }).flags[0].code, 'camp')
  assert.equal(priceLine(line({ kind: 'admin', groupId: '' }), { card, group: null, register: null }).cents, null)
  assert.equal(priceLine(line({ kind: 'admin', groupId: '', minutes: 300 }), { card: { ...card, office: 3000 }, group: null, register: null }).cents, 15000)
  assert.equal(priceLine(line({ kind: 'other', groupId: '', note: 'Dev Sesh', minutes: 90 }), { card: { ...card, devSesh: 7000 }, group: null, register: null }).cents, 7000, 'flat per Dev Sesh')
  assert.equal(priceLine(line({ kind: 'devsesh', groupId: '', minutes: 30 }), { card: { ...card, devSesh: 7000 }, group: null, register: null }).cents, 7000)
  assert.equal(priceLine(line(), { card: null, group, register: reg(3) }).cents, null)
})
t('a card needs all seven bands; empty boxes are not agreed; camps always TBC', () => {
  assert.ok(checkCard({ bands: [1, 2, 3] }).error)
  const c = checkCard({ bands: [4000, 4500, 5500, 6500, 7000, 7500, 8000], office: '', pathwayFlat: 5000 })
  assert.equal(c.office, undefined); assert.equal(c.pathwayFlat, 5000); assert.equal(c.camps, 'tbc')
})
t('a custom rate for one session beats the band; Dev Sesh only where the card has it', () => {
  const c = checkCard({ bands: [4000, 5000, 6000, 7000, 7500, 8500, 9000], custom: { G: 4500, X: '' } })
  assert.deepEqual(c.custom, { G: 4500 })
  assert.equal(priceLine(line(), { card: c, group, register: reg(1) }).cents, 4500)
  assert.equal(priceLine(line({ kind: 'devsesh', groupId: '' }), { card: c, group: null, register: null }).cents, null, 'no Dev Sesh rate: TBC')
})
t('fees not paid: unpaid, partly paid, not set or a balance', () => {
  assert.equal(feesOwed({ paymentStatus: 'Paid', balanceAud: 0 }), false)
  assert.equal(feesOwed({ paymentStatus: 'Unpaid' }), true)
  assert.equal(feesOwed({ paymentStatus: 'Partially Paid' }), true)
  assert.equal(feesOwed({ paymentStatus: '' }), true)
  assert.equal(feesOwed({ paymentStatus: 'Paid', balanceAud: 50 }), true)
  assert.equal(feesOwed({ paymentStatus: 'Paid', balanceAud: 50, paidAud: 800 }), true, 'paid on this row, some still owing')
  assert.equal(feesOwed({ paymentType: 'Sibling / 2 sessions per week', paymentStatus: 'Paid', balanceAud: 1275, paidAud: 0 }), false, 'paid on a sibling row (Will and Hugo Groom)')
  assert.equal(feesOwed({ paymentType: 'JFP Session by session', paymentStatus: 'Unpaid', balanceAud: 0 }), false, 'session by session: nothing billed yet is not owing')
  assert.equal(feesOwed({ paymentType: 'JFP Pro sessions', paymentStatus: 'Unpaid', balanceAud: 160 }), true, 'a billed amount not paid is')
})
t('unpaid, absent and unknown players are not paid for (Lee, 1 Nov 2026)', () => {
  // Sam, Fri 30 Oct 5pm: Kaleb and Zach present and paid, Kobi absent and unpaid.
  const rows = { k: { name: 'Kaleb', paymentType: 'JFP 10 weeks', paymentStatus: 'Paid' }, z: { name: 'Zachary', paymentType: 'JFP 10 weeks', paymentStatus: 'Paid' }, b: { name: 'Kobi', paymentType: 'JFP 10 weeks', paymentStatus: 'Unpaid', balanceAud: 850 } }
  const rowOf = (id) => rows[id] || null
  const register = { marked: true, present: [{ rowId: 'k' }, { rowId: 'z' }], paidAway: [], counted: [{ rowId: 'k' }, { rowId: 'z' }], marks: { k: 'Present', z: 'Present', b: 'Absent' } }
  const ticked = [{ rowId: 'k', name: 'Kaleb' }, { rowId: 'z', name: 'Zachary' }, { rowId: 'b', name: 'Kobi' }]
  let p = pricePayable(line({ players: ticked }), { card, group, register, rowOf })
  assert.equal(p.cents, 4500); assert.equal(p.players, 2); assert.equal(p.skipped[0].why, 'fees not paid yet')
  // Present but not paid: still not counted.
  p = pricePayable(line({ players: ticked }), { card, group, register: { ...register, marks: { ...register.marks, b: 'Present' }, counted: [...register.counted, { rowId: 'b' }] }, rowOf })
  assert.equal(p.players, 2)
  // Paid but ticked while marked absent (Leo): not counted. A name nobody has on the list: not counted.
  rows.l = { name: 'Leo', paymentType: 'JFP Session by session', paymentStatus: 'Unpaid', balanceAud: 0 }
  p = pricePayable(line({ players: [{ rowId: 'k', name: 'Kaleb' }, { rowId: 'l', name: 'Leo' }, { rowId: '', name: 'Charlie Cameron' }] }), { card, group, register: { ...register, marks: { ...register.marks, l: 'Absent' } }, rowOf })
  assert.equal(p.players, 1); assert.deepEqual(p.skipped.map((s) => s.why), ['absent on the register', 'not on the JFP player list'])
  // A ticked name with no row is found by full name.
  p = pricePayable(line({ players: [{ rowId: '', name: 'Zachary Galvin' }] }), { card, group, register: { marked: false, counted: [], marks: {} }, rowOf, findByName: (n) => (n === 'Zachary Galvin' ? 'z' : '') })
  assert.equal(p.players, 1); assert.equal(p.skipped.length, 0)
  // A 1 to 1 whose only player has not paid: nothing to pay.
  p = pricePayable(line({ players: [{ rowId: 'b', name: 'Kobi' }] }), { card, group: { ...group, label: '1 to 1' }, register: { marked: true, counted: [], marks: { b: 'Present' } }, rowOf })
  assert.equal(p.cents, 0); assert.match(p.flags.at(-1).text, /Kobi \(fees not paid yet\)/)
})
t('due Monday: the coming Monday, or today on a Monday', () => {
  assert.equal(dueMonday('2026-10-21'), '2026-10-26'); assert.equal(dueMonday('2026-10-26'), '2026-10-26'); assert.equal(dueMonday('2026-10-25'), '2026-10-26')
})
t('game analysis: a flat agreed rate; a typed line takes it, a different amount is flagged; no rate waits for Lee', () => {
  const ga = { ...card, gameAnalysis: 10000 }
  assert.equal(checkCard({ bands: card.bands, gameAnalysis: 10000 }).gameAnalysis, 10000)
  assert.equal(priceLine(line({ kind: 'analysis', groupId: '' }), { card: ga }).cents, 10000)
  assert.equal(priceLine(line({ kind: 'analysis', groupId: '' }), { card }).cents, null)
  const typed = priceAdded(newLine({ date: '2026-11-18', description: 'Game Analysis - Casella', minutes: 60, cents: 10000 }, { by: 'x', role: 'coach', from: '2026-11-16', to: '2026-11-22' }), ga)
  assert.equal(typed.calcCents, 10000); assert.ok(!typed.flags?.some((f) => f.code === 'edited'))
  const blank = priceAdded(newLine({ date: '2026-11-18', description: 'game analysis', minutes: 60 }, { by: 'x', role: 'coach', from: '2026-11-16', to: '2026-11-22' }), ga)
  assert.equal(blank.cents, 10000)
  const more = priceAdded(newLine({ date: '2026-11-18', description: 'Game analysis', minutes: 60, cents: 12000 }, { by: 'x', role: 'coach', from: '2026-11-16', to: '2026-11-22' }), ga)
  assert.ok(more.flags.some((f) => f.code === 'edited'))
})
console.log(`\n${n} passed`)
