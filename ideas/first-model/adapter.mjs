// Gives the three rules their input (text lines + structure tree) from any PDF the shared reader opens.
import { inspectPdfBuffer } from '../experiments/shared/pdf-inspect.mjs'

export function project(buf) {
  const doc = inspectPdfBuffer(buf), lines = [], indices = new Map(), objects = []
  for (const [key, b] of doc.mcidMap) {
    indices.set(key, b.lines.map(l => lines.push({ text: l.text, x: l.x, y: l.y, size: l.size }) - 1))
  }
  const walk = n => {
    const list = n.attrs.find(a => a['/O'] === '/List')
    return {
      slot: objects.push(n.objId) - 1, role: n.role, numbering: list?.['/ListNumbering']?.slice(1) ?? null,
      direct: n.mcids.flatMap(k => indices.get(k) ?? []), children: n.children.map(walk),
    }
  }
  return { input: { lines, roots: doc.nodes.filter(n => !n.parent).map(walk) }, objects }
}
