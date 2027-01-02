import {standard} from '../pdf-last-rules/lib/pdf.mjs';
import {dict, list, ref, fail} from './pdf.mjs';
import {titleSlot, looksLikePlaceholder, setTitle} from './title.mjs';
import {roleFor, skipNodes, validateHeadings, writeCell, writeDecoration, writeList, writeNoteIds, writeOrder} from './finding-repairs.mjs';
import {writeLanguage} from './language.mjs';
import {readJSON} from '../pdf-guide/upstream/reader.mjs';
import {writeEntry} from './easy-entries.mjs';
import {noteChoices, writeTag} from './easy-tags.mjs';
import {writeFont} from './easy-font.mjs';
import {writeLocal} from './easy-refusals.mjs';
import {writeReference} from './note-references.mjs';
import {writeLink} from './note-links.mjs';
import {writePosition} from './note-form-position.mjs';
import {writeNesting} from './note-nesting.mjs';
import {writeExtendedEntry} from './note-entries.mjs';
import {writeWideLink} from './wide-annotations.mjs';
import {writeWideOrder} from './wide-order.mjs';
import {writeWideRole} from './wide-roles.mjs';
import {writeWideFigurePair} from './wide-nesting.mjs';
import {writeWideActual, writeWideNoteId, writeWidePrint} from './wide-entries.mjs';

const name = x => typeof x === 'string' && x.startsWith('/');
const plain = x => typeof x === 'string' ? x.slice(0,200).replace(/[\p{Cc}\p{Cf}]/gu,' ') : '';
const roleWords = {'/P':'Absatz','/Span':'Textteil','/Art':'Artikel','/Sect':'Abschnitt',
  '/Document':'Dokument','/L':'Liste','/Table':'Tabelle','/Figure':'Abbildung','/Formula':'Formel'};
const words = x => roleWords[x] ?? (/^\/H[1-6]$/.test(x) ? 'Überschrift der Ebene '+x[2] : 'Kennzeichnung '+plain(x?.slice(1)));
const countNames = {'/Decimal':'Ziffern','/LowerAlpha':'Kleinbuchstaben','/UpperAlpha':'Grossbuchstaben',
  '/LowerRoman':'kleine römische Zahlen','/UpperRoman':'grosse römische Zahlen',
  '/None':'keine Nummerierung','/Disc':'runde Aufzählungspunkte','/Circle':'hohle Aufzählungspunkte','/Square':'eckige Aufzählungspunkte'};
const ordered = new Set(['/Decimal','/LowerAlpha','/UpperAlpha','/LowerRoman','/UpperRoman']);
const roleInput = new Map([
  ['absatz','/P'],['zitat','/BlockQuote'],['textteil','/Span'],['abschnitt','/Sect'],
  ...[1,2,3,4,5,6].map(i=>['überschrift '+i,'/H'+i])
]);
const roman = n => {
  const steps = [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],
    [40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];
  let s=''; for (const [k,v] of steps) while(n>=k){ n-=k; s+=v; } return s;
};
export const textOf = n => n.items.flatMap(x=>x.items ? [textOf(x)] :
  (x.events??[]).filter(e=>e.kind==='text'&&!e.clipped).map(e=>e.text??'')).join(' ').trim();
function sequence(n) {
  if (n.items.length !== n.children.length || n.children.length<2 || n.children.length>400) return;
  const labels=n.children.map(li=>{
    if(li.role!=='/LI'||li.items.length!==2||li.children.length!==2 ||
        li.children[0].role!=='/Lbl'||li.children[1].role!=='/LBody')return '';
    const tag=li.children[0];
    if(tag.children.length||tag.items.length!==1||!tag.marks.length)return '';
    const events=tag.marks.flatMap(m=>m.events);
    if(!events.length||events.some(e=>e.kind!=='text'||!e.text||e.clipped))return '';
    return textOf(tag);
  });
  const m = labels[0].match(/^(\(?)([1-9]\d{0,6}|[a-zA-Z]+)([.)])$/);
  if(!m || (m[1] && m[3]!==')'))return;
  const hits=[];
  const test = (format,start,fn) => {
    if (start>0 && labels.every((s,i)=>s===m[1]+fn(start+i)+m[3])) hits.push(format);
  };
  if(/^\d+$/.test(m[2])) test('/Decimal',Number(m[2]),String);
  for (const upper of [true,false]) {
    const base=upper?65:97;
    if (m[2].length===1) test(upper?'/UpperAlpha':'/LowerAlpha',m[2].charCodeAt(0)-base+1,
      i=>i<=26?String.fromCharCode(base+i-1):'');
    const get=i=>i>3999?'':upper?roman(i):roman(i).toLowerCase();
    if (/^[IVXLCDM]+$/i.test(m[2])) {
      for (let i=1;i<=3999;i++) if (get(i)===m[2]) {test(upper?'/UpperRoman':'/LowerRoman',i,get);break;}
    }
  }
  if (hits.length===1)return {format:hits[0],labels};
}

