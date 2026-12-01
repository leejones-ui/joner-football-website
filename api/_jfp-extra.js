// Extra sessions (Lee, 14 Oct 2026). A coach opens extra hours in their own
// portal: public sessions any family can book from My account, or private
// ones with their own link for a player they booked with directly (Dean and
// Sienna Hawkins: a plain $120 Stripe link that nothing could match). A coach
// can also put a player straight onto a session, so it shows in that
// family's account to pay. Everything is tied to a player and a coach, so it
// reconciles, counts in the coach's hours and has a register.
//
// Prices come only from Lee and Ligia: coaches pick from the extra session
// prices they set (config.extraPrices). Payments go through the Revenue
// session's player charges (api/_jfp-charges.js, kind 'extra',
// ref 'extra:<slotId>'); this file holds the sessions and the places.
//
// Three kinds (Lee, 19 Oct 2026), chosen when the session is made:
//   oneoff   public, on the date(s) picked: the booking page and My account
//   private  a link only, for a player booked with the coach. Never listed
//            anywhere public (Dean and Sienna, 19 Oct 2026)
//   weekly   a permanent weekly slot: public, one session each week to the
//            end of term, all sharing a seriesId
// Lee and Ligia see every kind on the Timetable (board).
//
// Whole session (Lee, 27 Oct 2026, like holiday training): instead of each
// player taking a place, the first family to book takes the whole session for
// their own group, first come first served. The coach offers one or both of
//   1 on 1   one player, at its price
//   group    a group of minPlayers to maxPlayers (Lee's 11am: 3 or 4 only)
// with a price per player for each (slot.options). The booker can bring other
// players by name; every player is a booking with the same groupId, and the
// one charge (per player price x players) sits on the first booking.
//
// KV: hash jfp:extra, slot id -> slot. Attendance: jfp:att:<slotId>:<date>.
import crypto from 'node:crypto'
import { kvCommand, clean, newId, coachById, coachLabel, sydneyToday, to24h, dateLabel, formatAud, audit, locationFor, validEmail } from './_jfp-store.js'
import { sydneyWallToUtcMs } from './_jfp-cancel.js'
import { upsertAttendance, clearAttendance } from './_jfp-airtable.js'

export const EXTRA = 'jfp:extra'
export const EXTRA_DAYS_AHEAD = 120
const ID = /^XS-[0-9A-Za-z-]{4,40}$/
const ISO = /^\d{4}-\d{2}-\d{2}$/
const parse = (v) => { try { return v ? JSON.parse(v) : null } catch { return null } }
const addDays = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }

export { cleanExtraPrices, newExtraPrice } from './_jfp-extra-prices.js'
import { cleanExtraPrices } from './_jfp-extra-prices.js'
import { getConfig as getHolidayConfig } from './_holiday-store.js'

// ---------- store ----------

export async function allSlots() {
  const raw = (await kvCommand(['HGETALL', EXTRA])) || []
  const out = []
  for (let i = 0; i + 1 < raw.length; i += 2) { const s = parse(raw[i + 1]); if (s) out.push(s) }
  return out.sort((a, b) => `${a.date} ${to24h(a.time)}`.localeCompare(`${b.date} ${to24h(b.time)}`))
}
// Every booking id in a whole-session group (just the one id for a place
// booking), so auto charge reads the whole group's register marks.
export async function groupBookingIds(slotId, bookingId) {
  const s = await getSlot(slotId)
  const ids = (s?.bookings || []).filter((b) => b.groupId === bookingId).map((b) => b.id)
  return ids.length ? ids : [bookingId]
}
export async function getSlot(id) { return ID.test(id || '') ? parse(await kvCommand(['HGET', EXTRA, id])) : null }
async function putSlot(s) { await kvCommand(['HSET', EXTRA, s.id, JSON.stringify(s)]) }

