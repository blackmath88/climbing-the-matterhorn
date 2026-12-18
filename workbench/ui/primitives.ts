// Interface primitives. Each returns an HTML string; document-derived text is escaped by the caller via esc()
// or by the primitive itself where it takes plain text. Styling lives in styles.css under the same names.
import type { Signal } from './signals.ts'

export const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const attr = (a: Record<string, string | number | boolean | undefined>): string =>
  Object.entries(a).filter(([, v]) => v !== undefined && v !== false).map(([k, v]) => (v === true ? k : `${k}="${esc(v)}"`)).join(' ')
const data = (d: Record<string, string> = {}) => Object.fromEntries(Object.entries(d).map(([k, v]) => [`data-${k}`, v]))

// ---------- icons: 20px grid, 1.5 stroke, round joins ----------

const svg = (d: string) => `<svg class="i" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`
export const I = {
  doc: svg('M5.5 2.5h6l3.5 3.5v11.5h-9.5zM11.5 2.5V6H15M8 10.5h5M8 13.5h3.5'),
  check: svg('M4.5 10.5l3.5 3.5 7.5-8'),
  alert: svg('M10 3l7.5 13.25h-15zM10 8v3.75M10 14.1v.15'),
  info: svg('M10 2.75a7.25 7.25 0 1 0 0 14.5 7.25 7.25 0 0 0 0-14.5zM10 9v4.75M10 6.4v.15'),
  person: svg('M10 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM4 17c.5-3.5 2.75-5.25 6-5.25S15.5 13.5 16 17'),
  chevronR: svg('M8 4.5l5.5 5.5L8 15.5'),
  chevronL: svg('M12 4.5L6.5 10l5.5 5.5'),
  chevronD: svg('M4.5 8l5.5 5.5L15.5 8'),
  chevronU: svg('M4.5 12.5L10 7l5.5 5.5'),
  arrowR: svg('M3.5 10h12.5M11.5 5.5L16 10l-4.5 4.5'),
  undo: svg('M6.5 4.5L3 8l3.5 3.5M3.5 8h8.25a4.25 4.25 0 0 1 0 8.5H8.5'),
  pencil: svg('M12.75 3.75l3.5 3.5L7.5 16H4v-3.5zM11 5.5l3.5 3.5'),
  x: svg('M5 5l10 10M15 5L5 15'),
  pause: svg('M7.5 5v10M12.5 5v10'),
  report: svg('M5 2.5h6.5L15 6v11.5H5zM11.5 2.5V6H15M8 14.5v-2.5M10.5 14.5v-5M13 14.5v-3.5'),
  json: svg('M7.5 3.5c-1.75 0-2.25.75-2.25 2v2.25c0 1-.5 1.75-1.75 2.25 1.25.5 1.75 1.25 1.75 2.25v2.25c0 1.25.5 2 2.25 2M12.5 3.5c1.75 0 2.25.75 2.25 2v2.25c0 1 .5 1.75 1.75 2.25-1.25.5-1.75 1.25-1.75 2.25v2.25c0 1.25-.5 2-2.25 2'),
  noAccount: svg('M10 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM4 17c.5-3.5 2.75-5.25 6-5.25S15.5 13.5 16 17M3.5 3.5l13 13'),
  lock: svg('M5 9h10v8H5zM7 9V6.5a3 3 0 0 1 6 0V9'),
  download: svg('M10 3v10M5.5 9L10 13.5 14.5 9M3.5 16.75h13'),
  plus: svg('M10 4v12M4 10h12'),
  minus: svg('M4 10h12'),
  search: svg('M8.75 3.25a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM12.75 12.75L17 17'),
  sidebar: svg('M3 4h14v12H3zM8 4v12'),
  inspector: svg('M3 4h14v12H3zM12 4v12'),
  page: svg('M5 2.5h10v15H5zM7.5 6.5h5M7.5 9.5h5M7.5 12.5h3'),
  tree: svg('M4 3.5v13M4 5.5h4M4 10h4M4 14.5h4M10 4h6.5v3H10zM10 8.5h6.5v3H10zM10 13h6.5v3H10z'),
  local: svg('M2.75 4h14.5v9.5H2.75zM7 17h6M10 13.5V17'),
  sparkle: svg('M10 3v3.5M10 13.5V17M3 10h3.5M13.5 10H17M5.25 5.25l2.25 2.25M12.5 12.5l2.25 2.25M14.75 5.25L12.5 7.5M7.5 12.5l-2.25 2.25'),
  gear: svg('M3 6h7.5M14.5 6H17M3 14h2.5M9.5 14H17M12.5 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM7.5 12a2 2 0 1 1 0 4 2 2 0 0 1 0-4z'),
  list: svg('M7 5h10M7 10h10M7 15h10M3.5 5h.01M3.5 10h.01M3.5 15h.01'),
  source: svg('M4 3h8l4 4v10H4zM12 3v4h4M7 11h6M7 14h4'),
  question: svg('M7.5 7.5a2.5 2.5 0 1 1 3.4 2.33c-.55.22-.9.75-.9 1.34v.58M10 14.25v.15'),
} as const
export type IconName = keyof typeof I

