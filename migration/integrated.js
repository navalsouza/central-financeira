/* Consolidação somente leitura de estados validados da Barraca e do Estoque.
 * Não mistura finanças pessoais, capital, consumo reembolsável e CMV.
 * O caixa histórico não é inferido quando faltam datas de pagamento/recebimento.
 */
(function(root){'use strict';
const check=(v,m)=>{if(!v)throw Error(m)};
const integer=n=>{check(Number.isSafeInteger(n)&&n>=0,'Valor em centavos inválido.');return n};
const money=n=>{const c=Math.round(n*100);check(typeof n==='number'&&Number.isFinite(n)&&Math.abs(n*100-c)<0.00001,'Valor monetário inválido.');return integer(c)};
const day=n=>{check(typeof n==='number'&&Number.isFinite(n)&&n>0&&n<100000,'Data de origem inválida.');return new Date((Math.floor(n)-25569)*86400000).toISOString().slice(0,10)};
const kinds=['sale','laborAccrued','laborPaid','expense','stockConsumed','stockPurchased','reimbursable','personal','reimbursementReceived','contribution','withdrawal','asset','legacyAdvance','legacyInvestment','legacyExpenseDetail'];
function collect(barraca,estoque){
 check(!estoque?.archive?.products?.some(p=>p.id==='p-homologacao'),'Estoque de homologação não pode integrar resultados reais.');
 root.BarracaBusiness.verify(barraca);check(barraca.archive,'Histórico da Barraca obrigatório.');
 const stock=root.EstoqueFIFO.replay(estoque),events=[],warnings=[];
 const add=(origin,id,date,kind,cents,extra={})=>{integer(cents);check(typeof date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date),'Data inválida.');events.push({origin,id,date,kind,cents,...extra})};
 const b=(...a)=>add('barraca',...a),s=(...a)=>add('estoque',...a);
 for(const x of barraca.archive.history){
  const extra={legacy:true};b(x.id+'-sale',x.date,'sale',x.sales,extra);b(x.id+'-labor',x.date,'laborAccrued',x.labor,extra);b(x.id+'-expense',x.date,'expense',x.expense,extra);
  if(x.advance)b(x.id+'-advance',x.date,'legacyAdvance',x.advance,extra);
 }
 for(const [i,a] of (barraca.archive.raw.Despesas||[]).slice(1).entries()){if(a[0]==null||a[0]==='')continue;const d=root.BarracaLegacy.date(a[0]);b('legacy-expense-detail-'+i,d,'legacyExpenseDetail',money(a[3]),{legacy:true});}
 for(const [i,a] of (barraca.archive.raw.Investimentos||[]).slice(1).entries()){if(a[0]==null||a[0]==='')continue;const d=root.BarracaLegacy.date(a[0]);b('legacy-investment-'+i,d,'legacyInvestment',money(a[3]),{legacy:true});}
 if(events.some(e=>e.kind==='legacyExpenseDetail'))warnings.push('Despesas detalhadas antigas preservadas separadamente; confira correspondência com o fechamento diário antes de somar.');
 for(const x of barraca.sales)b(x.id+'-sale',x.date,'sale',x.amount);
 for(const x of barraca.expenses)b(x.id+'-expense',x.date,'expense',x.amount);
 for(const x of barraca.investments)b(x.id+'-capital',x.date,x.kind,x.amount);
 for(const x of barraca.labor.shifts)b(x.id+'-labor',x.date,'laborAccrued',x.rate+x.extra-x.discount);
 for(const x of barraca.labor.payments)b(x.id+'-cash',x.date,'laborPaid',x.amount);
 for(const x of estoque.archive.raw.Movimentacoes.slice(1).filter(r=>r[0])){
  const type=String(x[2]).toUpperCase(),tag=String(x[10]||'').match(/\[FINALIDADE:([^\]]+)\]/i)?.[1]?.toUpperCase();
  let kind;if(type==='ENTRADA')kind='stockPurchased';else if(type==='SAIDA'&&tag==='CONSUMO_BARRACA')kind='stockConsumed';else if(type==='SAIDA'&&tag==='REEMBOLSAVEL')kind='reimbursable';else if(type==='SAIDA'&&tag==='PESSOAL')kind='personal';else{warnings.push('Movimento histórico com finalidade não confirmada: '+String(x[0]));continue}
  s('legacy-move-'+x[0],day(x[1]),kind,money(x[8]),{legacy:true,productId:String(x[3]),product:String(x[4]),quantity:x[6]});
 }
 for(const x of stock.moves){const kind=x.type==='ENTRADA'?'stockPurchased':({BUSINESS:'stockConsumed',REIMBURSABLE:'reimbursable',PERSONAL:'personal'}[x.purpose]);check(kind,'Finalidade inválida.');s('move-'+x.id,x.date,kind,x.cost,{productId:x.productId,product:stock.products.find(p=>p.id===x.productId)?.name||'',quantity:x.quantity/1000})}
 for(const x of stock.reimbursements.filter(x=>x.paidDate))s('receipt-'+x.id,x.paidDate,'reimbursementReceived',x.cost);
 for(const x of stock.legacyReimbursements.filter(x=>x.settlementDate))s('legacy-receipt-'+x.id,x.settlementDate,'reimbursementReceived',x.cost);
 if(stock.quarantine.length)warnings.push('Lotes em conferência: '+stock.quarantine.length+'. Seu valor não integra o saldo utilizável.');
 const unique=new Set();for(const e of events){const k=e.origin+'|'+e.id;check(!unique.has(k),'ID de evento repetido: '+k);unique.add(k)}
 return {schema:'central-integrated-v1',events,warnings,coverage:{barracaCutover:barraca.cutover,estoqueCutover:estoque.cutover},inventory:{activeProducts:stock.products.filter(p=>p.active).length,openLots:stock.lots.filter(l=>l.remaining>0).length,valueCents:stock.balances.reduce((n,x)=>n+x.cost,0),quarantineCents:stock.quarantine.reduce((n,x)=>n+Math.round(x.remaining*x.unitCents/1000),0),pendingReimbursements:[...stock.legacyReimbursements,...stock.reimbursements].filter(x=>x.status==='PENDENTE').reduce((n,x)=>n+x.cost,0)}};
}
function summary(data,month){
 check(data?.schema==='central-integrated-v1'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(month),'Competência inválida.');
 const v=Object.fromEntries(kinds.map(k=>[k,0])),seen=new Map(),costs=new Map();let historical=false,salesRecorded=false,consumptionRecorded=false;
 for(const e of data.events){check(kinds.includes(e.kind),'Evento desconhecido.');integer(e.cents);const key=e.origin+'|'+e.id,signature=JSON.stringify(e);if(seen.has(key)){check(seen.get(key)===signature,'Evento conflitante.');continue}seen.set(key,signature);if(e.date.slice(0,7)!==month)continue;v[e.kind]+=e.cents;if(e.kind==='sale')salesRecorded=true;if(e.kind==='stockConsumed')consumptionRecorded=true;if(e.legacy)historical=true;if(e.kind==='stockConsumed'){const k=e.productId;const x=costs.get(k)||{productId:k,product:e.product,cents:0,quantity:0};x.cents+=e.cents;x.quantity+=e.quantity;costs.set(k,x)}}
 const gross=v.sale-v.stockConsumed,operatingResult=gross-v.laborAccrued-v.expense;
 const fullNewPeriod=!!data.coverage.barracaCutover&&!!data.coverage.estoqueCutover&&month+'-01'>=data.coverage.barracaCutover&&month+'-01'>=data.coverage.estoqueCutover&&!historical;
 const estimatedCash=fullNewPeriod&&salesRecorded?v.sale-v.laborPaid-v.expense-v.stockPurchased+v.reimbursementReceived+v.contribution-v.withdrawal-v.asset:null;
 return {...v,month,gross,operatingResult,salesRecorded,consumptionRecorded,resultKnown:salesRecorded&&consumptionRecorded,margin:salesRecorded&&consumptionRecorded&&v.sale?operatingResult/v.sale*100:null,estimatedCash,cashStatus:fullNewPeriod&&salesRecorded?'estimado: vendas e compras consideradas recebidas/pagas no dia':'histórico ou período de transição: caixa não comprovado',costs:[...costs.values()].sort((a,b)=>b.cents-a.cents),warnings:data.warnings};
}
root.CentralIntegrated={collect,summary};
})(globalThis);
