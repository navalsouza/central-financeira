import assert from 'node:assert/strict';
import '../migration/vendor/barraca-diarias.js';
import '../migration/vendor/barraca-legacy.js';
import '../migration/vendor/barraca-business.js';
import '../migration/barraca-sheet.js';
import '../migration/google-auth.js';
import '../migration/production-read.js';
const S=globalThis.CentralBarracaSheet;
const tables={
 'Lançamentos':[['Data','Vendas (R$)','Comissão Jhuly (R$)','Extra Jhuly (R$)','Adiant. Jhuly (R$)','Saldo Jhuly (R$)','Selma trabalhou?','Diária Selma (R$)','Total Funcionários (R$)','Despesas (R$)','Resultado líquido (R$)','Observação'],['2026-11-05',1000,50,0,0,0,'Sim',40,90,10,900,'Exemplo fictício']],
 'Funcionários':[[],[],['Nome','Regime','Valor diária (R$)','Ativo','Observação']],
 '_Jornadas':[[],[],['Data','Funcionário','Valor do dia (R$)','Origem','Observação','ID']],
 'Despesas':[['Data','Categoria','Descrição','Valor (R$)']],
 'Investimentos':[['Data','Tipo','Descrição','Valor (R$)']]
};
const original=JSON.stringify(tables),result=S.convert(tables);
assert.equal(result.rows,1);assert.equal(result.lastDate,'2026-11-05');
assert.equal(result.backup.data.cutover,'2026-11-06');
assert.equal(result.backup.data.archive.history[0].labor,9000);
assert.match(result.warnings.join(' '),/1 divergências/);assert.equal(JSON.stringify(tables),original);
const bad=structuredClone(tables);bad['Lançamentos'][1][10]=1;assert.throws(()=>S.convert(bad),/Fechamento diário divergente/);
let token='fake-token',subject='test-id',account='admin@example.invalid',calls=[],mode='ok';
const id='131XN2chQUktyQrQ6tyZ0a5eoU3FTO4hklc-7jqKqhaQ';
const response={spreadsheetId:id,valueRanges:Object.entries(tables).map(([name,values])=>({range:"'"+name+"'!A1:D1000",majorDimension:'ROWS',values}))};
const fetcher=async(url,init)=>{
 calls.push(url);assert.equal(init.method,'GET');assert.equal(init.redirect,'error');assert.equal(init.cache,'no-store');assert.equal(init.headers.Authorization,'Bearer fake-token');assert.equal('body' in init,false);
 if(url.includes('/userinfo'))return {ok:true,json:async()=>({sub:subject,email:account,email_verified:mode!=='unverified'})};
 assert.equal(new URL(url).pathname,'/v4/spreadsheets/'+id+'/values:batchGet');
 assert.equal(new URL(url).searchParams.getAll('ranges').length,5);
 if(mode==='denied')return {ok:false,status:403};
 if(mode==='disabled'||mode==='scope'||mode==='quota')return new Response(JSON.stringify({error:{
  message:'Never show raw marker: fake-private-project',
  details:[{'@type':'type.googleapis.com/google.rpc.ErrorInfo',reason:{disabled:'SERVICE_DISABLED',scope:'ACCESS_TOKEN_SCOPE_INSUFFICIENT',quota:'QUOTA_EXCEEDED'}[mode]}]
 }}),{status:403});
 if(mode==='legacy-disabled')return new Response(JSON.stringify({error:{errors:[{reason:'accessNotConfigured'}]}}),{status:403});
 if(mode==='not-found')return new Response('{}',{status:404});
 if(mode==='changed-error')return {ok:false,status:403,json:async()=>{token=null;return {error:{errors:[{reason:'accessNotConfigured'}]}};}};

 return {ok:true,json:async()=>{if(mode==='changed')token=null;return {...response,spreadsheetId:mode==='wrong'?'other':id}}};
};
const reader=S.create({getToken:()=>token,getAccount:()=>subject,fetcher});
assert.equal((await reader.identify()).email,account);
const live=await reader.load(account);assert.equal(live.source,'sheet');assert.deepEqual(live.backup,result.backup);assert.equal(live.version,result.lastDate);
const n=calls.length;await assert.rejects(()=>reader.load('other@example.invalid'),/diferentes/);assert.equal(calls.length,n+1);
mode='unverified';await assert.rejects(()=>reader.load(account),/Identidade/);
mode='wrong';await assert.rejects(()=>reader.load(account),/incompleta/);
mode='denied';await assert.rejects(()=>reader.load(account),/sem acesso/);
for(const [m,code,fragment] of [['disabled','SHEETS_API_DISABLED','API do Google Sheets está desativada'],
 ['legacy-disabled','SHEETS_API_DISABLED','API do Google Sheets está desativada'],
 ['scope','SHEETS_SCOPE_DENIED','permissão de leitura'],
 ['quota','SHEETS_LIMIT','limitou temporariamente'],['not-found','SHEETS_NOT_FOUND','não encontrou a planilha']]){
 mode=m;await assert.rejects(()=>reader.load(account),error=>error.code===code&&error.message.includes(fragment)&&!error.message.includes('fake-private-project'));
}
mode='changed-error';await assert.rejects(()=>reader.load(account),/alterada/);token='fake-token';

