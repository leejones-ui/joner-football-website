// Announcements (Lee, 1 Dec 2026: "i also want announcements to pop up in
// peoples portals"). Lee or Ligia write one in the portal, Settings >
// Family pop-up. It opens once for each family on sign in (each device), and
// again only when they press "Show it to everyone again" (a new id).
import { esc, openSheet, closeSheet } from './jfp-common.js'

const PAGES = { holidays: 'Book holiday training', camps: 'See the camp', extra: 'Book extra sessions' }

export function noticePopup(D, go) {
  const n = D?.notice
  if (!n?.id || !n.title) return false
  const key = `ja-notice:${n.id}`
  try { if (localStorage.getItem(key)) return false; localStorage.setItem(key, '1') } catch { return false }
  const sheet = openSheet({ title: n.title, subtitle: 'From Joner Football' })
  sheet.body.innerHTML = String(n.text || '').split(/\n{2,}/).filter(Boolean).map((p) => `<p class="ja-small" style="margin:0 0 10px;font-size:15px;line-height:1.55">${esc(p).replace(/\n/g, '<br>')}</p>`).join('')
  const page = PAGES[n.button] ? n.button : ''
  sheet.foot.innerHTML = `<button type="button" class="ja-btn ja-btn-line" data-nt="later">${page ? 'Not now' : 'Got it'}</button>${page ? `<button type="button" class="ja-btn ja-btn-red" data-nt="go">${esc(n.buttonLabel || PAGES[page])}</button>` : ''}`
  sheet.foot.querySelector('[data-nt="later"]').addEventListener('click', () => closeSheet())
  sheet.foot.querySelector('[data-nt="go"]')?.addEventListener('click', () => { closeSheet(); go(page) })
  return true
}
