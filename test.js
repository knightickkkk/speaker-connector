const assert=require('node:assert/strict'),engine=require('./search')
const {validProfile,celebrityTypes}=engine
// Fictional records.
const person=(id,name,types,extra={})=>({id,name,types,skills:[],bio:'Sample profile.',...extra})
const people=[
 person('1','Asha Example',['Singer','Dancer'],{city:'Chennai'}),
 person('2','Ravi Sample',['Motivational speaker'],{city:'Hyderabad',skills:['Leadership']}),
 person('3','Meera Demo',['Comedian','Actor'],{city:'Mumbai'})
]
assert(people.every(validProfile))
const rank=engine(people),names=(...a)=>rank(...a).map(x=>x.p.name)
assert.deepEqual(names('singer'),['Asha Example'])
assert.deepEqual(names('choreographer'),['Asha Example'])
assert.deepEqual(names('motivational'),['Ravi Sample'])
assert.deepEqual(names('comedy in Mumbai'),['Meera Demo'])
assert.equal(names('dancer Chennai')[0],'Asha Example')
assert.deepEqual(names('','','Actor'),['Meera Demo'])
assert.equal(names('meera demo')[0],'Meera Demo')
assert.equal(names('nonexistentzzz').length,0)
assert.equal(celebrityTypes.length,8)
for(const bad of [{types:[]},{types:['Wizard']},{name:' '},{skills:null}])assert(!validProfile({...people[0],...bad}))
// The page, the database and the type list must agree.
const sql=require('node:fs').readFileSync(__dirname+'/schema.sql','utf8')
assert(sql.includes(celebrityTypes.map(t=>"'"+t+"'").join(',')))
console.log('Search and type checks passed')
