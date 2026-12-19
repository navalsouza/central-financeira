// Browser isolation: intercept both application origins, no external requests or live data.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const central=readFileSync(new URL('../pilot/app.js',import.meta.url),'utf8');
const personal=readFileSync(process.env.PERSONAL_REPO_PATH?resolve(process.env.PERSONAL_REPO_PATH,'real/app-v17.js'):new URL('../../personal-financeiro/real/app-v17.js',import.meta.url),'utf8');
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>=0&&j>i);return s.slice(i,j)};
const cOrigin='https://central-financeira-5oc.pages.dev',pOrigin='https://personal-financeiro.pages.dev',nonce='a'.repeat(32);
const example={format:'central-personal-summary-v1',month:'2026-12',exportedAt:'2026-12-18T12:00:00.000Z',sales:100000,labor:5000,expenses:3000,cmv:null,purchases:40000,operatingResult:null};
const cScript=`
const $=id=>document.getElementById(id),text=(id,s)=>$(id).textContent=s;
let data={},source='D1 ao vivo · Barraca planilha atual',busy=false,productionBusy=false,cloudBusy=false,sheetBusy=false,productionAuto=false;
let example=${JSON.stringify(example)};
const displayMonth=m=>m.slice(5)+'/'+m.slice(0,4),personalSummary=(_,month,exportedAt)=>({...example,month,exportedAt}),refreshProduction=()=>{};
const confirm=()=>true;
`+cut(central,'function personalTransferRequest(','const personalTransferNonce=');
const pScript=`
const pfCentralOrigin=${JSON.stringify(cOrigin)},pfDisplayMonth=m=>m.slice(5)+'/'+m.slice(0,4);
const state={centralSummaries:[${JSON.stringify(example)}],incomeEntries:[{value:123}],expenses:[{value:456}]};
const notices=[],toast=s=>notices.push(s);
let pfCentralPending=null,pfCentralFollow=null;
`+cut(personal,'function pfValidateCentral(','function pfCentralDetails(')+cut(personal,'function pfFollowMatches(','function pfStopFollow(')+cut(personal,'function pfSendFollowAck(','function pfReviewFollow(')+`
window.addEventListener('message',pfReceiveFollow);
document.querySelector('button').onclick=()=>{const target=window.open(pfCentralOrigin+'/pilot/#pf-follow=${nonce}','_blank');pfCentralFollow={nonce:'${nonce}',window:target,until:Date.now()+120000};pfFollowStatus()};
`;
const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
try{
 const ctx=await browser.newContext({serviceWorkers:'block'});
 await ctx.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.origin===pOrigin)return route.fulfill({contentType:'text/html; charset=utf-8',body:'<button>Abrir</button><p class="pf-follow-status"></p><button data-action="pf-follow-review">Revisar</button><button data-action="pf-follow-stop">Pausar</button><script>'+pScript+'</script>'});
  if(url.origin===cOrigin)return route.fulfill({contentType:'text/html; charset=utf-8',body:'<select id="month"><option>2026-12</option></select><p id="sourceReceipt">Consulta fictícia</p><div id="personalFollowPanel"></div><p id="personalFollowGuide"></p><p id="personalFollowStatus"></p><button id="personalFollowStart">Iniciar</button><button id="personalFollowStop">Pausar</button><script>'+cScript+'</script>'});
  return route.abort();
 });
 const page=await ctx.newPage();await page.goto(pOrigin+'/real/');
 const before=await page.evaluate(()=>JSON.stringify(state));
 const [pop]=await Promise.all([page.waitForEvent('popup'),page.getByText('Abrir',{exact:true}).click()]);
 await pop.getByText('Iniciar',{exact:true}).click();
 await pop.waitForFunction(()=>document.querySelector('#personalFollowStatus').textContent.includes('Personal confirmou'));
 assert.match(await page.locator('.pf-follow-status').textContent(),/Nenhuma alteração pendente/);
 assert.equal(await page.evaluate(()=>JSON.stringify(state)),before);
 const first=await pop.evaluate(()=>personalFollow.sent.exportedAt);
 await pop.evaluate(()=>publishPersonalFollow());
 await pop.waitForFunction(first=>personalFollow.sent.exportedAt!==first&&personalFollow.sent.ack==='unchanged',first);
 await pop.evaluate(()=>{example.sales=110000;publishPersonalFollow()});
 await pop.waitForFunction(()=>personalFollow.sent.ack==='pending');
 assert.equal(await page.locator('[data-action="pf-follow-review"]').isVisible(),true);
 const pending=await page.evaluate(()=>({value:pfCentralPending.sales,notice:notices.length,exportedAt:pfCentralPending.exportedAt}));
 await pop.evaluate(()=>publishPersonalFollow());
 await pop.waitForFunction(()=>personalFollow.sent.ack==='pending');
 const again=await page.evaluate(()=>({value:pfCentralPending.sales,notice:notices.length,exportedAt:pfCentralPending.exportedAt}));
 assert.equal(again.value,pending.value);assert.equal(again.notice,pending.notice);assert.notEqual(again.exportedAt,pending.exportedAt);
 assert.equal(await page.evaluate(()=>JSON.stringify(state)),before);
 await pop.getByText('Pausar',{exact:true}).click();
 assert.equal(await pop.evaluate(()=>productionAuto),false);
 console.log('Chromium: ACK entre origens interceptadas, confirmação repetida, atualização pendente sem duplicidade e dados pessoais intactos.');
}finally{await browser.close()}
