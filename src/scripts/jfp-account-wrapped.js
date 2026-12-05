// Joner Wrapped (Lee, 5 Dec 2026): "Rewarding people for how many sessions
// they have done at Joner Football. Breaking down their sessions by minutes,
// hours etc. and they can share it on their account!" A story of the
// player's term, one screen at a time (tap to go on), ending on a card made
// for an Instagram story with a big Share button. The numbers come from the
// server (api/_jfp-wrapped.js, D.wrapped), built from the coach registers.
// The share image carries the player's first name only.
import { esc } from './jfp-common.js'

const LOGO = '/images/joner-logo-white.png'
const W = 1080, H = 1920
const RED = '#E8000D', INK = '#F7F7F5', BG = '#0A0A0B', MUTED = '#A3A39E'
const STEP_MS = 5200
const fmtN = (n) => Number(n || 0).toLocaleString('en-AU')
const post = (body) => fetch('/api/jfp-account', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(body) }).catch(() => {})
const reduce = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// ---------- Home and menu ----------

export function hasWrapped(D) { return Boolean(D?.wrapped?.cards?.length) }

export function wrappedHomeCard(D) {
  if (!hasWrapped(D)) return ''
  const cards = D.wrapped.cards
  const names = cards.map((c) => c.first).join(' and ')
  const lead = cards[0]
  return `<button type="button" class="ja-wr-home" data-go="wrapped">
    <span class="ja-wr-home-k">Joner Wrapped · ${esc(D.wrapped.term)}</span>
    <span class="ja-wr-home-n">${esc(fmtN(lead.sessions))}<small>sessions</small></span>
    <span class="ja-wr-home-t"><b>${esc(names)}'s term in numbers is here</b><small>Sessions, minutes, best run and a card to share</small></span>
    <span class="ja-wr-home-go">Open</span>
  </button>`
}

// ---------- The story ----------

function slides(c) {
  const s = []
  s.push({ k: 'intro', html: `<p class="ja-wr-k">Joner Wrapped</p><h2 class="ja-wr-big">${esc(c.first)}</h2><p class="ja-wr-lead">Your ${esc(c.term)} at Joner Football, in numbers.</p><p class="ja-wr-tap">Tap to start</p>` })
  s.push({ k: 'sessions', html: `<p class="ja-wr-k">You trained</p><p class="ja-wr-num" data-count="${c.sessions}">${fmtN(c.sessions)}</p><p class="ja-wr-unit">sessions</p><p class="ja-wr-lead">${c.extras ? `${fmtN(c.termSessions)} term sessions plus ${fmtN(c.extras)} extra.` : `Every one marked by your coach.`}</p>` })
  s.push({ k: 'minutes', html: `<p class="ja-wr-k">That's</p><p class="ja-wr-num" data-count="${c.minutes}">${fmtN(c.minutes)}</p><p class="ja-wr-unit">minutes on the pitch</p><p class="ja-wr-lead">${esc(String(c.hours))} hours${c.matches ? `, or ${fmtN(c.matches)} full 90 minute ${c.matches === 1 ? 'match' : 'matches'}` : ''}.</p>` })
  if (c.run >= 2) s.push({ k: 'run', html: `<p class="ja-wr-k">Best run</p><p class="ja-wr-num" data-count="${c.run}">${fmtN(c.run)}</p><p class="ja-wr-unit">sessions in a row</p><p class="ja-wr-lead">${c.perfect ? 'Perfect attendance this term. Not one missed.' : 'No misses. Habits like that win.'}</p>` })
  if (c.outTrained) s.push({ k: 'pct', html: `<p class="ja-wr-k">You out-trained</p><p class="ja-wr-num"><span data-count="${c.outTrained}">${c.outTrained}</span>%</p><p class="ja-wr-unit">of JFP players</p><p class="ja-wr-lead">More sessions than most of the programme this term.</p>` })
  if (c.extras) s.push({ k: 'extras', html: `<p class="ja-wr-k">Going the extra mile</p><p class="ja-wr-num" data-count="${c.extras}">${fmtN(c.extras)}</p><p class="ja-wr-unit">extra ${c.extras === 1 ? 'session' : 'sessions'}</p><p class="ja-wr-lead">${c.oneToOne ? `${fmtN(c.oneToOne)} of them 1 on 1.` : 'On top of the term sessions.'}</p>` })
  if (c.coach) s.push({ k: 'coach', html: `<p class="ja-wr-k">Trained with</p>${c.coach.photo ? `<img class="ja-wr-coach" src="${esc(c.coach.photo)}" alt="">` : ''}<h2 class="ja-wr-big">Coach ${esc(c.coach.name)}</h2><p class="ja-wr-lead">${esc(c.groups.join(' and '))}.</p>` })
  s.push({ k: 'type', html: `<p class="ja-wr-k">Your player type</p><h2 class="ja-wr-big ja-wr-red">${esc(c.type.title)}</h2><p class="ja-wr-lead">${esc(c.type.line)}</p>` })
  if (c.milestone.got) s.push({ k: 'badge', html: `<p class="ja-wr-k">Badge unlocked</p><div class="ja-wr-badge"><b>${fmtN(c.milestone.got)}</b><span>session club</span></div><p class="ja-wr-lead">${c.milestone.next ? `${fmtN(c.milestone.toGo)} more for the ${fmtN(c.milestone.next)} club. Term 1 starts Monday 1 February.` : 'The top of the board.'}</p>` })
  s.push({ k: 'share', html: '' })
  return s
}

