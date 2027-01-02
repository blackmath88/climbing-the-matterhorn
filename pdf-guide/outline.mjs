// Kurzfassung einer Seite für das Modell. Das volle Paket bleibt auf dem Rechner und dient zum Prüfen der Zitate.
const skip=new Set(['/Dest','/P','/Parent','/AP','/MK','/Border','/F','/StructParent','/Rect','/Type','/A','/AA','/DA','/DR','/BS','/C','/BBox','/Popup','/QuadPoints','/Kids','/NM','/M']);
const safe=s=>String(s).replace(/[\x00-\x1f\x7f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/g,
  c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
const name=s=>safe(s).replace(/^\//,'');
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
  return Object.entries(c).map(([k,n])=>`${n}× ${({path:'Zeichnung',image:'Bild',shading:'Verlauf'})[k]??safe(k)}`).join(', ');};
const at=n=>n.anchor?` [${n.anchor}]`:'';
const q=x=>JSON.stringify(typeof x==='string'?x.replace(/[\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/g,
  c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0')):x);
const where=b=>b?.length===4?' ⟨'+b.map(v=>Math.round(v*100)).join('/')+' %⟩':'';
const named=(s,x)=>x?' · '+s+' '+q(x):'';
const list=(out,heading,items,line,limit=12)=>{
  if(!items?.length) return;
  out.push('',heading);
  for(const x of items.slice(0,limit)) out.push(line(x));
  if(items.length>limit) out.push(`… ${items.length-limit} weitere im vollständigen Paket.`);
};
function evidence(out,e,p) {
  if(!e) return;
  const geometry=['scripts','media','ocr','annotations','linkBackgrounds','threads']
    .some(k=>e[k]?.some(x=>x.box||x.beads?.some(b=>b.box)));
  if(geometry) out.push('','Positionen in ⟨links/oben/rechts/unten⟩, ab dem jeweiligen Seitenrand in Prozent.');
  list(out,'Skripte an dieser Stelle (nur Zitate, nie ausgeführt):',e.scripts,s=>
    `- JavaScript${at(s)}${where(s.box)} · Auslöser ${q(s.trigger)} · Code ${s.code==null?'nicht lesbar':q(s.code)}`);
  list(out,'Medien (nicht abgespielt):',e.media,m=>{
    const assets=m.assets.map(a=>{
      const g=a.info;
      return (a.mime?q(a.mime):'Medientyp unbekannt')+named('eingebetteter Name',a.label)+
        (a.size==null?' · Bytezahl nicht lesbar':` · ${a.size} Byte${a.encoded?' (kodiert)':''}`)+
        (a.raster?` · ${q(a.raster)} px`:'')+named('Clip-Alternativtext (kein Nachweis eines Transkripts)',a.alt)+
        (g?` · GIF ${g.width}×${g.height} px, ${g.count} Frames${g.complete?'':' (unvollständig)'}, ${g.loop===0?'Endlosschleife':g.loop==null?'Wiederholung unbekannt':g.loop+' Wiederholungen'}; Dauer je Frame: ${g.frames.map(f=>f.delay==null?'?':f.delay+' ms').join(', ')}; erste Pixel: ${g.frames.map(f=>f.first??'?').join(', ')} (Stichprobe, kein Flackernachweis)`:'')+
        (a.motion?` · eingebaute Bewegung (nicht abgespielt): ${a.motion.map(q).join(' | ')}`:'');
    });
    return `- Medium ${m.subtype}${at(m)}${where(m.box)}${m.size?` · Rahmen ${m.size.join('×')} pt`:''}${named('Beschriftung',m.label)}${named('Tag-Alternativtext',m.alt)}`+
      (!m.alt&&!m.assets.some(a=>a.alt)?' · kein Medien-Alternativtext benannt':'')+
      (assets.length?' · '+assets.slice(0,3).join(' / '):' · Medium nicht auslesbar');
  },8);
  if(e.media?.some(m=>!m.assets.length||m.assets.some(a=>!a.mime?.startsWith('image/')))) {
    if(e.alternatives?.length) list(out,'Benannte Transkript-Hinweise (Zuordnung und Inhalt nicht geprüft):',e.alternatives,x=>`- Seite ${x.page}: ${q(x.text)}`,4);
    else out.push('Kein benannter Transkript-Hinweis gefunden; andere Textalternativen sind dadurch nicht ausgeschlossen.');
  }
  if(e.ocr?.length) {
    list(out,`Unsichtbarer Text (mögliche OCR), ${e.scanImages?.length??0} Bildfläche(n); Bild und Text vergleichen:`,
      e.ocr,x=>`- Unsichtbarer Text${at(x)}${where(x.box)} · ${x.status}${x.image?' · über einem Bild'+where(x.image):''}: ${q(x.text)}`,20);
  } else if(e.scanImages?.length) out.push('',`Bildflächen: ${e.scanImages.length}; keine unsichtbaren Textstellen erfasst.`);
  const rowPriority=t=>t.headers.some(h=>h.local!==1||h.count!==1)?0:t.spans?.length?1:t.headers.length?2:t.role==='TH'?3:4;
  list(out,'Tabellenköpfe (ID, Geltungsbereich und Verweise):',e.table?.slice().sort((a,b)=>rowPriority(a)-rowPriority(b)),t=>
    `- Tabellenzelle ${t.role}${at(t)}: ${q(t.text)}${named('ID',t.id)}${t.scopes.length?' · Scope '+q(t.scopes):''}`+
      (t.spans?.length?' · '+t.spans.map(s=>s.key+' '+s.value).join(', '):'')+
      (t.headers.length?' · Headers '+t.headers.map(h=>q(h.id)+
        (h.local===1&&h.count===1?' → '+q(h.text):` → ${h.count} TH im Dokument, ${h.local} in derselben Tabelle`)).join('; '):
        t.role==='TD'?' · kein expliziter Headers-Verweis':''));
  list(out,'Artikelketten (gespeicherte Reihenfolge; Position vom linken/oberen Seitenrand):',e.threads,t=>{
    const idx=t.beads.findIndex(b=>b.page===p.page);
    const lo=t.count<=10?0:Math.max(0,idx-4);
    return `- Artikelkette${at(t)}${named('Titel',t.title)} · ${t.count} Abschnitte: `+
      (lo?'… → ':'')+t.beads.slice(lo,lo+10).map(b=>`#${b.i} Seite ${b.page??'?'}${where(b.box)}${named('Text',b.text)}`).join(' → ')+
      (t.count>lo+10?' → …':'');
  },6);
  list(out,'Anmerkungen und sichtbare Gestaltung:',e.annotations?.filter(a=>!a.describedWithMedia),a=>
    `- Anmerkung ${a.subtype}${at(a)}${where(a.box)} · ${a.role?'Tag '+a.role:'ohne zugeordneten Tag'} · ${a.appearance}${named('Inhalt',a.label)}${named('Alternativtext',a.alt)}`);
  const map=e.linkBackgrounds?.some(l=>l.isMap);
  list(out,'Links und Grafiken im Linkbereich (Grafikbedeutung nur mit Seitenbild prüfen):',
    e.linkBackgrounds?.filter(l=>map||l.appearance||Object.keys(l.graphics).length),l=>
    `- ${l.subtype??'Link'}${l.isMap?' IsMap=true':''}${at(l)}${where(l.box)}${l.action?' · '+l.action:''}${named('sichtbarer Text',l.label)}${named('Link-Alternativtext',l.alt)}${named('Anmerkungstext',l.contents)}`+
    (Object.keys(l.graphics).length?' · Grafik '+Object.entries(l.graphics).map(([k,v])=>v+'× '+k).join(', '):'')+
    (l.appearance?' · eigenes Anmerkungsaussehen':'')+named('Grafik-Alternativtext',l.figures.join(' | ')));
  if(e.unreadable||e.unknownRuns)
    out.push('',`Textlücken: ${e.unreadable} nicht lesbare Zeichen${e.unknownRuns?` und ${e.unknownRuns} unlesbare Textabschnitte ohne sichere Zeichenzahl`:''}; Markierung [nicht lesbar]. Ursache und Matterhorn-Bedingung nicht bestimmt.`);
  if(p.unreadableTitle) out.push(`Dateititel: ${p.unreadableTitle} nicht lesbare Zeichen (getrennt vom Seiteninhalt gezählt).`);
}
function attributes(n) {
  const {resolved,...rest}=n.attributes??{};
  const own={...small(rest)},merged=Object.assign({},...(resolved??[]).map(x=>small(x)??{}));
  if(merged.O==='/Layout'&&Object.keys(merged).length===1) delete merged.O;
  const all={...own,...merged};
  return Object.keys(all).length?' '+JSON.stringify(all):'';
}
export function outline(p) {
  const out=[`Paket: ${p.packetId}`,`Seite ${p.page}`,`Titel der Datei [${p.titleAnchor??'kein Anker'}]: ${q(p.title??null)}`,`Sprache: ${safe(p.language??'nicht angegeben')}`];
  if(p.roleMap&&Object.keys(p.roleMap).length) out.push('Rollenzuordnung: '+safe(JSON.stringify(p.roleMap)));
  const near=h=>(h??[]).map(x=>`${name(x.role)} ${q(x.text)}`).join('; ')||'keine';
  out.push(`Überschriften auf der Seite davor: ${near(p.neighbouringHeadings?.previous)}`,`Überschriften auf der Seite danach: ${near(p.neighbouringHeadings?.next)}`,'','Lesestruktur, in Vorlesereihenfolge:');
  const walk=(n,level,lang)=>{
    const pad='  '.repeat(level),l=n.language&&n.language!==lang?` (Sprache ${safe(n.language)})`:'';
    if(n.kind==='tag') {
      const from=n.originalRole&&n.originalRole!==n.role?` (in der Datei: ${name(n.originalRole)})`:'';
      out.push(`${pad}${name(n.role)}${from}${at(n)}${l}${attributes(n)}`);
    } else if(n.kind==='object') out.push(`${pad}Interaktiv${at(n)}${attributes(n)}`);
    else {
      const o=counts(n.objects),replace=n.actualText?` Ersatztext ${q(n.actualText)}`:'';
      out.push(`${pad}${n.text?q(n.text):'ohne Text'}${at(n)}${l}${replace}${o?` + ${o}`:''}`);
    }
    for(const x of n.items??[]) walk(x,level+1,n.language??lang);
  };
  for(const n of p.tree??[]) walk(n,0,p.language);
  const loose=(title,list)=>{
    if(!list?.length) return;
    out.push('',title);
    const seen=new Map();
    for(const n of list) {
      const line=`- ${n.text?q(n.text):'ohne Text'}${n.text?at(n):''}${attributes(n)}${n.actualText?` · Ersatztext ${q(n.actualText)}`:''}${n.objects?.length?` + ${counts(n.objects)}`:''}`;
      seen.set(line,(seen.get(line)??0)+1);
    }
    for(const [line,n] of seen) out.push(line+(n>1?` (${n}×)`:''));
  };
  loose('Als Dekoration markiert, wird NICHT vorgelesen:',p.artifacts);
  loose('Weder Inhalt noch Dekoration:',p.unmarked);
  loose('Markierter Inhalt ohne Lesestruktur:',p.detached);
  loose('Lesewörter über weiche Trennstriche:',p.continued);
  loose('Links, Felder und Anmerkungen auf der Seite:',p.annotations);
  loose('Sichtbarer Text in Anmerkungsbildern:',p.appearanceText);
  evidence(out,p.evidence,p);
  out.push('','Fragen:',...Object.entries(p.questions??{}).map(([k,v])=>`${k}: ${v}`));
  return out.join('\n')+'\n';
}
