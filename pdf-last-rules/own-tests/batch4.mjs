import { document } from './writer.mjs';
import { annotation } from './batch3.mjs';
function movie({ct=true,alt=true,way='tree',section=false,selector=false,decoy=false}={}) {
  return document(c=>{
    const {w}=c, spec=w.add('<< /Type /Filespec /F (clip.bin) /UF (clip.bin) >>');
    const ctObj=w.add('(audio/basic)'), altObj=w.add('[(en) (Sample)]');
    const d=w.add('<< /Type /MediaClip /S /MCD /D '+w.ref(spec)+(ct?' /CT '+w.ref(ctObj):'')+
      (alt?' /Alt '+w.ref(altObj):'')+' >>');
    const sec=section?w.add('<< /Type /MediaClip /S /MCS /D '+w.ref(d)+' /Alt [(en) (Section)]'+
      (decoy?' /CT (audio/basic)':'')+' >>'):d;
    const mr=w.add('<< /Type /Rendition /S /MR /C '+w.ref(sec)+' >>');
    const r=selector?w.add('<< /Type /Rendition /S /SR /R '+w.ref(w.add('['+w.ref(mr)+']'))+' >>'):mr;
    if(way==='tree') {
      const key='<FEFF0061007600FE>';
      const l=w.add('<< /Limits ['+key+' '+key+'] /Names ['+key+' '+w.ref(r)+'] >>');
      const il=w.add('<< /Limits ['+key+' '+key+'] /Kids ['+w.ref(l)+'] >>');
      c.catalogExtras='/Names << /Renditions << /Kids ['+w.ref(il)+'] >> >>';
    } else {
      const act=w.add();
      const a=annotation(c,{sub:'Screen',role:'Annot',props:'/AA << /PO '+w.ref(act)+' >>'});
      const end=w.add('<< /S /Rendition /OP 0 /AN '+w.ref(a)+' /R '+w.ref(r)+' >>');
      w.set(act,'<< /S /Named /N /NextPage /Next '+w.ref(w.add('['+w.ref(end)+']'))+' >>');
    }
  });
}
function printer(normal,extra=null,{state=false}={}) {
  return document(c=>{
    const {w}=c;
    const stream=s=>w.ref(w.stream(s,'/Type /XObject /Subtype /Form /BBox [0 0 5 5] /Resources << >>',true));
    const n=state?'<< /Off '+stream(normal)+' /On '+stream(extra)+' >>':stream(normal);
    const ap=w.add('<< /N '+n+(extra&&!state?' /R '+stream(extra):'')+' >>');
    annotation(c,{sub:'PrinterMark',props:'/AP '+w.ref(ap)+(state?' /AS /Off':'')});
  });
}
const marked='/Artifact <</Type /Pagination>> BDC q 1 1 2 2 re f Q EMC';
export const fixtures=[
  ['28-014','named-indirect-content-type',false,movie({selector:true})],
  ['28-014','chained-action-with-section',false,movie({way:'action',section:true})],
  ['28-014','named-deep-section-decoy',true,movie({ct:false,section:true,selector:true,decoy:true})],
  ['28-014','action-next-missing-type',true,movie({ct:false,way:'action',selector:true})],
  ['28-015','named-section-indirect-alt',false,movie({section:true,selector:true})],
  ['28-015','chained-action-with-alt',false,movie({way:'action'})],
  ['28-015','named-section-alt-not-clip-alt',true,movie({alt:false,section:true,selector:true})],
  ['28-015','selector-target-from-next',true,movie({alt:false,way:'action',selector:true})],
  ['28-018','setup-outside-artifact',false,printer('q 1 0 0 1 0 0 cm '+marked+' Q')],
  ['28-018','two-marked-normal-states',false,printer(marked,'/Artifact BMC /Span BMC 1 0 3 3 re S EMC EMC',{state:true})],
  ['28-018','second-paint-unmarked',true,printer(marked+'\n1 1 2 2 re S')],
  ['28-018','rollover-comment-decoy',true,printer(marked,'% /Artifact BMC\n0 0 4 4 re f')],
];
