import assert from 'node:assert/strict';
import {existsSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {PdfWriter, pdfString} from '../pdf-tests-long2/lib/pdf-writer.mjs';
import {auditVera} from './easy-audit.mjs';
import {runApply} from './apply.mjs';
import {buildPlan} from './plan.mjs';
import {planHTML} from './screen.mjs';
import {inspect, json} from './pdf.mjs';

// Small, deliberately hand-assembled PDFs. Geometry and syntax are independent of the long exam.
export function sample(file,{shift=0,compact=false}={}){
  const w=new PdfWriter({seed:'Werkstattprobe',compressedObjects:compact});
  const r=()=>w.alloc();
  const [cat,pages,page,root,doc]=Array.from({length:5},r);
  const R=n=>n+' 0 R', K=ids=>'['+ids.map(R).join(' ')+']';
  const box=coords=>'['+coords.map(i=>i+shift).join(' ')+']';
  const L=(i,t,x,y,size=10)=>{
    const text='BT /F1 '+size+' Tf 1 0 0 1 '+(x+shift)+' '+(y+shift)+' Tm '+pdfString(t)+' Tj ET';
    return i==null?text:'/Span << /MCID '+i+' >> BDC '+text+' EMC';
  };
  const add=(id,s)=>w.setObject(id,'<< '+s+' >>');
  const elem=(id,role,parent,k,tail='')=>add(id,'/Type /StructElem /S /'+role+' /Pg '+R(page)+' /P '+R(parent)+' /K '+k+' '+tail);
  const objr=id=>'<< /Type /OBJR /Pg '+R(page)+' /Obj '+R(id)+' >>';
  function write({lines,children,owners,entries=[],annotations=[],fields=[],roleMap='',metadata='',infoTitle='Probe aus der Werkstatt'}){
    const font=w.addObject('<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>');
    const contents=w.addStream({},lines.join('\n'));
    const info=w.addObject('<< /Title '+pdfString(infoTitle)+' /Author (Perplexity Computer) >>');
    add(cat,'/Type /Catalog /MarkInfo << /Marked true >> /Lang (de-CH) /Pages '+R(pages)+' /StructTreeRoot '+R(root)+
      (metadata?' /Metadata '+R(w.addStream({Type:'/Metadata',Subtype:'/XML'},metadata,false)):'')+
      (fields.length?' /AcroForm << /Fields '+K(fields)+' >>':''));
    add(pages,'/Type /Pages /Count 1 /Kids '+K([page]));
    add(page,'/Type /Page /Parent '+R(pages)+' /MediaBox [0 0 360 420] /Resources << /Font << /F1 '+R(font)+' >> >> /Contents '+
      R(contents)+' /StructParents 0 /Tabs /S'+(annotations.length?' /Annots '+K(annotations):''));
    add(root,'/Type /StructTreeRoot /K '+R(doc)+' /ParentTree << /Nums [0 '+K(owners)+' '+entries.map(([key,id])=>key+' '+R(id)).join(' ')+
      '] >> /ParentTreeNextKey '+(Math.max(0,...entries.map(([n])=>n))+1)+(roleMap?' /RoleMap '+roleMap:''));
    elem(doc,'Document',root,K(children));
    writeFileSync(file,w.serialize(cat,info));
  }
  return {r,R,K,L,box,add,elem,objr,write,page,root,doc};
}

export function verify(file,tmp,findings,accept,check){
  const d=inspect(file);
  const p=buildPlan(d,{version:1,pageCount:d.c.pages.length,findings});
  assert.doesNotMatch(planHTML(p,'Probe.pdf'),/<(?:input|option)[^>]*\s(?:checked|selected)(?:[\s=>])/u);
  const plan=join(tmp,'plan.json'), decisions=join(tmp,'wahl.json'),out=join(tmp,'ausgabe.pdf');
  writeFileSync(plan,json(p));
  const run=ds=>{
    writeFileSync(decisions,json({version:1,planId:p.planId,decisions:ds}));
    return runApply({file,plan,decisions,out,verapdf:true});
  };
  assert.equal(run([]).created,false);
  assert.ok(!existsSync(out));
  const edits=p.items.filter(a=>a.edit);
  if(accept){
    assert.ok(edits.length,p.items[0]?.change);
    for(const a of edits.filter(x=>x.options)){
      assert.throws(()=>run([{id:a.id,choice:'übernehmen',text:'Nicht angebotene Position'}]),/nicht vorgesehen/);
      assert.ok(!existsSync(out));
    }
    const ds=edits.map(a=>({id:a.id,choice:'übernehmen',...(typeof accept==='function'?accept(a):{})}));
    assert.equal(run(ds).created,true);
    check?.(inspect(out),d,edits);
  }else{
    assert.deepEqual(edits,[]);
    assert.ok(!existsSync(out));
    auditVera([file]);
  }
  assert.equal(inspect(file).pdfHash,d.pdfHash);
}
