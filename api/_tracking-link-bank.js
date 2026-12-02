export const APP_STORE_URL = 'https://apps.apple.com/au/app/joner-football-app/id6737069275'
export const GOOGLE_PLAY_URL = 'https://play.google.com/store/apps/details?id=tv.uscreen.jonerfootball'

export const TRACKING_LINK_BANK = Object.freeze({
  'instagram': { channel: 'social', source: 'main_instagram', campaign: 'app-evergreen', content: 'bio', destination: '/join' },
  'main-instagram': { channel: 'social', source: 'main_instagram', campaign: 'app-evergreen', content: 'bio', destination: '/join' },
  'instagram-bio': { channel: 'social', source: 'main_instagram', campaign: 'app-evergreen', content: 'bio', destination: '/join' },
  'instagram-post': { channel: 'social', source: 'main_instagram', campaign: 'app-content', content: 'post', destination: '/join' },
  'instagram-dm': { channel: 'social', source: 'main_instagram', campaign: 'app-dm', content: 'manual-dm', destination: '/join' },
  'app-instagram': { channel: 'social', source: 'app_instagram', campaign: 'app-evergreen', content: 'bio', destination: '/join' },
  'app-instagram-bio': { channel: 'social', source: 'app_instagram', campaign: 'app-evergreen', content: 'bio', destination: '/join' },
  'app-instagram-post': { channel: 'social', source: 'app_instagram', campaign: 'app-content', content: 'post', destination: '/join' },
  'app-instagram-dm': { channel: 'social', source: 'app_instagram', campaign: 'app-dm', content: 'manual-dm', destination: '/join' },
  'facebook': { channel: 'social', source: 'facebook', campaign: 'app-evergreen', content: 'page', destination: '/join' },
  'facebook-post': { channel: 'social', source: 'facebook', campaign: 'app-content', content: 'post', destination: '/join' },
  'facebook-dm': { channel: 'social', source: 'facebook', campaign: 'app-dm', content: 'manual-dm', destination: '/join' },
  'manychat-instagram': { channel: 'automation', source: 'manychat_instagram', campaign: 'instagram-app-flow', content: 'dm-button', destination: '/join' },
  'manychat-facebook': { channel: 'automation', source: 'manychat_facebook', campaign: 'facebook-app-flow', content: 'dm-button', destination: '/join' },
  'brevo': { channel: 'email', source: 'brevo/email', campaign: 'brevo-app', content: 'cta', destination: '/join' },
  'email': { channel: 'email', source: 'email', campaign: 'app-email', content: 'cta', destination: '/join' },
  'lee-email': { channel: 'email', source: 'lee_manual_email', campaign: 'lee-inbox-app', content: 'manual-email', destination: '/join' },
  'tiktok': { channel: 'social', source: 'tiktok', campaign: 'app-evergreen', content: 'bio', destination: '/join' },
  'tiktok-bio': { channel: 'social', source: 'tiktok', campaign: 'app-evergreen', content: 'bio', destination: '/join' },
  'tiktok-dm': { channel: 'social', source: 'tiktok', campaign: 'app-dm', content: 'manual-dm', destination: '/join' },
  'youtube': { channel: 'social', source: 'youtube', campaign: 'main-channel', content: 'description-or-comment', destination: '/join' },
  'youtube-main': { channel: 'social', source: 'youtube', campaign: 'main-channel', content: 'description-or-comment', destination: '/join' },
  'youtube-coaches': { channel: 'social', source: 'youtube_coaches', campaign: 'coaches-channel', content: 'description-or-comment', destination: '/join' },
  'youtube-spanish': { channel: 'social', source: 'youtube', campaign: 'spanish-channel', content: 'description-or-comment', destination: '/join' },
  'x': { channel: 'social', source: 'x', campaign: 'app-content', content: 'post', destination: '/join' },
  'twitter': { channel: 'social', source: 'x', campaign: 'app-content', content: 'post', destination: '/join' },
  'x-post': { channel: 'social', source: 'x', campaign: 'app-content', content: 'post', destination: '/join' },
  'x-reply': { channel: 'social', source: 'x', campaign: 'app-content', content: 'reply', destination: '/join' },
  'x-dm': { channel: 'social', source: 'x', campaign: 'app-dm', content: 'manual-dm', destination: '/join' },
  'threads': { channel: 'social', source: 'threads', campaign: 'app-content', content: 'post', destination: '/join' },
  'threads-post': { channel: 'social', source: 'threads', campaign: 'app-content', content: 'post', destination: '/join' },
  'threads-reply': { channel: 'social', source: 'threads', campaign: 'app-content', content: 'reply', destination: '/join' },
  'ads': { channel: 'paid_social', source: 'meta_ads', campaign: 'meta-app', content: 'ad', destination: '/join' },
  'meta-ad': { channel: 'paid_social', source: 'meta_ads', campaign: 'meta-app', content: 'ad', destination: '/join' },
  'google': { channel: 'organic_search', source: 'google', campaign: 'organic-search', content: 'search', destination: '/join' },
  'google-ad': { channel: 'paid_search', source: 'google_ads', campaign: 'google-app', content: 'ad', destination: '/join' },
  // Linktree "JF App" button: straight to the App Store with ct=main_instagram_linktree.
  'linktree-app': { channel: 'social', source: 'main_instagram_linktree', campaign: 'linktree', content: 'jf-app-button', destination: APP_STORE_URL },
  'linktree-android': { channel: 'social', source: 'main_instagram_linktree', campaign: 'linktree', content: 'jf-app-button', destination: GOOGLE_PLAY_URL },
})

