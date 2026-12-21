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
  await ctx.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  const page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/pilot/');
  await page.getByRole('heading',{name:'Resultado do negócio'}).waitFor();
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
