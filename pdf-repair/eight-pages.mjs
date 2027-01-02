#!/usr/bin/env node
import assert from 'node:assert/strict';
import {readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {runApply} from './apply.mjs';
import {buildPlan} from './plan.mjs';
import {documentData, inTemp, inspect, json} from './pdf.mjs';
import {tree} from './test.mjs';

// Independently authored eight-page fixture. No material from a corpus or real organisation.
function make(path,good) {
  const obj=[null], add=(value=null)=>{obj.push(value);return obj.length-1;};
  const r=n=>n+' 0 R', refs=ns=>'['+ns.map(r).join(' ')+']';
  const root=add(), pages=add(), struct=add(), backlink=add(), doc=add();
  const font=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const sections=[], pageRefs=[], parents=[], findings=[];
  let note;
  for(let i=0;i<8;i++){
    const pg=add(), stream=add(), sec=add(), kids=[], owned=[], ops=[];
    pageRefs.push(pg);sections.push(sec);
    const elem=(role,k,p=sec,extra='',id=add())=>{
      obj[id]='<< /Type /StructElem /S /'+role+' /Pg '+r(pg)+' /P '+r(p)+' /K '+k+' '+extra+' >>';
      return id;
    };
    const mark=(owner,text,x,y)=>{
      const m=owned.push(owner)-1;
      const payload=text===null?'0.2 0.3 0.4 rg 35 460 180 80 re f':
        'BT /F1 14 Tf 1 0 0 1 '+x+' '+y+' Tm ('+text+') Tj ET';
      ops.push('/Span << /MCID '+m+' >> BDC\n'+payload+'\nEMC\n');
      return m;
    };
    const text=(role,s,x,y,p=sec,extra='')=>{
      const id=add();
      return elem(role,mark(id,s,x,y),p,extra,id);
    };
    const hint=(id,condition,word)=>findings.push({id:'s'+(i+1),condition,page:i+1,
      place:{object:r(id)},evidence:['Erfundener Einzelhinweis für Seite '+(i+1)+'.'],word});
    kids.push(text('H1','Vorratsgarten K Kiesel - Blatt '+(i+1),35,730));
    if(i===0||i===1){
      const t=text(good?'H2':i===0?'P':'H3',i===0?'Abgabezeiten':'Sommerlager',35,675);
      kids.push(t,text('P','Nur Gebinde mit einem Deckel.',35,645));
      hint(t,i===0?'14-001':'14-003','2');
    }else if(i===2){
      const l=good?add():null, items=[];
      for(const [j,s] of ['Glas bereitstellen','Schnur binden','Karte beschriften'].entries()){
        const li=add(), y=665-j*27;
        if(good){
          const label=text('Lbl',(j+1)+'.',35,y,li), body=text('LBody',s,59,y,li);
          elem('LI',refs([label,body]),l,'',li);items.push(li);
        }else{
          elem('P','['+mark(li,(j+1)+'.',35,y)+' '+mark(li,s,59,y)+']',sec,'',li);
          kids.push(li);items.push(li);
        }
      }
      if(good){elem('L',refs(items),sec,'/A << /O /List /ListNumbering /Decimal >>',l);kids.push(l);}
      hint(items[0],'16-003');
    }else if(i>=3&&i<=5){
      const tab=add(), rows=[];
      for(let y=0;y<2;y++){
        const tr=add(), cells=[];
        for(let x=0;x<2;x++){
          const isTarget=i===3?y===1&&x===0:y===0&&x===1;
          const header=isTarget&&(good||i===5);
          const t=text(header?'TH':'TD',['Merkmal','Menge','Kiesel','Fuenf'][y*2+x],35+x*165,657-y*35,tr,
            isTarget&&good?'/A << /O /Table /Scope /'+(i===3?'Row':'Column')+' >>':'');
          if(isTarget)hint(t,['15-001','15-002','15-003'][i-3],i===5?'Spalte':undefined);
          cells.push(t);
        }
        elem('TR',refs(cells),tab,'',tr);rows.push(tr);
      }
      elem('Table',refs(rows),sec,'',tab);kids.push(tab);
    }else if(i===6){
      const fig=add();elem('Figure',mark(fig,null,0,0),sec,'/Alt (Ein Rechteck)',fig);
      const caption=text(good?'Caption':'P','Abbildung 1: Schema des Fachs',35,430);
      kids.push(fig,caption);hint(caption,'13-003');
    }else{
      note=text('Note','[1] Der Deckel muss fest schliessen.',35,650,sec,good?'/ID (fach-1)':'');
      kids.push(note);hint(note,'19-003','fach-1');
    }
    elem('Sect',refs(kids),doc,'',sec);
    parents.push(i+' '+refs(owned));
    const bytes=ops.join('');
    obj[stream]='<< /Length '+bytes.length+' >>\nstream\n'+bytes+'endstream';
    obj[pg]='<< /Type /Page /Parent '+r(pages)+' /MediaBox [0 0 595 842] /Resources << /Font << /F1 '+r(font)+' >> >> /Contents '+r(stream)+' /StructParents '+i+' >>';
  }
  obj[root]='<< /Type /Catalog /Pages '+r(pages)+' /Lang (de-CH) /StructTreeRoot '+r(struct)+' /MarkInfo << /Marked true >> >>';
  obj[pages]='<< /Type /Pages /Count 8 /Kids '+refs(pageRefs)+' >>';
  obj[struct]='<< /Type /StructTreeRoot /K '+refs([doc])+' /ParentTree '+r(backlink)+(good?' /IDTree << /Names [(fach-1) '+r(note)+'] >>':'')+' >>';
  obj[backlink]='<< /Nums ['+parents.join(' ')+'] >>';
  obj[doc]='<< /Type /StructElem /S /Document /P '+r(struct)+' /K '+refs(sections)+' >>';
  let pdf='%PDF-1.7\n%\xE2\xE3\xCF\xD3\n';
  const offsets=[];
  for(let n=1;n<obj.length;n++){offsets.push(pdf.length);pdf+=n+' 0 obj\n'+obj[n]+'\nendobj\n';}
  const xref=pdf.length;
  pdf+='xref\n0 '+obj.length+'\n0000000000 65535 f \n'+offsets.map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+
    'trailer\n<< /Size '+obj.length+' /Root '+r(root)+' >>\nstartxref\n'+xref+'\n%%EOF\n';
  writeFileSync(path,Buffer.from(pdf,'latin1'));
  return findings;
}

export function eightPages() {
  return inTemp(null,tmp=>{
    const file=join(tmp,'acht-fehler.pdf'), expected=join(tmp,'acht-richtig.pdf');
    const source=make(file,false);make(expected,true);
    const d=inspect(file);
    const plan=buildPlan(d,{version:1,pageCount:8,findings:source.map(({word,...f})=>f)});
    assert.equal(plan.items.length,8);
    assert.ok(plan.items.every(a=>a.edit),JSON.stringify(plan.items.filter(a=>!a.edit)));
    const cho=plan.items.map(a=>({id:a.id,choice:'übernehmen',text:source.find(f=>a.from.includes(f.id)).word}));
    const o={file,plan:join(tmp,'plan.json'),decisions:join(tmp,'wahl.json')};
    writeFileSync(o.plan,json(plan));
    const outputs=[];
    for(const [i,decisions] of [cho,[...cho].reverse(),[...cho.slice(3),...cho.slice(0,3)]].entries()){
      const out=join(tmp,i+'-neu.pdf');
      writeFileSync(o.decisions,json({version:1,planId:plan.planId,decisions}));
      const result=runApply({...o,out});
      assert.deepEqual(result,{created:true,changes:8,pages:8});
      const fixed=inspect(out);
      assert.deepEqual(tree(fixed),tree(inspect(expected)));
      assert.match(readFileSync(out+'.nachweis.md','utf8'),/Alle 8 Seiten/);
      outputs.push(documentData(fixed.raw));
    }
    assert.deepEqual(outputs[0],outputs[1]);
    assert.deepEqual(outputs[0],outputs[2]);
    return {pages:8,conditions:source.map(x=>x.condition),approvals:8,approvalOrders:3,readingTreesEqual:true,
      documentGraphsEqual:true,allPagesPixelProof:true};
  });
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const result=eightPages();
  if(process.argv[2])writeFileSync(resolve(process.argv[2]),json(result));
  console.log(json(result));
}
