(()=>{'use strict';
const $=id=>document.getElementById(id),C=CentralIntegrated,A=CentralAnalysis,money=n=>n==null?'Não comprovado':(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}),pct=n=>n==null?'Sem base':n.toLocaleString('pt-BR',{maximumFractionDigits:2,minimumFractionDigits:1})+'%',text=(id,s)=>$(id).textContent=s;
let smartPending={};let data=null,source='',busy=false,revision=0,auth=null,reader=null,auto=false,cloudBusy=false,epoch=0;let sheetAuth=null,sheetReader=null,sheetBusy=false;let stockToken=null,productionReader=null,productionAuto=false,productionBusy=false,productionEpoch=0,productionIssue='';const M=CentralManagement;let management=M.empty(),managementDirty=false,vault=null,vaultBusy=false;
function displayDate(value){return typeof value==='string'?value.replace(/^(\d{4})-(\d{2})-(\d{2})$/,'$3/$2/$1'):value}
function displayMonth(value){return typeof value==='string'?value.replace(/^(\d{4})-(\d{2})$/,'$2/$1'):value}
function displayTimestamp(value){return typeof value==='string'?value.slice(0,19).replace(/^(\d{4})-(\d{2})-(\d{2})T/,'$3/$2/$1 '):value}
function row(id,cells){const tr=document.createElement('tr');for(const v of cells){const td=document.createElement('td');td.textContent=String(v??'—');tr.append(td)}$(id).append(tr)}
function cards(id,items){const el=$(id);el.replaceChildren();for(const [label,value] of items){const div=document.createElement('div');div.className='kpi';div.textContent=label;const b=document.createElement('strong');b.textContent=String(value);div.append(b);el.append(div)}}
const displayMetric=(r,k)=>k==='sale'&&!r.salesRecorded||k==='stockConsumed'&&!r.consumptionRecorded||k==='operatingResult'&&!r.resultKnown||['laborAccrued','expense'].includes(k)&&!r.salesRecorded?null:r[k];
function panel(id){$(id).open=true}
function clear({keepFiles=false,keepProductionAuth=false}={}){revision++;epoch++;auto=false;productionAuto=false;productionEpoch++;if(!keepProductionAuth){stockToken=null;sheetAuth?.disconnect();}refreshProduction();refreshCloud();data=null;source='';$('dashboard').hidden=true;$('smartPrint').disabled=true;for(const id of ['month','kpis','comparison','historyRows','bars','stockKpis','costRows','seasonRows','alertRows','changeRows','rankRows','goalRows','closureRows','forecastRows','priceKpis','dailyRows','annualRows','healthKpis','healthNotes','reconcileKpis','reconcileRows'])$(id).replaceChildren();for(const id of ['sourceReceipt','sourceLabel','cashNote','vacationText','forecastNote','reconcileStatus','reconcileScenario'])text(id,'');if(!keepFiles){$('bFile').value='';$('eFile').value='';smartPending={};text('smartStatus','')}paintSiaShared();text('status',managementDirty?'Dados das fontes removidos. Registros gerenciais não exportados permanecem na memória.':'Dados das fontes removidos.');}
function deepSafe(x){let count=0;function scan(v,d){if(++count>500000||d>40)throw Error('Arquivo excede limite de estrutura.');if(v&&typeof v==='object')for(const k of Object.keys(v)){if(['__proto__','constructor','prototype'].includes(k))throw Error('Chave inválida no arquivo.');scan(v[k],d+1)}else if(typeof v==='number'&&!Number.isFinite(v))throw Error('Número inválido.')}scan(x,0);return x}
async function parse(id){const f=$(id).files[0];if(!f)throw Error('Selecione os dois backups.');if(f.size>6*1024*1024)throw Error('Arquivo excede 6 MiB.');return deepSafe(JSON.parse(await f.text()))}
function display(d,label){text('sourceReceipt','');const selected=data&&source===label?$('month').value:null;data=d;source=label;$('month').replaceChildren();const r=A.analyze(d);for(const m of r.months){const o=document.createElement('option');o.value=m;o.textContent=displayMonth(m);$('month').append(o)}if(!r.current){clear();throw Error('Não há competências com registros.')} $('month').value=r.months.includes(selected)?selected:r.current.month;$('dashboard').hidden=false;render();paintSiaShared();refreshProduction();if(!selected){panel('history');$('sourceSettings').open=false;}text('status',label+' — '+d.events.length+' eventos validados, '+r.months.length+' competências.');}
function bars(rows){const out=$('bars');out.replaceChildren();const max=Math.max(1,...rows.flatMap(r=>[Math.abs(r.sale),Math.abs(r.operatingResult)]));for(const r of rows){const line=document.createElement('div');line.className='barRow';const name=document.createElement('span');name.textContent=displayMonth(r.month);const track=document.createElement('div');track.className='track';for(const [label,v,cl] of [['Faturamento',displayMetric(r,'sale'),''],['Resultado',displayMetric(r,'operatingResult'),' result'+(r.operatingResult<0?' negative':'')]]){if(v===null){const missing=document.createElement('small');missing.textContent=label+': não apurado';track.append(missing);continue}const bar=document.createElement('div');bar.className='bar'+cl;bar.title=label+': '+money(v);bar.setAttribute('aria-label',bar.title);const fill=document.createElement('span');fill.style.width=(Math.abs(v)/max*100)+'%';bar.append(fill);track.append(bar)}line.append(name,track);out.append(line)}}
function render(){if(!data)return;const a=A.analyze(data,$('month').value),r=a.current,p=a.previous;
text('sourceLabel',source+' • competência '+displayMonth(r.month));
$('detailedResult')?.parentElement?.classList.toggle('is-pending',!r.resultKnown);
$('detailedResult')?.parentElement?.classList.toggle('is-negative',r.resultKnown&&r.operatingResult<0);
text('detailedResult',r.resultKnown?money(displayMetric(r,'operatingResult')):'Não apurado');
text('detailedResultNote',r.resultKnown?(r.margin!=null?'Margem operacional: '+pct(r.margin):'Resultado das fontes consultadas.'):'As fontes ainda não comprovam o resultado desta competência.');
cards('kpis',[['Faturamento',money(displayMetric(r,'sale'))],['CMV',money(displayMetric(r,'stockConsumed'))],['Funcionários',money(displayMetric(r,'laborAccrued'))],['Outras despesas',money(displayMetric(r,'expense'))],['Compras de estoque',money(r.stockPurchased)],['Caixa estimado',money(r.estimatedCash)]]);
text('cashNote',(!r.resultKnown?'ATENÇÃO: '+(!r.salesRecorded?'sem vendas registradas. ':'')+(!r.consumptionRecorded?'sem consumo comercial registrado. ':'')+'Resultado não apurado. ':'')+r.cashStatus+'. Compras e CMV são separados; retiradas reembolsáveis não entram no CMV comercial.');
const v=a.variations;cards('comparison',[['Faturamento',pct(v?.sales)],['Lucro',pct(v?.operatingResult)],['Margem',v?.marginPoints==null?'Sem base':v.marginPoints.toFixed(2)+' p.p.'],['CMV',pct(v?.cmv)]]);
$('historyRows').replaceChildren();for(const x of a.monthly)row('historyRows',[displayMonth(x.month),money(displayMetric(x,'sale')),money(displayMetric(x,'stockConsumed')),money(displayMetric(x,'laborAccrued')),money(displayMetric(x,'expense')),money(displayMetric(x,'operatingResult')),pct(x.margin),money(x.stockPurchased)]);bars(a.monthly);
const i=data.inventory;cards('stockKpis',[['Produtos ativos',i.activeProducts],['Lotes abertos',i.openLots],['Estoque utilizável',money(i.valueCents)],['Valor em conferência',money(i.quarantineCents)],['Reembolsos pendentes',money(i.pendingReimbursements)]]);
$('costRows').replaceChildren();for(const x of a.abc)row('costRows',[x.product,money(x.cents),pct(x.share),pct(x.accumulated),x.abc]);if(!a.abc.length)row('costRows',['Sem consumo comercial registrado','—','—','—','—']);
$('seasonRows').replaceChildren();for(const x of a.seasonality)row('seasonRows',[x.monthNumber,x.observations,money(x.averageSales),money(x.averageResult),pct(x.averageMargin)]);
text('vacationText',a.vacation.reason+(a.vacation.candidate?' Indício descritivo: mês '+a.vacation.candidate.monthNumber+', sem recomendação definitiva.':''));
$('alertRows').replaceChildren();for(const t of [...a.alerts,...a.warnings]){const li=document.createElement('li');li.textContent=t;$('alertRows').append(li)}
$('changeRows').replaceChildren();for(const [label,k] of [['Faturamento','sale'],['CMV','stockConsumed'],['Funcionários','laborAccrued'],['Despesas','expense'],['Lucro operacional','operatingResult'],['Compras','stockPurchased']])row('changeRows',[label,p?money(displayMetric(p,k)):'Sem base',money(displayMetric(r,k)),p&&displayMetric(r,k)!==null&&displayMetric(p,k)!==null?money(r[k]-p[k]):'Sem base']);
$('rankRows').replaceChildren();const key=$('rankBy').value||'sales';for(const [idx,x] of a.rankings[key].entries())row('rankRows',[idx+1,displayMonth(x.month),key==='margin'?pct(x.value):money(x.value)]);renderManagement(r);renderCoverage(a,r);renderReconciliation(r);
}

function renderReconciliation(r){
 const R=globalThis.CentralReconciliation,report=R.review(data,r.month),selected=new Set(),target=$('reconcileRows');target.replaceChildren();
 cards('reconcileKpis',[['Dias com compras e despesas',report.groups.length],['Coincidência de valor',report.exactDays],['Outros dias coincidentes',report.otherDays],['Limite teórico de sobreposição',money(report.possibleOverlapCeiling)]]);
 text('reconcileStatus',report.groups.length?'Coincidências não comprovam duplicidade. Compare notas, recibos e fechamentos antes de qualquer ajuste.':'Não há coincidência de data neste mês. Isso não exclui duplicidades em datas diferentes.');
 const update=()=>{const s=R.scenario(report,[...selected]);text('reconcileScenario',r.resultKnown?'Cenário hipotético: '+money(r.operatingResult+s.adjustment)+' de resultado, se todo o limite selecionado fosse duplicado ('+money(s.adjustment)+'). Não altera o resultado registrado.':'Resultado sem base suficiente. Limite hipotético selecionado: '+money(s.adjustment)+'.')};
 for(const g of report.groups){
  const tr=document.createElement('tr'),td=document.createElement('td'),input=document.createElement('input');input.type='checkbox';input.setAttribute('aria-label','Simular '+displayDate(g.date));input.onchange=()=>{if(input.checked)selected.add(g.date);else selected.delete(g.date);update()};td.append(input);tr.append(td);
  for(const v of [displayDate(g.date),money(g.expenses),money(g.purchases),g.reason==='sameTotal'?'Totais iguais':g.reason==='sameAmount'?'Valor individual igual':'Apenas mesma data',g.legacy?'Fechamento histórico':'Registros novos',money(g.maxOverlap)]){const cell=document.createElement('td');cell.textContent=v;tr.append(cell)}
  const cell=document.createElement('td'),details=document.createElement('details'),title=document.createElement('summary');title.textContent='Ver lançamentos ('+(g.expenseCount+g.purchaseCount)+')';details.append(title);
  for(const [label,items] of [['Despesas da Barraca',g.expenseItems],['Compras do Estoque',g.purchaseItems]]){
   const heading=document.createElement('strong');heading.textContent=label;details.append(heading);
   const list=document.createElement('ul');for(const item of items){const li=document.createElement('li');li.textContent=[item.product||'',item.quantity==null?'':'Quantidade: '+String(item.quantity),money(item.cents),item.legacy?'Histórico':'Atual','Ref. '+item.id].filter(Boolean).join(' · ');list.append(li)}details.append(list);
  }
  cell.append(details);tr.append(cell);target.append(tr);
 }
 update();
}
function renderCoverage(a,r){
 $('dailyRows').replaceChildren();for(const d of A.daily(data,r.month))row('dailyRows',[displayDate(d.date),money(d.salesRecorded?d.sale:null),money(d.consumptionRecorded?d.stockConsumed:null),money(d.salesRecorded?d.laborAccrued:null),money(d.salesRecorded?d.expense:null),money(d.resultKnown?d.operatingResult:null)]);
 $('annualRows').replaceChildren();for(const y of A.annual(a.monthly))row('annualRows',[y.year,y.months,money(y.salesMonths?y.sale:null),money(y.consumptionMonths?y.stockConsumed:null),money(y.resultKnown?y.operatingResult:null),y.complete+'/'+y.months]);
 const i=data.inventory;cards('healthKpis',[['Origem',source],['Eventos validados',data.events.length],['Competências observadas',a.months.length],['Meses com ambas as fontes',a.monthly.filter(x=>x.resultKnown).length],['Produtos ativos',i.activeProducts],['Lote(s) em conferência',i.quarantineCents>0?'Existe valor em conferência':'Sem valor em conferência']]);
 const notes=$('healthNotes');notes.replaceChildren();for(const t of [...data.warnings,'Os arquivos de origem não são alterados pela Central.','A atualização automática só funciona com esta página aberta e autorização válida.']){const li=document.createElement('li');li.textContent=t;notes.append(li)}
}

function demo(){const h=['Data','Vendas (R$)','Comissão Jhuly (R$)','Extra Jhuly (R$)','Adiant. Jhuly (R$)','Saldo Jhuly (R$)','Selma trabalhou?','Diária Selma (R$)','Total Funcionários (R$)','Despesas (R$)','Resultado líquido (R$)','Observação'];const b={'Lançamentos':[h,['2026-01-05',1000,100,0,0,100,'Sim',80,180,50,770,'Exemplo'],['2026-02-05',1200,120,0,0,120,'Sim',80,200,60,940,'Exemplo']],'Funcionários':[[],[],['Nome','Regime','Valor diária (R$)','Ativo','Observação']],'_Jornadas':[[],[],['Data','Funcionário','Valor do dia (R$)','Origem','Observação','ID']],'Despesas':[[]],'Investimentos':[[]]};const e={Produtos:[['ID','Produto','Unidade','EstoqueMinimo','Ativo','CriadoEm','AtualizadoEm','EstoqueIdeal','Categoria','CodigoBarras'],['p1','Produto fictício','un',1,true,46000,46000,10,'Exemplo','']],Lotes:[['ID','ProdutoID','QuantidadeInicial','QuantidadeAtual','PrecoUnitario','CriadoEm','Usuario'],['l1','p1',10,5,10,46000,'Teste']],Movimentacoes:[['ID','DataHora','Tipo','ProdutoID','Produto','Unidade','Quantidade','PrecoUnitario','ValorTotal','Usuario','Detalhe'],['m1',46030,'SAIDA','p1','Produto fictício','un',5,10,50,'Teste','[FINALIDADE:CONSUMO_BARRACA]']],Reembolsos:[['ID','GrupoID','DataHora','Usuario','ProdutoID','Produto','Unidade','Quantidade','CustoUnitario','ValorTotal','Status','PagoEm','Observacao','MovimentoID']]};return C.collect(BarracaBusiness.apply(BarracaBusiness.empty(),{type:'archive',tables:b,cutover:'2026-03-01'}),EstoqueFIFO.empty(EstoqueLegacy.importArchive(e),'2026-03-01'))}
$('load').onclick=async()=>{if(busy||cloudBusy||productionBusy||sheetBusy)return;stopProduction(true);auto=false;epoch++;refreshCloud();busy=true;const n=++revision;$('load').disabled=true;try{const mode=$('stockSourceMode').value;const [b,e]=await Promise.all([parse('bFile'),parse('eFile')]);if(n!==revision)return;const result=await CentralStockImport.read(b,e,{mode});if(n===revision)display(result.data,'Backups locais · '+result.source)}catch(e){if(n===revision){clear();text('status','Importação bloqueada: '+e.message)}}finally{busy=false;$('load').disabled=false}};
$('demo').onclick=()=>{if(cloudBusy)return;clear();try{display(demo(),'Demonstração fictícia')}catch(e){text('status',e.message)}};$('clear').onclick=()=>{if(vaultBusy)return;if(managementDirty&&!confirm('Há registros gerenciais não exportados. Limpar mesmo assim?'))return;if(vault?.unlocked())vault.lock();management=M.empty();managementDirty=false;forgetGoogle();clear();vaultRefresh('Registros da sessão removidos; cofre preservado.')};$('month').onchange=render;$('rankBy').onchange=render;


function renderManagement(r){const isDemo=source==='Demonstração fictícia',activeManagement=isDemo?M.empty():management,state=M.replay(activeManagement),fmt=(kind,v)=>v===null?'Sem base':kind==='MARGEM'?pct(v/100):money(v);
 $('goalRows').replaceChildren();for(const g of M.goals(activeManagement,r))row('goalRows',[g.kind,fmt(g.kind,g.target),fmt(g.kind,g.actual),pct(g.progress),g.status]);
 $('closureRows').replaceChildren();for(const c of [...state.closures].reverse())row('closureRows',[displayMonth(c.month),displayTimestamp(c.at),money(c.snapshot.sale),money(c.snapshot.operatingResult),c.note]);
 $('forecastRows').replaceChildren();const f=M.forecast(activeManagement,3,r.month);text('forecastNote',f.reason);if(f.available)for(const x of f.future)for(const [k,v] of Object.entries(x.scenarios))row('forecastRows',[displayMonth(x.month),k,money(v.revenue),money(v.result),pct(v.margin)]);
 $('priceKpis').replaceChildren();$('closeMonth').disabled=source==='Demonstração fictícia'||!r.resultKnown;$('goalSave').disabled=source==='Demonstração fictícia';
}
function guard(fn){try{if(!data||cloudBusy||busy||vaultBusy)throw Error('Carregue fontes conferidas.');fn()}catch(e){text('status',e.message)}}
$('goalSave').onclick=()=>guard(()=>{if(source==='Demonstração fictícia')throw Error('Use fontes reais.');const raw=$('goalValue').value;if(raw==='')throw Error('Informe a meta.');const target=Math.round(Number(raw)*100);management=M.apply(management,{type:'goal',id:crypto.randomUUID(),at:new Date().toISOString(),month:$('month').value,kind:$('goalType').value,target,note:$('managementNote').value});managementDirty=true;render();text('status','Meta registrada na sessão. Exporte os registros gerenciais.')});
$('closeMonth').onclick=()=>guard(()=>{if(source==='Demonstração fictícia')throw Error('Demonstração não pode fechar mês.');if(!confirm('Você conferiu a completude, os valores e as possíveis despesas duplicadas das duas fontes para esta competência? A versão do fechamento será preservada.'))return;management=M.close(management,data,$('month').value,{id:crypto.randomUUID(),at:new Date().toISOString(),source,note:$('managementNote').value,confirmed:true});managementDirty=true;render();text('status','Fechamento registrado na sessão. Exporte os registros gerenciais.')});
$('simulatePrice').onclick=()=>guard(()=>{const r=C.summary(data,$('month').value),x=M.price(r,Number($('priceChange').value),Number($('volumeChange').value));cards('priceKpis',[['Faturamento simulado',money(x.revenue)],['CMV simulado',money(x.cmv)],['Resultado simulado',money(x.result)],['Margem simulada',pct(x.margin)],['Variação do resultado',money(x.delta)]])});
$('managementExport').onclick=()=>{try{const url=URL.createObjectURL(new Blob([JSON.stringify(management,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='central-registros-gerenciais.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);managementDirty=false;text('status','Exportação solicitada. Confira o arquivo salvo.')}catch(e){text('status',e.message)}};
function importManagement(next){
 if(!data||busy||cloudBusy||productionBusy||vaultBusy||source==='Demonstração fictícia')throw Error('Carregue fontes reais antes de adicionar registros gerenciais.');
 M.replay(next);
 if(management.events.length&&!confirm('Substituir registros gerenciais da sessão? Exporte a versão atual antes.'))return false;
 management=next;managementDirty=false;render();text('status','Registros gerenciais importados.');return true;
}
$('managementImport').onchange=async()=>{const n=revision;try{const next=await parse('managementImport');if(n===revision)importManagement(next)}catch(e){text('status',e.message)}finally{$('managementImport').value=''}};
function identifySmart(x){
 if(x?.format==='barraca-pilot-v1'&&x.data)return 'barraca';
 if(x?.format==='estoque-producao-envelope-v1'&&x.backup?.format==='estoque-producao-estoque-v1')return 'production';
 if(x?.format==='estoque-admin-pilot-v1'&&x.state)return 'legacy';
 if(x?.schema==='central-management-v1'&&Array.isArray(x.events))return 'management';
 throw Error('Arquivo não reconhecido. Use backup da Barraca, estoque ou registros gerenciais em JSON. Recuperação completa e fotos não são importadas aqui.');
}
async function smartImport(files){
 if(busy||cloudBusy||productionBusy||sheetBusy||vaultBusy)return;
 if(!files.length)return;
 if(files.length>2){text('smartStatus','Selecione até dois backups por vez.');return}
 busy=true;refreshProduction();const n=++revision;const batch={};
 try{
  for(const f of files){
   if(f.size>6*1024*1024)throw Error('Arquivo excede 6 MiB.');
   const x=deepSafe(JSON.parse(await f.text())),type=identifySmart(x);
   if(batch[type]||(['production','legacy'].includes(type)&&(batch.production||batch.legacy)))throw Error('Dois arquivos da mesma origem. Selecione apenas um backup de cada aplicativo.');
   batch[type]=x;
  }
  if(n!==revision)return;
  if(batch.management){
   if(Object.keys(batch).length!==1)throw Error('Adicione registros gerenciais separadamente dos backups operacionais.');
   busy=false;
   if(importManagement(batch.management))text('smartStatus','Registros gerenciais importados.');else text('smartStatus','Importação cancelada.');
   return;
  }
  const pending={...smartPending,...batch};
  if(batch.production)delete pending.legacy;if(batch.legacy)delete pending.production;
  smartPending=pending;
  const stock=pending.production||pending.legacy;
  if(!pending.barraca||!stock){text('smartStatus',pending.barraca?'Backup da Barraca reconhecido. Adicione o backup de estoque pelo mesmo botão +.':'Backup de estoque reconhecido. Adicione o backup da Barraca pelo mesmo botão +.');return}
  const result=await CentralStockImport.read(pending.barraca,stock,{mode:pending.production?'production':'legacy'});
  if(n!==revision)return;
  auto=false;productionAuto=false;epoch++;productionEpoch++;
  display(result.data,'Backups locais · '+result.source);
  smartPending={};refreshCloud();text('smartStatus','Arquivos reconhecidos e consolidados. Resultados disponíveis abaixo.');
 }catch(e){if(n===revision){text('smartStatus','Não foi possível adicionar: '+e.message);smartPending={}}}
 finally{busy=false;refreshProduction()}
}
$('smartAdd').onclick=()=>{$('smartMenu').open=false;$('smartFile').click()};
$('smartFile').onchange=async()=>{const files=Array.from($('smartFile').files||[]);$('smartFile').value='';await smartImport(files)};
$('smartSettings').onclick=()=>{$('smartMenu').open=false;$('sourceSettings').open=true;$('sourceSettings').scrollIntoView?.({block:'start'})};
$('smartExport').onclick=()=>{$('smartMenu').open=false;$('managementExport').click()};
function personalSummary(d,month,at){
 const r=C.summary(d,month);
 const out={format:'central-personal-summary-v1',month,exportedAt:at,sales:r.salesRecorded?r.sale:null,labor:r.salesRecorded?r.laborAccrued:null,expenses:r.salesRecorded?r.expense:null,cmv:r.consumptionRecorded?r.stockConsumed:null,purchases:r.stockPurchased,operatingResult:r.resultKnown?r.operatingResult:null};
 if(!Object.values(out).slice(3).every(v=>v===null||Number.isSafeInteger(v)))throw Error('Valores do resumo inválidos.');
 return out;
}
$('smartPersonal').onclick=()=>{
 $('smartMenu').open=false;
 try{
  if(!data||!source.startsWith('D1 ao vivo · Barraca ')||busy||productionBusy||cloudBusy||sheetBusy||!$('sourceReceipt').textContent)throw Error('Consulte primeiro as fontes reais D1 e Barraca.');
  const summary=personalSummary(data,$('month').value,new Date().toISOString());
  const url=URL.createObjectURL(new Blob([JSON.stringify(summary,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='central-personal-'+summary.month+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  text('smartStatus','Resumo empresarial exportado. Importe pelo botão + do Personal Financeiro. Não representa renda pessoal recebida.');
 }catch(e){text('smartStatus',e.message)}
};
// A user-initiated, one-shot summary transfer; never sends credentials or source records.
function personalTransferRequest(hash){
 const m=String(hash||'').match(/^#pf-summary=([a-f0-9]{32})$/);
 return m?m[1]:null;
}
function personalTransferEnvelope(nonce,summary){
 if(!/^[a-f0-9]{32}$/.test(nonce))throw Error('Solicitação inválida.');
 return {type:'central-personal-summary-transfer-v1',nonce,summary};
}
function personalFollowRequest(hash){
 const m=String(hash||'').match(/^#pf-follow=([a-f0-9]{32})$/);
 return m?m[1]:null;
}
function personalFollowStopMatches(event,opener,nonce){
 return !!opener&&!!nonce&&event.source===opener&&event.origin==='https://personal-financeiro.pages.dev'&&event.data?.type==='central-personal-summary-follow-stop-v1'&&event.data.nonce===nonce;
}
function personalFollowAckMatches(event,opener,nonce,session,now){
 const x=event.data,sent=session?.sent;
 return !!opener&&!!nonce&&!!sent&&!sent.ack&&now<=session.until&&event.source===opener&&event.origin==='https://personal-financeiro.pages.dev'&&x?.type==='central-personal-summary-follow-ack-v1'&&x.nonce===nonce&&x.month===sent.month&&x.exportedAt===sent.exportedAt&&['unchanged','pending','saved','rejected'].includes(x.status);
}
function personalFollowAckMessage(status,month,at){
 const period=displayMonth(month)+(at?' · '+new Date(at).toLocaleTimeString('pt-BR'):'');
 return status==='unchanged'?'Personal confirmou o recebimento · '+period+' · sem alterações pendentes.':status==='saved'?'Personal confirmou o recebimento · '+period+' · resumo atualizado automaticamente.':status==='pending'?'Personal confirmou o recebimento · '+period+' · atualização aguardando conferência no Personal.':'Personal não aceitou o resumo · '+period+' · confira o aviso no Personal.';
}
const personalFollowNonce=personalFollowRequest(location.hash)||String(location.hash).match(/^#pf-auto=([a-f0-9]{32})$/)?.[1]||null;
const personalAutoNonce=String(location.hash).startsWith('#pf-auto=')?personalFollowNonce:null;
let personalAutoAttempted=false,personalAutoTrusted=false;
let personalFollow=null;
$('personalFollowPanel').hidden=!personalFollowNonce||!window.opener||window.opener.closed;
$('personalFollowGuide').hidden=!$('personalFollowPanel').hidden||!!(personalTransferRequest(location.hash)&&window.opener&&!window.opener.closed);
if(!$('personalFollowPanel').hidden)$('dailySources').open=true;
if(!$('personalFollowPanel').hidden)text('personalFollowStatus',personalAutoNonce?'Aguardando as fontes. A sincronização começa sozinha.':'Solicitação do Personal recebida. Carregue as fontes, selecione o mês e inicie o acompanhamento.');
function stopPersonalFollow(message){
 if(personalFollow?.startedAuto){productionAuto=false;refreshProduction();}
 personalFollow=null;$('personalFollowStart').disabled=false;$('personalFollowStop').disabled=true;
 text('personalFollowStatus',message||'Acompanhamento pausado.');
}
function publishPersonalFollow(){
 if(!personalFollow)return;
 if(Date.now()>personalFollow.until||!window.opener||window.opener.closed){stopPersonalFollow('Sessão encerrada. Abra novamente pelo Personal.');return;}
 if(!data||!source.startsWith('D1 ao vivo · Barraca ')||busy||productionBusy||cloudBusy||sheetBusy||!$('sourceReceipt').textContent)return;
 try{
  // A fixed competence selected at activation; subsequent UI navigation does not change it.
  if(!Array.from($('month').options||[]).some(o=>o.value===personalFollow.month)){stopPersonalFollow('Competência não disponível na consulta.');return;}
  const previousAt=Date.parse(personalFollow.sent?.exportedAt||'');
  const exportedAt=new Date(Math.max(Date.now(),Number.isFinite(previousAt)?previousAt+1:0)).toISOString();
  const summary=personalSummary(data,personalFollow.month,exportedAt);
  const sent={month:summary.month,exportedAt:summary.exportedAt,ack:null};
  window.opener.postMessage({type:'central-personal-summary-follow-v1',nonce:personalFollowNonce,summary},'https://personal-financeiro.pages.dev');
  personalFollow.sent=sent;
  text('personalFollowStatus','Resumo enviado · '+displayMonth(summary.month)+' · aguardando confirmação do Personal.');
  setTimeout(()=>{if(personalFollow?.sent===sent&&!sent.ack)text('personalFollowStatus','Sem confirmação de recebimento do Personal. Confira se ambas as janelas estão abertas; se necessário, reinicie pelo Personal.');},15000);
 }catch(e){text('personalFollowStatus','Acompanhamento não concluído: '+e.message)}
}
function startPersonalFollow(automatic=false){
 if(personalFollow||!personalFollowNonce||!window.opener||window.opener.closed||!data||!source.startsWith('D1 ao vivo · Barraca ')||busy||productionBusy||cloudBusy||sheetBusy||!$('sourceReceipt').textContent)return false;
 if(personalAutoNonce&&!personalAutoTrusted)return false;
 if(!personalAutoNonce&&!confirm('Acompanhar o resumo de '+displayMonth($('month').value)+' nesta sessão por até 2 horas? Somente o resumo será encaminhado; nenhuma credencial será compartilhada.'))return false;
 personalAutoAttempted=true;
 personalFollow={month:$('month').value,until:Date.now()+2*60*60*1000,startedAuto:!productionAuto};
 $('personalFollowStart').disabled=true;$('personalFollowStop').disabled=false;
 productionAuto=true;refreshProduction('Atualização automática ativa a cada 60 segundos nesta aba.');
 if(!automatic)publishPersonalFollow();
 return true;
}
$('personalFollowStart').onclick=()=>startPersonalFollow();
$('personalFollowStop').onclick=()=>stopPersonalFollow();
window.addEventListener('message',event=>{
 if(personalAutoNonce&&!personalAutoTrusted&&event.source===window.opener&&event.origin==='https://personal-financeiro.pages.dev'&&event.data?.type==='central-personal-auto-start-v1'&&event.data.nonce===personalAutoNonce){
  personalAutoTrusted=true;startPersonalFollow();return;
 }
 if(personalFollowStopMatches(event,window.opener,personalFollowNonce)){stopPersonalFollow('Acompanhamento pausado pelo Personal.');return;}
 if(personalFollowAckMatches(event,window.opener,personalFollowNonce,personalFollow,Date.now())){
  personalFollow.sent.ack=event.data.status;
  text('personalFollowStatus',personalFollowAckMessage(event.data.status,event.data.month,Date.now()));
 }
});
if(personalAutoNonce&&window.opener&&!window.opener.closed){
 window.opener.postMessage({type:'central-personal-auto-ready-v1',nonce:personalAutoNonce},'https://personal-financeiro.pages.dev');
}
const personalTransferNonce=personalTransferRequest(location.hash);
$('smartPersonalSend').hidden=!personalTransferNonce||!window.opener;
$('personalTransferPanel').hidden=$('smartPersonalSend').hidden;
$('personalTransferNow').onclick=()=>$('smartPersonalSend').onclick();
$('smartPersonalSend').onclick=()=>{
 $('smartMenu').open=false;
 try{
  if(!personalTransferNonce||!window.opener||window.opener.closed)throw Error('Abra a Central pelo Personal Financeiro ou exporte o JSON.');
  if(!data||!source.startsWith('D1 ao vivo · Barraca ')||busy||productionBusy||cloudBusy||sheetBusy||!$('sourceReceipt').textContent)throw Error('Consulte primeiro as fontes reais D1 e Barraca.');
  const summary=personalSummary(data,$('month').value,new Date().toISOString());
  if(!confirm('Transferir somente o resumo empresarial de '+displayMonth(summary.month)+' para revisão no Personal Financeiro?'))return;
  window.opener.postMessage(personalTransferEnvelope(personalTransferNonce,summary),'https://personal-financeiro.pages.dev');
  text('smartStatus','Resumo encaminhado para revisão. Volte ao Personal Financeiro e confirme o salvamento. Se não aparecer, exporte o JSON.');
  $('smartPersonalSend').disabled=true;$('personalTransferNow').disabled=true;
 }catch(e){text('smartStatus',e.message)}
};
$('smartPrint').onclick=()=>{$('smartMenu').open=false;if(data)$('printReport').click();else text('smartStatus','Conecte as fontes para imprimir o relatório.')};

$('printReport').onclick=()=>guard(()=>{window.print()});

function vaultRefresh(message){if(!vault)return;const open=vault.unlocked();$('vaultOpen').disabled=vaultBusy||open;$('vaultOpen').textContent=vault.exists()?'Abrir cofre':'Criar cofre';$('vaultSave').disabled=vaultBusy||!open;$('vaultLock').disabled=vaultBusy||!open;$('vaultPassword').disabled=vaultBusy||open;if(message)text('vaultStatus',message)}
function initVault(){
 try{vault=CentralVault.create({storage:localStorage});vaultRefresh(vault.exists()?'Cofre existente. Abra com sua senha.':'Nenhum cofre criado.');}
 catch(e){vault=null;$('vaultOpen').disabled=true;text('vaultStatus','Cofre indisponível neste navegador: '+e.message);return}
 $('vaultOpen').onclick=async()=>{if(vaultBusy)return;const password=$('vaultPassword').value;$('vaultPassword').value='';vaultBusy=true;vaultRefresh();try{if(vault.exists()){if(management.events.length&&!confirm('Abrir o cofre substitui os registros gerenciais da sessão. Exporte-os antes se necessário. Continuar?'))return;management=await vault.open(password)}else{if(!confirm('Criar o cofre local com a senha informada? Guarde a senha em local seguro.'))return;await vault.initialize(password,management)}managementDirty=false;vaultRefresh('Cofre aberto. Registros disponíveis nesta sessão.');render()}catch(e){vaultRefresh(e.message)}finally{vaultBusy=false;vaultRefresh()}};
 $('vaultSave').onclick=async()=>{if(vaultBusy||!vault.unlocked())return;vaultBusy=true;vaultRefresh();const state=JSON.stringify(management);try{await vault.save(JSON.parse(state));if(JSON.stringify(management)===state)managementDirty=false;vaultRefresh('Registros salvos no cofre criptografado.')}catch(e){vaultRefresh(e.message)}finally{vaultBusy=false;vaultRefresh()}};
 $('vaultLock').onclick=()=>{if(vaultBusy)return;if(managementDirty&&!confirm('Há alterações ainda não salvas. Bloquear e descartar as alterações da sessão?'))return;try{vault.lock();management=M.empty();managementDirty=false;render();vaultRefresh('Cofre bloqueado; registros removidos da memória.')}catch(e){vaultRefresh(e.message)}};
}
function refreshProduction(message){
 if(!stockToken)paintSiaShared();
 const sheetConnected=!!sheetAuth?.getAccount(),needsSheet=$('productionBarraca').value==='sheet';
 const available=!!productionReader&&!!stockToken&&!productionBusy&&!busy&&!cloudBusy&&!sheetBusy&&(!needsSheet||sheetConnected)&&navigator.onLine!==false;
 $('sheetConnect').disabled=!sheetAuth||!window.google?.accounts?.oauth2||sheetBusy||productionBusy||cloudBusy||busy||sheetConnected;
 $('sheetDisconnect').disabled=!sheetAuth?.getToken()&&!sheetBusy;
 $('sheetConnect').textContent=sheetConnected?'Planilha autorizada':'Autorizar leitura da planilha';
 $('sheetStatus').textContent=sheetConnected?'Planilha atual autorizada para leitura.':sheetBusy?'Aguardando autorização Google.':'Aguardando autorização de leitura da planilha atual.';
 $('personalFollowStart').disabled=!!personalFollow||$('personalFollowPanel').hidden||!data||!source.startsWith('D1 ao vivo · Barraca ')||busy||productionBusy||cloudBusy||sheetBusy||!$('sourceReceipt').textContent;
 $('productionReload').disabled=!available;$('productionAuto').disabled=!available;$('productionDisconnect').disabled=!stockToken&&!productionBusy;
 $('productionAuto').textContent=productionAuto?'Pausar atualização automática':'Ativar atualização automática';
 if(message)text('productionStatus',message);$('smartExport').disabled=busy||productionBusy||cloudBusy||vaultBusy;$('smartPrint').disabled=!data||busy||productionBusy||cloudBusy;
 $('personalTransferNow').disabled=$('personalTransferPanel').hidden||$('smartPersonalSend').disabled||!data||!source.startsWith('D1 ao vivo · Barraca ')||busy||productionBusy||cloudBusy||sheetBusy||!$('sourceReceipt').textContent;
 $('productionLogin').hidden=!!stockToken;$('stockStep').hidden=!!stockToken;$('sheetStep').hidden=sheetConnected||!needsSheet;$('dailyConnections').hidden=!!stockToken&&(!needsSheet||sheetConnected);
 $('homeRefresh').disabled=navigator.onLine===false||!stockToken||productionBusy||busy||cloudBusy||sheetBusy;
 text('homeConnection',navigator.onLine===false?'Sem conexão':productionBusy?'Atualizando os resultados…':stockToken?(productionIssue?'Consulta detalhada indisponível · resumo automático':available?'Fontes prontas para consulta':'Google conectado · resumo automático'):'Consulta protegida por login Google');
 $('stockConnection').textContent=stockToken?(source.startsWith('D1 ao vivo')?'Estoque: conectado':'Estoque: identidade recebida'):'Estoque: entrar com Google';
 $('dailyHint').textContent=productionBusy?'Carregando os dados das duas fontes…':!stockToken?'Entre com Google no Estoque.':needsSheet&&!sheetConnected?'Autorize a leitura da planilha da Barraca.':productionIssue?'A última consulta detalhada não foi concluída. Veja o motivo abaixo.':available?(source.startsWith('D1 ao vivo')?'Dados carregados. Atualize quando desejar.':'Fontes prontas. A consulta inicial é automática; se necessário, tente atualizar.'):'Confira o estado da conexão.';
}
function stopProduction(keepFiles=false){
 if(personalFollow)stopPersonalFollow('Consulta desconectada.');
 productionEpoch++;productionAuto=false;productionIssue='';stockToken=null;sheetAuth?.disconnect();void receiveSiaShared();
 if(source.startsWith('D1 ao vivo'))clear({keepFiles});refreshProduction('Consulta D1 desconectada.');
}
function consultWhenReady(){
 if($('productionBarraca').value==='sheet'&&stockToken&&sheetAuth?.getAccount())void refreshProductionData();
}
const returnAccountKey='central.financeira.googleAccount.v1';
let googleIdentityReady=false,returnPrompted=false;
function rememberedGoogle(){try{return localStorage.getItem(returnAccountKey)||''}catch{return ''}}
function googleSubject(credential){
 try{const segment=credential.split('.')[1],sub=JSON.parse(atob(segment.replace(/-/g,'+').replace(/_/g,'/'))).sub;
  return typeof sub==='string'&&/^[0-9]{1,32}$/.test(sub)?sub:'';
 }catch{return ''}
}
function markGoogleVerified(credential){
 if(credential!==stockToken)return;
 const sub=googleSubject(credential);
 // Only after a successful protected server response. Never store credentials.
 if(sub)try{localStorage.setItem(returnAccountKey,sub)}catch{}
}
function googleReturn(){
 if(!googleIdentityReady||returnPrompted||stockToken||document.hidden||navigator.onLine===false||!rememberedGoogle())return;
 returnPrompted=true;
 try{google.accounts.id.prompt()}catch{}
}
function forgetGoogle(){
 try{localStorage.removeItem(returnAccountKey)}catch{}
 window.google?.accounts?.id?.cancel?.();
 window.google?.accounts?.id?.disableAutoSelect?.();
}
function initProductionIdentity(){
 if(!productionReader||!window.google?.accounts?.id)return;
 const pin=rememberedGoogle();
 google.accounts.id.initialize({client_id:CentralConfig.clientId,auto_select:!!pin,...(pin?{login_hint:pin}:{}),callback:r=>{
  if(!r?.credential||stockToken||productionBusy||busy||cloudBusy||sheetBusy)return;
  const explicit=typeof r.select_by==='string'?r.select_by.startsWith('btn'):!returnPrompted;
  const remembered=rememberedGoogle();
  if(!explicit&&(!returnPrompted||!remembered||googleSubject(r.credential)!==remembered))return;
  auto=false;productionEpoch++;productionIssue='';stockToken=r.credential;productionAuto=false;
  if(source.startsWith('D1 ao vivo'))clear({keepFiles:true,keepProductionAuth:true});
  refreshProduction('Identidade recebida. Aguardando a planilha ou a consulta.');void receiveSiaShared();consultWhenReady();
 }});
 google.accounts.id.renderButton($('productionLogin'),{theme:'outline',size:'large',text:'signin_with'});
 googleIdentityReady=true;googleReturn();
}
const siaRelayEndpoint='https://sia-relay-producao.cb-souza03.workers.dev/v1/business-summary';
let siaRelayBusy=false,siaRelayQueued=null,siaRelayAutoStarted=false;
// Consolidação em leitura, independente da planilha ou de backup aberto nesta janela.
let siaShared=null,siaSharedPending=null;
const siaMonth=()=>{
 const selection=String($('month').value||'');
 if(/^20[0-9]{2}-(0[1-9]|1[0-2])$/.test(selection))return selection;
 const parts=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit'}).formatToParts(new Date());
 return parts.find(p=>p.type==='year').value+'-'+parts.find(p=>p.type==='month').value;
};
function paintSiaShared(status=''){
 const panel=$('siaSharedSummary');if(!panel)return;
 const active=!!stockToken&&globalThis.CentralConfig?.siaRelayEnabled===true;
 const row=active&&siaShared?.token===stockToken&&siaShared.month===siaMonth()?siaShared:null;
 const detailed=!!data;
 panel.hidden=detailed||!active;
 $('homeEmpty').hidden=detailed||active;
 text('homeEmptyText',stockToken?'Abra Fontes e conexões para consultar o painel detalhado.':'Entre com sua conta Google para ver o último resumo recebido.');
 $('homeSummaryData').hidden=!row||detailed;
 const when=row?new Date(row.at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'';
 text('siaSharedStatus',row?displayMonth(row.month)+' · Recebido em '+when+' (Brasília).'+(status?' '+status+' Exibindo a última cópia recebida.':''):status||'Aguardando o primeiro resumo desta competência.');
 if(!row||detailed){
  text('homeResult','');text('homeResultNote','');$('homeKpis').replaceChildren();return;
 }
 const x=row.summary;
 $('homeResult')?.parentElement?.classList.toggle('is-pending',x.operatingResult==null);
 $('homeResult')?.parentElement?.classList.toggle('is-negative',x.operatingResult!=null&&x.operatingResult<0);
 text('homeResult',x.operatingResult==null?'Não apurado':money(x.operatingResult));
 text('homeResultNote',x.operatingResult==null?'O resumo ainda não comprova o resultado do mês.':'Resultado informado no resumo recebido.');
 cards('homeKpis',[['Faturamento',x.sales],['Funcionários',x.labor],['Despesas',x.expenses],['Compras de estoque',x.purchases]].map(([name,v])=>[name,v==null?'Não apurado':money(v)]));
}
async function receiveSiaShared(){
 const token=stockToken,month=siaMonth();
 if(!token||globalThis.CentralConfig?.siaRelayEnabled!==true||!/^20[0-9]{2}-(0[1-9]|1[0-2])$/.test(month)){siaShared=null;paintSiaShared();return;}
 if(siaSharedPending?.token===token&&siaSharedPending.month===month)return;
 const flight={token,month};siaSharedPending=flight;
 const current=()=>siaSharedPending===flight&&stockToken===token&&siaMonth()===month;
 try{
  if(navigator.onLine===false){paintSiaShared('Sem internet.');return;}
  if(siaShared?.token!==token||siaShared?.month!==month)paintSiaShared('Consultando o resumo do mês…');
  const url=new URL(siaRelayEndpoint);url.searchParams.set('month',month);
  const r=await fetch(url,{method:'GET',credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000),headers:{Authorization:'Bearer '+token}});
  if(!current())return;
  if(r.status===401||r.status===403){returnPrompted=true;stopProduction(true);refreshProduction('Sessão indisponível. Entre com a conta Google administrativa.');return;}
  const packet=await r.json();if(!current())return;
  if(r.status===404&&packet.code==='summary_missing'){siaShared=null;paintSiaShared('Nenhum resumo confirmado para este mês.');return;}
  if(!r.ok)throw Error('Resumo indisponível.');
  const summary=packet.summary,at=Date.parse(packet.observedAt);
  if(summary?.format!=='central-personal-summary-v1'||summary.month!==month||!Number.isFinite(at)||!Number.isFinite(Date.parse(summary.exportedAt))||at<Date.parse(summary.exportedAt)||!['sales','labor','expenses','purchases','operatingResult'].every(k=>summary[k]===null||Number.isSafeInteger(summary[k])&&Math.abs(summary[k])<=1e12))throw Error('Resumo inválido.');
  if(siaShared?.token===token&&siaShared.month===month&&at<siaShared.at)throw Error('Resumo atrasado.');
  markGoogleVerified(token);siaShared={token,month,summary,at};paintSiaShared();
 }catch(e){if(current())paintSiaShared('Não foi possível atualizar agora.');}
 finally{if(siaSharedPending===flight)siaSharedPending=null;}
}
$('month').addEventListener?.('change',()=>void receiveSiaShared());
setInterval(()=>{if(!document.hidden)void receiveSiaShared();},60000);
window.addEventListener('online',()=>{googleReturn();void receiveSiaShared();});
document.addEventListener?.('visibilitychange',()=>{if(!document.hidden){googleReturn();void receiveSiaShared();}});
function siaRelayStatus(message){
 const node=$('siaRelayStatus');if(!node)return;node.hidden=!message;node.textContent=message;
}
function queueSiaRelay(result,token,epoch){
 if(globalThis.CentralConfig?.siaRelayEnabled!==true||result.barracaSource!=='sheet'||!token||token!==stockToken||epoch!==productionEpoch)return;
 try{
  const month=String($('month').value||'');
  const summary=personalSummary(result.data,month,result.checkedAt);
  if(summary.sales===null){siaRelayStatus('Aguardando registros de vendas desta competência.');return;}
  siaRelayQueued={token,epoch,summary};
  if(!siaRelayBusy)void drainSiaRelay();
 }catch(e){siaRelayStatus('Resumo não publicado: '+e.message);}
}
async function drainSiaRelay(){
 siaRelayBusy=true;
 try{
  while(siaRelayQueued){
   const job=siaRelayQueued;siaRelayQueued=null;
   if(job.token!==stockToken||job.epoch!==productionEpoch)continue;
   try{
    const url=new URL(siaRelayEndpoint);url.searchParams.set('month',job.summary.month);
    const response=await fetch(url,{method:'PUT',credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000),headers:{Authorization:'Bearer '+job.token,'Content-Type':'application/json'},body:JSON.stringify(job.summary)});
    if(job.token!==stockToken||job.epoch!==productionEpoch)continue;
    if(response.status===409){siaRelayStatus('O canal privado já tem uma consulta mais recente.');continue;}
    if(!response.ok)throw Error('O canal privado não confirmou a atualização.');
    const receipt=await response.json();
    if(!['saved','unchanged'].includes(receipt.status)||!Number.isFinite(Date.parse(receipt.checkedAt)))throw Error('Confirmação inválida.');
    if(job.token===stockToken&&job.epoch===productionEpoch)siaRelayStatus('Resumo disponível no Personal para '+displayMonth(job.summary.month)+' · '+new Date(receipt.checkedAt).toLocaleTimeString('pt-BR')+'.');
   }catch(e){if(job.token===stockToken&&job.epoch===productionEpoch)siaRelayStatus('Sincronização privada indisponível. Nova tentativa na próxima leitura.');}
  }
 }finally{siaRelayBusy=false;}
}
async function refreshProductionData(){
 if(!productionReader||!stockToken||productionBusy||busy||cloudBusy||sheetBusy||navigator.onLine===false||($('productionBarraca').value==='sheet'&&!sheetAuth?.getAccount()))return;
 auto=false;productionBusy=true;const n=++productionEpoch,token=stockToken;refreshProduction('Consultando estoque e Barraca...');
 try{
  const result=await productionReader.load();if(n!==productionEpoch)return;productionIssue='';
  display(result.data,'D1 ao vivo · Barraca '+(result.barracaSource==='sheet'?'planilha atual':result.barracaSource==='drive'?'Drive (snapshot)':'backup local'));
  text('sourceReceipt',CentralProductionRead.describe(result));markGoogleVerified(token);void receiveSiaShared();
  if(globalThis.CentralConfig?.siaRelayEnabled===true&&result.barracaSource==='sheet'){if(!siaRelayAutoStarted){siaRelayAutoStarted=true;productionAuto=true;}queueSiaRelay(result,token,n);}
  refreshProduction('Consulta concluída. Confira o comprovante das fontes junto aos resultados.');
 }catch(e){if(n!==productionEpoch)return;productionIssue=e.code||'DETAILS_FAILED';clear({keepFiles:true,keepProductionAuth:true});if(/Sessão do estoque expirada|Conta sem acesso administrativo/.test(e.message))stockToken=null;if(e.code==='SHEETS_SCOPE_DENIED'||/Autorização da planilha expirada|contas Google das fontes são diferentes/i.test(e.message))sheetAuth?.disconnect();refreshProduction('Consulta não concluída: '+e.message);if(personalFollow)stopPersonalFollow('Consulta não concluída. Atualize as fontes e inicie novamente.')}
 finally{productionBusy=false;refreshProduction();if(personalAutoNonce&&!personalAutoAttempted)startPersonalFollow(true);publishPersonalFollow()}
}
$('homeSources').onclick=()=>{$('dailySources').open=true;$('dailySources').scrollIntoView?.({block:'start'});$('dailySources').querySelector?.('summary')?.focus()};
$('homeRefresh').onclick=async()=>{
 if($('homeRefresh').disabled)return;
 if(!$('productionReload').disabled&&!productionIssue){await refreshProductionData();return;}
 const token=stockToken;
 $('homeRefresh').disabled=true;
 paintSiaShared('Consultando o resumo…');
 await receiveSiaShared();
 if(token===stockToken)refreshProduction();
};
for(const [link,target] of [['homeHistory','history'],['homeInventory','inventory'],['homeAlerts','alerts']]){
 $(link).onclick=()=>{panel(target)};
}
$('productionReload').onclick=refreshProductionData;
$('productionAuto').onclick=()=>{if(!stockToken||productionBusy||busy||cloudBusy||sheetBusy||($('productionBarraca').value==='sheet'&&!sheetAuth?.getAccount()))return;productionAuto=!productionAuto;refreshProduction(productionAuto?'Atualização D1 ativa a cada 60 segundos nesta aba.':'Atualização D1 pausada.');if(productionAuto)void refreshProductionData()};
$('productionDisconnect').onclick=()=>{forgetGoogle();stopProduction()};
function productionSourceChanged(){productionIssue='';if(personalFollow)stopPersonalFollow('Fonte alterada. Inicie novamente após conferir.');productionAuto=false;productionEpoch++;if(source.startsWith('D1 ao vivo'))clear({keepFiles:true,keepProductionAuth:true});refreshProduction('Fonte da Barraca alterada. Atualize para conferir.')}
$('productionBarraca').onchange=productionSourceChanged;
$('bFile').onchange=()=>{if($('productionBarraca').value==='local')productionSourceChanged()};
function refreshCloud(message){
 const connected=!!auth?.getAccount()&&navigator.onLine!==false,loading=cloudBusy||!!auth?.status().busy;
 $('connect').textContent=connected?'Conectado ao Google':'Conectar ao Google';$('connect').style.backgroundColor=connected?'#15803d':'#b91c1c';$('connect').style.color='white';$('connect').style.opacity='1';
 $('connect').disabled=!auth||!window.google?.accounts?.oauth2||loading||connected;
 $('reloadCloud').disabled=!connected||loading||busy;$('auto').disabled=!connected||loading||busy;$('disconnect').disabled=!auth?.getToken()||loading;
 $('auto').textContent=auto?'Pausar atualização do piloto antigo':'Ativar atualização do piloto antigo';
 if(message)text('cloudStatus',message);refreshProduction();
}
async function refreshSources(){
 if(!reader||!auth?.getAccount()||cloudBusy||busy||productionBusy||sheetBusy)return;
 if($('stockSourceMode').value!=='legacy'){auto=false;refreshCloud('Este controle é exclusivo do piloto antigo. Para consultar o D1 com a cópia operacional da Barraca no Drive, use Atualizar resultados no topo.');return}
 stopProduction();cloudBusy=true;const current=++epoch;refreshCloud('Conferindo as duas fontes...');
 try{const r=await reader.load();if(current!==epoch)return;display(r.data,'Google Drive — piloto antigo (leitura conferida)');refreshCloud('Atualizado em '+new Date().toLocaleString('pt-BR')+'. Barraca '+r.versions.barraca.slice(-8)+' • Estoque '+r.versions.estoque.slice(-8)+'.')}
 catch(e){if(current!==epoch)return;clear();refreshCloud('Leitura bloqueada: '+e.message+' Use backups locais se necessário.')}
 finally{cloudBusy=false;refreshCloud()}
}
function initCloud(){
 const cfg=globalThis.CentralConfig;if(!cfg?.enabled||!cfg?.clientId||!cfg?.origin){refreshCloud('Google Drive ainda desativado: aguardando configuração e validação do acesso às duas fontes.');return}
 try{const hash=async raw=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),x=>x.toString(16).padStart(2,'0')).join('');
 auth=CentralGoogleAuth.create({clientId:cfg.clientId,origin:cfg.origin,notify:()=>refreshCloud()});reader=CentralDriveRead.create({getToken:()=>auth.getToken(),getAccount:()=>auth.getAccount(),hash});productionReader=CentralProductionRead.create({getToken:()=>stockToken,getBarraca:async expectedEmail=>{if($('productionBarraca').value==='drive')return reader.loadBarraca();if($('productionBarraca').value==='sheet')return sheetReader.load(expectedEmail);return {backup:await parse('bFile'),source:'local'}}});
 sheetAuth=CentralGoogleAuth.create({clientId:cfg.clientId,origin:cfg.origin,requestedScope:CentralBarracaSheet.scope,notify:()=>refreshProduction()});
 sheetReader=CentralBarracaSheet.create({getToken:()=>sheetAuth.getToken(),getAccount:()=>sheetAuth.getAccount()});
 $('sheetConnect').onclick=async()=>{if(sheetBusy||busy||cloudBusy||productionBusy)return;
  let connected=false;sheetBusy=true;refreshProduction();try{await sheetAuth.connect({identify:sheetReader.identify});connected=true;productionIssue='';refreshProduction('Planilha autorizada. A consulta começa assim que as duas fontes estiverem conectadas.')}catch(e){refreshProduction(e.message)}finally{sheetBusy=false;refreshProduction()}if(connected)consultWhenReady();
 };
 $('sheetDisconnect').onclick=()=>{sheetAuth.disconnect();productionAuto=false;productionEpoch++;if(source==='D1 ao vivo · Barraca planilha atual')stopProduction(true);refreshProduction('Autorização da planilha encerrada.')};
 $('connect').onclick=async()=>{if(cloudBusy||busy||productionBusy||sheetBusy)return;cloudBusy=true;refreshCloud();try{await auth.connect({identify:reader.identify,approve:async a=>confirm('Consultar os backups operacionais da conta '+a.email+'?')});refreshCloud('Conta conectada. Atualize as fontes para conferir os backups.')}catch(e){refreshCloud(e.message)}finally{cloudBusy=false;refreshCloud()}};
 $('reloadCloud').onclick=refreshSources;
 $('auto').onclick=async()=>{if(!auth.getAccount())return;auto=!auto;refreshCloud(auto?'Atualização automática ativa nesta aba.':'Atualização automática desativada.');if(auto)await refreshSources()};
 $('disconnect').onclick=()=>{forgetGoogle();auto=false;auth.disconnect();clear();refreshCloud('Conta desconectada; dados removidos da sessão.')};
 const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;script.onload=()=>{refreshCloud('Conecte a conta Google administrativa.');initProductionIdentity()};script.onerror=()=>refreshCloud('Autorização Google não carregada.');document.head.append(script);
 setInterval(()=>{if(personalFollow&&(Date.now()>personalFollow.until||!window.opener||window.opener.closed))stopPersonalFollow('Sessão encerrada. Abra novamente pelo Personal.');if(source==='D1 ao vivo · Barraca planilha atual'&&!sheetAuth?.getAccount()){clear({keepFiles:true,keepProductionAuth:true});refreshProduction('Autorização da planilha expirada. Autorize novamente a planilha.')}if(productionAuto&&stockToken&&navigator.onLine!==false)void refreshProductionData();if(!auth.getAccount()){if(auto||source.startsWith('Google Drive')||source==='D1 ao vivo · Barraca Drive (snapshot)'){clear();refreshCloud('Autorização encerrada. Reconecte a conta.')}return}if(auto&&navigator.onLine!==false)refreshSources()},60000);
 window.addEventListener('offline',()=>{auto=false;productionAuto=false;productionEpoch++;epoch++;refreshCloud('Sem internet. Última leitura não representa necessariamente o estado atual.')});window.addEventListener('online',()=>refreshCloud('Conexão de rede restabelecida; atualize as fontes.'));
 }catch(e){auth=null;reader=null;refreshCloud(e.message)}
}
window.addEventListener('beforeunload',e=>{if(managementDirty){e.preventDefault();e.returnValue=''}});
initVault();initCloud();
})();