export function detect(d, report=[]) {
  const {c}=d, out=[];
  const rootRef=c.catalog['/StructTreeRoot'];
  const map=c.get(c.root?.['/RoleMap']);
  const nodes=c.nodes;
  const base=(condition,object,anchor,page,title,before,after,change,edit,ask=null)=>out.push({
    condition,object,anchor,page,title,before,after,change,edit,ask,
    kind:edit?(ask?'word':'clear'):'outside',
    certainty:edit?(ask?'Stelle sicher, Inhalt nur durch Ihre Eingabe':'Klar aus der Datei ableitbar'):'Nicht sicher genug für eine Reparatur'
  });
  const editable=ref(rootRef)&&!c.root?.['/Namespaces']&&!c.catalog['/Extensions'] &&
    /^1\.[0-7]$/.test(d.rawJSON.qpdf[0].pdfversion) &&
    (!c.catalog['/Version']||/^\/1\.[0-7]$/.test(c.catalog['/Version']));
  if(editable && dict(map)) {
    const mapRef=c.root['/RoleMap'], obj=ref(mapRef)?mapRef:rootRef;
    for (const source of Object.keys(map).sort()) {
      const target=c.get(map[source]);
      if(standard.has(source)&&name(target))base('02-004',obj,'standard:'+source,null,'Eine feste Kennzeichnung zurücksetzen',
        words(source)+' wird als '+words(target)+' umgedeutet.',
        words(source)+' behält seine übliche Bedeutung.',
        'Nur diese Umdeutung aus der Zuordnungsliste entfernen.',{op:'map',remove:[source]});
    }
    const cycles=new Map();
    function trace(role) {
      const path=[];
      while(name(role)&&Object.hasOwn(map,role)) {
        const i=path.indexOf(role);
        if(i!==-1) return path.slice(i).sort().join(' ');
        path.push(role); role=c.get(map[role]);
      }
      return null;
    }
    for (const key of Object.keys(map).sort()) {
      const id=trace(key);
      if(id) {if(!cycles.has(id))cycles.set(id,[]);cycles.get(id).push(key);}
    }
    for (const [cycle, affected] of cycles) {
      // Include detached tagged elements and namespace dictionaries in the bound, not just visible nodes.
      const used=nodes.filter(n=>affected.includes(n.rawRole));
      const dormant=Object.values(d.raw).some(e=>e.value?.['/Type']==='/StructElem' &&
        affected.includes(c.get(e.value?.['/S'])) && !nodes.some(n=>n.dict===e.value));
      const standardEdge=cycle.split(' ').some(k=>standard.has(k));
      const start=used[0]?.rawRole;
      const cut=cycle.split(' ').find(k=>c.get(map[k])===start);
      let edit=null, ask=null;
      if(!dormant&&!standardEdge&&!c.issues.length) {
        if(!used.length)edit={op:'map',remove:affected};
        else if(cut&&used.every(n=>n.rawRole===start)&&!used.some(n=>n.dict['/NS'])) {
          edit={op:'map',remove:[],set:cut};
          ask='Welche Funktion haben die betroffenen Stellen? Schreiben Sie «Absatz», «Zitat», «Textteil», «Abschnitt» oder «Überschrift 1» bis «Überschrift 6».';
        }
      }
      const example=plain(used[0]?textOf(used[0]):'');
      base('02-003',obj,'cycle:'+cycle,used[0]?.page??null,'Einen Kreis in den Kennzeichnungen auflösen',
        'Die Kennzeichnungen verweisen im Kreis: '+cycle.split(' ').map(words).join(', ')+'.'+(example?' Beispiel: '+example:''),
        ask?'Die Stellen werden mit der von Ihnen gewählten Funktion vorgelesen.':
          edit?'Die unbenutzten Zuordnungen entfallen. Die Lesereihenfolge bleibt gleich.':'Der Kreis muss bei einer passenden festen Kennzeichnung enden.',
        ask?'Den Kreis beenden. Alle Stellen mit dieser Kennzeichnung erhalten Ihre gewählte Funktion.':
          edit?'Unbenutzte Zuordnungen entfernen: '+affected.map(words).join(', ')+'.':'Im Ausgangsprogramm die Kennzeichnungen prüfen und die PDF neu exportieren.',edit,ask);
    }
  }
  if(editable && !c.issues.length) for (const [i,n] of nodes.entries()) {
    if(n.role!=='/L'||!n.ref||n.dict['/NS'])continue;
    const seq=sequence(n);
    if(!seq) continue;
    const all=c.attributes(n).filter(a=>c.get(a['/O'])==='/List'&&Object.hasOwn(a,'/ListNumbering'));
    if(all.length>1)continue;
    const old=c.get(all[0]?.['/ListNumbering']);
    if(ordered.has(old)||old===null||old!==undefined&&!Object.hasOwn(countNames,old))continue;
    const condition=old===undefined?'16-001':'16-002';
    const shown=seq.labels.slice(0,4).join(' → ')+(seq.labels.length>4?' → …':'');
    const direct=c.get(n.dict['/A']);
    const original=list(direct);
    const oldIndex=all.length?original.findIndex(a=>c.get(a)===all[0]):-1;
    let dropClass=false;
    let updated;
    if(oldIndex>=0) {
      updated=original.map((a,j)=>j===oldIndex?{...c.get(a),'/ListNumbering':seq.format}:a);
    } else {
      if(n.dict['/R']!==undefined || original.some(a=>Number.isInteger(a)))continue;
      if(all.length) {
        const [klass,...more]=list(c.get(n.dict['/C']));
        const attrs=c.get(c.get(c.root['/ClassMap'])?.[klass]);
        if(more.length||!name(klass)||attrs!==all[0]) continue;
        dropClass=true;
      }
      // Eine vorhandene Listenangabe ohne Nummerierung wird ergänzt, nicht verdoppelt.
      const open=all.length?[]:original.flatMap((a,j)=>c.get(c.get(a)?.['/O'])==='/List'?[j]:[]);
      if(open.length>1)continue;
      updated=open.length?original.map((a,j)=>j===open[0]?{...c.get(a),'/ListNumbering':seq.format}:a):
        [...original,{...(all[0]??{'/O':'/List'}),'/ListNumbering':seq.format}];
    }
    base(condition,n.ref,'node:'+i,n.page,'Die sichtbare Listennummerierung hinterlegen',
      'Liste: '+shown+'. '+(old?('Hinterlegt: '+countNames[old]+'.'):'Keine Nummerierung hinterlegt.'),
      'Nummerierte Liste ('+countNames[seq.format]+'): '+shown+'.',
      'Nur die Angabe zur Nummerierung ergänzen oder korrigieren.',
      {op:'field',object:n.ref,key:'/A',dropClass,value:Array.isArray(direct)||updated.length!==1?updated:updated[0]});
    if(old==='/Disc')out.at(-1).aliases=['01-006'];
  }
  if(editable && !c.issues.length) {
    for (const [i,n] of nodes.entries()) {
      if(n.role!=='/Table'||!n.ref||!n.page||n.items.length!==n.children.length||
         n.children.length<3||n.children.length>100)continue;
      const [top,...body]=n.children, width=top.children.length;
      if(width<2||width>30||n.children.some(r=>r.role!=='/TR'||r.items.length!==width||r.children.length!==width))continue;
      const cells=n.children.flatMap(r=>r.children);
      if(cells.some(cell=>!cell.ref||cell.page!==n.page||cell.dict['/C']!==undefined||cell.dict['/NS']||
        cell.children.length||!textOf(cell)||c.attributes(cell).some(a=>
          ['/RowSpan','/ColSpan','/Headers'].some(k=>a[k]!==undefined&&c.get(a[k])!==1))))continue;
      const headers=top.children;
      if(!body.every(r=>r.children.every(cell=>cell.role==='/TD'))||
          !headers.every(h=>h.role==='/TH'&&dict(c.get(h.dict['/A']))&&
            c.get(c.get(h.dict['/A'])['/O'])==='/Table'&&c.get(c.get(h.dict['/A'])['/Scope'])==='/Row'))continue;
      const shown=headers.slice(0,4).map(h=>plain(textOf(h))).join(' | ')+(width>4?' | …':'');
      base('01-006',n.ref,'grid:'+i,n.page,'Die Köpfe einer einfachen Tabelle den Spalten zuordnen',
        'Oberste Zeile: '+shown+'. Die Köpfe gelten jetzt fälschlich für die eigene Zeile.',
        'Beim Lesen nach unten nennt das Vorleseprogramm den Kopf der jeweiligen Spalte.',
        'Die oberste Zeile enthält nur Köpfe, darunter stehen nur Daten. Alle '+width+' Köpfe als Spaltenköpfe kennzeichnen.',
        {op:'table',cells:headers.map(h=>h.ref)});
    }
    for (const [i,n] of nodes.entries()) {
      if(n.role!=='/Formula'||!n.ref||n.dict['/NS']||n.children.length||
         n.items.length!==1||n.marks.length!==1||!plain(textOf(n)))continue;
      const old=c.get(n.dict['/Alt']);
      if(typeof old==='string'&&/^[ub]:/.test(old))continue;
      const previous=n.dict['/ActualText']!==undefined;
      base('17-002',n.ref,'node:'+i,n.page,'Eine Formel in Worten erklären',
        'Formel ohne Beschreibung: '+plain(textOf(n)),
        'Formel: Dann folgt die von Ihnen geschriebene Beschreibung.',
        previous?'Ihre Beschreibung ersetzt den bisherigen Ersatztext der Formel. Die Zeichen auf der Seite bleiben gleich.':
          'Ihre Beschreibung nur in der Lesestruktur hinterlegen.',
        {op:'formula',object:n.ref},'Wie soll die Formel vorgelesen werden? Geben Sie die ganze Formel in Worten ein.');
    }
    const slot=titleSlot(d);
    const noted=report.some(f=>f.condition==='06-004'&&(!f.place?.object||f.place.object===slot?.id));
    if(slot&&(noted||looksLikePlaceholder(slot.title))) {
      const h=nodes.find(n=>n.role==='/H1'||n.role==='/H');
      base('06-004',slot.id,'title',null,'Einen eindeutigen Dokumenttitel hinterlegen',
        'Hinterlegter Titel: '+plain(slot.title||'kein Titel')+'.'+(h?' Erste Überschrift: '+plain(textOf(h)):''),
        'Beim Öffnen kann das Vorleseprogramm Ihren neuen Dokumenttitel ansagen.',
        'Nur den gespeicherten Titel ändern. Die Überschrift auf der Seite bleibt gleich.',
        {op:'title'},'Geben Sie einen Titel ein, der dieses Dokument auch ausserhalb der PDF eindeutig bezeichnet.');
    }
  }
  return out;
}

