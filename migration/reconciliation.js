/* Read-only reconciliation clues, not evidence of a duplicated accounting entry. */
(function(root){'use strict';
const check=(v,m)=>{if(!v)throw Error(m)};
const add=(a,b)=>{const n=a+b;check(Number.isSafeInteger(n)&&n>=0,'Total de conciliação inválido.');return n};
function review(data,month){
 check(data?.schema==='central-integrated-v1'&&Array.isArray(data.events)&&/^\d{4}-(0[1-9]|1[0-2])$/.test(month),'Competência inválida.');
 const days=new Map(),seen=new Map();
 for(const e of data.events){
  if(!e.date.startsWith(month+'-')||!((e.origin==='barraca'&&e.kind==='expense')||(e.origin==='estoque'&&e.kind==='stockPurchased')))continue;
  check(typeof e.id==='string'&&Number.isSafeInteger(e.cents)&&e.cents>=0,'Lançamento inválido.');
  const key=e.origin+'|'+e.id,signature=JSON.stringify(e);
  if(seen.has(key)){check(seen.get(key)===signature,'Lançamento conflitante.');continue}seen.set(key,signature);
  if(!e.cents)continue;
  const d=days.get(e.date)||{expenses:[],purchases:[]};
  d[e.kind==='expense'?'expenses':'purchases'].push(e);days.set(e.date,d);
 }
 const groups=[];
 for(const [date,d] of [...days].sort((a,b)=>a[0].localeCompare(b[0]))){
  if(!d.expenses.length||!d.purchases.length)continue;
  const purchases=d.purchases.reduce((n,e)=>add(n,e.cents),0),expenses=d.expenses.reduce((n,e)=>add(n,e.cents),0);
  // Group by day; do not invent one-to-one links or count the same purchase twice.
  const amounts=new Set(d.purchases.map(e=>e.cents));
  const exact=d.expenses.some(e=>amounts.has(e.cents));
  const totalMatch=expenses===purchases;
  const detail=e=>({id:e.id,cents:e.cents,legacy:e.legacy===true,...(e.kind==='stockPurchased'?{product:typeof e.product==='string'?e.product:'',quantity:Number.isFinite(e.quantity)?e.quantity:null}:{})});
  groups.push({date,expenses,purchases,expenseCount:d.expenses.length,purchaseCount:d.purchases.length,legacy:d.expenses.some(e=>e.legacy===true),reason:totalMatch?'sameTotal':exact?'sameAmount':'sameDay',maxOverlap:Math.min(expenses,purchases),expenseItems:d.expenses.map(detail),purchaseItems:d.purchases.map(detail)});
 }
 const strong=groups.filter(g=>g.reason!=='sameDay');
 const overlap=groups.reduce((n,g)=>add(n,g.maxOverlap),0);
 return {month,groups,exactDays:strong.length,otherDays:groups.length-strong.length,possibleOverlapCeiling:overlap};
}
function scenario(report,selectedDates){
 check(report&&Array.isArray(report.groups)&&Array.isArray(selectedDates)&&new Set(selectedDates).size===selectedDates.length,'Seleção inválida.');
 let adjustment=0;for(const date of selectedDates){const g=report.groups.find(x=>x.date===date);check(g,'Data não disponível.');adjustment=add(adjustment,g.maxOverlap)}
 return {adjustment,selected:selectedDates.length,simulationOnly:true};
}
root.CentralReconciliation={review,scenario};
})(globalThis);