let state = null

export function renderWrapped(el, D) {
  if (!el) return
  if (!hasWrapped(D)) {
    el.innerHTML = `<header class="ja-head"><p class="ja-kicker"><i></i>Joner Wrapped</p><h1 class="ja-display">Coming soon</h1></header><div class="ja-card"><p class="ja-muted">Your term in numbers shows here once your coach has marked a session.</p></div>`
    return
  }
  const cards = D.wrapped.cards
  const idx = Math.min(state?.player || 0, cards.length - 1)
  state = { player: idx, step: 0, timer: 0, blob: null, D }
  el.innerHTML = `<div class="ja-wr" data-wr>
    ${cards.length > 1 ? `<div class="ja-wr-who" role="tablist">${cards.map((c, i) => `<button type="button" role="tab" aria-selected="${i === idx}" data-wr-who="${i}">${esc(c.first)}</button>`).join('')}</div>` : ''}
    <div class="ja-wr-stage" data-wr-stage tabindex="0" aria-live="polite">
      <div class="ja-wr-bars" data-wr-bars></div>
      <div class="ja-wr-slide" data-wr-slide></div>
      <button type="button" class="ja-wr-hit l" data-wr-prev aria-label="Back"></button>
      <button type="button" class="ja-wr-hit r" data-wr-next aria-label="Next"></button>
    </div>
    <div class="ja-wr-actions"><button type="button" class="ja-btn ja-btn-red ja-wr-share-top" data-wr-jump>Share my Wrapped</button></div>
  </div>`
  el.onclick = (e) => {
    const who = e.target.closest('[data-wr-who]')
    if (who) { state.player = Number(who.dataset.wrWho); renderWrapped(el, D); return }
    if (e.target.closest('[data-wr-next]')) return go(el, state.step + 1)
    if (e.target.closest('[data-wr-prev]')) return go(el, state.step - 1)
    if (e.target.closest('[data-wr-jump]')) return go(el, slides(cur()).length - 1)
    if (e.target.closest('[data-wr-replay]')) return go(el, 0)
    if (e.target.closest('[data-wr-share]')) return share()
    if (e.target.closest('[data-wr-save]')) return save()
  }
  el.querySelector('[data-wr-stage]').onkeydown = (e) => { if (e.key === 'ArrowRight') go(el, state.step + 1); if (e.key === 'ArrowLeft') go(el, state.step - 1) }
  if (!D.viewAs) post({ action: 'wrappedEvent', kind: 'open' })
  go(el, 0)
}

const cur = () => state.D.wrapped.cards[state.player]

