/* Fixed source; GET only, explicit separate Google Sheets read-only authorization. */
(function(root){'use strict';
const id='131XN2chQUktyQrQ6tyZ0a5eoU3FTO4hklc-7jqKqhaQ';
const ranges=Object.freeze([['Lançamentos','A1:L'],['Funcionários','A1:E'],['_Jornadas','A1:F'],['Despesas','A1:D'],['Investimentos','A1:D']].map(Object.freeze));
const scope='https://www.googleapis.com/auth/spreadsheets.readonly https://www.googleapis.com/auth/userinfo.email openid';
const check=(v,m)=>{if(!v)throw Error(m)};
const email=x=>typeof x==='string'?x.trim().toLowerCase():'';
function convert(tables){
 const archive=root.BarracaLegacy.importArchive(tables);
 check(archive.history.length>0&&archive.lastDate,'Planilha sem lançamentos.');
 check(!archive.warnings.some(x=>x.type==='resultado-divergente'),'Fechamento diário divergente na origem; confira os valores na Barraca.');
 const next=new Date(archive.lastDate+'T00:00:00Z');next.setUTCDate(next.getUTCDate()+1);
 // Projection of historical data for reading only; not a migration or restore.
 const state={...root.BarracaBusiness.empty(),archive,cutover:next.toISOString().slice(0,10)};
 root.BarracaBusiness.verify(state);
 const commission=archive.warnings.filter(x=>x.type==='saldo-comissao-divergente').length;
 const warnings=['Barraca: planilha original consultada diretamente. Custos históricos de funcionários são os totais registrados nos fechamentos; caixa e pagamentos não são inferidos.'];
 if(commission)warnings.push('Barraca: '+commission+' divergências históricas de saldo de comissão. Totais de funcionários preservados; confira pagamentos na origem.');
 return {backup:{format:'barraca-pilot-v1',data:state},warnings,lastDate:archive.lastDate,rows:archive.history.length};
}
// Classify only Google error identifiers. Never render a raw error body,
// request URL, project metadata, credentials, or server-provided text.
async function googleFailure(response,url){
 let code,message;
 if(response.status===401){
  code='SHEETS_AUTH_EXPIRED';message='Autorização da planilha expirada. Autorize a leitura novamente.';
 }else if(response.status===403){
  let payload;
  try{payload=(await response.json())?.error}catch{}
  const reasons=new Set(Array.isArray(payload?.details)?payload.details.slice(0,12)
   .filter(x=>x?.['@type']==='type.googleapis.com/google.rpc.ErrorInfo')
   .map(x=>x.reason):[]);
  const legacy=new Set(Array.isArray(payload?.errors)?payload.errors.slice(0,12).map(x=>x?.reason):[]);
  const isSheets=new URL(url).hostname==='sheets.googleapis.com';
  if(isSheets&&(reasons.has('SERVICE_DISABLED')||legacy.has('accessNotConfigured'))){
   code='SHEETS_API_DISABLED';message='A API do Google Sheets está desativada ou indisponível no projeto da Central. Reautorizar a planilha não resolve esse bloqueio.';
  }else if(reasons.has('ACCESS_TOKEN_SCOPE_INSUFFICIENT')||legacy.has('insufficientPermissions')){
   code='SHEETS_SCOPE_DENIED';message='O Google não liberou a permissão de leitura de planilhas para a Central. Autorize novamente com a conta administrativa.';
  }else if(reasons.has('RATE_LIMIT_EXCEEDED')||reasons.has('QUOTA_EXCEEDED')||legacy.has('rateLimitExceeded')||legacy.has('userRateLimitExceeded')){
   code='SHEETS_LIMIT';message='O Google limitou temporariamente as consultas da planilha. O resumo recebido continua disponível.';
  }else{
   code='SHEETS_ACCESS_DENIED';message=isSheets?'Google Sheets sem acesso à planilha pela Central (403). O Google não informou se o bloqueio é da conta, do arquivo ou do projeto.':'O Google recusou a verificação da conta autorizada (403).';
  }
 }else if(response.status===404&&new URL(url).hostname==='sheets.googleapis.com'){
  code='SHEETS_NOT_FOUND';message='O Google não encontrou a planilha para esta autorização. Confira o acesso da conta ao arquivo original.';
 }else if(response.status===429){
  code='SHEETS_LIMIT';message='O Google limitou temporariamente as consultas da planilha. O resumo recebido continua disponível.';
 }else{
  code='SHEETS_UNAVAILABLE';message='Consulta da planilha indisponível (HTTP '+response.status+').';
 }
 return Object.assign(Error(message),{code});
}
function create({getToken,getAccount,fetcher=(...a)=>fetch(...a)}){
 let busy=false;
 async function get(url,token){
  const r=await fetcher(url,{method:'GET',headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(20000)});
  check(getToken()===token,'Autorização da planilha alterada.');
  if(!r.ok){const failure=await googleFailure(r,url);check(getToken()===token,'Autorização da planilha alterada.');throw failure;}
  return r.json();
 }
 async function account(token){
  check(token,'Conecte a planilha atual da Barraca.');
  const a=await get('https://www.googleapis.com/oauth2/v3/userinfo',token);
  check(typeof a.sub==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(a.sub)&&email(a.email).includes('@')&&a.email_verified===true,'Identidade Google não confirmada.');
  return {id:a.sub,email:email(a.email)};
 }
 async function load(expectedEmail){
  check(!busy,'Consulta da planilha em andamento.');busy=true;
  try{
   const token=getToken(),expected=getAccount();check(token&&expected,'Conecte a planilha atual da Barraca.');
   const a=await account(token);check(a.id===expected&&a.email===email(expectedEmail),'As contas Google da planilha e do estoque são diferentes.');
   const url=new URL('https://sheets.googleapis.com/v4/spreadsheets/'+id+'/values:batchGet');
   for(const [name,range] of ranges)url.searchParams.append('ranges',"'"+name+"'!"+range);
   url.searchParams.set('valueRenderOption','UNFORMATTED_VALUE');url.searchParams.set('dateTimeRenderOption','SERIAL_NUMBER');url.searchParams.set('majorDimension','ROWS');
   const x=await get(url.href,token);check(x?.spreadsheetId===id&&Array.isArray(x.valueRanges)&&x.valueRanges.length===ranges.length,'Resposta da planilha incompleta.');
   const tables={};
   for(const [i,[name]] of ranges.entries()){
    const v=x.valueRanges[i];check(typeof v?.range==='string'&&v.range.split('!')[0].replace(/^'|'$/g,'')===name&&v.majorDimension==='ROWS'&&Array.isArray(v.values)&&v.values.length<=10000&&v.values.every(row=>Array.isArray(row)&&row.every(cell=>cell===null||['string','number','boolean'].includes(typeof cell))),'Aba ausente ou inválida: '+name);
    tables[name]=v.values;
   }
   check(new TextEncoder().encode(JSON.stringify(tables)).length<=5*1024*1024,'Planilha excede limite de leitura.');
   const result=convert(tables),final=await account(token);check(final.id===expected&&final.email===a.email&&getAccount()===expected&&getToken()===token,'Conta da planilha alterada.');
   return {...result,source:'sheet',email:final.email,version:result.lastDate};
  }finally{busy=false}
 }
 return {identify:()=>account(getToken()),load};
}
root.CentralBarracaSheet={create,convert,scope};
})(globalThis);
