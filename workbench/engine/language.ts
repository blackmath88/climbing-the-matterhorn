// Deterministic language guess from frequent function words. Returns null when unsure.
const WORDS: Record<string, ReadonlyArray<string>> = {
  'de-CH': ['der', 'die', 'das', 'und', 'ist', 'nicht', 'mit', 'für', 'auf', 'den', 'ein', 'eine', 'werden', 'wird', 'sind', 'auch', 'im', 'von', 'zu', 'bei', 'oder', 'dem', 'des', 'sich'],
  'fr-CH': ['le', 'la', 'les', 'et', 'est', 'des', 'une', 'un', 'pour', 'dans', 'pas', 'sur', 'que', 'qui', 'du', 'au', 'avec', 'sont', 'par', 'ou'],
  'it-CH': ['il', 'lo', 'la', 'gli', 'le', 'e', 'è', 'di', 'che', 'per', 'una', 'un', 'non', 'con', 'sono', 'del', 'della', 'nel', 'alla', 'anche'],
  en: ['the', 'and', 'is', 'of', 'to', 'in', 'for', 'with', 'on', 'that', 'are', 'not', 'this', 'be', 'by', 'or', 'from', 'as', 'it', 'an'],
}
const LOOKUP = new Map<string, string[]>()
for (const [lang, words] of Object.entries(WORDS)) for (const w of words) LOOKUP.set(w, [...(LOOKUP.get(w) ?? []), lang])

export type LanguageGuess = { lang: string | null; words: number; share: number; reason: string }

export function guessLanguage(text: string): LanguageGuess {
  const tokens = text.toLowerCase().match(/\p{L}+/gu) ?? []
  const hits: Record<string, number> = {}
  for (const t of tokens) for (const l of LOOKUP.get(t) ?? []) hits[l] = (hits[l] ?? 0) + 1
  const ranked = Object.entries(hits).sort((a, b) => b[1] - a[1])
  const total = ranked.reduce((s, [, n]) => s + n, 0)
  if (tokens.length < 30 || total < 8) return { lang: null, words: tokens.length, share: 0, reason: 'zu wenig Text für eine Erkennung' }
  const [first, second] = ranked
  const share = first![1] / total
  if (share < 0.7 || (second && first![1] < 3 * second[1])) return { lang: null, words: tokens.length, share, reason: 'gemischte Sprachen' }
  return { lang: first![0], words: tokens.length, share, reason: `${Math.round(share * 100)} % der Funktionswörter` }
}

export const LANGUAGE_LABELS: Record<string, string> = { 'de-CH': 'Deutsch (Schweiz)', 'de-DE': 'Deutsch (Deutschland)', de: 'Deutsch', 'fr-CH': 'Französisch (Schweiz)', 'it-CH': 'Italienisch (Schweiz)', en: 'Englisch' }
