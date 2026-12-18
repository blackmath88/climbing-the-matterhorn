// Interface primitives. Each returns an HTML string; document-derived text is escaped by the caller via esc()
// or by the primitive itself where it takes plain text. Styling lives in styles.css under the same names.

export const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const attr = (a: Record<string, string | number | boolean | undefined>): string =>
  Object.entries(a).filter(([, v]) => v !== undefined && v !== false).map(([k, v]) => (v === true ? k : `${k}="${esc(v)}"`)).join(' ')

// ---------- icons: 20px grid, 1.6 stroke, round joins ----------

const svg = (d: string) => `<svg class="i" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`
export const I = {
  doc: svg('M5.5 2.5h6l3.5 3.5v11.5h-9.5zM11.5 2.5V6H15M8 10.5h5M8 13.5h3.5'),
  check: svg('M4.5 10.5l3.5 3.5 7.5-8'),
  checkCircle: svg('M10 2.75a7.25 7.25 0 1 0 0 14.5 7.25 7.25 0 0 0 0-14.5zM6.75 10.25l2.25 2.25 4.25-4.5'),
  alert: svg('M10 3l7.5 13.25h-15zM10 8v3.75M10 14.1v.15'),
  info: svg('M10 2.75a7.25 7.25 0 1 0 0 14.5 7.25 7.25 0 0 0 0-14.5zM10 9v4.75M10 6.4v.15'),
  circle: svg('M10 3.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13z'),
  minusCircle: svg('M10 2.75a7.25 7.25 0 1 0 0 14.5 7.25 7.25 0 0 0 0-14.5zM6.75 10h6.5'),
  hand: svg('M10 2.75a7.25 7.25 0 1 0 0 14.5 7.25 7.25 0 0 0 0-14.5zM10 6v4.5l2.75 1.75'),
  person: svg('M10 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM4 17c.5-3.5 2.75-5.25 6-5.25S15.5 13.5 16 17'),
  chevronR: svg('M8 4.5l5.5 5.5L8 15.5'),
  chevronL: svg('M12 4.5L6.5 10l5.5 5.5'),
  chevronD: svg('M4.5 8l5.5 5.5L15.5 8'),
  chevronU: svg('M4.5 12.5L10 7l5.5 5.5'),
  arrowR: svg('M3.5 10h12.5M11.5 5.5L16 10l-4.5 4.5'),
  undo: svg('M6.5 4.5L3 8l3.5 3.5M3.5 8h8.25a4.25 4.25 0 0 1 0 8.5H8.5'),
  pencil: svg('M12.75 3.75l3.5 3.5L7.5 16H4v-3.5zM11 5.5l3.5 3.5'),
  x: svg('M5 5l10 10M15 5L5 15'),
  clock: svg('M10 2.75a7.25 7.25 0 1 0 0 14.5 7.25 7.25 0 0 0 0-14.5zM10 6v4.5l3 1.75'),
  download: svg('M10 3v10M5.5 9L10 13.5 14.5 9M3.5 16.75h13'),
  plus: svg('M10 4v12M4 10h12'),
  minus: svg('M4 10h12'),
  fit: svg('M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4'),
  search: svg('M8.75 3.25a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM12.75 12.75L17 17'),
  sidebar: svg('M3 4h14v12H3zM8 4v12'),
  inspector: svg('M3 4h14v12H3zM12 4v12'),
  page: svg('M5 2.5h10v15H5zM7.5 6.5h5M7.5 9.5h5M7.5 12.5h3'),
  tree: svg('M4 3.5v13M4 5.5h4M4 10h4M4 14.5h4M10 4h6.5v3H10zM10 8.5h6.5v3H10zM10 13h6.5v3H10z'),
  lock: svg('M5 9h10v8H5zM7 9V6.5a3 3 0 0 1 6 0V9'),
  local: svg('M2.75 4h14.5v9.5H2.75zM7 17h6M10 13.5V17'),
  sparkle: svg('M10 3v3.5M10 13.5V17M3 10h3.5M13.5 10H17M5.25 5.25l2.25 2.25M12.5 12.5l2.25 2.25M14.75 5.25L12.5 7.5M7.5 12.5l-2.25 2.25'),
  keyboard: svg('M2.5 5.5h15v9h-15zM5.5 8.5h.01M8.5 8.5h.01M11.5 8.5h.01M14.5 8.5h.01M6 11.5h8'),
  gear: svg('M3 6h7.5M14.5 6H17M3 14h2.5M9.5 14H17M12.5 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM7.5 12a2 2 0 1 1 0 4 2 2 0 0 1 0-4z'),
  list: svg('M7 5h10M7 10h10M7 15h10M3.5 5h.01M3.5 10h.01M3.5 15h.01'),
  source: svg('M4 3h8l4 4v10H4zM12 3v4h4M7 11h6M7 14h4'),
  question: svg('M7.5 7.5a2.5 2.5 0 1 1 3.4 2.33c-.55.22-.9.75-.9 1.34v.58M10 14.25v.15'),
} as const
export type IconName = keyof typeof I

// ---------- primitives ----------

/** A translucent surface. `kind` picks the material: bar (navigation), panel (inspector, list), sheet (temporary). */
export const Material = (kind: 'bar' | 'panel' | 'sheet' | 'chip', inner: string, a: Record<string, string | number | boolean | undefined> = {}, tag = 'div') =>
  `<${tag} ${attr({ ...a, class: `material material-${kind}${a.class ? ` ${a.class}` : ''}` })}>${inner}</${tag}>`

export const Toolbar = (label: string, inner: string, cls = '') => `<div class="toolbar ${cls}" role="toolbar" aria-label="${esc(label)}">${inner}</div>`

