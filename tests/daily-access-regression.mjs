import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const code=readFileSync(new URL('../pilot/app.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../pilot/index.html',import.meta.url),'utf8');
assert.match(html,/<details id="sourceSettings">/);
assert.ok(html.indexOf('id="dailyAccess"')<html.indexOf('id="sourceSettings"'));
assert.match(html,/id="smartMenu"/);assert.match(html,/id="smartFile" multiple/);
const allPanels=['history','daily','annual','changes','ranking','inventory','costs','reconciliation','alerts','season','vacation','management','planning','health'];
for(const id of allPanels)assert.equal([...html.matchAll(new RegExp('id="'+id+'"','g'))].length,1,'painel preservado: '+id);
assert.equal([...html.matchAll(/class="analysisGrid"/g)].length,4);
assert.match(html,/<details id="history" class="panel" open>/);
async function scenario(sheetFirst){
 const elements=new Map();const get=id=>{if(!elements.has(id))elements.set(id,{value:id==='productionBarraca'?'sheet':'',style:{},replaceChildren(){},append(){}});return elements.get(id)};
 let login,requests=0,connected=false;const imports=[];
 const ctx={document:{getElementById:get,createElement:()=>({}),head:{append:s=>s.onload()}},navigator:{onLine:true},localStorage:{},CentralIntegrated:{},CentralStockImport:{async read(b,e,o){imports.push({b,e,o});throw Error('Simulação de validação do backup')}},CentralAnalysis:{},CentralManagement:{empty:()=>({events:[]})},CentralVault:{create(){throw Error('test')}} ,CentralConfig:{enabled:true,clientId:'test',origin:'https://test'},CentralGoogleAuth:{create:o=>({getAccount:()=>o.requestedScope&&connected?'account':null,getToken:()=>o.requestedScope&&connected?'token':null,status:()=>({busy:false}),disconnect(){if(o.requestedScope)connected=false},async connect(){if(o.requestedScope)connected=true}})},CentralDriveRead:{create:()=>({})},CentralBarracaSheet:{scope:'sheet',create:()=>({})},CentralProductionRead:{create:()=>({async load(){requests++;throw Error('Falha temporária de rede')}})},google:{accounts:{id:{initialize:o=>login=o.callback,renderButton(){},disableAutoSelect(){}},oauth2:{}}},setInterval(){},addEventListener(){},confirm(){throw Error('Confirmação redundante')}};
 ctx.window=ctx;vm.runInNewContext(code,ctx);
 assert.equal(typeof login,'function');
 if(sheetFirst){await get('sheetConnect').onclick();assert.equal(requests,0);login({credential:'id-token'})}
 else{login({credential:'id-token'});assert.equal(requests,0);await get('sheetConnect').onclick()}
 await new Promise(r=>setImmediate(r));
 assert.equal(requests,1,'consulta automática exatamente uma vez');
 assert.equal(get('productionReload').disabled,false,'falha temporária permite tentar novamente');
 assert.equal(connected,true,'não exige autorizar planilha novamente');
 assert.equal(get('productionLogin').hidden,true);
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