// Holiday prices (Lee, 27 Oct 2026): the coach's holiday rates, so a group
// of 2 pays the shared price each and 3 or more the group price each.
export const perPlayerCents = (o, n) => (o.pairCents && n === 2 ? o.pairCents : o.priceCents)
async function holidayRates(coachId) {
  const hc = await getHolidayConfig()
  const tier = hc.coaches?.find((c) => c.id === coachId)?.tier || 'coach'
  return hc.prices?.[tier] || {}
}
export const liveBookings = (s) => (s.bookings || []).filter((b) => b.status !== 'removed')
export const isWhole = (s) => Array.isArray(s?.options) && s.options.length > 0
// Only a paid booking takes a place (Lee, 28 Oct 2026: a family that books
// and never pays must not take the session off the booking page). A player a
// coach or staff put on counts at once. paid: a Set of paid payreq ids
// (paidPayreqs); without it every live booking counts (the staff view).
export const leadPayreq = (s, b) => b.payreqId || (b.groupId ? (s.bookings || []).find((x) => x.id === b.groupId)?.payreqId : '') || ''
export const committedBookings = (s, paid) => liveBookings(s).filter((b) => !paid || b.from !== 'family' || paid.has(leadPayreq(s, b)))
// A whole session is either free (every place) or taken by one group.
export const placesLeft = (s, paid) => { const n = committedBookings(s, paid).length; return isWhole(s) ? (n ? 0 : s.capacity) : Math.max(0, s.capacity - n) }
// The family bookings' payment requests that are paid, for the slots given.
export async function paidPayreqs(slots) {
  const ids = [...new Set(slots.flatMap((s) => liveBookings(s).filter((b) => b.from === 'family').map((b) => leadPayreq(s, b))).filter(Boolean))]
  if (!ids.length) return new Set()
  const raw = (await kvCommand(['MGET', ...ids.map((id) => `jfp:payreq:${id}`)])) || []
  return new Set(ids.filter((id, i) => { try { return JSON.parse(raw[i] || 'null')?.status === 'paid' } catch { return false } }))
}
// Every booking's payment (coach and staff bookings too), paid or not.
export async function paidLeads(slots) {
  const ids = [...new Set(slots.flatMap((s) => liveBookings(s).map((b) => leadPayreq(s, b))).filter(Boolean))]
  if (!ids.length) return new Set()
  const raw = (await kvCommand(['MGET', ...ids.map((id) => `jfp:payreq:${id}`)])) || []
  return new Set(ids.filter((id, i) => { try { return JSON.parse(raw[i] || 'null')?.status === 'paid' } catch { return false } }))
}
const OPTION_LABEL = { one: '1 on 1', group: 'Group' }
// "1 on 1", "Group of 3 to 4", "Group of up to 4", "Group of 4".
export function optionLabel(o) {
  if (o.type === 'one') return OPTION_LABEL.one
  return o.minPlayers === o.maxPlayers ? `Group of ${o.maxPlayers}` : o.minPlayers <= 2 ? `Group of up to ${o.maxPlayers}` : `Group of ${o.minPlayers} to ${o.maxPlayers}`
}
// What families read about a whole session: "1 on 1 or a group of up to 4".
export function optionsSummary(options) {
  return options.map((o, i) => (i ? optionLabel(o).replace(/^Group/, 'a group') : optionLabel(o))).join(' or ')
}
// The coach's options, checked: a price each (one Lee or Ligia set, or an
// amount only they can type), and sizes that make sense.
function cleanOptions(raw, prices, isAdmin, before, holiday = {}) {
  const out = []
  for (const o of (Array.isArray(raw) ? raw : []).slice(0, 2)) {
    const type = o?.type === 'one' ? 'one' : o?.type === 'group' ? 'group' : ''
    if (!type || out.some((x) => x.type === type)) continue
    const maxPlayers = type === 'one' ? 1 : Number(o.maxPlayers)
    const minPlayers = type === 'one' ? 1 : Number(o.minPlayers) || 2
    if (type === 'group' && (!Number.isInteger(maxPlayers) || maxPlayers < 2 || maxPlayers > 20)) return { error: 'Group: the most players is 2 to 20.' }
    if (type === 'group' && (!Number.isInteger(minPlayers) || minPlayers < 2 || minPlayers > maxPlayers)) return { error: `Group: the fewest players is 2 to ${maxPlayers}. A single player books 1 on 1.` }
    const picked = prices.find((p) => p.id === o.priceId)
    const old = before?.options?.find((x) => x.type === type)
    let priceCents, priceId = '', pairCents = 0
    if (o.priceId === '__holiday') {
      priceCents = Number(type === 'one' ? holiday.one : holiday.group); priceId = '__holiday'
      if (type === 'group' && maxPlayers === 2) priceCents = Number(holiday.shared)
      else if (type === 'group' && minPlayers <= 2 && Number(holiday.shared) > 0) pairCents = Number(holiday.shared)
      if (!(priceCents > 0)) return { error: 'The holiday prices are not set. Pick a price instead.' }
    }
    else if (picked) { priceCents = picked.cents; priceId = picked.id }
    else if (isAdmin && Number.isInteger(Number(o.priceCents)) && Number(o.priceCents) >= 100 && Number(o.priceCents) <= 200000) priceCents = Number(o.priceCents)
    else if (old && !o.priceId && o.priceCents == null) { priceCents = old.priceCents; priceId = old.priceId || ''; if (type === 'group' && minPlayers <= 2) pairCents = old.pairCents || 0 }
    else return { error: `Pick a price for ${type === 'one' ? '1 on 1' : 'the group'}.` }
    const priceLabel = pairCents ? `${formatAud(pairCents)} each for 2, ${formatAud(priceCents)} each for 3 or more` : formatAud(priceCents)
    const opt = { id: type, type, minPlayers, maxPlayers, priceId, priceCents, ...(pairCents ? { pairCents } : {}), priceLabel }
    out.push({ ...opt, label: optionLabel(opt) })
  }
  if (!out.length) return { error: 'Tick 1 on 1, a group, or both.' }
  return { options: out }
}
export function startMs(s) { const t = to24h(s.time); return t ? sydneyWallToUtcMs(s.date, t) : 0 }
export const endMs = (s) => startMs(s) + (Number(s.durationMin) || 60) * 60000
export const KIND_LABEL = { oneoff: 'One-off', private: 'Private link', weekly: 'Weekly slot' }
// Older slots have no kind: public ones were one-offs.
export const kindOf = (s) => (s.visibility !== 'public' ? 'private' : s.kind === 'weekly' ? 'weekly' : 'oneoff')
// The dates of a weekly slot: the first date, then every 7 days to the end of
// term (and never more than EXTRA_DAYS_AHEAD out).
export function weeklyDates(config, first, today = sydneyToday()) {
  if (!ISO.test(first || '')) return []
  const termEnd = config?.termStart ? addDays(config.termStart, (Number(config.weeks) || 10) * 7 - 1) : ''
  const last = [termEnd, addDays(today, EXTRA_DAYS_AHEAD)].filter(Boolean).sort()[0]
  const out = []
  for (let d = first; d <= last && out.length < 20; d = addDays(d, 7)) out.push(d)
  return out
}

// ---------- what each person sees ----------

const linkFor = (s) => `https://jonerfootball.com/jfp-account/#extra?slot=${encodeURIComponent(s.id)}${s.visibility === 'private' ? `&k=${encodeURIComponent(s.token)}` : ''}`

