import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const code=readFileSync(new URL('../pilot/app.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../pilot/index.html',import.meta.url),'utf8');
assert.match(html,/<details id="sourceSettings">/);
assert.match(html,/<details id="dailySources">/);
assert.ok(html.indexOf('id="siaSharedSummary"')<html.indexOf('id="dailyAccess"'));
assert.ok(html.indexOf('id="dashboard"')<html.indexOf('id="dailyAccess"'));
assert.ok(html.indexOf('id="dailyAccess"')<html.indexOf('id="sourceSettings"'));
assert.match(html,/id="sourceReceipt" class="sub" role="status"/);
assert.ok(html.indexOf('id="productionReload"')<html.indexOf('id="productionAuto"')&&html.indexOf('id="productionAuto"')<html.indexOf('id="sourceSettings"'));
assert.match(code,/text\('sourceReceipt',CentralProductionRead.describe\(result\)\)/);
assert.match(code,/function display\(d,label\)\{text\('sourceReceipt',''\)/);
assert.match(html,/id="smartMenu"/);assert.match(html,/id="smartFile" multiple/);
const allPanels=['history','daily','annual','changes','ranking','inventory','costs','reconciliation','alerts','season','vacation','management','planning','health'];
for(const id of allPanels)assert.equal([...html.matchAll(new RegExp('id="'+id+'"','g'))].length,1,'painel preservado: '+id);
assert.equal([...html.matchAll(/class="analysisGrid"/g)].length,4);
assert.match(html,/<details id="history" class="panel" open>/);
async function scenario(sheetFirst){
 const elements=new Map();const get=id=>{if(!elements.has(id))elements.set(id,{value:id==='productionBarraca'?'sheet':'',style:{},replaceChildren(){},append(){}});return elements.get(id)};
 let login,requests=0,connected=false;const imports=[];
 const ctx={document:{getElementById:get,createElement:()=>({}),head:{append:s=>s.onload()}},navigator:{onLine:true},localStorage:{},CentralIntegrated:{},CentralStockImport:{async read(b,e,o){imports.push({b,e,o});throw Error('Simulação de validação do backup')}},CentralAnalysis:{},CentralManagement:{empty:()=>({events:[]})},CentralVault:{create(){throw Error('test')}} ,CentralConfig:{enabled:true,clientId:'test',origin:'https://test'},CentralGoogleAuth:{create:o=>({getAccount:()=>o.requestedScope&&connected?'account':null,getToken:()=>o.requestedScope&&connected?'token':null,status:()=>({busy:false}),disconnect(){if(o.requestedScope)connected=false},async connect(){if(o.requestedScope)connected=true}})},CentralDriveRead:{create:()=>({})},CentralBarracaSheet:{scope:'sheet',create:()=>({})},CentralProductionRead:{create:()=>({async load(){requests++;throw Error('Falha temporária de rede')}})},google:{accounts:{id:{initialize:o=>login=o.callback,renderButton(){},disableAutoSelect(){}},oauth2:{}}},setInterval(){},addEventListener(){},confirm(){throw Error('Confirmação redundante')}};
 ctx.location={hash:''};ctx.window=ctx;vm.runInNewContext(code,ctx);
 assert.equal(get('smartPersonalSend').hidden,true,'sem solicitação, transferência direta oculta');
 assert.equal(get('personalFollowPanel').hidden,true);
 assert.equal(get('personalFollowGuide').hidden,false,'orientação visível ao abrir Central diretamente');
 assert.equal(typeof login,'function');
 if(sheetFirst){await get('sheetConnect').onclick();assert.equal(requests,0);login({credential:'id-token'})}
 else{login({credential:'id-token'});assert.equal(requests,0);await get('sheetConnect').onclick()}
 await new Promise(r=>setImmediate(r));
 assert.equal(requests,1,'consulta automática exatamente uma vez');
 assert.equal(get('productionReload').disabled,false,'falha temporária permite tentar novamente');
 assert.equal(connected,true,'não exige autorizar planilha novamente');
 assert.equal(get('productionLogin').hidden,true);
 assert.match(get('homeConnection').textContent,/Consulta detalhada indisponível/);
 await get('homeRefresh').onclick();
 assert.equal(requests,1,'Atualizar no topo não repete a consulta detalhada bloqueada');
 assert.match(get('productionStatus').textContent,/Falha temporária de rede/);

 await get('productionReload').onclick();
 assert.equal(requests,2);
 const add=async(...objects)=>{get('smartFile').files=objects.map(x=>({size:100,text:async()=>JSON.stringify(x)}));await get('smartFile').onchange()};
 const b={format:'barraca-pilot-v1',data:{}},e={format:'estoque-producao-envelope-v1',backup:{format:'estoque-producao-estoque-v1'}},old={format:'estoque-admin-pilot-v1',state:{}};
 await add(b);assert.equal(imports.length,0);assert.match(get('smartStatus').textContent,/Barraca reconhecido/);
 await add(e);assert.equal(imports.length,1);assert.equal(imports[0].o.mode,'production');assert.match(get('smartStatus').textContent,/Simulação/);
 await add(old,b);assert.equal(imports.length,2);assert.equal(imports[1].o.mode,'legacy');
 await add({format:'recuperacao-completa'});assert.match(get('smartStatus').textContent,/não reconhecido/);assert.equal(imports.length,2);
 await add(b,b);assert.match(get('smartStatus').textContent,/mesma origem/);assert.equal(imports.length,2);
 assert.equal(connected,true,'importação inválida não desconecta a planilha');
}
await scenario(true);await scenario(false);
console.log('Acesso diário: ambas as ordens, consulta automática e recuperação de falha transitória aprovados.');

const periodCode=readFileSync(new URL('../pilot/period-controls.js',import.meta.url),'utf8');
assert.match(html,/period-controls\.js\?v=16\.14/);
for(const id of ['monthPrev','monthNext','monthLatest','productionAuto'])assert.equal([...html.matchAll(new RegExp('id="'+id+'"','g'))].length,1);
{
 const elements=new Map(),storage=new Map([['central-financeira-preferred-month-v1','2026-10']]);
 let mutation,changes=0;
 function get(id){if(!elements.has(id)){const listeners={};elements.set(id,{value:'',options:[],disabled:true,addEventListener(type,fn){listeners[type]=fn},dispatchEvent(event){changes++;listeners[event.type]?.()},click(){listeners.click?.()}})}return elements.get(id)}
 const ctx={document:{getElementById:get},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},Event:class{constructor(type){this.type=type}},MutationObserver:class{constructor(fn){mutation=fn}observe(){}}};
 vm.runInNewContext(periodCode,ctx);
 const select=get('month');
 select.options=['2026-12','2026-09','2026-10'].map(value=>({value}));select.value='2026-12';mutation();
 assert.equal(select.value,'2026-10','restaura competência preferida');assert.equal(changes,1);
 get('monthPrev').click();assert.equal(select.value,'2026-09');assert.equal(get('monthPrev').disabled,true);
 get('monthNext').click();assert.equal(select.value,'2026-10');
 get('monthLatest').click();assert.equal(select.value,'2026-12');assert.equal(get('monthLatest').disabled,true);
 assert.equal(storage.get('central-financeira-preferred-month-v1'),'2026-12');
 select.options=[{value:'2026-11'}];select.value='2026-11';mutation();assert.equal(select.value,'2026-11');assert.equal(get('monthNext').disabled,true);
 assert.equal(storage.size,1,'somente preferência de mês persistida');
}
console.log('SIA: competência lembrada, navegação por meses existentes e ausência de dados financeiros no armazenamento de preferências.');