/** A real button with an icon and an accessible name; the label also shows as tooltip. */
export const IconButton = (o: { icon: IconName; label: string; act: string; key: string; disabled?: boolean; pressed?: boolean; data?: Record<string, string>; cls?: string; shortcut?: string }) =>
  `<button type="button" ${attr({ class: `icon-btn ${o.cls ?? ''}`, 'data-act': o.act, 'data-key': o.key, 'aria-label': o.label, title: o.shortcut ? `${o.label} (${o.shortcut})` : o.label, disabled: o.disabled, 'aria-pressed': o.pressed === undefined ? undefined : String(o.pressed), 'aria-keyshortcuts': o.shortcut, ...Object.fromEntries(Object.entries(o.data ?? {}).map(([k, v]) => [`data-${k}`, v])) })}>${I[o.icon]}</button>`

export const Button = (o: { label: string; act: string; key: string; kind?: 'primary' | 'secondary' | 'plain' | 'danger'; icon?: IconName; disabled?: boolean; data?: Record<string, string>; shortcut?: string; describedby?: string; trailing?: IconName }) =>
  `<button type="button" ${attr({ class: `btn btn-${o.kind ?? 'secondary'}`, 'data-act': o.act, 'data-key': o.key, disabled: o.disabled, 'aria-keyshortcuts': o.shortcut, title: o.shortcut ? `Taste ${o.shortcut}` : undefined, 'aria-describedby': o.describedby, ...Object.fromEntries(Object.entries(o.data ?? {}).map(([k, v]) => [`data-${k}`, v])) })}>${o.icon ? I[o.icon] : ''}<span>${esc(o.label)}</span>${o.trailing ? I[o.trailing] : ''}</button>`

/** A set of mutually exclusive options as toggle buttons (aria-pressed): works with every screen reader. */
export const SegmentedControl = <T extends string>(o: { label: string; act: string; keyPrefix: string; value: T; options: ReadonlyArray<{ id: T; label: string; icon?: IconName; count?: number }>; cls?: string; iconOnly?: boolean }) =>
  `<div class="seg ${o.cls ?? ''}" role="group" aria-label="${esc(o.label)}">${o.options.map(x => `<button type="button" data-act="${o.act}" data-v="${esc(x.id)}" data-key="${o.keyPrefix}-${esc(x.id)}" aria-pressed="${x.id === o.value}" ${o.iconOnly ? `aria-label="${esc(x.label)}" title="${esc(x.label)}"` : ''}>${x.icon ? I[x.icon] : ''}${o.iconOnly ? '' : `<span>${esc(x.label)}</span>`}${x.count !== undefined ? `<span class="seg-count">${x.count}</span>` : ''}</button>`).join('')}</div>`

export type Tone = 'open' | 'ok' | 'no' | 'manual' | 'info' | 'warn' | 'bad' | 'deferred'
const TONE_ICON: Record<Tone, IconName> = { open: 'circle', ok: 'checkCircle', no: 'minusCircle', manual: 'hand', info: 'info', warn: 'alert', bad: 'alert', deferred: 'clock' }
/** Status by shape, colour and words together: never colour alone. */
export const StatusIndicator = (tone: Tone, text: string, cls = '') => `<span class="status tone-${tone} ${cls}">${I[TONE_ICON[tone]]}<span>${esc(text)}</span></span>`

/** One finding in the list. The title is document-derived and escaped here. */
export const FindingRow = (o: { id: string; title: string; status: string; tone: Tone; page?: number; current: boolean }) =>
  `<li><button type="button" class="finding ${o.current ? 'is-current' : ''}" data-act="select" data-id="${esc(o.id)}" data-key="f-${esc(o.id)}" ${o.current ? 'aria-current="true"' : ''}>
    <span class="f-title">${esc(o.title)}</span>
    <span class="f-meta">${StatusIndicator(o.tone, o.status)}${o.page !== undefined ? `<span class="f-page">S. ${o.page + 1}</span>` : ''}</span>
  </button></li>`

/** Before and after, as two labelled columns. On narrow widths they stack, keeping the order Bisher → Vorschlag. */
export const Comparison = (o: { before: string; after: string; afterLabel?: string; cls?: string }) =>
  `<div class="cmp-pair ${o.cls ?? ''}"><section class="cmp-side cmp-before"><h4>Bisher</h4>${o.before}</section><span class="cmp-arrow" aria-hidden="true">${I.arrowR}</span><section class="cmp-side cmp-after"><h4>${esc(o.afterLabel ?? 'Vorschlag')}</h4>${o.after}</section></div>`

/** A bottom sheet on narrow screens. Non-modal content behind it is made inert by the caller. */
export const Sheet = (o: { id: string; title: string; inner: string; closeKey: string }) =>
  `<div class="sheet-scrim" data-act="sheet-close" aria-hidden="true"></div>${Material('sheet', `<div class="sheet-grip" aria-hidden="true"></div><header class="sheet-head"><h2 id="${o.id}-h">${esc(o.title)}</h2>${IconButton({ icon: 'x', label: 'Schliessen', act: 'sheet-close', key: o.closeKey })}</header><div class="sheet-body">${o.inner}</div>`, { id: o.id, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': `${o.id}-h`, class: 'sheet' })}`

export const Notification = (o: { tone: 'bad' | 'info' | 'ok'; text: string; key?: string }) =>
  `<p class="notice tone-${o.tone}" role="${o.tone === 'bad' ? 'alert' : 'status'}" ${o.key ? `data-key="${o.key}" tabindex="-1"` : ''}>${I[o.tone === 'bad' ? 'alert' : o.tone === 'ok' ? 'checkCircle' : 'info']}<span>${esc(o.text)}</span></p>`