// Coaches and staff: everything, with each booking's payment.
export function staffView(config, s, payreqs = []) {
  const coach = coachById(config, s.coachId)
  return {
    ...s, token: undefined, kind: kindOf(s), kindLabel: KIND_LABEL[kindOf(s)],
    coachName: coachLabel(coach), dateLabel: dateLabel(s.date), placesLeft: placesLeft(s), priceLabel: formatAud(s.priceCents),
    link: linkFor(s), past: endMs(s) < Date.now(),
    ...(isWhole(s) ? { whole: true, optionsLabel: optionsSummary(s.options) } : {}),
    bookings: liveBookings(s).map((b) => {
      // A group's players are paid for on the first booking's charge.
      const lead = b.groupId && !b.payreqId ? liveBookings(s).find((x) => x.id === b.groupId) : null
      const q = (b.payreqId || lead?.payreqId) ? payreqs.find((x) => x.id === (b.payreqId || lead.payreqId)) : null
      if (b.from === 'makeup') return { ...b, paid: true, makeup: true, payStatus: 'make-up' }
      return { ...b, paid: q?.status === 'paid', payStatus: q ? q.status : b.payreqId ? 'unknown' : 'no charge yet', ...(lead ? { inGroupOf: lead.name } : {}) }
    }),
  }
}
// Holiday training (Lee, 10 Nov 2026): a session dated in the school holidays
// shows on the family's Holiday training page, not under Extra sessions. The
// same session, price and payment; only where it is listed changes. A slot
// can say so itself (holiday true or false), otherwise the date decides.
// NSW school holidays, first day to last day. Add each break as it is known.
export const SCHOOL_HOLIDAYS = [['2026-12-19', '2027-01-31']]
export const isHolidaySlot = (s) => (typeof s.holiday === 'boolean' ? s.holiday : SCHOOL_HOLIDAYS.some(([a, b]) => s.date >= a && s.date <= b))
// Families (the Revenue session's #extra page): no other family's details.
export function familyView(config, s, paid) {
  const loc = locationFor(config, s.location)
  return {
    id: s.id, coachId: s.coachId, coachName: coachLabel(coachById(config, s.coachId)), date: s.date, dateLabel: dateLabel(s.date),
    time: s.time, durationMin: s.durationMin, location: loc.name, address: loc.address || '', capacity: s.capacity, placesLeft: placesLeft(s, paid),
    priceCents: s.priceCents, priceLabel: formatAud(s.priceCents), label: s.title || s.priceLabel, visibility: s.visibility, note: s.publicNote || '',
    weekly: kindOf(s) === 'weekly', dayName: new Date(`${s.date}T12:00:00Z`).toLocaleDateString('en-AU', { weekday: 'long', timeZone: 'UTC' }),
    createdAt: s.createdAt || '', holiday: isHolidaySlot(s),
    ...(isWhole(s) ? { whole: true, options: s.options.map(({ id, type, label, minPlayers, maxPlayers, priceCents, pairCents, priceLabel }) => ({ id, type, label, minPlayers, maxPlayers, priceCents, ...(pairCents ? { pairCents } : {}), priceLabel })), optionsLabel: optionsSummary(s.options) } : {}),
  }
}

// Open future slots. publicOnly for anyone browsing; a private one only with
// its token. Public lists leave out full sessions, so a session a coach filled
// with their own player never shows to other families.
export async function listExtraSlots({ config, publicOnly = true, coachId = '' }) {
  const now = Date.now()
  const open = (await allSlots()).filter((s) => s.status === 'open' && startMs(s) > now && (!coachId || s.coachId === coachId))
  const paid = await paidPayreqs(open)
  // A public per-place group can no longer be booked by a family (Lee, 16 Nov 2026), so it is not listed.
  return open.filter((s) => !publicOnly || (s.visibility === 'public' && placesLeft(s, paid) > 0 && (isWhole(s) || s.capacity <= 1))).map((s) => familyView(config, s, paid))
}
export async function getExtraSlot({ config, id, token = '' }) {
  const s = await getSlot(id)
  if (!s || s.status !== 'open') return null
  if (s.visibility === 'private' && !(token && s.token && crypto.timingSafeEqual(Buffer.from(sha(token)), Buffer.from(sha(s.token))))) return null
  return familyView(config, s, await paidPayreqs([s]))
}
const sha = (v) => crypto.createHash('sha256').update(String(v)).digest('hex')

// ---------- coaches and staff ----------

// Belrose HQ is one space, so only one session can run there at a time (Lee,
// 13 Nov 2026, after Sam's 9:30am and Dean's 10am overlapped on 23 Dec). The
// first session opened keeps the time; a session that would overlap it, by any
// coach, is refused with who has it and when. Parks hold several groups at once.
export const isOneSpace = (location) => /belrose|\bhq\b/i.test(location || '')
const clockLabel = (ms) => new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Sydney', hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(ms)).replace(/\s/g, '').toLowerCase()
export async function hqClash(s, { config, slots } = {}) {
  if (!isOneSpace(s.location)) return ''
  const a0 = startMs(s), a1 = endMs(s)
  if (!a0) return ''
  const other = (slots || (await allSlots())).find((o) => o.id !== s.id && o.status === 'open' && o.date === s.date && isOneSpace(o.location) && startMs(o) < a1 && a0 < endMs(o))
  if (!other) return ''
  const who = config ? coachLabel(coachById(config, other.coachId)) : ''
  return `Belrose HQ is already booked ${dateLabel(other.date)} from ${clockLabel(startMs(other))} to ${clockLabel(endMs(other))}${who ? ` (Coach ${who})` : ''}. Only one session can run at HQ at a time, so pick a time that does not overlap.`
}

