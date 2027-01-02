import {standard} from '../../../pdf-last-rules/lib/pdf.mjs';

// Matterhorn 1.1, checkpoint 02, CC BY 4.0, PDF Association:
// https://pdfa.org/download-area/publications/Matterhorn-Protocol-1-1.pdf
// “One or more non-standard tag’s mapping does not terminate with a standard type.”
// Untagged usage is irrelevant. H7+ are not standard types in ISO 32000-1;
// their special treatment by consuming software does not exempt their mapping.
const name=x=>typeof x==='string'&&(x.startsWith('/')||x.startsWith('n:/'));
export default function roleTermination(core){
  if(core.root?.['/Namespaces']!==undefined)return [];
  const map=core.get(core.root?.['/RoleMap']);
  if(!map||typeof map!=='object'||Array.isArray(map))return [];
  const done=new Map();
  for(const start of Object.keys(map).filter(k=>name(k)&&!standard.has(k))){
    const visited=new Set();
    let k=start;
    while(name(k)&&!standard.has(k)&&!visited.has(k)&&!done.has(k)){
      visited.add(k);k=core.get(map[k]);
    }
    const ok=standard.has(k)||done.get(k)===true;
    for(const v of visited)done.set(v,ok);
  }
  const invalid=Object.keys(map).filter(k=>done.get(k)===false).sort();
  if(!invalid.length)return [];
  return [{condition:'02-001',source:'rule',certainty:'sure',page:null,label:'Endet jede eigene Kennzeichnung bei einer Standardfunktion?',
    place:{object:typeof core.root['/RoleMap']==='string'?core.root['/RoleMap']:null,box:null},
    evidence:['Ohne Standardkennzeichnung am Ende der Zuordnung: '+invalid.map(k=>k.slice(0,40)).slice(0,5).join(', ')+'.']}];
}