export const TRACKING_DESTINATIONS = Object.freeze({
  join: '/join',
  app: '/app',
  'app-store': APP_STORE_URL,
  'google-play': GOOGLE_PLAY_URL,
  home: '/',
  'football-training-app': '/football-training-app',
  'free-watch': '/free-bundle/watch',
  'app-home': 'https://app.jonerfootball.com',
  'app-memberships': 'https://app.jonerfootball.com/account/memberships',
  'app-coaches-section': 'https://app.jonerfootball.com/categories/category-8-7szqoiq00',
  'pro-training-session-1': 'https://app.jonerfootball.com/programs/coaching-pros-ep-1-e5a655',
  'team-training-14-17-part-1': 'https://app.jonerfootball.com/programs/14th_july_day01_camp-footage_part_01-e04318',
  'young-ballers-1v1': 'https://app.jonerfootball.com/programs/3d03c7',
  'free-video-fake-shot-analysis': 'https://app.jonerfootball.com/programs/the_fake_shot_joners_breakdown_ep_2-bf6c6e',
  'free-video-fake-shot-guide': 'https://app.jonerfootball.com/programs/how-to-do-fake-shot',
  'free-video-vini-explosive-dribble': 'https://app.jonerfootball.com/programs/how-to-do-vini-jr-explosive-dribble',
  'free-video-finishing-voiceover': 'https://app.jonerfootball.com/programs/joner_voiceover_1v1_finishing_v3-c65c05',
  'loyalmax-checkout': 'https://app.jonerfootball.com/checkout/new?o=202578&d=LOYALMAX',
  // Black Friday 2026: BLACKFRIDAY50 (50% off the first payment, all subscription plans, expires 1 Dec 2026).
  // Offer ids and the discount verified at checkout, logged out, on 2026-11-02.
  'bf-starter-monthly': 'https://app.jonerfootball.com/checkout/new?o=183083&d=BLACKFRIDAY50',
  'bf-starter-annual': 'https://app.jonerfootball.com/checkout/new?o=230697&d=BLACKFRIDAY50',
  'bf-plus-monthly': 'https://app.jonerfootball.com/checkout/new?o=230699&d=BLACKFRIDAY50',
  'bf-plus-annual': 'https://app.jonerfootball.com/checkout/new?o=183092&d=BLACKFRIDAY50',
  'bf-max-monthly': 'https://app.jonerfootball.com/checkout/new?o=230698&d=BLACKFRIDAY50',
  'bf-max-annual': 'https://app.jonerfootball.com/checkout/new?o=202578&d=BLACKFRIDAY50',
  // App collection deep links for Brevo campaign tiles. A campaign thumbnail should
  // land on the content itself so the reader sees the preview, not a generic page.
  // Permalinks verified live against the Uscreen publisher API on 2026-09-19.
  'app-pro-training-series': 'https://app.jonerfootball.com/programs/pro-training-series-coach-joner',
  'app-session-planning': 'https://app.jonerfootball.com/programs/collection-gnkimdxgcla',
  'app-coaching-the-coaches': 'https://app.jonerfootball.com/programs/collection-hmchbz0bats',
  'app-coaches-extras': 'https://app.jonerfootball.com/programs/collection-vt0re_4htdk',
  'app-free-to-watch': 'https://app.jonerfootball.com/programs/freefootballtraining',
  'app-follow-along': 'https://app.jonerfootball.com/programs/followalong',
  'app-weak-foot': 'https://app.jonerfootball.com/programs/weak-foot',
  'app-score-more-goals': 'https://app.jonerfootball.com/programs/collection-8ysig5wzu0u',
  'app-hq-sessions': 'https://app.jonerfootball.com/programs/collection-c9j6zaeykrs',
  'app-voice-over-series': 'https://app.jonerfootball.com/programs/collection-g9zdkztzagw',
  'app-ages-6-9': 'https://app.jonerfootball.com/programs/ages6to9',
  'app-ages-10-13': 'https://app.jonerfootball.com/programs/ages10to13',
  'app-ages-14-plus': 'https://app.jonerfootball.com/programs/ages14',
  'app-gk-shot-stopping': 'https://app.jonerfootball.com/programs/collection-lo_tdfdxfgy',
  'app-kinstretch': 'https://app.jonerfootball.com/programs/kinstretch',
  'app-shooting-drills': 'https://app.jonerfootball.com/programs/beginnershooting',
  // October 2026 Brevo calendar. Permalinks verified live against the Uscreen publisher API on 2026-10-01.
  'app-follow-along-20': 'https://app.jonerfootball.com/programs/20-minute-solo-football-follow-along',
  'app-follow-along-20-1': 'https://app.jonerfootball.com/programs/follow-along-series-20-mins-1-4512c3',
  'app-follow-along-20-2': 'https://app.jonerfootball.com/programs/follow-along-series-20-mins-2-37b3b0',
  'app-follow-along-20-3': 'https://app.jonerfootball.com/programs/follow-along-series-20-mins-3-adb8e7',
  'app-follow-along-20-4': 'https://app.jonerfootball.com/programs/follow-along-series-20-mins-4-b6a4ef',
  'app-defending-full-speed': 'https://app.jonerfootball.com/programs/defending-full-speed-app-version-5f9252',
  'app-pro-striker': 'https://app.jonerfootball.com/programs/presley-main-video-2d1028',
  'app-back-to-goal': 'https://app.jonerfootball.com/programs/joner_voiceover_1v1_back_to_goal_v1-ce7e72',
  'app-team-training-coaches': 'https://app.jonerfootball.com/programs/collection-uikf8sljmpe',
  'app-coaching-professionals': 'https://app.jonerfootball.com/programs/collection-b996sb0qmww',
  'app-dribbling-7-days': 'https://app.jonerfootball.com/programs/dribblingprogram',
  'app-fast-feet-7-days': 'https://app.jonerfootball.com/programs/fastfeet',
  'app-6-week-passing': 'https://app.jonerfootball.com/programs/6weekpassing',
  'app-juggling': 'https://app.jonerfootball.com/programs/jugglingprogram',
  'app-saq-advanced': 'https://app.jonerfootball.com/programs/saqadvanced',
  'app-cone-warmup': 'https://app.jonerfootball.com/programs/12th-august-app-video-saq-fd176d',
  'app-quick-passing-combo': 'https://app.jonerfootball.com/programs/12th-august-app-video-passing_1sttouch-a9ea30',
  'app-high-awareness-passing': 'https://app.jonerfootball.com/programs/26th-august-app-video-passing-drill-006e5c',
  'app-quick-fire-finishing': 'https://app.jonerfootball.com/programs/26th-august-app-video-shooting_drill-70da0d',
  'app-gk-1v1-box-control': 'https://app.jonerfootball.com/programs/collection-1eqps4io3_c',
  // November 2026 Brevo calendar. Permalinks verified live against the Uscreen publisher API on 2026-11-01.
  'app-10yo-full-session': 'https://app.jonerfootball.com/programs/training-a-9yr-old-full-session-2026-e54c51',
  'app-pros-indoor-session': 'https://app.jonerfootball.com/programs/full-session-hq-pros-a1989a',
  'app-pros-indoor-passing': 'https://app.jonerfootball.com/programs/por-indoor-passing-drill-a1ff0c',
  'app-pros-finishing-combos': 'https://app.jonerfootball.com/programs/shooting-drill-hq-with-pros-e4d4a5',
  'app-pros-2v1': 'https://app.jonerfootball.com/programs/1v1-hq-with-pros-503f38',
  'app-1-2-combos': 'https://app.jonerfootball.com/programs/passing-combo-with-finishing-with-lemon-and-julian-91e742',
  'app-3-player-passing': 'https://app.jonerfootball.com/programs/advanced-3-player-passing-first-touch-drill',
  'app-dribble-pass-decisions': 'https://app.jonerfootball.com/programs/dribbling-passing-first-touch-awareness-drill',
  'app-one-touch-small-space': 'https://app.jonerfootball.com/programs/19th-august-app-video_passing_1touch-d951c9',
  'app-mini-goal-passing': 'https://app.jonerfootball.com/programs/19th-august-app-video_passing_1touch_mini_goal-7b63e7',
  'app-simple-finishing-combo': 'https://app.jonerfootball.com/programs/19th-august-app-video_finishing-24c1dc',
  'app-saq-warmup-minimal': 'https://app.jonerfootball.com/programs/19th-august-app-video_saq-b78bf7',
  'app-follow-along-30': 'https://app.jonerfootball.com/programs/collection-4mwbxnt_oym',
  'app-ball-mastery-solo': 'https://app.jonerfootball.com/programs/collection-ekltsbfchd8',
  // December 2026 Brevo calendar. Permalinks verified live against the Uscreen publisher API on 2026-12-01.
  'app-1v1-two-gates': 'https://app.jonerfootball.com/programs/1v1-big-grid-sam-32d366',
  'app-extended-warmup': 'https://app.jonerfootball.com/programs/extended-warm-up-saq-passing-4d8c65',
  'app-1v1-warmup-pros': 'https://app.jonerfootball.com/programs/1v1-warm-up-with-pros-e2bc13',
  'app-2-pros-full-session': 'https://app.jonerfootball.com/programs/full-training-session-full-raw-app-aef378',
  'app-first-touch-on-move': 'https://app.jonerfootball.com/programs/app-video-_first-touch-drill-for-wingers-39ef2d',
  'app-5-passing-pros': 'https://app.jonerfootball.com/programs/5-passing-drills-with-pros-hq-091441',
  'app-pros-crosses-finishing': 'https://app.jonerfootball.com/programs/indoor-shooting-drill-with-crosses-7008f7',
  'free-bundle': '/free-bundle',
  coaches: '/app/for-coaches',
  reviews: '/reviews',
  blog: '/blog',
  hub: '/hub/app',
  'hub-resources': '/hub/resources',
  programmes: '/programmes',
  training: '/training',
  'professional-training': '/training/professional-training',
  'game-analysis': '/training/game-analysis',
  'jfp-programme': '/training/jfp-program',
  'jfp-booking': '/jfp-booking/',
  'technique-test': '/technique-test',
  shop: '/shop',
  // Shopify store (shop.jonerfootball.com), Christmas 2026 apparel and limited caps email.
  // Main channel YouTube video linked from the December 2026 newsletter.
  'yt-ronaldinho-cahill': 'https://www.youtube.com/watch?v=axQYlKahQ58',
  'shop-store': 'https://shop.jonerfootball.com/collections/shop-all',
  'shop-headwear': 'https://shop.jonerfootball.com/collections/headwear',
  'shop-cap-red': 'https://shop.jonerfootball.com/products/joner-football-limited-edition-cap-red',
  'shop-cap-offwhite': 'https://shop.jonerfootball.com/products/joner-football-limited-edition-cap-off-white',
  'shop-hoodie': 'https://shop.jonerfootball.com/products/joner-football-hoodie-black',
  'shop-joggers': 'https://shop.jonerfootball.com/products/joner-football-jogger-pants-black',
  'shop-tee': 'https://shop.jonerfootball.com/products/joner-football-essential-tee',
  'shop-shorts': 'https://shop.jonerfootball.com/products/joner-football-shorts-black',
  'training-programs': '/shop/training-programs',
  books: '/books',
  teams: '/teams',
  camps: '/camps',
  workshops: '/workshops',
  'coaches-course': '/workshops/coaches-course',
  contact: '/contact',
  'training-enquiries': '/training-enquiries/',
  'joners-juniors': '/joners-juniors/',
  mindsetseminar: '/mindsetseminar',
})