mode='changed';await assert.rejects(()=>reader.load(account),/alterada/);token='fake-token';
const P=globalThis.CentralProductionRead;
let expected;
const central=P.create({getToken:()=>token,getBarraca:async email=>{expected=email;return live},fetcher:async()=>({ok:true,json:async()=>({format:'estoque-central-read-v1',email:account,checkedAt:'2026-12-16T00:00:00Z',envelope:{}})}),importer:async()=>({revision:0,data:{warnings:['Cópias locais podem estar desatualizadas.']}})});
const combined=await central.load();assert.equal(expected,account);assert.equal(combined.barracaSource,'sheet');assert.equal(combined.barracaRows,1);assert.match(combined.data.warnings.join(' '),/saldo de comissão/);assert.ok(!combined.data.warnings.some(w=>w.startsWith('Cópias locais')));
let granted=[];
const auth=globalThis.CentralGoogleAuth.create({clientId:'123-abc.apps.googleusercontent.com',origin:'https://test.invalid',getOrigin:()=> 'https://test.invalid',requestedScope:S.scope,gis:()=>({hasGrantedAllScopes:(r,...scopes)=>{granted=scopes;return true},initTokenClient:opts=>{assert.equal(opts.scope,S.scope);assert.equal(opts.include_granted_scopes,false);return {requestAccessToken:()=>opts.callback({access_token:'fake',expires_in:3600})}}})});
await auth.connect({identify:async()=>({id:subject,email:account})});assert.ok(granted.includes('https://www.googleapis.com/auth/spreadsheets.readonly'));assert.ok(!granted.includes('https://www.googleapis.com/auth/drive.file'));auth.disconnect();assert.equal(auth.getToken(),null);
console.log('Planilha: escopo separado, GET fixo, conta verificada, fechamentos, divergências, falhas e sessão aprovados.');

const receipt=P.describe(combined);
assert.match(receipt,/Estoque D1: revisão 0/);assert.match(receipt,/1 lançamentos · último registro 05\/11\/2026/);
assert.match(receipt,/não comprovam fechamento completo/);assert.match(P.describe({...combined,barracaSource:'local'}),/arquivo local · atualidade não comprovada/);
assert.match(P.describe({...combined,barracaSource:'drive',barracaVersion:'backup12345678'}),/versão 12345678 · atualidade não comprovada/);
assert.throws(()=>P.describe({...combined,checkedAt:'invalid'}),/inválido/);
console.log('Comprovante: horário de consulta, última data registrada, revisões e limites das fontes aprovados.');
