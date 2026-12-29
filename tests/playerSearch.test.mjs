import test from 'node:test'
import assert from 'node:assert/strict'
import { movePlayerSearchHighlight } from '../src/playerSearch.ts'

test('player search keyboard highlight starts at an edge and wraps', () => {
  assert.equal(movePlayerSearchHighlight(-1, 3, 1), 0)
  assert.equal(movePlayerSearchHighlight(-1, 3, -1), 2)
  assert.equal(movePlayerSearchHighlight(2, 3, 1), 0)
  assert.equal(movePlayerSearchHighlight(0, 3, -1), 2)
})

test('player search keyboard highlight is empty without results', () => {
  assert.equal(movePlayerSearchHighlight(-1, 0, 1), -1)
  assert.equal(movePlayerSearchHighlight(0, 0, -1), -1)
})