export function getTrackingLink(token) {
  const key = String(token || '').trim().toLowerCase()
  return { token: key, ...TRACKING_LINK_BANK[key] }
}

export function getTrackingDestination(key, fallback = '/join') {
  return TRACKING_DESTINATIONS[String(key || '').trim().toLowerCase()] || fallback
}

export function getTrackingDestinationToken(key, fallback = 'join') {
  const token = String(key || '').trim().toLowerCase()
  return TRACKING_DESTINATIONS[token] ? token : fallback
}

// App store destinations take store campaign params, not UTMs. Apple: ct is
// the campaign (40 chars max) and pt the provider token from App Store
// Connect (APPLE_APP_STORE_PROVIDER_TOKEN, optional). Google Play: referrer.
export function isAppStoreDestination(url) {
  return url?.hostname === 'apps.apple.com' || url?.hostname === 'play.google.com'
}
export function applyStoreCampaign(url, { source, medium, campaign } = {}) {
  const slug = (value, max) => String(value || '').toLowerCase().replace(/[^a-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, max)
  const ct = slug(source, 40) || 'website'
  if (url.hostname === 'apps.apple.com') {
    url.searchParams.set('ct', ct)
    const pt = slug(process.env.APPLE_APP_STORE_PROVIDER_TOKEN, 40)
    if (pt) url.searchParams.set('pt', pt)
    url.searchParams.set('mt', '8')
  } else if (url.hostname === 'play.google.com') {
    let referrer = `utm_source=${ct}&utm_medium=${slug(medium, 40) || 'referral'}`
    if (slug(campaign, 60)) referrer += `&utm_campaign=${slug(campaign, 60)}`
    url.searchParams.set('referrer', referrer)
  }
  return url
}
