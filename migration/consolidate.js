/* Consolidação por competência e por caixa. Valores em centavos; eventos imutáveis e identificados. */
(function(root){'use strict';
const kinds=new Set(['sale','otherExpense','laborAccrued','laborPaid','stockConsumed','stockPurchased','otherCashExpense']);
const check=(v,m)=>{if(!v)throw Error(m)};
function summarize(events,month){
 check(/^\d{4}-(0[1-9]|1[0-2])$/.test(month),'Competência inválida.');
 const seen=new Map(),v={sale:0,otherExpense:0,laborAccrued:0,laborPaid:0,stockConsumed:0,stockPurchased:0,otherCashExpense:0};
 for(const e of events){check(e&&typeof e.id==='string'&&e.id.length&&typeof e.origin==='string'&&e.origin.length&&kinds.has(e.kind),'Evento inválido.');
 check(Number.isSafeInteger(e.cents)&&e.cents>=0,'Valor inválido.');
 check(typeof e.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(e.date)&&Number.isFinite(+new Date(e.date+'T00:00:00Z'))&&new Date(e.date+'T00:00:00Z').toISOString().slice(0,10)===e.date,'Data inválida.');
 const key=e.origin+'|'+e.id,signature=JSON.stringify([e.kind,e.date,e.cents]);if(seen.has(key)){check(seen.get(key)===signature,'Conflito de evento: '+key);continue}seen.set(key,signature);
 if(e.date.slice(0,7)===month)v[e.kind]+=e.cents;
 }
 return {...v,month,operatingResult:v.sale-v.otherExpense-v.laborAccrued-v.stockConsumed,cashResult:v.sale-v.otherCashExpense-v.laborPaid-v.stockPurchased};
}
root.CentralMigration={summarize};
})(globalThis);
