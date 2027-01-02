import { graphicsAndHeadingsCases } from './cases-graphics-headings.mjs'
import { languageCases } from './cases-language.mjs'
import { metadataCases } from './cases-metadata.mjs'
import { tablesListsArtifactsCases } from './cases-tables-lists-artifacts.mjs'

export function allCases() {
  return [
    ...metadataCases(),
    ...languageCases(),
    ...graphicsAndHeadingsCases(),
    ...tablesListsArtifactsCases(),
  ]
}