// Create or edit a slot. A coach only ever touches their own.
export async function saveSlot({ config, principal, isAdmin, input }) {
  const before = input.id ? await getSlot(input.id) : null
  if (input.id && !before) return { error: 'That session is gone.' }
  if (before && !isAdmin && before.coachId !== principal.coachId) return { error: 'Not your session.' }
  const coachId = isAdmin ? clean(input.coachId, 30) || before?.coachId || principal.coachId || '' : principal.coachId
  if (!coachById(config, coachId)) return { error: 'Choose the coach.' }
  const today = sydneyToday()
  const date = ISO.test(input.date || '') ? input.date : ''
  if (!date || date < today || date > addDays(today, EXTRA_DAYS_AHEAD)) return { error: `Pick a date from today to ${dateLabel(addDays(today, EXTRA_DAYS_AHEAD))}.` }
  const time = to24h(input.time) ? clean(input.time, 10) : ''
  if (!time) return { error: 'Pick a start time, like 4:30pm.' }
  // Whole session: the options decide the price and the most players.
  const prices = cleanExtraPrices(config.extraPrices).filter((p) => !p.archived)
  let options = null
  if (input.bookAs === 'whole') {
    const o = cleanOptions(input.options, prices, isAdmin, before, await holidayRates(coachId))
    if (o.error) return { error: o.error }
    options = o.options
  }
  if (before && liveBookings(before).length && Boolean(options) !== isWhole(before)) return { error: 'Players are already booked, so how it is booked cannot change. Make a new session instead.' }
  if (before && options && liveBookings(before).length && JSON.stringify(options.map((x) => [x.type, x.priceCents, x.pairCents || 0])) !== JSON.stringify(before.options.map((x) => [x.type, x.priceCents, x.pairCents || 0]))) return { error: 'A family has already booked this session, so its options and prices cannot change. Make a new session instead.' }
  const capacity = options ? Math.max(...options.map((x) => x.maxPlayers)) : Number(input.capacity)
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 20) return { error: 'Places: 1 to 20.' }
  // A public group is booked whole by one family (Lee, 16 Nov 2026: Rayan paid
  // A$80 for a place on Dean's Sunday group, nobody else booked, and Dean coached
  // a 1 on 1 at weekend rates; a 9 year old and a 16 year old can also land in
  // one group). Sessions with players already on them keep how they were made.
  const kindIn = ['oneoff', 'private', 'weekly'].includes(input.kind) ? input.kind : before ? kindOf(before) : input.visibility === 'public' ? 'oneoff' : 'private'
  if (!options && capacity > 1 && kindIn !== 'private' && !(before && liveBookings(before).length)) return { error: 'A public group is booked by one family for the whole session, with all their players at once. Choose "1 on 1 or small group (family picks)" and set the group size, or make it 1 place.' }
  if (before && !options && liveBookings(before).length > capacity) return { error: `${liveBookings(before).length} players are already booked. Remove one first, or keep more places.` }
  const location = clean(input.location, 80)
  if (!location) return { error: 'Where is it?' }
  // The price: one Lee or Ligia set. Only they can type their own amount.
  const picked = options ? null : prices.find((p) => p.id === input.priceId)
  let priceCents, priceLabel, durationMin
  // A whole session's headline price is its cheapest option per player.
  if (options) { const lo = options.reduce((a, b) => (b.priceCents < a.priceCents ? b : a)); priceCents = lo.priceCents; priceLabel = clean(input.title, 60) || optionsSummary(options); durationMin = Number(input.durationMin) || 60 }
  else if (picked) { priceCents = picked.cents; priceLabel = picked.label; durationMin = Number(input.durationMin) || picked.durationMin }
  else if (isAdmin && Number.isInteger(Number(input.priceCents)) && Number(input.priceCents) >= 100 && Number(input.priceCents) <= 200000) { priceCents = Number(input.priceCents); priceLabel = clean(input.title, 60) || 'Extra session'; durationMin = Number(input.durationMin) || 60 }
  else if (before && !input.priceId) { priceCents = before.priceCents; priceLabel = before.priceLabel; durationMin = Number(input.durationMin) || before.durationMin }
  else return { error: prices.length ? 'Pick a price.' : 'No extra session prices yet. Lee or Ligia add them on the Extra sessions page.' }
  // Paid bookings keep the price they were charged.
  if (!options && before && liveBookings(before).some((b) => b.payreqId) && priceCents !== before.priceCents) return { error: 'Players are already charged for this session, so its price cannot change. Make a new session instead.' }
  if (!(durationMin >= 15 && durationMin <= 240)) return { error: 'Length: 15 minutes to 4 hours.' }
  // The kind decides who can see it. Anything not clearly public is private.
  const kind = ['oneoff', 'private', 'weekly'].includes(input.kind) ? input.kind : before ? kindOf(before) : input.visibility === 'public' ? 'oneoff' : 'private'
  const visibility = kind === 'private' ? 'private' : 'public'
  const clash = await hqClash({ id: before?.id || '', date, time, durationMin, location }, { config })
  if (clash) return { error: clash }
  const slot = {
    id: before?.id || newId('XS'), coachId, date, time, durationMin, location, capacity,
    priceId: options ? '' : picked?.id || before?.priceId || '', priceCents, priceLabel, ...(options ? { options } : {}),
    title: clean(input.title, 60) || priceLabel, publicNote: clean(input.publicNote, 200), note: clean(input.note, 300),
    visibility, kind, ...(input.seriesId || before?.seriesId ? { seriesId: clean(input.seriesId, 40) || before.seriesId } : {}),
    token: before?.token || crypto.randomBytes(12).toString('base64url'),
    status: 'open', bookings: before?.bookings || [],
    createdBy: before?.createdBy || principal.email, createdAt: before?.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString(),
  }
  await putSlot(slot)
  await audit({ by: principal.email, action: before ? 'extra.edit' : 'extra.create', target: slot.id, after: { coach: coachId, date, time, kind, visibility, capacity, cents: priceCents, ...(options ? { options: options.map((x) => `${x.label} ${x.priceLabel}`) } : {}) } })
  return { slot, created: !before }
}

