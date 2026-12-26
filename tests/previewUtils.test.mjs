import test from 'node:test'
import assert from 'node:assert/strict'
import { previewBalance, paginate } from '../src/previewUtils.ts'

test('grant and remove calculate preview balances', () => {
  assert.deepEqual(previewBalance(10, 'grant', '5'), { after: 15, valid: true })
  assert.deepEqual(previewBalance(10, 'remove', '4'), { after: 6, valid: true })
  assert.equal(previewBalance(10, 'remove', '11').valid, false)
})
test('adjust accepts zero and rejects unchanged or invalid amounts', () => {
  assert.equal(previewBalance(10, 'adjust', '0').valid, true)
  for (const amount of ['', ' ', '10', '-1', '1.5', '10001', 'abc']) {
    assert.equal(previewBalance(10, 'adjust', amount).valid, false, amount)
  }
})
test('pagination clamps pages and handles empty results', () => {
  assert.deepEqual(paginate([1, 2, 3], 9, 2), { page: 2, pages: 2, rows: [3] })
  assert.deepEqual(paginate([], 0, 10), { page: 1, pages: 1, rows: [] })
  assert.deepEqual(paginate([1, 2], -3, 0), { page: 1, pages: 1, rows: [1, 2] })
})
