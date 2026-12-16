(function(root){'use strict';
const check=(v,m)=>{if(!v)throw Error(m)};
function safe(x){
 let count=0;function scan(v,d){check(++count<=500000&&d<=40,'Arquivo excede limite de estrutura.');if(v&&typeof v==='object'){for(const k of Object.keys(v)){check(!['__proto__','constructor','prototype'].includes(k),'Chave inválida no arquivo.');scan(v[k],d+1)}}else if(typeof v==='number')check(Number.isFinite(v),'Número inválido.')}scan(x,0);return x;
}
const digest=async raw=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),b=>b.toString(16).padStart(2,'0')).join('');
async function read(barraca,stock,{mode='production',hash=digest}={}){
 safe(barraca);safe(stock);
 check(barraca?.format==='barraca-pilot-v1'&&barraca.data,'Backup da Barraca incompatível.');
 let state,source,revision=null;
 if(mode==='production'){
  check(stock?.format==='estoque-producao-envelope-v1'&&typeof stock.hash==='string'&&/^[a-f0-9]{64}$/.test(stock.hash)&&stock.backup?.format==='estoque-producao-estoque-v1','Selecione o arquivo Baixar estoque da produção. Não use recuperação completa, fotos ou piloto.');
  check(Number.isSafeInteger(stock.backup.revision)&&stock.backup.revision>=0,'Revisão de estoque inválida.');
  check(await hash(JSON.stringify(stock.backup))===stock.hash,'Hash do backup de estoque não confere.');
  state=stock.backup.state;revision=stock.backup.revision;source='Produção D1 · revisão '+revision;
 }else{
  check(mode==='legacy'&&stock?.format==='estoque-admin-pilot-v1','Backup antigo incompatível com o modo selecionado.');
  state=stock.state;source='Piloto antigo · conferência histórica';
 }
 const data=root.CentralIntegrated.collect(barraca.data,state);
 data.warnings.push('Compras de estoque e consumo comercial são tratados separadamente. Confira se despesas da Barraca já incluem mercadorias de estoque; não há conciliação automática entre os registros.');
 data.warnings.push('Cópias locais podem estar desatualizadas e foram geradas em momentos diferentes. Hash confere integridade, não autenticidade da origem.');
 return {data,source,revision};
}
root.CentralStockImport={read};
})(globalThis);
