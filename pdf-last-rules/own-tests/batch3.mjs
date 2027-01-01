import { document } from './writer.mjs';
function ids(a,b,{role='Note',indirect=false}={}) {
  return document(c=>{
    const {w}=c;
    for (const [s,v] of [[role,a],['Div',b]])
      c.children.push(c.addElem(s,c.doc,'/ID '+(indirect?w.ref(w.add(v)):v)));
    if (role!=='Note') c.rootExtras='/RoleMap << /'+role+' /Note >>';
    const second=c.children[1], first=c.children[0];
    const k1=w.add('<< /Limits ['+a+' '+a+'] /Names ['+a+' '+w.ref(first)+'] >>');
    const k2=w.add('<< /Limits ['+b+' '+b+'] /Names ['+b+' '+w.ref(second)+'] >>');
    c.rootExtras+=' /IDTree << /Kids ['+w.ref(k1)+(a===b?'':' '+w.ref(k2))+'] >>';
  });
}
export function annotation(c,{sub='Text',rect='[20 20 30 30]',props='',role=null,grandparent=null,flags=null}={}) {
  const {w}=c;
  const a=w.add('<< /Type /Annot /Subtype /'+sub+' /Rect '+rect+' /P '+w.ref(c.pc)+' /Contents (Sample) '+
    (flags===null?'':' /F '+flags)+' '+props+' >>');
  c.pageExtras+=' /Tabs /S /Annots '+w.ref(w.add('['+w.ref(a)+']'));
  if(role) {
    let parent=c.doc, gr;
    if(grandparent) {gr=w.add();parent=gr;}
    const r=w.add('<< /Type /OBJR /Pg '+w.ref(c.pc)+' /Obj '+w.ref(a)+' >>');
    const e=c.addElem(role,parent,'',w.ref(r));
    if(gr) { w.set(gr,'<< /S /'+grandparent+' /P '+w.ref(c.doc)+' /K '+w.ref(e)+' >>');}
    c.children.push(gr??e);
  }
  return a;
}
function crop(c,box) { c.pagesExtras='/CropBox '+c.w.ref(c.w.add(box)); }
function trap(c,options={}) {
  const ap=c.w.stream('/Artifact BMC 1 1 2 2 re f EMC','/Type /XObject /Subtype /Form /BBox [0 0 3 3]');
  return annotation(c,{sub:'TrapNet',props:'/AP << /N '+c.w.ref(ap)+' >> /LastModified (D:20250101000000Z)',...options});
}
export const fixtures = [
  ['19-004','utf16-id-distinct-from-ascii',false,ids('(A)','<FEFF0041>')],
  ['19-004','same-decoded-letter-other-bytes',false,ids('<80>','<FEFF2022>',{indirect:true})],
  ['19-004','embedded-nul-duplicate',true,ids('<410042>','(A\\000B)',{role:'EndRemark',indirect:true})],
  ['19-004','escaped-octal-duplicate',true,ids('(\\101B)','<4142>')],
  ['28-002','role-mapped-annot',false,document(c=>{
    c.rootExtras='/RoleMap << /PageComment /ReviewMark /ReviewMark /Annot >>';annotation(c,{role:'PageComment'});
  })],
  ['28-002','hidden-indirect-and-untagged',false,document(c=>annotation(c,{flags:c.w.ref(c.w.add('2'))}))],
  ['28-002','annot-grandparent-only',true,document(c=>annotation(c,{role:'Span',grandparent:'Annot'}))],
  ['28-002','visible-partly-out-of-inherited-crop',true,document(c=>{
    crop(c,'[0 0 25 25]');annotation(c,{rect:c.w.ref(c.w.add('[40 40 20 20]'))});
  })],
  ['28-007','hidden-trap',false,document(c=>trap(c,{flags:c.w.ref(c.w.add('2'))}))],
  ['28-007','outside-inherited-crop',false,document(c=>{crop(c,'[0 0 19 19]');trap(c);})],
  ['28-007','no-view-is-not-hidden',true,document(c=>trap(c,{flags:32}))],
  ['28-007','trap-intersects-inherited-crop',true,document(c=>{crop(c,'[22 22 40 40]');trap(c);})],
];
