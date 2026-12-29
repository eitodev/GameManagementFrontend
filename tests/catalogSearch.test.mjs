import test from 'node:test'
import assert from 'node:assert/strict'
import { matchesCatalogSearch } from '../src/catalogSearch.ts'

test('catalog search matches name or code, ignoring case and whitespace', () => {
  const item = { id: 'uuid-only-value', name: 'Healing Potion', code: 'heal-01' }
  assert.equal(matchesCatalogSearch(item, ' healing '), true)
  assert.equal(matchesCatalogSearch(item, 'HEAL-01'), true)
  assert.equal(matchesCatalogSearch(item, ''), true)
  assert.equal(matchesCatalogSearch(item, 'uuid-only-value'), false)
})
test('currency search excludes identifier as well', () => {
  const currency = { id: '123e4567-e89b-12d3-a456-426614174000', name: '金幣', code: 'gold' }
  assert.equal(matchesCatalogSearch(currency, '金幣'), true)
  assert.equal(matchesCatalogSearch(currency, 'GOLD'), true)
  assert.equal(matchesCatalogSearch(currency, currency.id), false)
})
