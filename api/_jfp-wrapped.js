// Joner Wrapped (Lee, 5 Dec 2026): "Rewarding people for how many sessions
// they have done at Joner Football. Breaking down their sessions by minutes,
// hours etc. and they can share it". One summary per player for the term,
// built only from what coaches marked on the registers:
//   JFP sessions   the term register (KV jfp:att:<group>:<date>, field rowId)
//   extra sessions their own register (jfp:att:<slotId>:<date>, field booking id)
// Present, Trial and Make-up count as trained. Nothing here is written to a
// register or to Airtable. Families see it while config.wrappedFamilies is on
// (Settings); staff see it any time through See their account.
//
// "Out-trained N% of JFP players" compares the player's term sessions with
// every JFP player's, worked out at most once a day (KV jfp:wrapped:dist) and
// again whenever Lee switches Wrapped on in Settings, so families rarely wait.
// Only the player's own percentage ever leaves the server, never a name.
import { kvCommand, kvPipeline, keys, sydneyToday, normName } from './_jfp-store.js'
import { loadRoster } from './_jfp-airtable.js'
import { rowSessionDates } from './_jfp-cancel.js'
import { allSlots, liveBookings } from './_jfp-extra.js'

const CAME = new Set(['Present', 'Trial', 'Make-up'])
const DIST_KEY = (term) => `jfp:wrapped:dist:${String(term || '').replace(/\s+/g, '-')}`
const DIST_MAX_AGE_MS = 24 * 3600 * 1000
export const MILESTONES = [5, 10, 20, 30, 50, 75, 100, 150, 200]
const MATCH_MIN = 90

// Every JFP player's trained count this term, smallest first. Cached.
export async function termDistribution(config, groups = [], { fresh = false } = {}) {
  const key = DIST_KEY(config.term)
  if (!fresh) try { const hit = JSON.parse((await kvCommand(['GET', key])) || 'null'); if (Array.isArray(hit?.dist) && Date.now() - Date.parse(hit.at) < DIST_MAX_AGE_MS) return hit.dist } catch {}
  const roster = await loadRoster()
  const byGroup = Object.fromEntries(groups.map((g) => [g.id, g]))
  const today = sydneyToday()
  const asks = []
  for (const r of roster.players) if (r.holdsPlace && r.groupId) for (const d of rowSessionDates(config, r, byGroup[r.groupId] || null)) if (d < today) asks.push([r, d])
  const vals = []
  for (let i = 0; i < asks.length; i += 400) vals.push(...(await kvPipeline(asks.slice(i, i + 400).map(([r, d]) => ['HGET', keys.attendance(r.groupId, d), r.id]))))
  const per = new Map()
  asks.forEach(([r], i) => { const k = normName(r.player || r.name || r.id); per.set(k, (per.get(k) || 0) + (CAME.has(vals[i]) ? 1 : 0)) })
  const dist = [...per.values()].sort((a, b) => a - b)
  try { await kvCommand(['SET', key, JSON.stringify({ at: new Date().toISOString(), dist }), 'EX', String(30 * 86400)]) } catch {}
  return dist
}

// Share of players who trained fewer sessions than n (0 to 100).
export function outTrained(dist, n) {
  if (!dist.length || !n) return 0
  const below = dist.filter((x) => x < n).length
  return Math.round((below / dist.length) * 100)
}

// Longest run of sessions trained in a row, in date order. A session not yet
// marked is skipped; a missed one ends the run.
export function longestRun(marks) {
  let best = 0, run = 0
  for (const m of marks) { if (m === 'came') { run++; best = Math.max(best, run) } else if (m === 'missed') run = 0 }
  return best
}

// Who they are this term, from their numbers. First rule that fits wins.
export function playerType({ sessions, extras, perfect, run, pct }) {
  if (extras >= 3) return { key: 'extra', title: 'The Extra Mile', line: 'Term sessions were not enough. You kept coming back for more.' }
  if (perfect) return { key: 'present', title: 'The Ever-Present', line: 'Every session marked, every session there. Coaches love that.' }
  if (pct >= 80) return { key: 'machine', title: 'The Machine', line: 'Out-trained most of the programme. That is how players get better.' }
  if (run >= 6) return { key: 'streak', title: 'The Streak', line: 'Week after week without a miss. Habits win.' }
  if (sessions >= 8) return { key: 'grafter', title: 'The Grafter', line: 'Turned up, put the work in, got better.' }
  return { key: 'rising', title: 'The Rising Star', line: 'The start of something. Next term is where it really builds.' }
}

