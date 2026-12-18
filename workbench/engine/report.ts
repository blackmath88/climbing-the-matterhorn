// Human-readable report for one build. Self-contained HTML, no scripts, no external resources.
import { describeOp } from '../domain/decisions.ts'
import type { Finding, ReviewCase } from '../domain/model.ts'
import type { BuildResult } from './build.ts'

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const STATE: Record<Finding['state']['_tag'], string> = { Detected: 'Festgestellt', Resolved: 'Behoben (nachgewiesen)', Persisting: 'Besteht weiter', New: 'Neu', Unverified: 'Ungeprüft', NotComparable: 'Nicht vergleichbar' }

export function reportHtml(r: BuildResult, c: ReviewCase): string {
  const v = 'error' in r.validation ? null : r.validation
  const group = (title: string, items: ReadonlyArray<Finding>) => items.length === 0 ? '' : `<h2>${esc(title)} <span>${items.length}</span></h2><ul>${items.map(f => `<li><strong>${esc(f.title)}</strong><br>${esc(STATE[f.state._tag])}${'evidence' in f.state ? ` · ${esc(f.state.evidence)}` : ''}${'reason' in f.state ? ` · ${esc(f.state.reason)}` : ''}${f.state._tag !== 'Resolved' ? `<br><em>Nächster Schritt: ${esc(f.nextAction)}</em>` : ''}</li>`).join('')}</ul>`
  const resolved = r.findings.filter(f => f.state._tag === 'Resolved')
  const added = r.findings.filter(f => f.state._tag === 'New')
  const persisting = r.findings.filter(f => f.state._tag === 'Persisting' || f.state._tag === 'Detected')
  const unverified = r.findings.filter(f => f.state._tag === 'Unverified' || f.state._tag === 'NotComparable')
  const open = c.questions.filter(q => q.versionSha === r.original.sha256 && !q.answer)
  return `<!doctype html><html lang="de-CH"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Prüfbericht · ${esc(r.original.fileName)}</title>
<style>body{font:15px/1.5 system-ui,"Helvetica Neue",Arial,sans-serif;color:#151515;max-width:52rem;margin:2rem auto;padding:0 1.25rem}h1{font-size:1.6rem;margin:.2rem 0}h2{font-size:1.05rem;margin:2rem 0 .5rem;border-top:1px solid #d6d4ce;padding-top:1rem}h2 span{color:#666;font-weight:400}code,.mono{font:13px ui-monospace,monospace}ul{padding-left:1.1rem}li{margin:.5rem 0}table{border-collapse:collapse;width:100%;font-size:14px}td,th{border-bottom:1px solid #e4e2dc;padding:.35rem .4rem;text-align:left;vertical-align:top}.k{color:#555;font-size:13px;text-transform:uppercase;letter-spacing:.06em}.state{font-weight:600}</style></head><body>
<p class="k">pdf-check · Prüfbericht</p><h1>${esc(r.original.fileName)}</h1>
<p class="state">${r.state._tag === 'VerifiedCopy' ? 'Verifizierte Kopie: Alle gewählten Änderungen wurden geschrieben, die geprüften Bestandteile sind erhalten und veraPDF meldet keine Verschlechterung.' : r.state._tag === 'Draft' ? `Keine verifizierte Kopie: ${esc(r.state.reasons.join('; '))}` : 'Keine Kopie erstellt.'}</p>
<p>Diese Prüfung ist eine Teilprüfung. Sie belegt keine vollständige Konformität mit PDF/UA, WCAG oder gesetzlichen Vorgaben.${v && !v.compliantAfter ? ' veraPDF meldet für die Kopie weiterhin Verstösse gegen PDF/UA-1.' : ''}</p>
<h2>Geschriebene Änderungen <span>${r.applied.length} von ${r.requested.length} gewählten</span></h2><ul>${r.applied.map(a => `<li>${esc(a.description)}</li>`).join('') || '<li>Keine</li>'}</ul>
${r.skipped.length ? `<h2>Gewählt, aber nicht geschrieben <span>${r.skipped.length}</span></h2><ul>${r.skipped.map(s => `<li>${esc(describeOp(s.op))}: ${esc(s.reason)}</li>`).join('')}</ul>` : ''}
${group('Behoben und nachgewiesen', resolved)}${group('Verbleibende Barrieren', persisting)}${group('Ungeprüft oder nicht vergleichbar', unverified)}
${(v && v.worse.length) || added.length ? `<h2>Verschlechterungen und neue Befunde <span>${(v ? v.worse.length : 0) + added.length}</span></h2><ul>${(v ? v.worse : []).map(d => `<li>${esc(d.label)} <code>${esc(d.rule)}</code>: ${d.before} → ${d.after}</li>`).join('')}${added.map(f => `<li>${esc(f.title)}: ${esc('evidence' in f.state ? f.state.evidence : '')}</li>`).join('')}</ul>` : ''}
${v && v.unmasked.length ? `<h2>Neu sichtbar <span>${v.unmasked.length}</span></h2><p>veraPDF prüft diese Regeln erst, seit die Kopie XMP-Metadaten enthält. Der Mangel bestand schon im Original.</p><ul>${v.unmasked.map(d => `<li>${esc(d.label)} <code>${esc(d.rule)}</code></li>`).join('')}</ul>` : ''}
${open.length ? `<h2>Offene Rückfragen <span>${open.length}</span></h2><ul>${open.map(q => `<li>${esc(q.question)}<br><em>${esc(q.context)}</em></li>`).join('')}</ul>` : ''}
<h2>Erhalt des Inhalts</h2><table><tbody>${r.preservation.map(p => `<tr><td>${p.status === 'passed' ? 'Bestanden' : p.status === 'failed' ? 'Nicht bestanden' : 'Nicht geprüft'}</td><td>${esc(p.label)}</td><td>${esc(p.detail)}</td></tr>`).join('')}</tbody></table>
<h2>Nicht geprüft</h2><ul>${r.notVerified.map(n => `<li>${esc(n)}</li>`).join('')}</ul>
<h2>Nachweis</h2><table><tbody>
<tr><td>Original</td><td class="mono">${esc(r.original.sha256)}</td></tr><tr><td>Kopie</td><td class="mono">${esc(r.copy?.sha256 ?? '–')}</td></tr>
<tr><td>Prüfer</td><td>${v ? `${esc(v.tool)} · ${esc(v.profile)} · Original und Kopie im selben Lauf` : esc('error' in r.validation ? r.validation.error : '')}</td></tr>
<tr><td>Werkzeuge</td><td>${Object.entries(r.tools).map(([k, x]) => `${esc(k)}: ${esc(x)}`).join(' · ')}</td></tr><tr><td>Erstellt</td><td>${esc(r.createdAt)}</td></tr></tbody></table>
</body></html>`
}