function go(el, step) {
  const list = slides(cur())
  step = Math.max(0, Math.min(list.length - 1, step))
  state.step = step
  clearTimeout(state.timer)
  const stage = el.querySelector('[data-wr-stage]')
  if (!stage) return
  const s = list[step]
  stage.dataset.k = s.k
  el.querySelector('[data-wr-bars]').innerHTML = list.map((_, i) => `<i class="${i < step ? 'done' : i === step ? 'on' : ''}"${i === step && s.k !== 'share' ? ` style="--t:${STEP_MS}ms"` : ''}></i>`).join('')
  const slide = el.querySelector('[data-wr-slide]')
  slide.classList.remove('in')
  slide.innerHTML = s.k === 'share' ? shareSlide() : s.html
  void slide.offsetWidth
  slide.classList.add('in')
  stage.classList.toggle('is-last', s.k === 'share')
  if (s.k === 'share') { drawShare(slide); return }
  countUp(slide)
  state.timer = setTimeout(() => { if (document.contains(stage) && !stage.closest('[hidden]')) go(el, state.step + 1) }, STEP_MS)
}

function countUp(root) {
  root.querySelectorAll('[data-count]').forEach((n) => {
    const to = Number(n.dataset.count) || 0
    if (reduce() || to < 3) return
    const t0 = performance.now(), dur = 1100
    const tick = (t) => { const k = Math.min(1, (t - t0) / dur); n.textContent = fmtN(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(tick) }
    n.textContent = '0'
    requestAnimationFrame(tick)
  })
}

function shareSlide() {
  return `<div class="ja-wr-card"><canvas width="${W}" height="${H}" data-wr-canvas aria-label="Your Joner Wrapped card"></canvas></div>
    <div class="ja-wr-share">
      <button type="button" class="ja-wr-sharebtn" data-wr-share><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>Share to your story</button>
      <div class="ja-wr-share-2"><button type="button" class="ja-btn ja-btn-line" data-wr-save>Save the image</button><button type="button" class="ja-btn ja-btn-line" data-wr-replay>Watch again</button></div>
      <p class="ja-small ja-muted">Tag <b class="ja-ink">@jonerfootball</b> when you post it.</p>
    </div>`
}

// ---------- The share image (1080 x 1920, an Instagram story) ----------

const img = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src })

