import test from 'node:test'
import assert from 'node:assert/strict'
import {
  auditResourceTypeLabel,
  auditTargetTitle,
  formatAuditTarget,
  shortenAuditResourceId,
} from '../src/auditTarget.ts'

const roleId = '21c06be4-41a8-411f-853e-2928a45c27cd'

test('audit target uses Chinese type, fullwidth colon, and shortened id', () => {
  assert.equal(
    formatAuditTarget({ action: 'role.delete', resource_type: 'role', resource_id: roleId }),
    '角色：21c06be4…a45c27cd',
  )
  assert.equal(
    formatAuditTarget(
      { action: 'role.delete', resource_type: 'role', resource_id: roleId },
      { full: true },
    ),
    `角色：${roleId}`,
  )
  assert.equal(
    auditTargetTitle({ action: 'role.delete', resource_type: 'role', resource_id: roleId }),
    `role：${roleId}`,
  )
})

test('audit resource types map backend values and retain unknown types', () => {
  assert.equal(auditResourceTypeLabel('player'), '玩家')
  assert.equal(auditResourceTypeLabel('admin_user'), '管理員')
  assert.equal(auditResourceTypeLabel('item_definition'), '道具定義')
  assert.equal(auditResourceTypeLabel('currency_definition'), '貨幣定義')
  assert.equal(auditResourceTypeLabel('player_inventory'), '玩家背包')
  assert.equal(auditResourceTypeLabel('player_currency'), '玩家貨幣')
  assert.equal(auditResourceTypeLabel('document'), '營運筆記')
  assert.equal(auditResourceTypeLabel('future_resource'), 'future_resource')
})

test('security audit targets derive readable labels from action', () => {
  assert.equal(
    formatAuditTarget({ action: 'auth.demo_login', resource_type: 'security', resource_id: null }),
    '安全事件：展示帳號登入',
  )
  assert.equal(
    formatAuditTarget({ action: 'auth.login', resource_type: 'security', resource_id: null }),
    '安全事件：登入',
  )
  assert.equal(
    formatAuditTarget({
      action: 'auth.authentication_failure',
      resource_type: 'security',
      resource_id: null,
    }),
    '安全事件：身分驗證失敗',
  )
  assert.equal(
    formatAuditTarget({
      action: 'auth.authorization_failure',
      resource_type: 'security',
      resource_id: null,
    }),
    '安全事件：權限不足',
  )
})

test('short ids and missing ids remain readable', () => {
  assert.equal(shortenAuditResourceId('short-id'), 'short-id')
  assert.equal(
    formatAuditTarget({ action: 'player.update', resource_type: 'player', resource_id: null }),
    '玩家：無識別碼',
  )
})
