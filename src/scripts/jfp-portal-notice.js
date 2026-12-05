// Settings > Family pop-up (Lee, 1 Dec 2026): the announcement every family
// sees in My account on sign in. Server side: noticeGet / noticeSave in
// api/jfp-portal-data.js; families get it as D.notice (api/jfp-account.js).
const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
const when = (iso) => (iso ? new Date(iso).toLocaleString('en-AU', { dateStyle: 'medium', timeStyle: 'short' }) : '')
const BUTTONS = [['none', 'No button'], ['holidays', 'Book holiday training'], ['camps', 'See the camp'], ['extra', 'Book extra sessions']]

export async function mountNoticeSettings(el, { post, toast }) {
  if (!el) return
  const r = await post('noticeGet')
  if (!r.ok) { el.innerHTML = `<h2>Family pop-up</h2><p class="small">${esc(r.data.error || 'Could not load.')}</p>`; return }
  const n = r.data.notice || {}
  el.innerHTML = `<h2>Family pop-up</h2>
    <p class="small" style="margin:0 0 10px">Pops up once for every family when they open My account. Changing the words does not show it again; tick "Show it to everyone again" for that. Nothing is emailed or texted.</p>
    <div class="ss-list">
      <div class="ss-row"><div class="ss-lbl"><label for="nt-title">Title</label></div><div class="ss-ctl"><input class="j-input" id="nt-title" maxlength="80" value="${esc(n.title || '')}" placeholder="e.g. Christmas holidays: booking now"></div></div>
      <div class="ss-row"><div class="ss-lbl"><label for="nt-text">Message</label><small>A blank line starts a new paragraph</small></div><div class="ss-ctl"><textarea class="j-input" id="nt-text" rows="6" maxlength="800">${esc(n.text || '')}</textarea></div></div>
      <div class="ss-row"><div class="ss-lbl"><label for="nt-btn">Button</label></div><div class="ss-ctl"><select class="j-select" id="nt-btn">${BUTTONS.map(([k, l]) => `<option value="${k}" ${(n.button || 'none') === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div></div>
      <div class="ss-row is-switch"><div class="ss-lbl"><label for="nt-on">Show it</label><small>${n.updatedAt ? `Last saved ${esc(when(n.updatedAt))}${n.by ? ` by ${esc(n.by)}` : ''}` : 'Not set yet'}</small></div><div class="ss-ctl"><label class="ss-switch"><input type="checkbox" role="switch" id="nt-on" ${n.on ? 'checked' : ''}><span></span></label></div></div>
      <div class="ss-row is-switch"><div class="ss-lbl"><label for="nt-fresh">Show it to everyone again</label><small>Families who closed it see it once more</small></div><div class="ss-ctl"><input type="checkbox" id="nt-fresh"></div></div>
    </div>
    <div style="margin-top:10px"><button type="button" class="j-btn j-btn-dark j-btn-sm" id="nt-save">Save the pop-up</button></div>`
  el.querySelector('#nt-save').addEventListener('click', async (e) => {
    const b = e.currentTarget
    b.disabled = true
    const s = await post('noticeSave', { title: el.querySelector('#nt-title').value, text: el.querySelector('#nt-text').value, button: el.querySelector('#nt-btn').value, on: el.querySelector('#nt-on').checked, fresh: el.querySelector('#nt-fresh').checked })
    b.disabled = false
    if (!s.ok) return toast(s.data.error || 'Could not save.')
    el.querySelector('#nt-fresh').checked = false
    toast(s.data.notice.on ? 'Saved. Families see it next time they open My account.' : 'Saved. The pop-up is off.')
  })
}

// Settings > Joner Wrapped (Lee, 5 Dec 2026): families see their player's
// term in numbers (sessions, hours, streak) with a share image, in My account.
// Staff can always see it through See their account before it goes on.
export async function mountWrappedSettings(after, { post, toast }) {
  if (!after) return
  const el = document.createElement('section')
  el.className = after.className
  el.id = 's-wrapped'
  after.after(el)
  const r = await post('wrappedSwitch')
  if (!r.ok) { el.innerHTML = `<h2>Joner Wrapped</h2><p class="small">${esc(r.data.error || 'Could not load.')}</p>`; return }
  el.innerHTML = `<h2>Joner Wrapped</h2>
    <p class="small" style="margin:0 0 10px">Each player's term in numbers: sessions, minutes and hours, best run, extra sessions, their player type and a badge, with a Share button that makes an Instagram story image (first name only). Built from the coach registers. Check it first with See their account. Nothing is emailed or texted.</p>
    <div class="ss-list"><div class="ss-row is-switch"><div class="ss-lbl"><label for="wr-on">Show it to families</label><small>Adds Joner Wrapped to My account and a card on Home</small></div><div class="ss-ctl"><label class="ss-switch"><input type="checkbox" role="switch" id="wr-on" ${r.data.on ? 'checked' : ''}><span></span></label></div></div></div>`
  el.querySelector('#wr-on').addEventListener('change', async (e) => {
    const box = e.currentTarget
    box.disabled = true
    const s = await post('wrappedSwitch', { on: box.checked })
    box.disabled = false
    if (!s.ok) { box.checked = !box.checked; return toast(s.data.error || 'Could not save.') }
    toast(s.data.on ? 'Joner Wrapped is on for families.' : 'Joner Wrapped is off for families.')
  })
}
