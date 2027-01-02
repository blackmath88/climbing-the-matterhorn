import { group1Cases } from './group1-unicode.mjs'
import { group2Cases } from './group2-composite.mjs'
import { group3Cases } from './group3-embedding.mjs'
import { group4Cases } from './group4-sets-widths.mjs'
import { group5Cases } from './group5-tt-nonsym.mjs'
import { group6Cases } from './group6-tt-sym.mjs'
import { group7Cases } from './group7-tounicode.mjs'

export function allCaseSpecs() {
  return [
    ...group1Cases(),
    ...group2Cases(),
    ...group3Cases(),
    ...group4Cases(),
    ...group5Cases(),
    ...group6Cases(),
    ...group7Cases(),
  ]
}
