// UA1:7.9-2: a Note ID must be unique among all structure element IDs (Table 323).
// Compare original bytes across the reachable structure tree, not the IDTree index.
// Abstains when otherwise comparable ID bytes cannot be recovered.
export default function (pdf, flag, abstain) {
  const els=pdf.elements();
  if (!els.some(e=>e.role==='/Note' && e.n['/ID']!=null)) return;
  const all=new Map();
  for (const e of els) {
    let b;
    try {b=pdf.byteID(e);} catch (err) {abstain(err.message); continue;}
    if (b===null) continue;
    if (!all.has(b)) all.set(b,[]);
    all.get(b).push(e);
  }
  for (const v of all.values()) if (v.length>1)
    for (const e of v) if (e.role==='/Note')
      flag(e.raw,pdf.pageOf(e.pRef),'Note /ID duplicates another structure element ID');
}
