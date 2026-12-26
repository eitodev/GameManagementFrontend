export type AssetAction = 'grant' | 'remove' | 'adjust'

export function previewBalance(before: number, action: AssetAction, amount: string) {
  const value = Number(amount)
  const after = action === 'grant' ? before + value : action === 'remove' ? before - value : value
  const valid = amount.trim() !== '' && Number.isSafeInteger(value) &&
    value >= (action === 'adjust' ? 0 : 1) && value <= 10000 &&
    after >= 0 && after <= 1000000 && after !== before
  return { after, valid }
}

export function paginate<T>(rows: T[], requested: number, size: number) {
  const safeSize = Number.isSafeInteger(size) && size > 0 ? size : 10
  const pages = Math.max(1, Math.ceil(rows.length / safeSize))
  const page = Math.min(pages, Math.max(1, Number.isSafeInteger(requested) ? requested : 1))
  return { page, pages, rows: rows.slice((page - 1) * safeSize, page * safeSize) }
}
