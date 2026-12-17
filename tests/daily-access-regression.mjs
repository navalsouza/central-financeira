import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const code=readFileSync(new URL('../pilot/app.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../pilot/index.html',import.meta.url),'utf8');
assert.match(html,/<details id="sourceSettings">/);
assert.ok(html.indexOf('id="dailyAccess"')<html.indexOf('id="sourceSettings"'));
async function scenario(sheetFirst){
 const elements=new Map();const get=id=>{if(!elements.has(id))elements.set(id,{value:id==='productionBarraca'?'sheet':'',style:{},replaceChildren(){},append(){}});return elements.get(id)};
 let login,requests=0,connected=false;
 const ctx={document:{getElementById:get,createElement:()=>({}),head:{append:s=>s.onload()}},navigator:{onLine:true},localStorage:{},CentralIntegrated:{},CentralAnalysis:{},CentralManagement:{empty:()=>({events:[]})},CentralVault:{create(){throw Error('test')}} ,CentralConfig:{enabled:true,clientId:'test',origin:'https://test'},CentralGoogleAuth:{create:o=>({getAccount:()=>o.requestedScope&&connected?'account':null,getToken:()=>o.requestedScope&&connected?'token':null,status:()=>({busy:false}),disconnect(){if(o.requestedScope)connected=false},async connect(){if(o.requestedScope)connected=true}})},CentralDriveRead:{create:()=>({})},CentralBarracaSheet:{scope:'sheet',create:()=>({})},CentralProductionRead:{create:()=>({async load(){requests++;throw Error('Falha temporária de rede')}})},google:{accounts:{id:{initialize:o=>login=o.callback,renderButton(){},disableAutoSelect(){}},oauth2:{}}},setInterval(){},addEventListener(){},confirm(){throw Error('Confirmação redundante')}};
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
}
await scenario(true);await scenario(false);
console.log('Acesso diário: ambas as ordens, consulta automática e recuperação de falha transitória aprovados.');
