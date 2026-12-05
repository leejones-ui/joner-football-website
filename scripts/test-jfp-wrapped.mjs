// Joner Wrapped (Lee, 5 Dec 2026): the numbers for each player and the story
// in My account, ending on the share card. Every name here is invented.
import assert from 'node:assert/strict'
import { longestRun, outTrained, playerType, milestoneFor } from '../api/_jfp-wrapped.js'

let passed = 0
const test = (name, fn) => { fn(); passed++; console.log(`ok - ${name}`) }

test('best run: missed ends it, not yet marked is skipped', () => {
  assert.equal(longestRun(['came', 'came', '', 'came', 'missed', 'came', 'ahead']), 3)
  assert.equal(longestRun(['missed', 'missed']), 0)
})
test('out-trained: share of players with fewer sessions', () => {
  assert.equal(outTrained([0, 2, 4, 6, 8, 10, 12, 14, 16, 16], 12), 60)
  assert.equal(outTrained([], 5), 0)
  assert.equal(outTrained([1, 2], 0), 0)
})
test('player type: first rule that fits', () => {
  assert.equal(playerType({ sessions: 10, extras: 3, perfect: true, run: 9, pct: 90 }).key, 'extra')
  assert.equal(playerType({ sessions: 10, extras: 0, perfect: true, run: 9, pct: 90 }).key, 'present')
  assert.equal(playerType({ sessions: 10, extras: 0, perfect: false, run: 2, pct: 85 }).key, 'machine')
  assert.equal(playerType({ sessions: 2, extras: 0, perfect: false, run: 1, pct: 10 }).key, 'rising')
})
test('milestones: the club reached and how many to the next', () => {
  assert.deepEqual(milestoneFor(12), { got: 10, next: 20, toGo: 8 })
  assert.deepEqual(milestoneFor(3), { got: 0, next: 5, toGo: 2 })
})
console.log(`${passed} passed`)
