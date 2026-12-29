export function movePlayerSearchHighlight(current: number, resultCount: number, direction: 1 | -1) {
  if (resultCount <= 0) return -1
  if (current < 0 || current >= resultCount) return direction === 1 ? 0 : resultCount - 1
  return (current + direction + resultCount) % resultCount
}