import {writeGridTable} from './grid-table.mjs';
import {writeGridLayout} from './grid-layout.mjs';
import {writeGridForm} from './grid-form.mjs';
import {writeGridActual} from './grid-actual.mjs';
export function patch(d, selected) {
  validateHeadings(d,selected);
  if(selected.length>1&&selected.some(([a])=>['easy-tag','easy-font','easy-local','grid-table','grid-placement','grid-layout','grid-form','grid-wide-link','page-wide-link','grid-note-id'].includes(a.edit.op)||a.edit.mode==='widget-add'||a.edit.wideRoles))
    fail('Bitte diese Änderung der Lesestruktur einzeln freigeben.');
  const raw=structuredClone(d.raw);
  if(selected.some(([a])=>a.edit.op==='title'||a.edit.op==='note-entry'&&a.edit.mode==='xmp-title')&&selected.some(([a])=>a.edit.op==='language'&&a.edit.metadata))
    fail('Titel und Dokumentsprache teilen Dokumentangaben. Bitte genehmigen Sie diese Änderungen in getrennten Plänen.');
  let maxId=Math.max(d.rawJSON.qpdf[0].maxobjectid??0,
    Object.keys(raw).reduce((max,k)=>Math.max(max,Number(k.match(/^obj:(\d+) /)?.[1]??0)),0));
  const allocate=value=>{
    const r=(++maxId)+' 0 R';raw['obj:'+r]={value};return r;
  };
  const at=r=>{
    const v=raw['obj:'+r]?.value;
    if(!dict(v))fail('Die Stelle lässt sich nicht getrennt bearbeiten.');
    return v;
  };
  const held=new Set();
  const orderParents=new Set(selected.filter(([a])=>a.edit.op==='order').map(([a])=>a.edit.object));
  for(const [a] of selected) {
    const e=a.edit;
    if((e.op==='list'&&orderParents.has(e.object))||(e.op==='decor'&&orderParents.has(e.parent)))
      fail('Eine Freigabe ändert die Gruppe, deren Reihenfolge Sie gewählt haben. Bitte in getrennten Plänen prüfen.');
    const objects=e.op==='note-entry'&&e.mode==='map'?['RoleMap:'+e.source]:e.op==='list'?e.rows.map(r=>r.object):e.op==='table'?e.cells:e.object?[e.object]:[];
    for(const obj of objects){
      if(held.has(obj))fail('Zwei Freigaben ändern dieselbe Stelle. Bitte prüfen Sie die Auswahl.');
      held.add(obj);
    }
  }
  let map;
  for(const [a,v] of selected) {
    const e=a.edit;
    if(e.op==='heading') {
      const n=d.c.nodes.find(x=>x.ref===e.object);
      at(e.object)['/S']=roleFor(d,n,'/H'+v);
    } else if(e.op==='language')writeLanguage(d,raw,e,v,at(e.object));
    else if(e.op==='description')at(e.object)['/Alt']='u:'+v;
    else if(e.op==='role')at(e.object)['/S']=roleFor(d,d.c.nodes.find(x=>x.ref===e.object),e.role);
    else if(e.op==='note-id')continue;
    else if(e.op==='decor')writeDecoration(d,raw,e,at);
    else if(e.op==='order')e.wide?writeWideOrder(d,e,v,at(e.object)):writeOrder(e,v,at(e.object));
    else if(e.op==='list')writeList(d,raw,e,at,allocate);
    else if(e.op==='cell')writeCell(d,e,v,at(e.object));
    else if(e.op==='field') {
      const obj=at(e.object);
      obj[e.key]=e.value;
      if(e.dropClass)delete obj['/C'];
    }
    else if(e.op==='table') {
      for (const r of e.cells) {
        const obj=at(r);
        obj['/A']={...d.c.get(obj['/A']),'/Scope':'/Column'};
      }
    } else if(e.op==='formula') {
      const obj=at(e.object);
      obj['/Alt']='u:'+v;
      delete obj['/ActualText'];
    } else if(e.op==='title')setTitle(raw,d,v);
    else if(e.op==='easy-entry')writeEntry(d,raw,e,v,at,allocate);
    else if(e.op==='easy-tag')writeTag(d,e,v,at,allocate);
    else if(e.op==='easy-font')writeFont(d,raw,e,v,at,allocate);
    else if(e.op==='easy-local')writeLocal(d,e,v,at,allocate);
    else if(e.op==='note-structure')continue;
    else if(e.op==='note-link')writeLink(d,e,at,allocate);
    else if(e.op==='grid-wide-link'||e.op==='page-wide-link')writeWideLink(d,raw,e,at,allocate);
    else if(e.op==='note-form-position')writePosition(d,e,at);
    else if(e.op==='note-nesting')writeNesting(d,e,at,allocate);
    else if(e.op==='note-entry'&&e.mode==='map')continue;
    else if(e.op==='note-entry')writeExtendedEntry(d,raw,e,v,at);
    else if(e.op==='grid-placement'&&e.mode==='figure-pair')writeWideFigurePair(d,e,at);
    else if(e.op==='grid-table'||e.op==='grid-placement')writeGridTable(d,e,at);
    else if(e.op==='grid-layout')writeGridLayout(e,at);
    else if(e.op==='grid-form')writeGridForm(d,raw,e,v);
    else if(e.op==='grid-actual')e.wideText?writeWideActual(e,v,at(e.object)):writeGridActual(e,v,at(e.object));
    else if(e.op==='grid-note-id')writeWideNoteId(d,e,v,at);
    else if(e.op==='grid-print-field')writeWidePrint(d,e,v,at(e.object));
    else if(e.op==='map'&&e.wideRoles)writeWideRole(d,e.set,v,at);
    else if(e.op==='map') {
      if(!map) {
        const root=at(d.c.catalog['/StructTreeRoot']);
        // Copy the mapping into the tree root. Do not edit an indirect dictionary in place.
        root['/RoleMap']=map={...d.c.get(root['/RoleMap'])};
      }
      for(const k of e.remove)delete map[k];
      if(e.set) {
        const role=roleInput.get(v.toLocaleLowerCase('de-CH'));
        if(!role||Object.hasOwn(map,role))fail('Die gewählte Funktion ist ungültig oder wird in dieser PDF umgedeutet.');
        map[e.set]=role;
      }
    } else fail('Unbekannte Änderung.');
  }
  writeNoteIds(d,noteChoices(d,selected),at);
  for(const [a] of selected)if(a.edit.op==='note-structure')writeReference(d,raw,a.edit,at);
  for(const [a] of selected)if(a.edit.op==='note-entry'&&a.edit.mode==='map')writeExtendedEntry(d,raw,a.edit,null,at);
  if(orderParents.size) {
    const prior=new Set(skipNodes(d.c.nodes).map(n=>n.object));
    const updated=readJSON({...d.rawJSON,qpdf:[d.rawJSON.qpdf[0],raw]});
    if(skipNodes(updated.nodes).some(n=>!prior.has(n.object)))
      fail('Die neue Reihenfolge würde einen Sprung in den Überschriftenebenen erzeugen.');
  }
  return raw;
}