export async function cancelSlot({ principal, isAdmin, id }) {
  const s = await getSlot(id)
  if (!s) return { error: 'That session is gone.' }
  if (!isAdmin && s.coachId !== principal.coachId) return { error: 'Not your session.' }
  if (liveBookings(s).length && !isAdmin) return { error: 'Players are booked on this one. Ask Lee or Ligia to cancel it, so their payments are sorted.' }
  s.status = 'cancelled'; s.cancelledBy = principal.email; s.cancelledAt = new Date().toISOString()
  await putSlot(s)
  await audit({ by: principal.email, action: 'extra.cancel', target: s.id, after: { booked: liveBookings(s).length } })
  return { slot: s }
}

// Hold a place for a player: from the coach (attach) or a family booking.
// Atomic enough for a small session: one lock per slot.
export async function reserveExtraPlace({ slotId, rowId = '', profileKey = '', name, email = '', mobile = '', payreqId = '', by, from }) {
  if ((await kvCommand(['SET', `jfp:extra-lock:${slotId}`, '1', 'NX', 'EX', '15'])) !== 'OK') return { error: 'Someone is booking this session right now. Try again in a moment.' }
  try {
    const s = await getSlot(slotId)
    if (!s || s.status !== 'open') return { error: 'That session is not open.' }
    if (startMs(s) < Date.now() - 6 * 3600000) return { error: 'That session has finished.' }
    const nm = clean(name, 80)
    if (nm.length < 2) return { error: "Enter the player's name." }
    const em = email ? validEmail(email) : ''
    if (email && !em) return { error: 'That email does not look right.' }
    const same = liveBookings(s).find((b) => (rowId && b.rowId === rowId) || (em && b.email === em && b.name.toLowerCase() === nm.toLowerCase()))
    if (same) return { booking: same, already: true, slot: s }
    if (isWhole(s)) return { error: 'One family books this whole session. Book it from My account, or make a private session for this player.' }
    // A family never takes a single place on a public group (Lee, 16 Nov 2026).
    if (from === 'family' && s.visibility === 'public' && s.capacity > 1) return { error: 'This group is booked by one family for the whole session. Ask the coach, or book a 1 on 1.' }
    if (!placesLeft(s, await paidPayreqs([s]))) return { error: 'That session is full.' }
    const booking = { id: newId('XB'), name: nm, email: em, mobile: clean(mobile, 30), rowId: clean(rowId, 30), profileKey: clean(profileKey, 200), payreqId: clean(payreqId, 60), status: 'booked', at: new Date().toISOString(), by, from }
    s.bookings = [...(s.bookings || []), booking]
    await putSlot(s)
    await audit({ by, action: 'extra.book', target: s.id, after: { booking: booking.id, from, player: nm } })
    return { booking, slot: s }
  } finally { await kvCommand(['DEL', `jfp:extra-lock:${slotId}`]) }
}
// A whole session for one family's group, first come first served. players:
// [{ name, rowId?, profileKey?, guest? }], the first is the booker's own player.
// The same family booking again gets their bookings back, never a second group.
export async function reserveWholeSession({ slotId, optionId, players = [], email, mobile = '', by }) {
  if ((await kvCommand(['SET', `jfp:extra-lock:${slotId}`, '1', 'NX', 'EX', '15'])) !== 'OK') return { error: 'Someone is booking this session right now. Try again in a moment.' }
  try {
    const s = await getSlot(slotId)
    if (!s || s.status !== 'open' || !isWhole(s)) return { error: 'That session is not open.' }
    if (startMs(s) < Date.now()) return { error: 'That session has started.' }
    const em = validEmail(email)
    if (!em) return { error: 'Sign in again, then book.' }
    const live = liveBookings(s)
    const mine = live.filter((b) => b.email === em && b.groupId)
    if (mine.length) return { already: true, bookings: mine, lead: mine.find((b) => b.id === b.groupId) || mine[0], slot: s }
    // Another family's booking only takes the session once it is paid.
    if (committedBookings(s, await paidPayreqs([s])).length) return { error: 'Another family has just booked this session. It is no longer free.' }
    const opt = s.options.find((o) => o.id === optionId)
    if (!opt) return { error: 'Choose 1 on 1 or a group.' }
    const list = players.map((p) => ({ ...p, name: clean(p.name, 80) })).filter((p) => p.name.length >= 2)
    if (list.length !== players.length) return { error: "Enter each player's full name." }
    if (new Set(list.map((p) => p.name.toLowerCase())).size !== list.length) return { error: 'The same player is in twice.' }
    if (opt.type === 'group' && list.length < 2) return { error: 'A group needs at least 2 players. One player books 1 on 1.' }
    if (list.length < opt.minPlayers) return { error: `${opt.label} needs at least ${opt.minPlayers} players. Add ${opt.minPlayers - list.length} more.` }
    if (list.length > opt.maxPlayers) return { error: `${opt.label} takes up to ${opt.maxPlayers} player${opt.maxPlayers === 1 ? '' : 's'}.` }
    const at = new Date().toISOString()
    const leadId = newId('XB')
    const bookings = list.map((p, i) => ({
      id: i ? newId('XB') : leadId, groupId: leadId, optionId: opt.id, name: p.name, email: em, mobile: clean(mobile, 30),
      rowId: clean(p.rowId, 30), profileKey: clean(p.profileKey, 200), ...(p.guest ? { guest: true } : {}), payreqId: '', status: 'booked', at, by, from: 'family',
    }))
    s.bookings = [...(s.bookings || []), ...bookings]
    await putSlot(s)
    await audit({ by, action: 'extra.book', target: s.id, after: { group: leadId, option: opt.label, players: bookings.map((b) => b.name), cents: perPlayerCents(opt, bookings.length) * bookings.length } })
    return { bookings, lead: bookings[0], option: opt, slot: s }
  } finally { await kvCommand(['DEL', `jfp:extra-lock:${slotId}`]) }
}

