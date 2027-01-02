// UA1:7.21.8-1: text-showing operators must never select .notdef, even in mode 3.
// Decode actual strings through simple encodings or CMap -> CID -> glyph mappings.
// Abstains if font selection or a program-dependent mapping cannot be determined.
import { fontUses } from '../lib/font-use.mjs';
import { model } from '../lib/glyphs.mjs';
export default function(pdf,flag,abstain){
  const found=new Map();
  for(const u of fontUses(pdf,abstain)){
    try{
      const m=model(pdf,u.font);
      for(const entry of m.decode(u.bytes)){
        try {
          if(!m.resolve(entry).notdef)continue;
          if(!found.has(u.font))found.set(u.font,new Set());
          const key=u.page+':'+(entry.length??1)+':'+entry.value;
          if(found.get(u.font).has(key))continue;
          found.get(u.font).add(key);
          const h=entry.value.toString(16).toUpperCase().padStart((entry.length??1)*2,'0');
          flag(u.raw??u.obj,u.page,'Shown character <'+h+'> selects the .notdef glyph');
        }catch(e){abstain(e.message);}
      }
    }catch(e){abstain(e.message);}
  }
}
