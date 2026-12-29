export function matchesCatalogSearch(row: { name: string; code: string }, query: string) {
  const keyword = query.trim().toLocaleLowerCase()
  return !keyword || [row.name, row.code].some((value) => value.toLocaleLowerCase().includes(keyword))
}
