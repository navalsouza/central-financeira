import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const types={html:'text/html',js:'application/javascript',css:'text/css',png:'image/png',webmanifest:'application/manifest+json'};
let offline=false;
const server=createServer(async(req,res)=>{
  if(offline){req.socket.destroy();return;}
  const path=new URL(req.url,'http://localhost').pathname;
  if(!/^\/(?:pilot|migration)\/[a-z0-9/.-]*$/i.test(path)||path.includes('..')){res.writeHead(404).end();return;}
  const name=path.endsWith('/')?path+'index.html':path;
  if(name==='/migration/google-auth.js'){
   res.writeHead(200,{'content-type':'application/javascript'}).end("window.CentralGoogleAuth={create:()=>({getAccount:()=>null,getToken:()=>null,status:()=>({busy:false}),disconnect(){}})}");
   return;
  }
  try{const body=await readFile(new URL('../dist'+name,import.meta.url));res.writeHead(200,{'content-type':types[name.split('.').pop()]??'application/octet-stream'}).end(body);}
  catch{res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch();
 for(const width of [390,1280]){
  const ctx=await browser.newContext({viewport:{width,height:840}});
  let relayReads=0, relayBlocked=false;
  const relay='https://sia-relay-producao.cb-souza03.workers.dev/v1/business-summary';
  await ctx.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin===origin)return route.continue();
   if(url.href==='https://accounts.google.com/gsi/client')return route.fulfill({contentType:'application/javascript',body:`
    window.google={accounts:{id:{
     initialize(o){this.login=o.callback},
     renderButton(el){const b=document.createElement('button');b.textContent='Entrar com Google de teste';b.onclick=()=>this.login({credential:'ficticio'});el.append(b)},
     disableAutoSelect(){}
    },oauth2:{}}};`});
   if(url.origin+url.pathname===relay){
    if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-methods':'GET','access-control-allow-headers':'authorization'}});
    assert.equal(route.request().method(),'GET');
    relayReads++;
    if(relayBlocked)return route.fulfill({status:403,headers:{'access-control-allow-origin':'*'},json:{code:'denied'}});
    return route.fulfill({headers:{'access-control-allow-origin':'*'},json:{summary:{format:'central-personal-summary-v1',month:url.searchParams.get('month'),exportedAt:'2026-12-20T11:00:00Z',sales:23456,labor:3900,expenses:null,purchases:0,operatingResult:null},observedAt:'2026-12-20T11:04:00Z'}});
   }
   return route.abort();
  });
  const page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(9000);
  await page.goto(origin+'/pilot/');
  await page.getByRole('heading',{name:'Resultado do negócio'}).waitFor();
  await page.locator('#homeEmpty').waitFor();
  assert.equal(await page.locator('#dailySources').getAttribute('open'),null);
  assert.equal(await page.getByText('Autorizar leitura da planilha',{exact:true}).isVisible(),false);
  await page.getByRole('button',{name:'Entrar com Google de teste'}).click();
  await page.locator('#homeKpis').getByText(/234,56/).waitFor();
  assert.equal(await page.locator('#homeResult').innerText(),'Não apurado');
  assert.match(await page.locator('#siaSharedStatus').innerText(),/Recebido.*08:04.*Brasília/);
  assert.equal(await page.locator('#dailySources').getAttribute('open'),null);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  if(process.env.CENTRAL_HOME_SCREENSHOT)await page.screenshot({path:'/tmp/central-home-test-'+width+'.png'});
  await page.getByRole('button',{name:'Fontes e conexões'}).click();
  assert.ok(await page.getByText('Autorizar leitura da planilha',{exact:true}).isVisible());
  await page.locator('#dailySources > summary').click();
  await page.getByRole('button',{name:'Atualizar',exact:true}).click();
  await page.waitForFunction(()=>!document.querySelector('#homeRefresh').disabled);
  assert.equal(relayReads,2);
  await page.locator('#sourceSettings > summary').click();
  await page.getByRole('button',{name:'Testar com exemplos fictícios'}).click();
  await page.locator('#dashboard').waitFor();
  assert.equal(await page.locator('#siaSharedSummary').isVisible(),false);
  await page.getByRole('link',{name:'Estoque',exact:true}).click();
  assert.notEqual(await page.locator('#inventory').getAttribute('open'),null);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  if(process.env.CENTRAL_HOME_SCREENSHOT)await page.screenshot({path:'/tmp/central-full-test-'+width+'.png'});
  await page.reload();
  await page.getByRole('button',{name:'Entrar com Google de teste'}).click();
  await page.locator('#homeSummaryData').waitFor();
  relayBlocked=true;
  await page.getByRole('button',{name:'Atualizar',exact:true}).click();
  await page.getByText('Sessão do resumo indisponível.',{exact:false}).waitFor();
  assert.equal(await page.locator('#homeSummaryData').isVisible(),false);
  assert.equal(await page.locator('#homeKpis').innerText(),'');
  await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
  const cdp=await ctx.newCDPSession(page);
  const manifest=await cdp.send('Page.getAppManifest');
  assert.deepEqual(manifest.errors,[]);
  const install=await cdp.send('Page.getInstallabilityErrors');
  assert.deepEqual(install.installabilityErrors,[]);
  assert.deepEqual(await page.evaluate(async()=> (await (await caches.open('central-financeira-pwa-offline-v1')).keys()).map(r=>new URL(r.url).pathname)),['/pilot/offline.html']);
  offline=true;
  await page.reload();
  await page.getByRole('heading',{name:'Sem conexão'}).waitFor();
  assert.equal(await page.getByRole('heading',{name:'Resultado do negócio'}).count(),0);
  offline=false;
  await page.getByRole('link',{name:'Tentar novamente'}).click();
  await page.getByRole('heading',{name:'Resultado do negócio'}).waitFor();
  assert.deepEqual(errors,[]);
  await ctx.close();
 }
 console.log('Chromium: requisitos de instalação atendidos no celular e no computador; offline mostra apenas aviso e retorna ao painel online.');
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
