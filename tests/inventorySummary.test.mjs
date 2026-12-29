import test from 'node:test'
import assert from 'node:assert/strict'
import { summarizeInventory } from '../src/inventorySummary.ts'

const definitions = [
  { id: 'potion', code: 'potion', name: '藥水', max_stack: 10, is_active: true },
  { id: 'feather', code: 'feather', name: '羽毛', max_stack: 1, is_active: false },
]
const stack = (id, quantity) => ({ item_id: id, item_code: id, item_name: id, max_stack: 10, quantity })

test('empty inventory does not include catalog items', () => {
  assert.deepEqual(summarizeInventory([], definitions), [])
  assert.deepEqual(summarizeInventory([stack('potion', 0)], definitions), [])
})
test('only owned items are shown and multiple stacks are summed', () => {
  assert.deepEqual(summarizeInventory([stack('potion', 10), stack('potion', 3)], definitions), [
    { id: 'potion', code: 'potion', name: '藥水', quantity: 13, maxStack: 10, isActive: true },
  ])
})
test('owned items remain visible without catalog metadata', () => {
  assert.equal(summarizeInventory([stack('unknown', 2)], [])[0].quantity, 2)
})
test('inactive owned items retain their catalog status', () => {
  assert.equal(summarizeInventory([stack('feather', 1)], definitions)[0].isActive, false)
})
