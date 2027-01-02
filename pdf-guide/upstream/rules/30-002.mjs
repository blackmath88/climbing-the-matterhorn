import {pageBox} from '../../reader.mjs';

// Matterhorn 1.1, checkpoint 30, CC BY 4.0, PDF Association:
// https://pdfa.org/download-area/publications/Matterhorn-Protocol-1-1.pdf
// “Form XObject contains MCIDs and is referenced more than once.”
// A Form without MCIDs, e.g. a reusable Artifact, does not meet the condition.
export default function reusedMarkedForm(core){
  const findings=[];
  for(const [object,uses] of core.formUses??[]){
    if(uses.length<2||!core.formsWithMCID?.has(object))continue;
    const page=uses[0].page, p=core.pages[page-1];
    const boxes=p.marks.filter(m=>m.scope===object&&m.box).map(m=>m.box);
    const bounds=boxes.reduce((a,b)=>a?[Math.min(a[0],b[0]),Math.min(a[1],b[1]),
      Math.max(a[2],b[2]),Math.max(a[3],b[3])]:b,null);
    findings.push({condition:'30-002',source:'rule',certainty:'sure',page,label:'Wird eine Zeichnung mit Lesemarkierung mehrfach verwendet?',
      place:{object,box:bounds?pageBox(p,bounds):null},
      evidence:['Eine Form mit eigener Markierungsnummer wird '+uses.length+'-mal aufgerufen.']});
  }
  return findings;
}
