(function(root){'use strict';
const endpoint='https://controle-estoque-api-producao.cb-souza03.workers.dev/api/central/stock';
const check=(v,m)=>{if(!v)throw Error(m)};
const normalizeEmail=x=>typeof x==='string'?x.trim().toLowerCase():'';
const displayDate=value=>typeof value==='string'?value.replace(/^(\d{4})-(\d{2})-(\d{2})$/,'$3/$2/$1'):value;
function describe(result){
 const date=new Date(result.checkedAt);
 check(Number.isFinite(date.getTime())&&Number.isSafeInteger(result.revision)&&result.revision>=0,'Comprovante de consulta inválido.');
 const stock='Estoque D1: revisão '+result.revision+' · consultado em '+date.toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'});
 let barraca;
 if(result.barracaSource==='sheet')barraca='Barraca: planilha atual · '+result.barracaRows+' lançamentos · último registro '+displayDate(result.barracaVersion);
 else if(result.barracaSource==='drive')barraca='Barraca: cópia do Drive · versão '+String(result.barracaVersion||'').slice(-8)+(result.barracaLastDate&&result.barracaCutover&&Number.isSafeInteger(result.barracaRows)&&Number.isSafeInteger(result.barracaNewRows)?' · último fechamento '+displayDate(result.barracaLastDate)+' · '+result.barracaRows+' dias registrados · '+result.barracaNewRows+' novos fechamentos desde '+displayDate(result.barracaCutover):'')+' · atualidade não comprovada';
 else barraca='Barraca: arquivo local · atualidade não comprovada';
 return stock+' | '+barraca+'. Leituras independentes; não comprovam fechamento completo.';
}
function create({getToken,getBarraca,fetcher=(...a)=>fetch(...a),importer=root.CentralStockImport.read}){
 let busy=false;
 async function load(){
  check(!busy,'Consulta em andamento.');busy=true;
  try{
   const token=getToken();check(typeof token==='string'&&token.length>0,'Entre com o Google para consultar o estoque.');
   const r=await fetcher(endpoint,{method:'GET',headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',redirect:'error'});
   check(getToken()===token,'Sessão alterada.');
   check(r.ok,r.status===401?'Sessão do estoque expirada. Entre novamente.':r.status===403?'Conta sem acesso administrativo ao estoque.':'Fonte de produção indisponível (HTTP '+r.status+').');
   const x=await r.json();check(x?.format==='estoque-central-read-v1'&&normalizeEmail(x.email).includes('@')&&typeof x.checkedAt==='string'&&Number.isFinite(Date.parse(x.checkedAt)),'Resposta de produção inválida.');
   check(getToken()===token,'Sessão alterada.');
   const b=await getBarraca(x.email);
   check(b?.backup&&['drive','local','sheet'].includes(b.source),'Fonte da Barraca inválida.');
   if(b.source==='drive'||b.source==='sheet')check(normalizeEmail(b.email)===normalizeEmail(x.email),'As contas Google das fontes são diferentes.');
   check(getToken()===token,'Sessão alterada.');
   const result=await importer(b.backup,x.envelope,{mode:'production'});
   check(getToken()===token,'Sessão alterada.');
   if(b.source==='sheet'){result.data.warnings=result.data.warnings.filter(w=>!w.startsWith('Cópias locais podem'));result.data.warnings.push(...b.warnings,'Estoque e planilha são consultados separadamente; não há snapshot transacional comum. Confira a completude dos lançamentos.');}
   return {...result,checkedAt:x.checkedAt,barracaSource:b.source,barracaVersion:b.version||null,barracaRows:b.rows??null,barracaLastDate:b.lastDate??null,barracaCutover:b.cutover??null,barracaNewRows:b.newRows??null};
  }finally{busy=false}
 }
 return {load};
}
root.CentralProductionRead={create,describe};
})(globalThis);
