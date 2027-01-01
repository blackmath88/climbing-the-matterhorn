// UA1:7.2-1; ISO 32000-1 §14.8.4.4.4/Table 339 defines the optional WP WT WP group.
// Check the explicit group when typed components exist, and reject orphan WT/WP.
// Visual line breaking and positioning are not decided here.
export default function (pdf, flag) {
  const component = r=>r==='/WP'||r==='/WT';
  for (const e of pdf.elements()) {
    if (component(e.role) && e.parent?.role !== '/Warichu')
      flag(e.raw,pdf.pageOf(e.pRef),e.role + ' is not an immediate child of Warichu');
    if (e.role === '/Warichu' && e.children.some(c=>component(c.role)) &&
        (e.kids.length !== 3 || e.children.map(c=>c.role).join(' ') !== '/WP /WT /WP'))
      flag(e.raw,pdf.pageOf(e.pRef),'An explicit Warichu group requires WP WT WP in that order');
  }
}