// The charge made after the place was held.
export async function setBookingCharge({ slotId, bookingId, payreqId, chargeId = '' }) {
  const s = await getSlot(slotId)
  const b = s?.bookings?.find((x) => x.id === bookingId)
  if (!b) return false
  b.payreqId = clean(payreqId, 60)
  if (chargeId) b.chargeId = clean(chargeId, 60)
  await putSlot(s)
  return true
}
export async function removeBooking({ principal, isAdmin, slotId, bookingId }) {
  const s = await getSlot(slotId)
  if (!s) return { error: 'That session is gone.' }
  if (!isAdmin && s.coachId !== principal.coachId) return { error: 'Not your session.' }
  const b = (s.bookings || []).find((x) => x.id === bookingId && x.status !== 'removed')
  if (!b) return { error: 'That player is not on this session.' }
  // A whole session's group comes off together; its charge is on the first booking.
  const group = b.groupId ? s.bookings.filter((x) => x.groupId === b.groupId && x.status !== 'removed') : [b]
  const at = new Date().toISOString()
  for (const x of group) { x.status = 'removed'; x.removedBy = principal.email; x.removedAt = at }
  await putSlot(s)
  const lead = group.find((x) => x.payreqId) || b
  await audit({ by: principal.email, action: 'extra.unbook', target: s.id, after: { booking: b.id, player: group.map((x) => x.name).join(', '), charged: Boolean(lead.payreqId) } })
  return { slot: s, booking: lead, removed: group.length }
}

// The coach has been told about a booking a family made themselves.
export async function markTold(slotId, bookingId) {
  const s = await getSlot(slotId)
  const b = s?.bookings?.find((x) => x.id === bookingId)
  if (!b || b.coachTold) return false
  b.coachTold = new Date().toISOString()
  await putSlot(s)
  return true
}

// ---------- register and hours ----------

export const attKey = (s) => `jfp:att:${s.id}:${s.date}`
export async function marksFor(s) {
  const raw = (await kvCommand(['HGETALL', attKey(s)])) || []
  const o = {}
  for (let i = 0; i + 1 < raw.length; i += 2) o[raw[i]] = raw[i + 1]
  return o
}

// Extra sessions for the Register tab (Lee, 26 Oct 2026): the week picked, or
// the last two weeks and the week ahead, so a 1 on 1 can still be marked the
// day after. Only sessions with a player on them. coachId '' is every coach.
export async function registerExtras(config, { coachId = '', week = '', weekEnd = '', today = sydneyToday() } = {}) {
  const from = week || addDays(today, -13), to = week ? weekEnd : addDays(today, 6)
  // A session nobody is left on after a late cancel stays too: the coach is
  // paid half for it (lateCancelUnfilled; Lee, 7 Nov 2026).
  const slots = (await allSlots()).filter((s) => s.status === 'open' && (!coachId || s.coachId === coachId) && s.date >= from && s.date <= to && (liveBookings(s).length || lateCancelUnfilled(s).length))
  slots.sort((a, b) => `${a.date}${to24h(a.time) || ''}`.localeCompare(`${b.date}${to24h(b.time) || ''}`))
  const out = []
  // Paid or not, on the register too (Lee, 16 Nov 2026: extra sessions are paid before they run).
  const paid = await paidLeads(slots.slice(0, 100))
  for (const s of slots.slice(0, 100)) out.push({
    id: s.id, coachId: s.coachId, coachName: coachLabel(coachById(config, s.coachId)), date: s.date, dateLabel: dateLabel(s.date),
    time: s.time, durationMin: Number(s.durationMin) || 60, location: s.location, title: s.title || 'Extra session',
    ...(s.makeup ? { makeup: true } : {}),
    bookings: liveBookings(s).map((b) => ({ id: b.id, name: b.name, paid: b.from === 'makeup' || paid.has(leadPayreq(s, b)), ...(b.from === 'makeup' ? { makeup: true } : {}) })), marks: s.date <= today ? await marksFor(s) : {},
    halfPay: liveBookings(s).length ? [] : lateCancelUnfilled(s).map((b) => b.name),
  })
  return out
}
export async function markBooking({ config, principal, isAdmin, slotId, bookingId, status }) {
  const s = await getSlot(slotId)
  if (!s) return { error: 'That session is gone.' }
  if (!isAdmin && s.coachId !== principal.coachId) return { error: 'Not your session.' }
  const b = liveBookings(s).find((x) => x.id === bookingId)
  if (!b) return { error: 'That player is not on this session.' }
  if (s.date > sydneyToday()) return { error: 'Mark the register on the day.' }
  if (!['Present', 'Absent', ''].includes(status)) return { error: 'Invalid status.' }
  if (status) await kvCommand(['HSET', attKey(s), b.id, status]); else await kvCommand(['HDEL', attKey(s), b.id])
  // A make-up at its own time: marked Here, the make-up is used; unmarked or away, booked again.
  if (b.makeupId) {
    const raw = await kvCommand(['HGET', 'jfp:makeups', b.makeupId])
    const m = raw ? JSON.parse(raw) : null
    if (m && ['booked', 'used'].includes(m.status)) {
      const next = status === 'Present' ? { ...m, status: 'used', usedAt: new Date().toISOString(), usedBy: principal.email } : { ...m, status: 'booked', usedAt: '' }
      await kvCommand(['HSET', 'jfp:makeups', m.id, JSON.stringify(next)])
    }
  }
  // The Attendance table in Airtable too, which coach invoices are checked against.
  const day = new Intl.DateTimeFormat('en-AU', { timeZone: 'UTC', weekday: 'long' }).format(new Date(`${s.date}T12:00:00Z`))
  let airtable = true
  try {
    if (status) await upsertAttendance({ attendanceId: `${s.id}|${b.id}`, playerName: b.name, week: 0, date: s.date, group: { day, time: s.time, location: s.location }, coachName: coachLabel(coachById(config, s.coachId)), status, markedBy: principal.email, programme: 'JFP Extra session' })
    else await clearAttendance({ attendanceId: `${s.id}|${b.id}`, date: s.date, markedBy: principal.email })
  } catch (error) { console.error('jfp extra attendance airtable failed', error); airtable = false }
  return { slot: s, booking: b, status, airtable }
}

