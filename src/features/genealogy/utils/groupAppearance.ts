import type { Group } from '../../../types/tree'

// Kolory nowych grup są zapisywane w bazie, nie losowane przy renderowaniu.
const GROUP_PALETTE = [
  '#89b0e7', '#de89e7', '#7ebd9c', '#e4b174', '#a69bd9',
  '#e69ba0', '#70b7c3', '#b9aa7c', '#a8adb8', '#c9917a',
] as const

export function cleanGroupName(name: string): string {
  return name.normalize('NFC').trim().replace(/\s+/g, ' ')
}

export function groupNameKey(name: string): string {
  return cleanGroupName(name).toLocaleLowerCase('pl-PL')
}

export function nextGroupColor(groups: readonly Group[]): string {
  const counts = new Map<string, number>()
  for (const group of groups) {
    const color = group.color.toLowerCase()
    counts.set(color, (counts.get(color) ?? 0) + 1)
  }

  return GROUP_PALETTE.reduce((best, color) =>
    (counts.get(color) ?? 0) < (counts.get(best) ?? 0) ? color : best,
  )
}

/** Delikatne tło etykiety, wyprowadzone z dokładnego koloru grupy na grafie. */
export function groupTagBackground(color: string): string {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return '#e2e8f0'
  const rgb = [1, 3, 5].map((index) => Number.parseInt(color.slice(index, index + 2), 16))
  const brightness = rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114
  // Jasne kolory zachowujemy mocniej, ciemne rozjaśniamy dla czytelności.
  const weight = Math.min(0.82, 45 / Math.max(1, 255 - brightness))
  const mixed = rgb.map((channel) => Math.round(255 + (channel - 255) * weight))
  return `rgb(${mixed.join(', ')})`
}