assert.ok(html.indexOf('id="productionBarraca"')<html.indexOf('id="productionReload"'));
assert.match(html,/<summary>Consultar somente backups do piloto antigo<\/summary>/);
assert.match(html,/id="reloadCloud"[^>]*>Consultar piloto antigo/);
assert.equal([...html.matchAll(/id="productionBarraca"/g)].length,1);
assert.match(code,/o.value=m;o.textContent=displayMonth\(m\)/);
assert.match(code,/row\('dailyRows',\[displayDate\(d.date\)/);
assert.match(code,/row\('closureRows',\[displayMonth\(c.month\),displayTimestamp\(c.at\)/);
const dates=code.slice(code.indexOf('function displayDate('),code.indexOf('function row('));
const dateContext={};vm.runInNewContext(dates,dateContext);
assert.equal(dateContext.displayDate('2026-12-16'),'16/12/2026');
assert.equal(dateContext.displayMonth('2026-12'),'12/2026');
assert.equal(dateContext.displayTimestamp('2026-12-17T15:08:37.000Z'),'17/12/2026 15:08:37');
console.log('SIA: fonte visível no acesso diário, controles antigos separados e datas brasileiras sem alterar competências internas.');

{
 const start=code.indexOf('function personalSummary('),end=code.indexOf("$('smartPersonal').onclick",start);
 assert.ok(start>=0&&end>start);
 const ctx={C:{summary:()=>({sale:100000,salesRecorded:true,laborAccrued:5000,expense:3000,stockConsumed:20000,consumptionRecorded:true,stockPurchased:40000,operatingResult:72000,resultKnown:true})}};
 vm.runInNewContext(code.slice(start,end),ctx);
 const summary=ctx.personalSummary({},'2026-12','2026-12-17T12:00:00.000Z');
 assert.equal(summary.format,'central-personal-summary-v1');assert.equal(summary.operatingResult,72000);assert.equal(summary.purchases,40000);
 ctx.C.summary=()=>({sale:100000,salesRecorded:true,laborAccrued:5000,expense:3000,stockConsumed:0,consumptionRecorded:false,stockPurchased:40000,operatingResult:92000,resultKnown:false});
 const incomplete=ctx.personalSummary({},'2026-12','2026-12-17T12:00:00.000Z');
 assert.equal(incomplete.cmv,null);assert.equal(incomplete.operatingResult,null);
 assert.match(html,/id="smartPersonal"/);
 assert.match(code,/Não representa renda pessoal recebida/);
 console.log('Resumo Personal: valores em centavos, compras separadas do CMV e ausência de resultado não comprovado preservada.');
}

{
 const start=code.indexOf('function personalTransferRequest('),end=code.indexOf('function personalFollowRequest(',start);
 assert.ok(start>=0&&end>start);
 const c={};vm.runInNewContext(code.slice(start,end),c);
 const nonce='a'.repeat(32);
 assert.equal(c.personalTransferRequest('#pf-summary='+nonce),nonce);
 for(const invalid of ['', '#pf-summary=short','#pf-summary='+nonce+'&extra=1','#pf-summary='+nonce.toUpperCase()])assert.equal(c.personalTransferRequest(invalid),null);
 const summary={format:'central-personal-summary-v1',month:'2026-12'};
 const envelope=c.personalTransferEnvelope(nonce,summary);
 assert.equal(envelope.type,'central-personal-summary-transfer-v1');assert.equal(envelope.nonce,nonce);assert.equal(envelope.summary,summary);
 assert.throws(()=>c.personalTransferEnvelope('bad',summary),/inválida/);
 assert.match(html,/id="smartPersonalSend" hidden/);
 assert.match(code,/window\.opener\.postMessage\(personalTransferEnvelope\(personalTransferNonce,summary\),'https:\/\/personal-financeiro\.pages\.dev'\)/);
 console.log('Transferência direta: solicitação única, confirmação explícita e destino fixo; exportação JSON mantida.');
}

assert.match(html,/id="personalTransferPanel" hidden/);
assert.match(html,/id="personalTransferNow" type="button" disabled/);
assert.ok(html.indexOf('id="sourceReceipt"')<html.indexOf('id="personalTransferNow"'));
assert.match(code,/\$\('personalTransferNow'\)\.onclick=\(\)=>\$\('smartPersonalSend'\)\.onclick\(\)/);
assert.match(code,/\$\('personalTransferPanel'\)\.hidden=\$\('smartPersonalSend'\)\.hidden/);
assert.match(code,/\$\('personalTransferNow'\)\.disabled=true/);
console.log('Transferência direta: ação junto aos resultados e mesma validação do menu.');

{
 const a=code.indexOf('function personalFollowRequest('),b=code.indexOf('const personalFollowNonce=',a);
 assert.ok(a>=0&&b>a);
 const c={displayMonth:m=>m.slice(5)+'/'+m.slice(0,4)};vm.runInNewContext(code.slice(a,b),c);
 const nonce='a'.repeat(32),opener={};
 assert.equal(c.personalFollowRequest('#pf-follow='+nonce),nonce);
 assert.equal(c.personalFollowRequest('#pf-summary='+nonce),null);
 assert.equal(c.personalFollowRequest('#pf-follow='+nonce+'&extra=1'),null);
 const event={source:opener,origin:'https://personal-financeiro.pages.dev',data:{type:'central-personal-summary-follow-stop-v1',nonce}};
 assert.equal(c.personalFollowStopMatches(event,opener,nonce),true);
 assert.equal(c.personalFollowStopMatches({...event,source:{}},opener,nonce),false);
 assert.equal(c.personalFollowStopMatches({...event,origin:'https://other.example'},opener,nonce),false);
 assert.equal(c.personalFollowStopMatches(event,opener,'b'.repeat(32)),false);
 const session={until:1000,sent:{month:'2026-12',exportedAt:'2026-12-18T12:00:00.000Z'}};
 const ack={source:opener,origin:'https://personal-financeiro.pages.dev',data:{type:'central-personal-summary-follow-ack-v1',nonce,month:session.sent.month,exportedAt:session.sent.exportedAt,status:'unchanged'}};
 assert.equal(c.personalFollowAckMatches(ack,opener,nonce,session,1000),true);
 assert.equal(c.personalFollowAckMatches(ack,opener,nonce,session,1001),false);
 assert.equal(c.personalFollowAckMatches({...ack,source:{}},opener,nonce,session,0),false);
 assert.equal(c.personalFollowAckMatches({...ack,origin:'https://other.example'},opener,nonce,session,0),false);
 for(const changed of [{nonce:'b'.repeat(32)},{month:'2026-11'},{exportedAt:'old'},{status:'invalid'}])assert.equal(c.personalFollowAckMatches({...ack,data:{...ack.data,...changed}},opener,nonce,session,0),false);
 assert.equal(c.personalFollowAckMatches(ack,opener,nonce,null,0),false);
 assert.match(c.personalFollowAckMessage('unchanged','2026-12'),/sem alterações pendentes/);
 assert.match(c.personalFollowAckMessage('pending','2026-12'),/aguardando conferência/);
 assert.match(c.personalFollowAckMessage('saved','2026-12'),/atualizado automaticamente/);
 assert.match(c.personalFollowAckMessage('rejected','2026-12'),/não aceitou/);
 assert.match(code,/personalFollow=\{month:\$\('month'\)\.value,until:Date.now\(\)\+2\*60\*60\*1000,startedAuto:!productionAuto\}/);
 assert.match(code,/finally\{productionBusy=false;refreshProduction\(\);if\(personalAutoNonce&&!personalAutoAttempted\)startPersonalFollow\(true\);publishPersonalFollow\(\)\}/);
 assert.match(code,/Math.max\(Date.now\(\),Number.isFinite\(previousAt\)/);
 assert.match(code,/if\(personalFollow\)stopPersonalFollow\('Fonte alterada/);
 assert.match(html,/id="personalFollowPanel" hidden/);
 assert.ok(html.indexOf('id="dailyAccess"')<html.indexOf('id="personalFollowPanel"')&&html.indexOf('id="personalFollowPanel"')<html.indexOf('id="sourceSettings"'));
 assert.match(html,/id="personalFollowGuide"/);
 assert.match(code,/aguardando confirmação do Personal/);
 assert.match(code,/Sem confirmação de recebimento do Personal/);
 assert.match(html,/app\.js\?v=16\.32/);
 console.log('Acompanhamento: competência fixa, prazo, pausa com origem verificada e confirmação mesmo sem mudanças.');
}

{
 const start=code.indexOf('function personalTransferRequest('),end=code.indexOf('const personalTransferNonce=',start);
 const elements=new Map();
 const $=id=>{if(!elements.has(id))elements.set(id,{});return elements.get(id)};
 const sent=[],timers=[],handlers={},nonce='a'.repeat(32);
 const opener={closed:false,postMessage:(message,origin)=>sent.push({message,origin})};
 const window={opener,addEventListener:(name,handler)=>handlers[name]=handler};
 $('month').value='2026-12';$('month').options=[{value:'2026-12'}];$('sourceReceipt').textContent='Comprovante de consulta';
 const example={format:'central-personal-summary-v1',month:'2026-12',sales:100,labor:10,expenses:0,cmv:null,purchases:0,operatingResult:null};
 const c={$,window,location:{hash:'#pf-follow='+nonce},data:{},source:'D1 ao vivo · Barraca Drive (snapshot)',busy:false,productionBusy:false,cloudBusy:false,sheetBusy:false,productionAuto:false,refreshProduction:()=>{},confirm:()=>true,displayMonth:m=>m.slice(5)+'/'+m.slice(0,4),text:(id,s)=>$(id).textContent=s,personalSummary:(_,month,exportedAt)=>({...example,month,exportedAt}),setTimeout:fn=>timers.push(fn)};
 vm.runInNewContext(code.slice(start,end),c);
 assert.equal($('personalFollowPanel').hidden,false);
 assert.match($('personalFollowStatus').textContent,/Carregue as fontes/);
 $('personalFollowStart').onclick();
 assert.equal(sent.length,1);
 assert.equal(sent[0].origin,'https://personal-financeiro.pages.dev');
 assert.match($('personalFollowStatus').textContent,/aguardando confirmação/);
 const msg=sent[0].message;
 const ack={source:opener,origin:sent[0].origin,data:{type:'central-personal-summary-follow-ack-v1',nonce,month:msg.summary.month,exportedAt:msg.summary.exportedAt,status:'unchanged'}};
 handlers.message({...ack,data:{...ack.data,nonce:'b'.repeat(32)}});
 assert.match($('personalFollowStatus').textContent,/aguardando confirmação/);
 timers[0]();
 assert.match($('personalFollowStatus').textContent,/Sem confirmação/);
 handlers.message(ack);
 assert.match($('personalFollowStatus').textContent,/Personal confirmou o recebimento/);
 assert.match($('personalFollowStatus').textContent,/sem alterações pendentes/);
 timers[0]();
 assert.match($('personalFollowStatus').textContent,/Personal confirmou/);
 c.publishPersonalFollow();
 assert.equal(sent.length,2,'nova consulta envia resumo idêntico para confirmar');
 assert.equal(c.productionAuto,true);
 assert.notEqual(sent[1].message.summary.exportedAt,msg.summary.exportedAt);
 handlers.message(ack);
 assert.match($('personalFollowStatus').textContent,/aguardando confirmação/,'ACK antigo não confirma nova consulta');
 const ack2={...ack,data:{...ack.data,exportedAt:sent[1].message.summary.exportedAt}};
 handlers.message(ack2);
 assert.match($('personalFollowStatus').textContent,/Personal confirmou o recebimento/);
 assert.match($('personalFollowStatus').textContent,/\d{2}:\d{2}:\d{2}/);
 $('personalFollowStop').onclick();
 assert.equal(c.productionAuto,false);
 handlers.message(ack);
 assert.match($('personalFollowStatus').textContent,/pausado/);
 console.log('Confirmação real: envio sem presunção de recebimento, timeout, rejeição de ACK incorreto e confirmação válida em sessão.');
}

await import('./pwa-regression.mjs');

{
 const code=readFileSync(new URL('../pilot/app.js',import.meta.url),'utf8');
 const block=code.slice(code.indexOf('const returnAccountKey='),code.indexOf('const siaRelayEndpoint'));
 const memory=new Map();let callback,opts,prompts=0,reads=0,cancels=0;
 const valid='x.'+Buffer.from(JSON.stringify({sub:'123456'})).toString('base64url')+'.ficticio';
 const wrong='x.'+Buffer.from(JSON.stringify({sub:'999999'})).toString('base64url')+'.ficticio';
 const api={initialize:x=>{opts=x;callback=x.callback},renderButton(){},prompt(){prompts++},cancel(){cancels++},disableAutoSelect(){}};
 const env={productionReader:{},CentralConfig:{clientId:'fake'},google:{accounts:{id:api}},window:{google:{accounts:{id:api}}},
  localStorage:{getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)},
  navigator:{onLine:true},document:{hidden:false},atob,stockToken:null,productionBusy:false,busy:false,cloudBusy:false,sheetBusy:false,
  auto:false,productionEpoch:0,productionIssue:'',productionAuto:false,source:'',$:()=>({}),refreshProduction(){},
  receiveSiaShared(){reads++},consultWhenReady(){}};
 vm.runInNewContext(block,env);
 env.initProductionIdentity();
 assert.equal(prompts,0);assert.equal(opts.auto_select,false);
 callback({credential:valid,select_by:'btn'});assert.equal(reads,1);assert.equal(memory.size,0);
 env.markGoogleVerified(valid);assert.deepEqual([...memory.values()],['123456']);
 env.stockToken=null;env.navigator.onLine=false;env.initProductionIdentity();
 assert.equal(opts.login_hint,'123456');assert.equal(prompts,0);
 env.navigator.onLine=true;env.googleReturn();env.googleReturn();assert.equal(prompts,1);
 callback({credential:wrong,select_by:'fedcm_auto'});assert.equal(reads,1);
 callback({credential:valid,select_by:'fedcm_auto'});assert.equal(reads,2);
 env.forgetGoogle();env.stockToken=null;
 callback({credential:valid,select_by:'fedcm_auto'});assert.equal(reads,2);
 assert.equal(memory.size,0);assert.equal(cancels,1);
 callback({credential:valid,select_by:'btn'});assert.equal(reads,3);
}