async function drawShare(root) {
  const cv = root.querySelector('[data-wr-canvas]')
  if (!cv) return
  const c = cur()
  state.blob = null
  try { await Promise.all([document.fonts?.load('120px Anton'), document.fonts?.load('700 40px Inter')]) } catch {}
  const logo = await img(LOGO)
  const g = cv.getContext('2d')
  // Ground: black, a red slab across the top, faint pitch lines.
  g.fillStyle = BG; g.fillRect(0, 0, W, H)
  g.fillStyle = RED; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, 520); g.lineTo(0, 640); g.closePath(); g.fill()
  g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 4
  g.beginPath(); g.arc(W / 2, 1760, 230, 0, Math.PI * 2); g.stroke()
  g.beginPath(); g.moveTo(0, 1760); g.lineTo(W, 1760); g.stroke()
  // Head: logo, title, term.
  if (logo) { const lh = 150, lw = (logo.width / logo.height) * lh; g.drawImage(logo, 72, 80, lw, lh) }
  g.fillStyle = INK; g.textBaseline = 'alphabetic'
  g.font = '700 34px Inter, Arial, sans-serif'; g.textAlign = 'right'
  g.fillText(String(c.term).toUpperCase(), W - 72, 165)
  g.textAlign = 'left'
  g.font = '150px Anton, Impact, sans-serif'
  g.fillText('JONER', 72, 390)
  g.fillText('WRAPPED', 72, 540)
  // Name and type.
  g.font = fit(g, c.first.toUpperCase(), 'Anton, Impact, sans-serif', 190, W - 144)
  g.fillText(c.first.toUpperCase(), 72, 830)
  g.font = '700 40px Inter, Arial, sans-serif'
  const tag = c.type.title.toUpperCase()
  const tw = g.measureText(tag).width + 56
  g.fillStyle = RED; round(g, 72, 860, tw, 72, 36); g.fill()
  g.fillStyle = INK; g.fillText(tag, 100, 910)
  // Numbers: sessions big, then minutes, hours, best run or percentage.
  stat(g, 72, 1180, fmtN(c.sessions), 'SESSIONS', 220)
  const row = [[fmtN(c.minutes), 'MINUTES'], [String(c.hours), 'HOURS']]
  row.push(c.outTrained ? [`${c.outTrained}%`, 'OUT-TRAINED'] : c.run >= 2 ? [fmtN(c.run), 'IN A ROW'] : [fmtN(c.matches), 'FULL MATCHES'])
  row.forEach(([v, l], i) => stat(g, 72 + i * 330, 1390, v, l, 110))
  // One line under the numbers: the best run and any extra sessions.
  const more = [c.run >= 2 && !row.some(([, l]) => l === 'IN A ROW') ? `${c.run} sessions in a row` : '', c.extras ? `${c.extras} extra ${c.extras === 1 ? 'session' : 'sessions'}` : '', c.perfect ? 'perfect attendance' : ''].filter(Boolean)
  if (more.length) { g.fillStyle = INK; g.font = '600 36px Inter, Arial, sans-serif'; g.fillText(more.join('  ·  '), 72, 1505) }
  // Badge.
  if (c.milestone.got) {
    g.strokeStyle = RED; g.lineWidth = 10
    g.beginPath(); g.arc(W - 200, 1085, 118, 0, Math.PI * 2); g.stroke()
    g.fillStyle = INK; g.textAlign = 'center'
    g.font = '96px Anton, Impact, sans-serif'; g.fillText(fmtN(c.milestone.got), W - 200, 1105)
    g.font = '700 24px Inter, Arial, sans-serif'; g.fillText('SESSION CLUB', W - 200, 1147)
    g.textAlign = 'left'
  }
  // Foot.
  g.fillStyle = MUTED; g.font = '600 34px Inter, Arial, sans-serif'
  g.fillText('Trained at Joner Football', 72, 1580)
  g.fillStyle = INK; g.font = '800 40px Inter, Arial, sans-serif'
  g.fillText('jonerfootball.com/jfp', 72, 1636)
  g.fillStyle = RED; g.fillRect(0, H - 24, W, 24)
  cv.toBlob((b) => { state.blob = b }, 'image/png')
}

function fit(g, text, family, max, width) {
  let size = max
  do { g.font = `${size}px ${family}`; size -= 6 } while (g.measureText(text).width > width && size > 60)
  return g.font
}
function stat(g, x, y, value, label, size) {
  g.fillStyle = INK; g.textAlign = 'left'
  g.font = `${size}px Anton, Impact, sans-serif`; g.fillText(value, x, y)
  g.fillStyle = RED; g.font = '700 28px Inter, Arial, sans-serif'; g.fillText(label, x + 4, y + 50)
}
function round(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath() }

const fileName = () => `joner-wrapped-${cur().first.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`

// Share straight away on the tap (phones need the tap for the share sheet):
// the image was made when the card drew. No share sheet: save it instead.
async function share() {
  const b = state.blob
  if (!b) return
  const file = new File([b], fileName(), { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'My Joner Wrapped', text: `My ${cur().term} at Joner Football. jonerfootball.com/jfp` })
      if (!state.D.viewAs) post({ action: 'wrappedEvent', kind: 'share' })
    } catch (e) { if (e?.name !== 'AbortError') save() }
    return
  }
  save()
}

function save() {
  const b = state.blob
  if (!b) return
  const url = URL.createObjectURL(b)
  const a = document.createElement('a')
  a.href = url; a.download = fileName()
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
  if (!state.D.viewAs) post({ action: 'wrappedEvent', kind: 'save' })
}

// Leaving the page stops the story moving on by itself.
export function stopWrapped() { if (state) clearTimeout(state.timer) }
