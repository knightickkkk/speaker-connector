const assert=require('node:assert/strict'),people=require('./speakers.json'),rank=require('./search')(people)
const fields=new Map(),direct=new Set(),names=new Set()
for(const p of people){
 const key=p.name.toLowerCase().replace(/^(dr|prof)\.? /,'').replace(/[^a-z]/g,'')
 assert(key&&!names.has(key),p.name);names.add(key)
 assert(p.skills.length>=1&&p.skills.length<=6&&p.skills.every(Boolean)&&p.role&&p.field)
 assert(p.source.startsWith('https://'))
 if(p.type==='Academic'){assert(/^[\w.-]+@[\w.-]+\.ac\.in$/.test(p.email)&&!direct.has(p.email));direct.add(p.email)}
 else if(p.type==='Speaker')assert.equal(p.email,'lets.speak@speakin.co')
 else assert(p.linkedin.includes('linkedin.com/in/'))
 fields.set(p.field,1+(fields.get(p.field)||0))
}
assert.equal(people.length,1000);assert.equal(fields.size,50)
assert([...fields.values()].every(n=>n===20))
for(let q of ['AI + pharma','machine learning and drug discovery','Find a speaker who can talk about artificial intelligence in pharmaceuticals']){
 const best=rank(q).slice(0,3)
 assert(best.every(x=>x.strong>=2))
 assert(best.some(x=>x.p.name==='G. Narahari Sastry'))
}
assert.equal(rank('earth metals')[0].p.name,'Amit Barnwal')
assert.equal(rank('nonexistentzzz').length,0)
assert.equal(rank('','', 'Mentor',10).length,10)
assert.equal(rank('','Mathematics & statistics','',20).length,20)
console.log('Directory and search tests passed')
