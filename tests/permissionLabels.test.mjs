import test from 'node:test'
import assert from 'node:assert/strict'
import {
  PERMISSION_DESCRIPTIONS_ZH_TW,
  matchesPermissionSearch,
  permissionDescription,
  permissionGroupLabel,
} from '../src/permissionLabels.ts'

const expectedCodes = [
  'admin:read', 'admin:create', 'admin:update', 'admin:delete', 'admin:roles:assign',
  'role:read', 'role:create', 'role:update', 'role:delete',
  'permission:read', 'audit_log:read',
  'player:read', 'player:create', 'player:update', 'player:ban', 'player:unban', 'player:delete',
  'document:read', 'document:create', 'document:update', 'document:delete',
  'item:read', 'item:create', 'item:update', 'item:delete',
  'currency:read', 'currency:create', 'currency:update', 'currency:delete',
  'player_currency:read', 'player_currency:grant', 'player_currency:consume', 'player_currency:adjust',
  'currency_transaction:read',
  'inventory:read', 'inventory:grant', 'inventory:remove', 'inventory:adjust',
]

test('Traditional Chinese descriptions cover all 38 permissions', () => {
  assert.equal(expectedCodes.length, 38)
  assert.deepEqual(Object.keys(PERMISSION_DESCRIPTIONS_ZH_TW).sort(), [...expectedCodes].sort())
  assert.ok(Object.values(PERMISSION_DESCRIPTIONS_ZH_TW).every((description) => /[\u3400-\u9fff]/.test(description)))
})

test('permission labels use Chinese group names and fall back for future permissions', () => {
  assert.equal(permissionGroupLabel('player'), '玩家 player')
  assert.equal(permissionGroupLabel('player_currency'), '玩家貨幣 player_currency')
  assert.equal(permissionGroupLabel('future_group'), 'future_group')
  assert.equal(
    permissionDescription({ code: 'future:read', description: 'View future data.', name: 'Read future' }),
    'View future data.',
  )
  assert.equal(
    permissionDescription({ code: 'future:write', description: null, name: 'Write future' }),
    'Write future',
  )
})

test('permission search matches code, Chinese description, and group label', () => {
  const permission = { code: 'player:delete', description: 'Delete players.', name: 'Delete players' }
  assert.equal(matchesPermissionSearch(permission, 'PLAYER:DEL'), true)
  assert.equal(matchesPermissionSearch(permission, '刪除玩家'), true)
  assert.equal(matchesPermissionSearch(permission, '玩家 player'), true)
  assert.equal(matchesPermissionSearch(permission, '貨幣'), false)
})