export function milestoneFor(n) {
  const got = MILESTONES.filter((m) => n >= m).at(-1) || 0
  const next = MILESTONES.find((m) => n < m) || 0
  return { got, next, toGo: next ? next - n : 0 }
}

// The extra sessions each player came to this term, by player key.
async function extrasTrained(email, players, config) {
  const today = sydneyToday()
  const from = config.termStart || '0000-00-00'
  const slots = (await allSlots()).filter((s) => s.date >= from && s.date < today && s.status !== 'cancelled' && liveBookings(s).some((b) => b.email === email))
  const rowOwner = new Map()
  const nameOwner = new Map()
  for (const p of players) { for (const e of p.enrolments || []) rowOwner.set(e.rowId, p.key); nameOwner.set(normName(p.name), p.key) }
  const asks = []
  for (const s of slots) for (const b of liveBookings(s).filter((x) => x.email === email)) {
    const key = rowOwner.get(b.rowId) || nameOwner.get(normName(b.name)) || ''
    if (key) asks.push({ key, s, b })
  }
  const vals = asks.length ? await kvPipeline(asks.map(({ s, b }) => ['HGET', `jfp:att:${s.id}:${s.date}`, b.id])) : []
  const out = new Map()
  asks.forEach(({ key, s }, i) => {
    if (!CAME.has(vals[i])) return
    const o = out.get(key) || { count: 0, minutes: 0, oneToOne: 0 }
    o.count++
    o.minutes += Number(s.durationMin) || 60
    if (Number(s.capacity) === 1) o.oneToOne++
    out.set(key, o)
  })
  return out
}

// The Wrapped card for each player who trained this term.
export async function wrappedView({ config, email, players, groups }) {
  const withSessions = players.filter((p) => (p.enrolments || []).some((e) => e.attendance?.came > 0))
  if (!withSessions.length) return null
  const [dist, extras] = await Promise.all([
    termDistribution(config, groups).catch((e) => { console.error('jfp wrapped dist failed', e); return [] }),
    extrasTrained(email, players, config).catch((e) => { console.error('jfp wrapped extras failed', e); return new Map() }),
  ])
  const cards = []
  for (const p of withSessions) {
    const ens = p.enrolments.filter((e) => e.attendance)
    const term = ens.reduce((t, e) => t + e.attendance.came, 0)
    const marked = ens.reduce((t, e) => t + e.attendance.marked, 0)
    const termMinutes = ens.reduce((t, e) => t + e.attendance.came * (Number(e.durationMin) || 60), 0)
    const x = extras.get(p.key) || { count: 0, minutes: 0, oneToOne: 0 }
    const sessions = term + x.count
    const minutes = termMinutes + x.minutes
    const run = Math.max(0, ...ens.map((e) => longestRun(e.attendance.marks || [])))
    const perfect = marked >= 5 && term === marked
    const pct = outTrained(dist, term)
    const coach = ens.flatMap((e) => e.coaches || []).find((c) => c?.name) || null
    cards.push({
      key: p.key,
      first: String(p.name || '').trim().split(/\s+/)[0] || 'Player',
      term: config.term,
      sessions,
      termSessions: term,
      extras: x.count,
      oneToOne: x.oneToOne,
      minutes,
      hours: Math.round((minutes / 60) * 10) / 10,
      matches: Math.floor(minutes / MATCH_MIN),
      run,
      perfect,
      // Only worth saying when it is a brag.
      outTrained: pct >= 50 ? pct : 0,
      groups: ens.map((e) => `${e.day}s ${e.time}`),
      coach: coach ? { name: String(coach.name).split(/\s+/)[0], photo: coach.photo || '' } : null,
      milestone: milestoneFor(sessions),
      type: playerType({ sessions, extras: x.count, perfect, run, pct }),
    })
  }
  return { term: config.term, cards }
}