/** The pdf-check mark: a sheet with a folded corner and a measuring rule. Not a status symbol. */
export const BrandMark = `<svg class="brand-svg" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
  <path class="bm-sheet" d="M5.5 2.75h9l4 4v14.5h-13z"/><path class="bm-fold" d="M14.5 2.75v4h4"/>
  <path class="bm-rule" d="M8.5 12.25h7M8.5 15.25h7M8.5 18.25h4"/></svg>`

// ---------- signal marks: 16px grid, shared geometry ----------

const MARK: Record<Signal, string> = {
  verified: '<circle cx="8" cy="8" r="6.5" class="m-fill"/><path d="M5 8.25l2 2 4-4.5" class="m-knock"/>',
  checked: '<circle cx="8" cy="8" r="5.75"/>',
  accepted: '<rect x="2.75" y="2.75" width="10.5" height="10.5" rx="2"/><rect x="5.75" y="5.75" width="4.5" height="4.5" rx=".75" class="m-fill"/>',
  deferred: '<path d="M6 4.5v7M10 4.5v7"/>',
  rejected: '<path d="M3.5 8h9" class="m-thick"/>',
  open: '<circle cx="8" cy="8" r="5.75"/><circle cx="8" cy="8" r="1.75" class="m-fill"/>',
  manual: '<path d="M8 2.25l5.75 5.75L8 13.75 2.25 8z"/>',
  warning: '<path d="M8 2.5l6 10.75H2z"/><path d="M8 6.75v2.75M8 11.4v.1"/>',
  failed: '<path d="M8 2l6.5 11.75h-13z" class="m-fill"/><path d="M8 6.5v3M8 11.6v.1" class="m-knock"/>',
  unverified: '<circle cx="8" cy="8" r="5.75" class="m-dash"/>',
  info: '<circle cx="8" cy="8" r="5.75"/><path d="M8 7.25v3.75M8 5.1v.1"/>',
}
export const Mark = (s: Signal) => `<svg class="mark mark-${s}" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">${MARK[s]}</svg>`

/** Status by shape, colour and words together: never colour alone. */
export const StatusIndicator = (signal: Signal, text: string, cls = '') => `<span class="status sig-${signal} ${cls}" data-signal="${signal}">${Mark(signal)}<span>${esc(text)}</span></span>`

// ---------- primitives ----------

/** A translucent surface. `kind` picks the material: bar (navigation), panel (inspector, list), sheet (temporary). */
export const Material = (kind: 'bar' | 'panel' | 'sheet', inner: string, a: Record<string, string | number | boolean | undefined> = {}, tag = 'div') =>
  `<${tag} ${attr({ ...a, class: `material material-${kind}${a.class ? ` ${a.class}` : ''}` })}>${inner}</${tag}>`

export const Toolbar = (label: string, inner: string, cls = '') => `<div class="toolbar ${cls}" role="toolbar" aria-label="${esc(label)}">${inner}</div>`

/** A real button with an icon and an accessible name; the label also shows as tooltip. */
export const IconButton = (o: { icon: IconName; label: string; act: string; key: string; disabled?: boolean; pressed?: boolean; data?: Record<string, string>; cls?: string; shortcut?: string | undefined }) =>
  `<button type="button" ${attr({ class: `icon-btn ${o.cls ?? ''}`, 'data-act': o.act, 'data-key': o.key, 'aria-label': o.label, title: o.shortcut ? `${o.label} (${o.shortcut})` : o.label, disabled: o.disabled, 'aria-pressed': o.pressed === undefined ? undefined : String(o.pressed), 'aria-keyshortcuts': o.shortcut, ...data(o.data) })}>${I[o.icon]}</button>`

