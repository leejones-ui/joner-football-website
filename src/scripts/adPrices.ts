// Prices in the visitor's own currency for pages that ads land on. Same table as /join
// (keep the two in step). Fills any element with data-jfprice="<plan>-<what>":
//   max-monthly, max-annual, max-annual-permonth, max-annual-off, max-monthly-off, max-save
//   plus-monthly, plus-annual, ...
// "-off" is the price with the 10% ad code (FB10). Timezone gives a fast first guess so most
// visitors never see the wrong currency; the IP lookup then corrects it.
type Plan = { monthly: number; annual: number }
const table: Record<string, { symbol: string; plus: Plan; max: Plan }> = {
  US: { symbol: '$', plus: { monthly: 19.99, annual: 179.99 }, max: { monthly: 39.99, annual: 249.99 } },
  AU: { symbol: 'A$', plus: { monthly: 28.49, annual: 254.99 }, max: { monthly: 56.99, annual: 354.99 } },
  CA: { symbol: 'CA$', plus: { monthly: 28.99, annual: 254.99 }, max: { monthly: 55.99, annual: 349.99 } },
  EUR: { symbol: '€', plus: { monthly: 18.55, annual: 155.55 }, max: { monthly: 35.55, annual: 215.55 } },
  GB: { symbol: '£', plus: { monthly: 15.45, annual: 134.45 }, max: { monthly: 29.95, annual: 186.45 } },
}
const eurozone = ['AT', 'BE', 'CY', 'EE', 'FI', 'FR', 'DE', 'GR', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PT', 'SK', 'SI', 'ES']

function regionFromCountryCode(c: string) {
  if (c === 'AU' || c === 'US' || c === 'CA' || c === 'GB') return c
  if (eurozone.indexOf(c) > -1) return 'EUR'
  return 'US'
}

function regionFromTimezone() {
  let tz = ''
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '' } catch (e) {}
  if (tz.indexOf('Australia/') === 0) return 'AU'
  if (tz === 'Europe/London') return 'GB'
  if (/^America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|Regina|St_Johns|Moncton|Whitehorse)$/.test(tz)) return 'CA'
  if (/^Europe\/(Vienna|Brussels|Nicosia|Tallinn|Helsinki|Paris|Berlin|Athens|Dublin|Rome|Riga|Vilnius|Luxembourg|Malta|Amsterdam|Lisbon|Bratislava|Ljubljana|Madrid)$/.test(tz)) return 'EUR'
  return 'US'
}

const off = (n: number) => Math.round(n * 90) / 100

function show(region: string) {
  const r = table[region] || table.US
  const money = (n: number) => r.symbol + n.toFixed(2)
  document.querySelectorAll<HTMLElement>('[data-jfprice]').forEach((el) => {
    const [plan, ...rest] = (el.dataset.jfprice || '').split('-')
    const p = plan === 'max' ? r.max : plan === 'plus' ? r.plus : null
    if (!p) return
    const what = rest.join('-')
    let text = ''
    if (what === 'monthly') text = money(p.monthly)
    else if (what === 'annual') text = money(p.annual)
    else if (what === 'annual-permonth') text = money(p.annual / 12)
    else if (what === 'annual-off') text = money(off(p.annual))
    else if (what === 'monthly-off') text = money(off(p.monthly))
    else if (what === 'save') text = r.symbol + Math.round(p.monthly * 12 - p.annual)
    if (text) el.textContent = text
  })
}

export function fillAdPrices() {
  show(regionFromTimezone())
  fetch('https://ipapi.co/json/')
    .then((r) => { if (!r.ok) throw new Error('ipapi blocked'); return r.json() })
    .then((d) => show(regionFromCountryCode(d.country_code)))
    .catch(() => {})
}
