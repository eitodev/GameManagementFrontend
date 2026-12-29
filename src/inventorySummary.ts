type Stack = {
  item_id: string
  item_code: string
  item_name: string
  max_stack: number
  quantity: number
}
type Definition = { id: string; code: string; name: string; max_stack: number; is_active: boolean }

export function summarizeInventory(stacks: Stack[], definitions: Definition[]) {
  const catalog = new Map(definitions.map((item) => [item.id, item]))
  const rows = new Map<string, { id: string; code: string; name: string; quantity: number; maxStack: number; isActive: boolean }>()
  for (const stack of stacks) {
    if (stack.quantity <= 0) continue
    const existing = rows.get(stack.item_id)
    if (existing) {
      existing.quantity += stack.quantity
      continue
    }
    const item = catalog.get(stack.item_id)
    rows.set(stack.item_id, {
      id: stack.item_id,
      code: item?.code ?? stack.item_code,
      name: item?.name ?? stack.item_name,
      quantity: stack.quantity,
      maxStack: item?.max_stack ?? stack.max_stack,
      isActive: item?.is_active ?? true,
    })
  }
  return [...rows.values()]
}
