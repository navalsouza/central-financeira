import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const js=readFileSync(new URL('../pilot/app.js',import.meta.url),'utf8');
const page=readFileSync(new URL('../pilot/index.html',import.meta.url),'utf8');
assert.match(page,/Resumo sincronizado da Barraca e do Estoque/);
const nodes={homeEmpty:{},homeSummaryData:{},homeKpis:{replaceChildren(){messages.homeKpis=[]}},month:{value:'2026-12',addEventListener(){}},siaSharedSummary:{hidden:true}};
const messages={};
let get,pending,fetches=0;
const g={data:null,cards:(id,values)=>{messages[id]=Object.fromEntries(values)},URL,AbortSignal,navigator:{onLine:true},stockToken:null,CentralConfig:{siaRelayEnabled:true},siaRelayEndpoint:'https://relay.invalid/v1/business-summary',
 $:id=>nodes[id],text:(id,value)=>{messages[id]=value},money:x=>String(x),displayMonth:x=>x,
 markGoogleVerified:()=>{},googleReturn:()=>{},setInterval:fn=>{g.tick=fn},window:{addEventListener(){}},document:{hidden:false,addEventListener(){}},
 fetch:async(u,i)=>{assert.equal(i.method,'GET');fetches++;return get(u,i)}};
const a=js.indexOf('let siaShared=null'),b=js.indexOf('function siaRelayStatus',a);
vm.runInNewContext(js.slice(a,b),g);
const packet={summary:{format:'central-personal-summary-v1',month:'2026-12',exportedAt:'2026-12-19T11:00:00Z',sales:12500,labor:25,expenses:70,purchases:501,operatingResult:null},observedAt:'2026-12-19T11:01:02Z'};
await g.receiveSiaShared();assert.equal(fetches,0);assert.equal(nodes.siaSharedSummary.hidden,true);
g.stockToken='ficticio';
get=()=>new Response(JSON.stringify(packet));
await g.receiveSiaShared();
assert.match(messages.siaSharedStatus,/08:01:02.*Brasília/);
assert.equal(messages.homeKpis.Faturamento,'12500');assert.equal(messages.homeResult,'Não apurado');
assert.equal(nodes.homeSummaryData.hidden,false);
get=()=>new Response(JSON.stringify({...packet,summary:{...packet.summary,sales:13500},observedAt:'2026-12-19T11:05:00Z'}));
await g.receiveSiaShared();assert.equal(messages.homeKpis.Faturamento,'13500');
get=()=>new Promise(r=>{pending=r});
const inFlight=g.receiveSiaShared();g.stockToken=null;await g.receiveSiaShared();
pending(new Response(JSON.stringify(packet)));await inFlight;
assert.equal(nodes.siaSharedSummary.hidden,true);
assert.deepEqual(messages.homeKpis,[]);assert.equal(messages.homeResult,'');
console.log('Central: resumo privado em leitura, independente da planilha, com atualização e limpeza ao desconectar.');
