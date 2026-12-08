/* Metas e fechamentos versionados; apenas dados gerenciais, sem alteração das fontes. */
(function(root){'use strict';
const check=(v,m)=>{if(!v)throw Error(m)},clone=x=>JSON.parse(JSON.stringify(x));
const month=x=>{check(typeof x==='string'&&/^(20\d\d|2100)-(0[1-9]|1[0-2])$/.test(x),'Competência inválida.');return x};
const kinds=['FATURAMENTO','RESULTADO','MARGEM'],integer=x=>{check(Number.isSafeInteger(x),'Valor inválido.');return x};
const id=x=>{check(typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x),'ID inválido.');return x};
const stamp=x=>{check(typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x,'Data de registro inválida.');return x};
const note=x=>{check(typeof x==='string'&&x.length<=1000,'Observação inválida.');return x};
const metrics=['sale','laborAccrued','expense','stockConsumed','stockPurchased','operatingResult','legacyInvestment','contribution','withdrawal','asset'];
function empty(){return {schema:'central-management-v1',events:[]}}
function replay(s){
 check(s?.schema==='central-management-v1'&&Array.isArray(s.events)&&s.events.length<=10000,'Arquivo gerencial inválido.');
 const goals=new Map(),closures=new Map(),seen=new Set();let last='';
 for(const e of s.events){id(e.id);check(!seen.has(e.id),'ID duplicado.');seen.add(e.id);stamp(e.at);check(e.at>=last,'Ordem de registros inválida.');last=e.at;month(e.month);note(e.note);
  if(e.type==='goal'){check(kinds.includes(e.kind),'Tipo de meta inválido.');integer(e.target);check(e.target>=0&&(e.kind!=='MARGEM'||e.target<=10000),'Meta inválida.');goals.set(e.month+'|'+e.kind,clone(e))}
  else if(e.type==='close'){check(e.confirmed===true,'Conferência explícita obrigatória.');check(e.month<e.at.slice(0,7),'Só é possível fechar mês encerrado.');check(e.snapshot&&typeof e.snapshot==='object','Resumo ausente.');for(const k of metrics)integer(e.snapshot[k]);check(e.snapshot.operatingResult===e.snapshot.sale-e.snapshot.laborAccrued-e.snapshot.expense-e.snapshot.stockConsumed,'Resultado não confere.');check(e.snapshot.margin===null?e.snapshot.sale===0:typeof e.snapshot.margin==='number'&&Number.isFinite(e.snapshot.margin)&&Math.abs(e.snapshot.margin-e.snapshot.operatingResult/e.snapshot.sale*100)<1e-8,'Margem não confere.');check(typeof e.source==='string'&&e.source.length<=200,'Origem inválida.');const history=closures.get(e.month)||[];check(e.parent===(history.at(-1)?.id||null),'Versão de fechamento divergente.');history.push(clone(e));closures.set(e.month,history)}
  else throw Error('Ação desconhecida.');
 }
 return {goals:[...goals.values()],closures:[...closures.values()].flat()};
}
function apply(s,c){replay(s);const n={...clone(s),events:[...clone(s.events),clone(c)]};replay(n);return n}
function snapshot(r){const out=Object.fromEntries(metrics.map(k=>[k,integer(r[k]??0)]));out.margin=r.margin;return out}
function close(s,data,m,{id:uid,at,source,note:obs,confirmed}){
 const prior=replay(s).closures.filter(e=>e.month===m).at(-1);
 check(data.events.some(e=>e.date.slice(0,7)===m),'Competência sem registros.');
 const r=root.CentralIntegrated.summary(data,m);check(r.resultKnown,'Fechamento bloqueado: faltam registros de vendas ou consumo comercial.');
 return apply(s,{type:'close',id:uid,month:m,at,source,note:obs,confirmed,parent:prior?.id||null,snapshot:snapshot(r)})
}
function goals(s,r){return replay(s).goals.filter(x=>x.month===r.month).map(g=>{const actual=g.kind==='FATURAMENTO'?(r.salesRecorded?r.sale:null):g.kind==='RESULTADO'?(r.resultKnown?r.operatingResult:null):r.margin===null?null:Math.round(r.margin*100);return {...g,actual,progress:actual===null||g.target===0?null:actual/g.target*100,status:actual===null?'SEM BASE':actual>=g.target?'ATINGIDA':'ABAIXO'}})}
function forecast(s,months,base){
 const closed=replay(s).closures;const map=new Map();for(const c of closed)if(c.month<=base)map.set(c.month,c);
 const rows=[...map.values()].sort((a,b)=>a.month.localeCompare(b.month)).slice(-6);
 if(rows.length<3)return {available:false,reason:'São necessários pelo menos três fechamentos mensais conferidos para projetar.'};
 const avg=k=>rows.reduce((n,c)=>n+c.snapshot[k],0)/rows.length;
 const sale=avg('sale'),cost=avg('laborAccrued')+avg('expense')+avg('stockConsumed');
 const variable=avg('stockConsumed'),fixed=cost-variable;
 const next=m=>{let [y,n]=m.split('-').map(Number);if(++n===13){n=1;y++}return y+'-'+String(n).padStart(2,'0')};
 let m=base;const future=[];
 for(let i=0;i<months;i++){m=next(m);const scenarios={};for(const [k,f] of [['conservador',.9],['referencia',1],['otimista',1.1]]){const revenue=Math.round(sale*f),result=revenue-Math.round(variable*f)-Math.round(fixed);scenarios[k]={revenue,result,margin:revenue?result/revenue*100:null}}future.push({month:m,scenarios})}
 return {available:true,observations:rows.length,reason:'Cenários ilustrativos com média dos fechamentos; CMV proporcional às vendas, demais custos constantes. Não são previsões garantidas.',future}
}
function price(r,change,volume){check(Number.isFinite(change)&&change>=-99&&change<=500&&Number.isFinite(volume)&&volume>=-100&&volume<=500,'Percentual fora do limite.');check(r.resultKnown&&r.sale>0,'Faturamento ou consumo insuficiente para simulação.');const f=1+volume/100,revenue=Math.round(r.sale*(1+change/100)*f),cmv=Math.round(r.stockConsumed*f),result=revenue-cmv-r.laborAccrued-r.expense;return {revenue,cmv,result,margin:revenue?result/revenue*100:null,delta:result-r.operatingResult}}
root.CentralManagement={empty,replay,apply,close,goals,forecast,price,snapshot};
})(globalThis);