// Late cancels (Lee, 7 Nov 2026, api/_jfp-extra-cancel.js). A paid booking
// cancelled under 48 hours before keeps booking.lateCancel. If nobody takes
// the place and nobody else is on the session, the coach is paid half.
export const lateCancelUnfilled = (s) => (s.bookings || []).filter((b) => b.status === 'removed' && b.lateCancel && b.lateCancel.refill !== 'filled')
export async function setLateCancel(slotId, bookingId, patch) {
  return withSlotLock(slotId, async () => {
    const s = await getSlot(slotId)
    const b = s?.bookings?.find((x) => x.id === bookingId)
    if (!b) return null
    b.lateCancel = { ...(b.lateCancel || {}), ...patch }
    await putSlot(s)
    return b
  })
}
// A new booking now holds a place on the session: it takes the place of the
// earliest late cancel still waiting (one per new booking). Returns that
// cancelled booking, or null.
export async function takeLateCancelPlace(slotId, filler) {
  return withSlotLock(slotId, async () => {
    const s = await getSlot(slotId)
    if (!s) return null
    const b = (s.bookings || []).filter((x) => x.status === 'removed' && x.lateCancel?.refill === 'pending').sort((x, y) => String(x.removedAt).localeCompare(String(y.removedAt)))[0]
    if (!b) return null
    b.lateCancel = { ...b.lateCancel, refill: 'filled', filledBy: clean(filler.name, 80), filledById: clean(filler.id, 60), filledAt: new Date().toISOString() }
    await putSlot(s)
    await audit({ by: 'system', action: 'extra.lateCancel.filled', target: s.id, after: { booking: b.id, player: b.name, by: filler.name } })
    return { booking: b, slot: s }
  })
}

// Minutes of extra sessions a coach runs in a week (Monday to Sunday) that
// actually have a player booked.
export function extraMinutes(slots, coachId, fromIso, toIso) {
  return slots.filter((s) => s.coachId === coachId && s.status === 'open' && s.date >= fromIso && s.date <= toIso && liveBookings(s).length).reduce((t, s) => t + (Number(s.durationMin) || 60), 0)
}

// Lee and Ligia's Timetable (board): every open extra session from this
// Monday for four weeks, whatever its kind (Lee, 19 Oct 2026). Admin only.
export async function boardExtras(config, today = sydneyToday()) {
  const d = new Date(`${today}T12:00:00Z`)
  const mon = addDays(today, -((d.getUTCDay() + 6) % 7))
  const end = addDays(mon, 27)
  const open = (await allSlots()).filter((s) => s.status === 'open' && s.date >= mon && s.date <= end)
  // Only a paid family booking holds a place, and one family takes a whole
  // session (Lee, 3 Nov 2026: Niki's 1 on 1 showed as 3 open).
  const paid = await paidPayreqs(open)
  return open.map((s) => {
    const loc = locationFor(config, s.location)
    return {
      id: s.id, date: s.date, dateLabel: dateLabel(s.date), day: new Date(`${s.date}T12:00:00Z`).toLocaleDateString('en-AU', { weekday: 'long', timeZone: 'UTC' }),
      time: s.time, sortTime: to24h(s.time), period: (to24h(s.time) || '12:00') < '12:00' ? 'am' : 'pm', durationMin: s.durationMin,
      locationId: loc.id, locationName: loc.name, coachId: s.coachId, coachName: coachLabel(coachById(config, s.coachId)),
      kind: kindOf(s), kindLabel: s.makeup ? 'Make-up' : KIND_LABEL[kindOf(s)], ...(s.makeup ? { makeup: true } : {}), title: s.title || s.priceLabel || 'Extra session', capacity: s.capacity,
      players: liveBookings(s).map((b) => b.name), placesLeft: placesLeft(s, paid), whole: isWhole(s), week: Math.floor((Date.parse(`${s.date}T00:00:00Z`) - Date.parse(`${mon}T00:00:00Z`)) / (7 * 86400000)),
    }
  })
}

// Before Stripe opens for an extra session (Lee, 28 Oct 2026): unpaid
// bookings do not hold a place, so another family may have paid first. Then
// this family's booking comes off and they are told; nothing is charged.
// { ok: true } or { ok: false, error, booking, slot }.
export async function extraPayCheck(payreqId) {
  if (!payreqId) return { ok: true }
  const slots = await allSlots()
  const s = slots.find((x) => liveBookings(x).some((b) => b.payreqId === payreqId))
  if (!s) return { ok: true }
  const b = liveBookings(s).find((x) => x.payreqId === payreqId)
  if (b.from !== 'family') return { ok: true }
  const paid = await paidPayreqs([s])
  if (paid.has(payreqId)) return { ok: true }
  const group = b.groupId ? liveBookings(s).filter((x) => x.groupId === b.groupId) : [b]
  const others = committedBookings(s, paid).filter((x) => !group.includes(x)).length
  const free = isWhole(s) ? others === 0 : others + group.length <= s.capacity
  if (free && s.status === 'open') return { ok: true }
  const at = new Date().toISOString()
  for (const x of group) { x.status = 'removed'; x.removedBy = 'system: taken by a paid booking'; x.removedAt = at }
  await putSlot(s)
  await audit({ by: 'system', action: 'extra.unbook', target: s.id, after: { booking: b.id, player: group.map((x) => x.name).join(', '), why: 'another family paid first' } })
  return { ok: false, booking: b, slot: s, error: s.status === 'open' ? 'Sorry, another family has just paid for this session, so it is no longer free. Nothing was charged.' : 'That session is no longer running. Nothing was charged.' }
}

