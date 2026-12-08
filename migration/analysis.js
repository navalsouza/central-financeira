/* Análises gerenciais sobre a consolidação. Não modifica dados nem fabrica meses ausentes. */
(function(root){'use strict';
const check=(ok,m)=>{if(!ok)throw Error(m)};
const mean=(a,k)=>a.reduce((n,x)=>n+x[k],0)/a.length;
const previous=m=>{const [y,n]=m.split('-').map(Number);return n===1?(y-1)+'-12':y+'-'+String(n-1).padStart(2,'0')};
const variation=(a,b)=>b===0||b==null?null:(a-b)/Math.abs(b)*100;
function analyze(data,selected){
 check(data?.schema==='central-integrated-v1','Dados consolidados obrigatórios.');
 const months=[...new Set(data.events.map(e=>e.date.slice(0,7)))].sort();
 const monthly=months.map(m=>root.CentralIntegrated.summary(data,m));
 if(!months.length)return {months:[],monthly:[],current:null,previous:null,variations:null,seasonality:[],vacation:{available:false,reason:'Sem histórico.'},warnings:data.warnings||[]};
 const month=selected||months.at(-1);check(months.includes(month),'Competência sem registros.');
 const current=monthly.find(x=>x.month===month),prior=monthly.find(x=>x.month===previous(month))||null;
 const variations=prior?{sales:current.salesRecorded&&prior.salesRecorded?variation(current.sale,prior.sale):null,operatingResult:current.resultKnown&&prior.resultKnown?variation(current.operatingResult,prior.operatingResult):null,marginPoints:current.margin==null||prior.margin==null?null:current.margin-prior.margin,cmv:current.consumptionRecorded&&prior.consumptionRecorded?variation(current.stockConsumed,prior.stockConsumed):null}:null;
 const dailySales=new Map();for(const e of data.events){if(e.kind==='sale')dailySales.set(e.date,(dailySales.get(e.date)||0)+e.cents)}
 // Sem pressupor fechamento mensal completo: sazonalidade é descritiva, não previsão.
 const groups=new Map();for(const x of monthly.filter(x=>x.resultKnown)){const k=x.month.slice(5);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(x)}
 const seasonality=[...groups].map(([monthNumber,rows])=>({monthNumber,observations:rows.length,averageSales:Math.round(mean(rows,'sale')),averageResult:Math.round(mean(rows,'operatingResult')),averageMargin:rows.filter(x=>x.margin!==null).length?mean(rows.filter(x=>x.margin!==null),'margin'):null})).sort((a,b)=>a.monthNumber.localeCompare(b.monthNumber));
 const repeated=seasonality.filter(x=>x.observations>=2);
 const vacation={available:false,reason:repeated.length<3?'Histórico insuficiente: são necessários pelo menos três meses do calendário com repetição em dois anos.':'A completude dos meses não foi confirmada. Valide os fechamentos antes de sugerir férias.',candidate:repeated.length>=3?[...repeated].sort((a,b)=>a.averageResult-b.averageResult||a.averageSales-b.averageSales)[0]:null};
 const ranking=key=>[...monthly].filter(x=>x[key]!=null&&(key==='sale'?x.salesRecorded:x.resultKnown)).sort((a,b)=>b[key]-a[key]||a.month.localeCompare(b.month)).map(x=>({month:x.month,value:x[key]}));
 let accumulated=0;const total=current.costs.reduce((n,x)=>n+x.cents,0);const abc=current.costs.map(x=>{const prior=total?accumulated/total:0;accumulated+=x.cents;return {...x,share:total?x.cents/total*100:0,accumulated:total?accumulated/total*100:0,abc:prior<.8?'A':prior<.95?'B':'C'}});
 const alerts=[];if(!current.salesRecorded)alerts.push('Sem lançamentos de vendas nesta competência: faturamento e lucro não apurados. Não interprete ausência de registros como prejuízo.');if(!current.consumptionRecorded)alerts.push('Sem CMV registrado: resultado não apurado até conferir o consumo.');if(!prior)alerts.push('Mês anterior sem registros; comparação indisponível.');if(current.estimatedCash===null)alerts.push('Caixa histórico sem comprovação das datas de pagamento e recebimento.');if(current.margin!==null&&current.margin<0)alerts.push('Resultado operacional negativo no período.');if(variations?.marginPoints<0)alerts.push('Margem inferior à do mês anterior; confira CMV e despesas.');if(!current.stockConsumed)alerts.push('Sem consumo comercial registrado no mês; confirme cobertura do estoque.');alerts.push('Resultados históricos podem conter meses incompletos; confira fechamentos.');
 return {months,monthly,current,previous:prior,variations,seasonality,vacation,rankings:{sales:ranking('sale'),result:ranking('operatingResult'),margin:ranking('margin')},abc,alerts,warnings:data.warnings||[],salesDays:dailySales.size};
}
function daily(data,month){
 check(data?.schema==='central-integrated-v1'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(month),'Competência inválida.');const rows=new Map(),seen=new Map();
 for(const e of data.events){if(e.date.slice(0,7)!==month)continue;const key=e.origin+'|'+e.id,signature=JSON.stringify(e);if(seen.has(key)){check(seen.get(key)===signature,'Evento conflitante.');continue}seen.set(key,signature);if(!['sale','stockConsumed','laborAccrued','expense'].includes(e.kind))continue;const r=rows.get(e.date)||{date:e.date,sale:0,stockConsumed:0,laborAccrued:0,expense:0,salesRecorded:false,consumptionRecorded:false};r[e.kind]+=e.cents;if(e.kind==='sale')r.salesRecorded=true;if(e.kind==='stockConsumed')r.consumptionRecorded=true;rows.set(e.date,r)}
 return [...rows.values()].sort((a,b)=>a.date.localeCompare(b.date)).map(r=>({...r,resultKnown:r.salesRecorded&&r.consumptionRecorded,operatingResult:r.sale-r.stockConsumed-r.laborAccrued-r.expense}));
}
function annual(monthly){const groups=new Map();for(const r of monthly){const year=r.month.slice(0,4),y=groups.get(year)||{year,months:0,salesMonths:0,consumptionMonths:0,complete:0,sale:0,stockConsumed:0,operatingResult:0};y.months++;if(r.salesRecorded)y.salesMonths++;if(r.consumptionRecorded)y.consumptionMonths++;if(r.resultKnown)y.complete++;for(const k of ['sale','stockConsumed','operatingResult'])y[k]+=r[k];groups.set(year,y)}return [...groups.values()].sort((a,b)=>a.year.localeCompare(b.year)).map(y=>({...y,resultKnown:y.months===12&&y.complete===12}))}
root.CentralAnalysis={analyze,daily,annual};
})(globalThis);
