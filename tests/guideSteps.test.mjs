import assert from 'node:assert/strict'
import test from 'node:test'
import { GUIDE_STEPS, guideStepLockedReason, resolveGuideSteps } from '../src/guideSteps.ts'

test('guide steps require the same permissions as the sidebar routes', () => {
  assert.deepEqual(
    GUIDE_STEPS.map((step) => [step.path, step.permission]),
    [
      ['/players', 'player:read'],
      ['/catalog', 'item:read'],
      ['/roles', 'role:read'],
      ['/audit-logs', 'audit_log:read'],
    ],
  )
})

test('viewer with only player:read can access step 1 and sees the rest locked', () => {
  const steps = resolveGuideSteps((permission) => permission === 'player:read')
  assert.deepEqual(steps.map((step) => step.accessible), [true, false, false, false])
})

test('showcase with every permission can access all steps', () => {
  const steps = resolveGuideSteps(() => true)
  assert.deepEqual(steps.map((step) => step.accessible), [true, true, true, true])
})

test('locked reason names the exact missing permission', () => {
  const reason = guideStepLockedReason(GUIDE_STEPS[2])
  assert.match(reason, /role:read/)
  assert.match(reason, /Showcase/)
})
