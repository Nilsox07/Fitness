/** „1 Training“ / „3 Trainings“ – Zahl mit passender Einzahl/Mehrzahl. */
export function count(n: number, one: string, many: string): string {
  return `${n.toLocaleString('de-DE')} ${n === 1 ? one : many}`
}
