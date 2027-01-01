// Compact language identification for de/fr/en/it, stopword-driven.
// Method borrowed from bird-song monitoring: classify a short signal by
// matching characteristic "calls" (function words) that carry no content but
// are strongly species-specific, instead of trying to understand the signal.

const PROFILES = {
  de: ['der', 'die', 'das', 'und', 'ist', 'den', 'dem', 'ein', 'eine', 'des', 'mit', 'für', 'von', 'zu', 'im', 'am', 'an', 'sich', 'auf', 'nicht', 'sind', 'auch', 'als', 'bei', 'aus', 'nur', 'noch', 'durch', 'wenn', 'aber', 'sie', 'bis', 'um', 'können', 'müssen', 'haben', 'werden'],
  fr: ['le', 'la', 'les', 'de', 'des', 'un', 'une', 'du', 'et', 'est', 'en', 'à', 'au', 'aux', 'que', 'qui', 'dans', 'pour', 'par', 'sur', 'son', 'sa', 'leur', 'avec', 'ce', 'cette', 'mais', 'ou', 'est', 'sont', 'vous', 'votre', 'avant', 'après', 'chaque'],
  en: ['the', 'and', 'of', 'to', 'in', 'is', 'for', 'on', 'with', 'that', 'this', 'are', 'be', 'by', 'or', 'as', 'at', 'from', 'it', 'you', 'your', 'not', 'have', 'has', 'was', 'were', 'before', 'after', 'each', 'until', 'only'],
  it: ['il', 'lo', 'la', 'i', 'gli', 'di', 'del', 'della', 'le', 'un', 'una', 'per', 'con', 'che', 'sono', 'nel', 'alla', 'dalle', 'più', 'dove', 'prima', 'ogni', 'fino'],
}
const CHAR_BONUS = { de: /[äöüß]/gi, fr: /[éèêçàâùô]/gi, en: /[']/g, it: /[àèìòù]/gi }

export function detectLanguage(text) {
  if (!text) return null
  const letters = (text.match(/[A-Za-zÀ-ÿ]/g) ?? []).length
  if (letters < 15) return null
  const tokens = new Set(text.toLowerCase().match(/[a-zà-ÿäöüß]+/g) ?? [])
  const scores = {}
  for (const [lang, words] of Object.entries(PROFILES)) {
    let score = 0
    for (const w of words) if (tokens.has(w)) score += 1
    const bonus = text.match(CHAR_BONUS[lang]) ?? []
    score += Math.min(3, bonus.length * 0.5)
    scores[lang] = score
  }
  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1])
  const [top, second] = ranked
  if (top[1] < 3) return null
  if (top[1] < second[1] * 2) return null
  return top[0]
}

export function langPrimary(langTag) {
  if (!langTag) return null
  return langTag.toLowerCase().split(/[-_]/)[0]
}
