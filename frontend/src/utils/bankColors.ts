export function bankColor(name: string): string {
  const n = (name ?? '').toLowerCase()
  if (n.includes('nubank'))                       return '#8a05be'
  if (n.includes('bradesco'))                     return '#cc0000'
  if (n.includes('itaú') || n.includes('itau'))  return '#f47920'
  if (n.includes('brasil') || n.includes(' bb')) return '#f9c900'
  if (n.includes('sicredi'))                      return '#00a651'
  return '#6b7280'
}