// A family has just paid (Revenue agent review, 28 Oct 2026). Families still
// to pay who no longer fit come off, so they are not on the register or
// charged for a session another family paid for. Two families paying at the
// same moment can both get through Checkout: then nobody is moved and staff
// decide who is refunded (overPaid).
export async function extraSettle(payreqId) {
  if (!payreqId) return { removed: [] }
  const mine = (x) => liveBookings(x).some((b) => b.payreqId === payreqId && b.from === 'family')
  const found = (await allSlots()).find(mine)
  if (!found) return { removed: [] }
  return withSlotLock(found.id, () => settleSlot(found.id, payreqId, mine))
}
// The same lock as booking, so a family booking now is never lost. A paid
// payment must always finish: after about 6 seconds it goes on without it.
export async function withSlotLock(slotId, fn) {
  const lock = `jfp:extra-lock:${slotId}`
  let held = false
  for (let i = 0; i < 20 && !held; i++) {
    held = (await kvCommand(['SET', lock, '1', 'NX', 'EX', '15'])) === 'OK'
    if (!held) await new Promise((r) => setTimeout(r, 300))
  }
  if (!held) console.error('jfp extra settle: went on without the lock', slotId)
  try { return await fn() } finally { if (held) await kvCommand(['DEL', lock]) }
}
// A refunded extra session frees its place (Lee, 5 Nov 2026: Kayaan's refunded
// 10am stayed "booked", so the public page hid it). Once all but A$10 or less
// of the payment is back with the family, the booking (and its whole-session
// group) comes off and the place shows again. Safe to run twice: Stripe
// resends events, and a booking already off is left alone.
export const RELEASE_KEEP_CENTS = 1000
export async function releaseExtraForPayreq(q) {
  if (!q?.id) return { released: [] }
  const paid = Number(q.paidCents ?? q.amountCents ?? 0)
  if (!(paid > 0) || paid - Number(q.refundedCents || 0) > RELEASE_KEEP_CENTS) return { released: [] }
  const mine = (x) => liveBookings(x).some((b) => b.payreqId === q.id)
  const found = (await allSlots()).find(mine)
  if (!found) return { released: [] }
  return withSlotLock(found.id, async () => {
    const s = await getSlot(found.id)
    const b = s && liveBookings(s).find((x) => x.payreqId === q.id)
    if (!b) return { released: [] }
    const group = b.groupId ? liveBookings(s).filter((x) => x.groupId === b.groupId) : [b]
    const at = new Date().toISOString()
    for (const x of group) { x.status = 'removed'; x.removedBy = 'system: refunded'; x.removedAt = at }
    await putSlot(s)
    await audit({ by: 'system', action: 'extra.unbook', target: s.id, after: { booking: b.id, player: group.map((x) => x.name).join(', '), why: 'refunded', payreq: q.id } })
    return { released: group.map((x) => x.id), slot: s }
  })
}
// A family taken off by extraSettle had paid after all (their charge could
// not be cancelled): put them back on, so two paid families show and Lee
// chooses (Revenue agent review, 28 Oct 2026).
export async function extraRestore(slotId, bookingIds) {
  const ids = new Set(bookingIds || [])
  if (!slotId || !ids.size) return { restored: [] }
  return withSlotLock(slotId, async () => {
    const s = (await allSlots()).find((x) => x.id === slotId)
    if (!s) return { restored: [] }
    const back = (s.bookings || []).filter((b) => ids.has(b.id) && b.status === 'removed' && b.removedBy === 'system: taken by a paid booking')
    if (!back.length) return { restored: [], slot: s }
    for (const b of back) { b.status = 'booked'; delete b.removedBy; delete b.removedAt }
    await putSlot(s)
    await audit({ by: 'system', action: 'extra.rebook', target: s.id, after: { player: back.map((b) => b.name).join(', '), why: 'they had paid too' } })
    return { restored: back.map((b) => b.id), slot: s }
  })
}
async function settleSlot(slotId, payreqId, mine) {
  const s = (await allSlots()).find((x) => x.id === slotId)
  if (!s || !mine(s)) return { removed: [] }
  const paid = await paidPayreqs([s])
  if (!paid.has(payreqId)) return { removed: [] }
  const live = liveBookings(s)
  const leadOf = (b) => leadPayreq(s, b)
  const committed = committedBookings(s, paid)
  const paidFamilies = [...new Set(committed.filter((b) => b.from === 'family').map(leadOf))]
  const over = isWhole(s) ? new Set(committed.map((b) => b.groupId || b.id)).size > 1 : committed.length > s.capacity
  if (over) return { removed: [], slot: s, overPaid: paidFamilies }
  let room = isWhole(s) ? 0 : s.capacity - committed.length
  const waiting = [...new Set(live.filter((b) => b.from === 'family' && !paid.has(leadOf(b))).map((b) => b.groupId || b.id))]
    .map((g) => live.filter((b) => (b.groupId || b.id) === g))
  const at = new Date().toISOString()
  const removed = []
  for (const group of waiting) {
    if (!isWhole(s) && group.length <= room) { room -= group.length; continue }
    for (const x of group) { x.status = 'removed'; x.removedBy = 'system: taken by a paid booking'; x.removedAt = at }
    const lead = group.find((x) => x.payreqId) || group[0]
    removed.push({ payreqId: leadOf(lead), bookingId: lead.id, ids: group.map((x) => x.id), players: group.map((x) => x.name), email: lead.email || '' })
  }
  if (!removed.length) return { removed: [], slot: s }
  await putSlot(s)
  for (const r of removed) await audit({ by: 'system', action: 'extra.unbook', target: s.id, after: { booking: r.bookingId, player: r.players.join(', '), why: 'another family paid first' } })
  return { removed, slot: s }
}
