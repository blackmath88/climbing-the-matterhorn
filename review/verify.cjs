// Run the actual inline script with a minimal DOM surrogate, without a browser.
const fs=require('node:fs'),assert=require('node:assert/strict')
function element(){
 return {get valueAsNumber(){return Number(this.value)},children:[],append(...nodes){this.children.push(...nodes)},setAttribute(){},getContext(){return null}}
}
const elements={}
const document={getElementById:id=>elements[id]??=element(),createElement:element}
const location={protocol:'file:'}
const script=fs.readFileSync('index.html','utf8').split('<script>')[1].split('</script>')[0]
eval(script+`
assert.equal(fix,'#767676')
assert.match($('result').textContent,/81 %/)
const raw=pdf([])
$('no').onclick()
assert.equal(pdf(accepted()),raw)
$('yes').onclick()
const contrast=pdf(accepted())
assert.equal(contrast,raw,'Kontrast darf keine Farbe ändern')
$('tabs').children[1].onclick()
$('yes').onclick()
const heading=pdf(accepted())
$('tabs').children[2].onclick()
$('alt').value='Prüfung (2026) 🏔'
$('alt').oninput()
$('yes').onclick()
const full=pdf(accepted())
$('alt').oninput()
assert.equal(pdf(accepted()),heading)
console.log(JSON.stringify([raw,contrast,heading,full]))
`)
