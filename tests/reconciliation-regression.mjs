import assert from 'node:assert/strict';
import '../migration/reconciliation.js';
const R=globalThis.CentralReconciliation;
const e=(id,date,cents,extra={})=>({origin:'barraca',id,date,kind:'expense',cents,...extra});
const p=(id,date,cents,extra={})=>({origin:'estoque',id,date,kind:'stockPurchased',cents,...extra});
const a=e('a','2026-11-01',5000,{legacy:true});
const data={schema:'central-integrated-v1',events:[
 a,a,p('p1','2026-11-01',2000,{product:'Açaí fictício',quantity:2}),p('p2','2026-11-01',3000),
 e('b','2026-11-02',4000),e('c','2026-11-02',2000),p('p3','2026-11-02',4000),
 e('d','2026-11-03',1500),p('p4','2026-11-03',1000),
 e('e','2026-11-04',3000),p('p5','2026-11-05',3000),
 e('f','2026-11-01',99999,{kind:'legacyExpenseDetail'}),
 p('p6','2026-11-01',99999,{kind:'stockConsumed'}),
 e('g','2026-12-01',100),p('p7','2026-12-01',100),
 e('zero','2026-11-06',0),p('p8','2026-11-06',100),
]};
const original=JSON.stringify(data),review=R.review(data,'2026-11');
assert.equal(review.groups.length,3);assert.equal(review.exactDays,2);assert.equal(review.otherDays,1);
assert.equal(review.possibleOverlapCeiling,10000);
assert.deepEqual(review.groups.map(x=>[x.reason,x.maxOverlap,x.expenseCount,x.purchaseCount,x.legacy]),[
 ['sameTotal',5000,1,2,true],['sameAmount',4000,2,1,false],['sameDay',1000,1,1,false]
]);
assert.deepEqual(R.scenario(review,[]),{adjustment:0,selected:0,simulationOnly:true});
assert.deepEqual(R.scenario(review,['2026-11-01','2026-11-03']),{adjustment:6000,selected:2,simulationOnly:true});
assert.throws(()=>R.scenario(review,['2026-11-01','2026-11-01']));
assert.throws(()=>R.scenario(review,['2026-11-04']));
assert.throws(()=>R.review({...data,events:[...data.events,{...a,cents:5}]},'2026-11'));
assert.throws(()=>R.review({...data,events:[e('bad','2026-11-01',-1)]},'2026-11'));
assert.throws(()=>R.review(data,'2026-13'));
assert.equal(R.review(data,'2026-10').groups.length,0);
assert.equal(R.review(data,'2026-12').possibleOverlapCeiling,100);
assert.equal(JSON.stringify(data),original);
console.log('Conciliação: agrupamento, valores iguais, divergentes, eventos repetidos, limites, isolamento mensal e simulação sem alteração aprovados.');

assert.deepEqual(review.groups[0].expenseItems,[{id:'a',cents:5000,legacy:true}]);
assert.deepEqual(review.groups[0].purchaseItems,[{id:'p1',cents:2000,legacy:false,product:'Açaí fictício',quantity:2},{id:'p2',cents:3000,legacy:false,product:'',quantity:null}]);
for(const group of review.groups){assert.equal(group.expenseItems.reduce((n,e)=>n+e.cents,0),group.expenses);assert.equal(group.purchaseItems.reduce((n,e)=>n+e.cents,0),group.purchases)}
assert.equal(JSON.stringify(data),original);
console.log('Composição da conciliação: referências, produtos, quantidades, totais e exclusão de eventos repetidos aprovados.');