export const Button = (o: { label: string; act: string; key: string; kind?: 'primary' | 'secondary' | 'plain' | 'danger'; icon?: IconName; disabled?: boolean; data?: Record<string, string>; shortcut?: string | undefined; describedby?: string | undefined; trailing?: IconName }) =>
  `<button type="button" ${attr({ class: `btn btn-${o.kind ?? 'secondary'}`, 'data-act': o.act, 'data-key': o.key, disabled: o.disabled, 'aria-keyshortcuts': o.shortcut, title: o.shortcut ? `Taste ${o.shortcut}` : undefined, 'aria-describedby': o.describedby, ...data(o.data) })}>${o.icon ? I[o.icon] : ''}<span>${esc(o.label)}</span>${o.trailing ? I[o.trailing] : ''}${o.shortcut ? `<kbd class="kbd" aria-hidden="true">${esc(o.shortcut)}</kbd>` : ''}</button>`

/**
 * Mutually exclusive options as toggle buttons (aria-pressed). Equal columns, so the thumb can travel
 * between positions: `--i` is the pressed index, `--n` the option count.
 */
export const SegmentedControl = <T extends string>(o: { label: string; act: string; keyPrefix: string; value: T; options: ReadonlyArray<{ id: T; label: string; icon?: IconName; count?: number }>; cls?: string; iconOnly?: boolean }) => {
  const i = Math.max(0, o.options.findIndex(x => x.id === o.value))
  return `<div class="seg ${o.cls ?? ''}" role="group" aria-label="${esc(o.label)}" data-seg="${esc(o.keyPrefix)}" style="--i:${i};--n:${o.options.length}">${o.options.map(x => `<button type="button" data-act="${o.act}" data-v="${esc(x.id)}" data-key="${o.keyPrefix}-${esc(x.id)}" aria-pressed="${x.id === o.value}" ${o.iconOnly ? `aria-label="${esc(x.label)}" title="${esc(x.label)}"` : ''}>${x.icon ? I[x.icon] : ''}${o.iconOnly ? '' : `<span class="seg-label">${esc(x.label)}</span>`}${x.count !== undefined ? `<span class="seg-count">${x.count}</span>` : ''}</button>`).join('')}</div>`
}

/** One finding in the list. The title is document-derived and escaped here. */
export const FindingRow = (o: { id: string; title: string; status: string; signal: Signal; page?: number; current: boolean; extra?: string }) =>
  `<li><button type="button" class="finding ${o.current ? 'is-current' : ''}" data-act="select" data-id="${esc(o.id)}" data-key="f-${esc(o.id)}" ${o.current ? 'aria-current="true"' : ''}>
    <span class="f-mark">${Mark(o.signal)}</span>
    <span class="f-title">${esc(o.title)}</span>
    <span class="f-meta"><span class="f-status">${esc(o.status)}</span>${o.extra ? `<span class="f-extra">${o.extra}</span>` : ''}${o.page !== undefined ? `<span class="f-page">S. ${o.page + 1}</span>` : ''}</span>
  </button></li>`

/** Before and after. The proposal is marked as a proposal (accent), never as a success (green). */
export const Comparison = (o: { before: string; after: string; afterLabel?: string; cls?: string }) =>
  `<div class="cmp-pair ${o.cls ?? ''}"><section class="cmp-side cmp-before"><h4>Bisher</h4>${o.before}</section><span class="cmp-arrow" aria-hidden="true">${I.arrowR}</span><section class="cmp-side cmp-after"><h4>${esc(o.afterLabel ?? 'Vorschlag')}</h4>${o.after}</section></div>`

/** A bottom sheet on narrow screens. Content behind it is made inert by the caller. */
export const Sheet = (o: { id: string; title: string; inner: string; closeKey: string; enter?: boolean; scrollKey?: string }) =>
  `<div class="sheet-scrim${o.enter ? ' sheet-enter' : ''}" data-act="sheet-close" aria-hidden="true"></div>${Material('sheet', `<div class="sheet-grip" aria-hidden="true"></div><header class="sheet-head"><h2 id="${o.id}-h">${esc(o.title)}</h2>${IconButton({ icon: 'x', label: 'Schliessen', act: 'sheet-close', key: o.closeKey })}</header><div class="sheet-body" data-scroll="sheet-${o.id}${o.scrollKey ? `-${o.scrollKey}` : ''}">${o.inner}</div>`, { id: o.id, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': `${o.id}-h`, class: `sheet${o.enter ? ' sheet-enter' : ''}` })}`

export const Notification = (o: { tone: 'bad' | 'info'; text: string; key?: string }) =>
  `<p class="notice notice-${o.tone}" role="${o.tone === 'bad' ? 'alert' : 'status'}" ${o.key ? `data-key="${o.key}" tabindex="-1"` : ''}>${Mark(o.tone === 'bad' ? 'failed' : 'info')}<span>${esc(o.text)}</span></p>`
