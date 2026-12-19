import assert from 'node:assert/strict';
import {readFile, stat} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {dirname, resolve, extname, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import '../migration/vendor/estoque-legacy.js';
import '../migration/vendor/estoque-fifo.js';

const {chromium}=createRequire(import.meta.url)('playwright');
const central=resolve(process.env.CENTRAL_BUILD_PATH||resolve(dirname(fileURLToPath(import.meta.url)),'../dist'));
const personal=resolve(process.env.PERSONAL_REPO_PATH||'../personal-financeiro');
const cOfficial='https://central-financeira-5oc.pages.dev';
const pOfficial='https://personal-financeiro.pages.dev';
const cOrigin=process.env.CENTRAL_TEST_ORIGIN||cOfficial;
const pOrigin=process.env.PERSONAL_TEST_ORIGIN||pOfficial;
const preview=cOrigin!==cOfficial||pOrigin!==pOfficial;
if(preview){
 assert.match(cOrigin,/^https:\/\/[a-f0-9]{8}\.central-financeira-5oc\.pages\.dev$/);
 assert.match(pOrigin,/^https:\/\/[a-f0-9]{8}\.personal-financeiro\.pages\.dev$/);
}
const relayMode=process.env.SIA_RELAY_BROWSER==='1';
const relayOrigin='https://sia-relay-producao.cb-souza03.workers.dev';
let worker,relayEnv,relayStore,relayWrites=0,relayReads=0;
if(relayMode){
 assert.equal(preview,false,'O teste do canal usa as origens oficiais interceptadas.');
 const {DatabaseSync}=await import('node:sqlite');
 const repo=resolve(process.env.SIA_WORKER_REPO_PATH||'../controle-estoque');
 const {createRelay}=await import('node:url').then(({pathToFileURL})=>import(pathToFileURL(resolve(repo,'server/sia-relay/worker.mjs'))));
 relayStore=new DatabaseSync(':memory:');
 const accounts=new DatabaseSync(':memory:');
 const adapter=db=>({prepare:sql=>({bind:(...args)=>({first:async()=>db.prepare(sql).get(...args),run:async()=>({meta:db.prepare(sql).run(...args)})}),first:async()=>db.prepare(sql).get()})});
 relayStore.exec(await readFile(resolve(repo,'server/sia-relay/schema.sql'),'utf8'));
 accounts.exec("CREATE TABLE stock_environment(id,environment); INSERT INTO stock_environment VALUES(1,'production'); CREATE TABLE stock_users(subject,role,active); INSERT INTO stock_users VALUES('fixture-user','admin',1)");
 relayEnv={SIA_ENABLED:'true',SIA_DB:adapter(relayStore),STOCK_ACCOUNTS:adapter(accounts)};
 worker=createRelay({now:()=>Date.parse('2026-01-10T12:00:00Z'),verify:(token,aud)=>{
  const expected=aud.includes('-3q83')?'fixture-id':aud.includes('-kavq')?'fixture-personal':null;
  if(token!==expected)throw Error('sessão fictícia inválida');
  return {subject:'fixture-user'};
 }});
}
const gisUrl='https://accounts.google.com/gsi/client';
const stockUrl='https://controle-estoque-api-producao.cb-souza03.workers.dev/api/central/stock';
const email='admin@example.invalid', day='2026-01-05';
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.webmanifest':'application/manifest+json'};
const key='personalFinanceiro.real.v1';
const date=Date.parse(day+'T00:00:00Z')/86400000+25569;
const stockTables={Produtos:[['ID','Produto','Unidade','EstoqueMinimo','Ativo','CriadoEm','AtualizadoEm','EstoqueIdeal','Categoria','CodigoBarras'],['p1','Produto fictício','un',1,true,date,date,10,'Exemplo','']],Lotes:[['ID','ProdutoID','QuantidadeInicial','QuantidadeAtual','PrecoUnitario','CriadoEm','Usuario'],['l1','p1',10,5,10,date,'Teste']],Movimentacoes:[['ID','DataHora','Tipo','ProdutoID','Produto','Unidade','Quantidade','PrecoUnitario','ValorTotal','Usuario','Detalhe'],['m1',date,'ENTRADA','p1','Produto fictício','un',10,10,100,'Teste',''],['m2',date,'SAIDA','p1','Produto fictício','un',5,10,50,'Teste','[FINALIDADE:CONSUMO_BARRACA]']],Reembolsos:[['ID','GrupoID','DataHora','Usuario','ProdutoID','Produto','Unidade','Quantidade','CustoUnitario','ValorTotal','Status','PagoEm','Observacao','MovimentoID']]};
const backup={format:'estoque-producao-estoque-v1',revision:0,state:EstoqueFIFO.empty(EstoqueLegacy.importArchive(stockTables),'2026-03-01')};
const hash=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(backup)))).toString('hex');
const envelope={format:'estoque-producao-envelope-v1',hash,backup};
const sheet=(sales)=>({
 'Lançamentos':[['Data','Vendas (R$)','Comissão Jhuly (R$)','Extra Jhuly (R$)','Adiant. Jhuly (R$)','Saldo Jhuly (R$)','Selma trabalhou?','Diária Selma (R$)','Total Funcionários (R$)','Despesas (R$)','Resultado líquido (R$)','Observação'],[day,sales,100,0,0,100,'Sim',80,180,50,sales-230,'Fictício']],
 'Funcionários':[[],[],['Nome','Regime','Valor diária (R$)','Ativo','Observação']],
 '_Jornadas':[[],[],['Data','Funcionário','Valor do dia (R$)','Origem','Observação','ID']],
 'Despesas':[['Data','Categoria','Descrição','Valor (R$)']],
 'Investimentos':[['Data','Tipo','Descrição','Valor (R$)']]
});
const gis=`window.google={accounts:{
 id:{initialize(o){this.callback=o.callback},renderButton(el){const b=document.createElement('button');b.textContent='Entrar com identidade fictícia';b.onclick=()=>this.callback({credential:location.hostname==='personal-financeiro.pages.dev'?'fixture-personal':'fixture-id'});el.append(b)},disableAutoSelect(){}},
 oauth2:{hasGrantedAllScopes(){return true},initTokenClient(o){return {requestAccessToken(){o.callback({access_token:'fixture-sheet',expires_in:7200})}}}}
}};`;
const cStatus='#personalFollowStatus', pStatus='.pf-follow-status';
const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
try{
 let ctx=await browser.newContext({serviceWorkers:'block',timezoneId:'America/Sao_Paulo'});
 let sales=1000,reads=0;
 const blocked=[], errors=[];
 async function routeContext(context){
 context.on('page',page=>page.on('pageerror',e=>errors.push(e.message)));
 await context.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url()),origin=url.origin;
  if(relayMode&&origin===relayOrigin&&url.pathname==='/v1/business-summary'){
   if(req.method()==='PUT')relayWrites++;
   if(req.method()==='GET')relayReads++;
   const request=new Request(req.url(),{method:req.method(),headers:await req.allHeaders(),...(req.method()==='PUT'?{body:req.postData()}: {})});
   const response=await worker.fetch(request,relayEnv);
   return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:await response.text()});
  }
  const cors={'access-control-allow-origin':cOrigin,'access-control-allow-headers':'authorization','access-control-allow-methods':'GET, OPTIONS'};
  const json=body=>route.fulfill({headers:cors,json:body});
  if(req.url()===gisUrl&&req.method()==='GET')return route.fulfill({contentType:types['.js'],body:gis});
  const stock=req.url()===stockUrl;
  const identity=origin==='https://www.googleapis.com'&&url.pathname.endsWith('/userinfo');
  const sheetRead=origin==='https://sheets.googleapis.com'&&/^\/v4\/spreadsheets\/[A-Za-z0-9_-]+\/values:batchGet$/.test(url.pathname);
  if((stock||identity||sheetRead)&&req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
  if((stock||identity||sheetRead)&&req.method()==='GET'&&req.headers().authorization===(stock?'Bearer fixture-id':'Bearer fixture-sheet')){
   if(stock){reads++;return json({format:'estoque-central-read-v1',email,checkedAt:new Date(Date.UTC(2026,0,5,12,0,reads)).toISOString(),envelope})}
   if(identity)return json({sub:'fixture-user',email,email_verified:true});
   return json({spreadsheetId:url.pathname.split('/')[3],valueRanges:Object.entries(sheet(sales)).map(([name,values])=>({range:"'"+name+"'!A1:D1000",majorDimension:'ROWS',values}))});
  }
  const root=origin===cOrigin?central:origin===pOrigin?personal:null;
  if(root&&req.method()==='GET'){
   const path=resolve(root,'.'+(url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname));
   if(path.startsWith(root+sep)&&Object.hasOwn(types,extname(path))&&(await stat(path).catch(()=>null))?.isFile()){
    const raw=await readFile(path);
    // For an isolated preview pair only, redirect the two exact origin literals
    // in browser responses, without modifying any deployed asset or endpoint.
    const remap=preview&&['/pilot/app.js','/pilot/config.js','/real/app-v17.js'].includes(url.pathname);
    let body=remap?raw.toString('utf8').replaceAll(cOfficial,cOrigin).replaceAll(pOfficial,pOrigin):raw;
    if(url.pathname==='/pilot/config.js')body=String(body).replace(/siaRelayEnabled:(?:true|false)/,'siaRelayEnabled:'+relayMode);
    if(url.pathname==='/real/app-v17.js')body=String(body).replace(/const enabled=(?:true|false); \/\/ (?:Canal privado de produção verificado\.|Enable only after verified production routing and D1 enrollment\.)/,'const enabled='+relayMode+';');
    return route.fulfill({contentType:types[extname(path)],body});
   }
   if(url.pathname==='/favicon.ico')return route.fulfill({status:204});
  }
  blocked.push(req.method()+' '+url.origin+url.pathname);
  return route.abort();
 });
 }
 await routeContext(ctx);
 if(relayMode){
  const centralPage=await ctx.newPage();
  await centralPage.clock.install({time:new Date('2026-01-10T12:00:00Z')});
  await centralPage.goto(cOrigin+'/pilot/');
  await centralPage.getByRole('button',{name:'Entrar com identidade fictícia'}).click();
  await centralPage.getByRole('button',{name:'Autorizar leitura da planilha'}).click();
  await centralPage.waitForFunction(()=>document.querySelector('#siaRelayStatus').textContent.includes('Resumo disponível no Personal'));
  sales=1120;
  await centralPage.clock.fastForward(61_000);
  // Wait on the persisted result, not on the page’s previously displayed success.
  for(let k=0;k<60&&relayWrites<2;k++)await new Promise(r=>setTimeout(r,40));
  assert.equal(relayWrites,2);
  for(let k=0;k<60;k++){
   const row=relayStore.prepare('SELECT payload FROM sia_business_summary').get();
   if(row&&JSON.parse(row.payload).sales===112000)break;
   await new Promise(r=>setTimeout(r,40));
  }
  assert.equal(JSON.parse(relayStore.prepare('SELECT payload FROM sia_business_summary').get().payload).sales,112000);
  await ctx.close();
  ctx=await browser.newContext({serviceWorkers:'block',timezoneId:'America/Sao_Paulo'});
  await routeContext(ctx);
  const reader=await ctx.newPage();
  await reader.clock.install({time:new Date('2026-01-10T12:00:00Z')});
  await reader.goto(pOrigin+'/real/');
  const before=await reader.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()));
  await reader.getByRole('button',{name:'Entrar com identidade fictícia'}).click();
  await reader.waitForFunction(()=>document.querySelector('#pfSiaStatus').textContent.includes('Última consulta na Central'));
  assert.match(await reader.locator('#pfSiaSummary').textContent(),/1\.120,00/);
  assert.equal(await reader.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort())),before,'leitura não grava dados locais');
  assert.equal(relayReads,1);
  assert.deepEqual(blocked,[]);
  assert.deepEqual(errors,[]);
  console.log('Canal privado: a Central publicou e fechou; o Personal abriu em outro perfil e leu o resumo atualizado sem gravar lançamentos.');
 }else{
 const page=await ctx.newPage();
 await page.clock.install({time:new Date('2026-01-10T12:00:00Z')});
 await page.goto(pOrigin+'/real/');
 await page.getByRole('button',{name:'Rendas',exact:true}).waitFor();
 const summary={format:'central-personal-summary-v1',month:'2026-01',exportedAt:'2026-01-04T12:00:00.000Z',sales:100000,labor:18000,expenses:5000,cmv:5000,purchases:10000,operatingResult:72000};
 await page.evaluate(({key,summary})=>{
  const seed=JSON.parse(JSON.stringify(defaultState));
  seed.profile.name='Pessoa fictícia';
  seed.expenses=[{id:101,name:'Despesa fictícia',value:23,category:'Outros',date:'2026-01-05'}];
  seed.centralSummaries=[summary,{...summary,month:'2025-12',exportedAt:'2025-12-31T12:00:00.000Z'}];
  localStorage.setItem(key,JSON.stringify(pfValidateBackup(seed)));
  localStorage.setItem(key+'.beforeImport','backup-ficticio-anterior');
 },{key,summary});
 await page.reload();
 await page.getByRole('button',{name:'Rendas',exact:true}).click();
 const storage=()=>page.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()));
 const before=await storage();
 const expectText=async (tab,selector,re)=>tab.waitForFunction(([s,source])=>new RegExp(source).test(document.querySelector(s)?.textContent||''),[selector,re.source],{timeout:6000});
 const [pop]=await Promise.all([page.waitForEvent('popup'),page.getByRole('button',{name:'Acompanhar Central nesta sessão'}).click()]);
 const dialogs=[];
 pop.on('dialog',d=>{dialogs.push(d.message());return d.dismiss()});
 await pop.getByRole('button',{name:'Entrar com identidade fictícia'}).click();
 await pop.getByRole('button',{name:'Autorizar leitura da planilha'}).click();
 await expectText(pop,'#sourceReceipt',/Estoque D1: revisão 0.*Barraca: planilha atual/);
 await expectText(page,pStatus,/Nenhuma alteração pendente/);
 await expectText(pop,cStatus,/Personal confirmou/);
 assert.equal(await storage(),before);
 const initial=await pop.locator(cStatus).textContent();
 const nextRead=async()=>{
  const last=reads, previous=await pop.locator(cStatus).textContent();
  await pop.clock.fastForward(61_000);
  await pop.waitForFunction(([s,old])=>{const status=document.querySelector(s).textContent;return status!==old&&status.includes('Personal confirmou')},[cStatus,previous],{timeout:6000});
  assert.equal(reads,last+1);
  assert.notEqual(await pop.locator(cStatus).textContent(),previous,'horário deve mudar');
 };
 await nextRead();
 assert.notEqual(await pop.locator(cStatus).textContent(),initial);
 await expectText(page,pStatus,/Nenhuma alteração pendente/);
 assert.equal(await storage(),before,'valores iguais não devem causar gravação');
 sales=1120;
 await nextRead();
 await expectText(page,pStatus,/atualizado automaticamente/);
 await expectText(pop,cStatus,/resumo atualizado automaticamente/);
 assert.equal(await page.locator('#centralConfirm').count(),0);
 assert.equal(await page.getByRole('button',{name:'Conferir atualização'}).isVisible(),false);
 const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
 const old=JSON.parse(JSON.parse(before).find(([k])=>k===key)[1]);
 assert.deepEqual(saved.centralSummaries.filter(x=>x.month!=='2026-01'),old.centralSummaries.filter(x=>x.month!=='2026-01'));
 assert.equal(saved.centralSummaries.filter(x=>x.month==='2026-01').length,1);
 assert.equal(saved.centralSummaries.find(x=>x.month==='2026-01').sales,112000);
 assert.deepEqual({...saved,centralSummaries:old.centralSummaries},old,'registros fora do resumo devem permanecer idênticos');
 const after=await storage();
 const copies=JSON.parse(after);
 assert.equal(JSON.parse(copies.find(([k])=>k===key+'.centralPrevious.'+summary.month+'.'+summary.exportedAt)[1]).sales,100000);
 assert.equal(copies.find(([k])=>k===key+'.beforeImport')[1],'backup-ficticio-anterior');
 await page.getByRole('button',{name:'Rendas',exact:true}).click();
 await nextRead();
 await expectText(page,pStatus,/Nenhuma alteração pendente/);
 assert.equal(await storage(),after,'nova consulta igual não deve gravar após a aprovação');
 assert.equal(await page.getByRole('button',{name:'Conferir atualização'}).isVisible(),false);
 await page.locator('[data-action="pf-follow-stop"]').click();
 await expectText(pop,cStatus,/pausado pelo Personal/);
 const stopped=reads;
 await pop.clock.fastForward(61_000);
 assert.equal(reads,stopped,'pausa deve parar consultas');
 assert.equal(await storage(),after);
 assert.deepEqual(dialogs,[],'nenhuma confirmação após conectar as fontes');
 assert.deepEqual(errors,[]);
 assert.deepEqual(blocked,[],'requisições inesperadas foram bloqueadas');
 console.log('Páginas completas: autorização, fontes fictícias, atualização automática, horário, resumo igual sem gravação, atualização automática sem diálogo, deduplicação, dados preservados e pausa aprovados.');
 }
}finally{await browser.close()}
