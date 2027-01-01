// Kurzfassung einer Seite für das Modell. Das volle Paket bleibt auf dem Rechner und dient zum Prüfen der Zitate.
const skip=new Set(['/Dest','/P','/Parent','/AP','/MK','/Border','/F','/StructParent','/Rect','/Type','/A','/AA','/DA','/DR','/BS','/C','/BBox','/Popup','/QuadPoints','/Kids','/NM','/M']);
const name=s=>String(s).replace(/^\//,'');
function small(v,depth=0) {
  if(v===null||v===undefined||v==='') return undefined;
  if(Array.isArray(v)) {const a=v.map(x=>small(x,depth+1)).filter(x=>x!==undefined);return a.length?a.slice(0,20):undefined;}
  if(typeof v==='object') {
    if(depth>3) return '…';
    const e=Object.entries(v).filter(([k,x])=>!skip.has(k)||(k==='/Type'&&['/Pagination','/Layout','/Page','/Background'].includes(x))).map(([k,x])=>[name(k),small(x,depth+1)]).filter(([,x])=>x!==undefined);
    return e.length?Object.fromEntries(e):undefined;
  }
  return typeof v==='string'&&v.length>600?v.slice(0,600)+'…':v;
}
const counts=list=>{const c={};for(const x of list??[]) c[x]=(c[x]??0)+1;
  return Object.entries(c).map(([k,n])=>`${n}× ${k==='path'?'Zeichnung':k}`).join(', ');};
const at=n=>n.anchor?` [${n.anchor}]`:'';
function attributes(n) {
  const {resolved,...rest}=n.attributes??{};
  const own={...small(rest)},merged=Object.assign({},...(resolved??[]).map(x=>small(x)??{}));
  if(merged.O==='/Layout'&&Object.keys(merged).length===1) delete merged.O;
  const all={...own,...merged};
  return Object.keys(all).length?' '+JSON.stringify(all):'';
}
export function outline(p) {
  const out=[`Paket: ${p.packetId}`,`Seite ${p.page}`,`Titel der Datei [${p.titleAnchor??'kein Anker'}]: ${JSON.stringify(p.title??null)}`,`Sprache: ${p.language??'nicht angegeben'}`];
  if(p.roleMap&&Object.keys(p.roleMap).length) out.push('Rollenzuordnung: '+JSON.stringify(p.roleMap));
  const near=h=>(h??[]).map(x=>`${name(x.role)} ${JSON.stringify(x.text)}`).join('; ')||'keine';
  out.push(`Überschriften auf der Seite davor: ${near(p.neighbouringHeadings?.previous)}`,`Überschriften auf der Seite danach: ${near(p.neighbouringHeadings?.next)}`,'','Lesestruktur, in Vorlesereihenfolge:');
  const walk=(n,level,lang)=>{
    const pad='  '.repeat(level),l=n.language&&n.language!==lang?` (Sprache ${n.language})`:'';
    if(n.kind==='tag') {
      const from=n.originalRole&&n.originalRole!==n.role?` (in der Datei: ${name(n.originalRole)})`:'';
      out.push(`${pad}${name(n.role)}${from}${at(n)}${l}${attributes(n)}`);
    } else if(n.kind==='object') out.push(`${pad}Interaktiv${at(n)}${attributes(n)}`);
    else {
      const o=counts(n.objects),replace=n.actualText?` Ersatztext ${JSON.stringify(n.actualText)}`:'';
      out.push(`${pad}${n.text?JSON.stringify(n.text):'ohne Text'}${at(n)}${l}${replace}${o?` + ${o}`:''}`);
    }
    for(const x of n.items??[]) walk(x,level+1,n.language??lang);
  };
  for(const n of p.tree??[]) walk(n,0,p.language);
  const loose=(title,list)=>{
    if(!list?.length) return;
    out.push('',title);
    const seen=new Map();
    for(const n of list) {
      const line=`- ${n.text?JSON.stringify(n.text):'ohne Text'}${n.text?at(n):''}${attributes(n)}${n.objects?.length?` + ${counts(n.objects)}`:''}`;
      seen.set(line,(seen.get(line)??0)+1);
    }
    for(const [line,n] of seen) out.push(line+(n>1?` (${n}×)`:''));
  };
  loose('Als Dekoration markiert, wird NICHT vorgelesen:',p.artifacts);
  loose('Weder Inhalt noch Dekoration:',p.unmarked);
  loose('Links, Felder und Anmerkungen auf der Seite:',p.annotations);
  out.push('','Fragen:',...Object.entries(p.questions??{}).map(([k,v])=>`${k}: ${v}`));
  return out.join('\n')+'\n';
}
