import assert from 'node:assert/strict'
import test from 'node:test'
import { createScrollLockManager } from '../src/modalScrollLock.ts'

test('scroll lock is reference counted for stacked modals', () => {
  let applied = 0
  let released = 0
  const manager = createScrollLockManager(() => { applied += 1 }, () => { released += 1 })
  const releaseFirst = manager.acquire()
  const releaseSecond = manager.acquire()
  assert.equal(manager.count, 2)
  assert.equal(applied, 1)
  releaseFirst()
  assert.equal(manager.count, 1)
  assert.equal(released, 0)
  releaseSecond()
  assert.equal(manager.count, 0)
  assert.equal(released, 1)
})

test('releasing the same lock twice is harmless', () => {
  let released = 0
  const manager = createScrollLockManager(() => {}, () => { released += 1 })
  const release = manager.acquire()
  release()
  release()
  assert.equal(manager.count, 0)
  assert.equal(released, 1)
})
