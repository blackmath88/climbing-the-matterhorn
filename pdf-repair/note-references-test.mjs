import assert from 'node:assert/strict';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {PdfWriter, pdfString} from '../pdf-tests-long2/lib/pdf-writer.mjs';
import {runApply} from './apply.mjs';
import {buildPlan} from './plan.mjs';
import {auditVera} from './easy-audit.mjs';
import {inTemp, inspect, json} from './pdf.mjs';

function fixture(path,{condition,good=false,ambiguous=false,shift=0}){
  const w=new PdfWriter({seed:'notiztest',compressedObjects:shift>0});
  const r=()=>w.alloc();
  const [cat,pages,page,root,doc,p,span,note,other,extra]=Array.from({length:10},r);
  const R=n=>n+' 0 R', K=ids=>'['+ids.map(R).join(' ')+']';
  const font=w.addObject('<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>');
  const line=(i,t,x,y,size)=>'/Span << /MCID '+i+' >> BDC BT /F1 '+size+' Tf 1 0 0 1 '+(x+shift)+' '+(y+shift)+' Tm '+pdfString(t)+' Tj ET EMC';
  const content=w.addStream({},[
    line(0,'Im Depot',50,200,12), line(1,'7',107.6,ambiguous&&condition==='19-002'?200:204,8),
    line(2,' bleibt das Muster.',113.4,200,12), line(3,'(7) Der Rand ist gefaltet.',50,95,9),
    ...(ambiguous&&condition==='19-001'?[line(4,'7 Ein zweiter Absatz.',50,74,9)]:[]),
    ...(condition==='19-003'?[line(4,'8 Aus einem anderen Fach.',50,73,9),line(5,'9 Aus der Ablage.',50,50,9)]:[])
  ].join('\n'));
  const ids=[p,span,p,note,...(condition==='19-003'?[other,extra]:ambiguous&&condition==='19-001'?[other]:[])];
  const elem=(id,role,parent,k,tail='')=>w.setObject(id,'<< /Type /StructElem /S /'+role+' /Pg '+R(page)+' /P '+R(parent)+' /K '+k+' '+tail+' >>');
  w.setObject(cat,'<< /Type /Catalog /Pages '+R(pages)+' /Lang (de-CH) /MarkInfo << /Marked true >> /StructTreeRoot '+R(root)+' >>');
  w.setObject(pages,'<< /Type /Pages /Count 1 /Kids '+K([page])+' >>');
  w.setObject(page,'<< /Type /Page /Parent '+R(pages)+' /MediaBox [0 0 340 350] /Resources << /Font << /F1 '+R(font)+' >> >> /Contents '+R(content)+' /StructParents 0 >>');
  w.setObject(root,'<< /Type /StructTreeRoot /K '+R(doc)+' /ParentTree << /Nums [0 '+K(ids)+'] >> /ParentTreeNextKey 1 >>');
  elem(doc,'Document',root,K([p,note,...ids.slice(4)]));
  elem(p,'P',doc,'[0 '+R(span)+' 2]');
  elem(span,condition==='19-002'&&!good?'Span':'Reference',p,'1');
  elem(note,condition==='19-001'&&!good?'P':'Note',doc,'3',
    good||condition==='19-002'?'/ID (rand-7)':'');
  if(condition==='19-003'){
    elem(other,'Note',doc,'4','/ID (alt)');
    elem(extra,'Note',doc,'5','/ID (alt)');
  }else{
    if(ids.length>4)elem(other,'P',doc,'4');else w.setObject(other,'null');
    w.setObject(extra,'null');
  }
  const info=w.addObject('<< /Title (Muster im Depot) /Author (Perplexity Computer) >>');
  writeFileSync(path,w.serialize(cat,info));
  return R(condition==='19-002'?span:ambiguous&&condition==='19-003'?p:note);
}

for(const condition of ['19-001','19-002','19-003'])inTemp(null,tmp=>{
  for(const [name,opts,shouldRepair] of [
    ['Reparatur',{},true],['Verschoben und umbenannt',{shift:32},true],
    ['Nicht eindeutig',{ambiguous:true},false],['Schon richtig',{good:true},false]
  ]){
    const file=join(tmp,name+'.pdf'), object=fixture(file,{...opts,condition}), d=inspect(file);
    const finding={id:'Hinweis',condition,page:1,place:{object}};
    const p=buildPlan(d,{version:1,pageCount:1,findings:[finding]});
    assert.equal(p.items.filter(a=>a.edit).length,Number(shouldRepair),condition+' '+name);
    const plan=join(tmp,'plan.json'), decisions=join(tmp,'wahl.json'),out=join(tmp,name+' neu.pdf');
    writeFileSync(plan,json(p));
    const apply=ds=>{
      writeFileSync(decisions,json({version:1,planId:p.planId,decisions:ds}));
      return runApply({file,plan,decisions,out,verapdf:true});
    };
    assert.equal(apply([]).created,false);
    assert.ok(!existsSync(out));
    if(shouldRepair){
      assert.equal(apply([{id:p.items[0].id,choice:'übernehmen'}]).created,true);
      const after=inspect(out);
      if(condition==='19-002')assert.equal(after.c.nodes.filter(n=>n.role==='/Reference').length,1);
      else assert.match(after.c.nodes.find(n=>n.role==='/Note')?.dict['/ID'],/^u:notiz-\d+-\d+$/);
    }else auditVera([file]);
    assert.equal(inspect(file).pdfHash,d.pdfHash);
    assert.ok(readFileSync(file).length>0);
  }
  console.log(condition+': Reparatur, Verschiebung, Verweigerung und richtige Kontrolle geprüft.');
});
