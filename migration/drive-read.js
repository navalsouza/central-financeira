/* Leitura de snapshots operacionais. Não cria, altera nem exclui arquivos.
 * Acesso restrito a drive.file. Se uma fonte não estiver disponível, não amplia o escopo.
 */
(function(root){'use strict';
const api='https://www.googleapis.com/drive/v3',check=(v,m)=>{if(!v)throw Error(m)};
const sources={barraca:{marker:'barraca-real-snapshot-v1',prefix:'BARRACA-SNAPSHOT-REAL-'},estoque:{marker:'estoque-real-snapshot-v1',prefix:'ESTOQUE-SNAPSHOT-REAL-'}};
const validId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x),validHash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
function chooseHead(entries){
 check(Array.isArray(entries)&&entries.length&&entries.length<=10000,'Nenhuma versão acessível ou histórico inválido.');
 const by=new Map(),children=new Map();for(const e of entries){check(validId(e.id)&&validId(e.parent)&&validHash(e.hash)&&e.id!=='root'&&!by.has(e.id),'Versão duplicada ou inválida.');by.set(e.id,e);children.set(e.parent,(children.get(e.parent)||0)+1)}
 check(children.get('root')===1,'Raízes de histórico divergentes.');
 for(const e of entries){check(e.parent==='root'||by.has(e.parent),'Histórico incompleto.');check((children.get(e.id)||0)<=1,'Histórico com conflito entre versões.')}
 const ends=entries.filter(e=>!children.has(e.id));check(ends.length===1,'Não há versão única.');
 let x=ends[0],seen=new Set();while(x){check(!seen.has(x.id),'Ciclo de versões.');seen.add(x.id);x=x.parent==='root'?null:by.get(x.parent)}
 check(seen.size===entries.length,'Histórico desconectado.');return ends[0]
}
function create({getToken,getAccount,hash,fetcher=(...a)=>fetch(...a),byteLength=t=>new TextEncoder().encode(t).length}){
 check(typeof getToken==='function'&&typeof getAccount==='function'&&typeof hash==='function','Autorização incompleta.');
 async function get(url,token){check(getToken()===token&&token,'Sessão encerrada.');const r=await fetcher(url,{method:'GET',headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',redirect:'error'});check(r.ok,'Drive: HTTP '+r.status+'. Confira a permissão de acesso.');const body=await r.json();check(getToken()===token,'Sessão alterada.');return body}
 async function account(token,expected){const r=await get(api+'/about?fields=user(permissionId,emailAddress)',token);check(r.user?.permissionId&&r.user?.emailAddress,'Conta não identificada.');if(expected)check(r.user.permissionId===expected&&getAccount()===expected,'Conta diferente da vinculada.');return {id:r.user.permissionId,email:r.user.emailAddress}}
 function parseMeta(f,s){const p=f?.appProperties;check(validId(f?.id)&&f.mimeType==='application/json'&&p?.marker===s.marker&&validId(p.parent)&&validId(p.nonce)&&validHash(p.hash)&&f.name===s.prefix+p.nonce+'.json','Metadados incompatíveis.');return {id:f.id,parent:p.parent,hash:p.hash,nonce:p.nonce}}
 async function head(s,token){let page='',seen=new Set(),all=[];do{check(!seen.has(page),'Paginação inválida.');seen.add(page);const q=new URLSearchParams({q:"trashed = false and appProperties has { key='marker' and value='"+s.marker+"' }",fields:'nextPageToken,files(id,name,mimeType,appProperties)',pageSize:'1000',spaces:'drive'});if(page)q.set('pageToken',page);const r=await get(api+'/files?'+q,token);check(Array.isArray(r.files),'Listagem incompatível.');all.push(...r.files.map(f=>parseMeta(f,s)));check(all.length<=10000&&seen.size<=1000,'Histórico grande demais.');page=r.nextPageToken||''}while(page);return chooseHead(all)}
 function safe(x){let count=0;function scan(v,d){check(++count<=500000&&d<=40,'Backup excede limite de estrutura.');if(v&&typeof v==='object')for(const k of Object.keys(v)){check(!['__proto__','constructor','prototype'].includes(k),'Chave inválida.');scan(v[k],d+1)}else if(typeof v==='number')check(Number.isFinite(v),'Número inválido.')}scan(x,0)}
 async function read(s,h,token){const f=parseMeta(await get(api+'/files/'+encodeURIComponent(h.id)+'?fields=id,name,mimeType,appProperties',token),s);check(JSON.stringify(f)===JSON.stringify(h),'Versão alterada.');const p=await get(api+'/files/'+encodeURIComponent(h.id)+'?alt=media',token);check(p?.marker===s.marker&&p.parent===h.parent&&p.hash===h.hash&&p.nonce===h.nonce,'Conteúdo e metadados divergentes.');safe(p.state);const raw=JSON.stringify(p.state);check(typeof raw==='string'&&byteLength(raw)<=5*1024*1024,'Backup excede limite.');check(await hash(raw)===h.hash,'Hash de integridade não confere.');return p.state}
 let busy=false;
 async function load(){check(!busy,'Leitura em andamento.');busy=true;try{const token=getToken(),expected=getAccount();check(token&&expected,'Conecte a conta administrativa.');await account(token,expected);
 const [b,e]=await Promise.all([head(sources.barraca,token),head(sources.estoque,token)]);
 const [bs,es]=await Promise.all([read(sources.barraca,b,token),read(sources.estoque,e,token)]);
 const [b2,e2]=await Promise.all([head(sources.barraca,token),head(sources.estoque,token)]);check(b2.id===b.id&&b2.hash===b.hash&&e2.id===e.id&&e2.hash===e.hash,'Uma das fontes mudou durante a leitura; atualize novamente.');
 await account(token,expected);return {data:root.CentralIntegrated.collect(bs,es),versions:{barraca:b.id,estoque:e.id}};
 }finally{busy=false}}
 async function loadBarraca(){
  check(!busy,'Leitura em andamento.');busy=true;
  try{
   const token=getToken(),expected=getAccount();check(token&&expected,'Conecte o Drive da Barraca.');
   const a=await account(token,expected),b=await head(sources.barraca,token),state=await read(sources.barraca,b,token),again=await head(sources.barraca,token);
   check(b.id===again.id&&b.hash===again.hash,'A Barraca mudou durante a consulta.');
   const final=await account(token,expected);check(a.email===final.email,'Conta alterada.');
   root.BarracaBusiness.verify(state);
   check(state.archive&&state.cutover,'Cópia da Barraca sem histórico ou transição.');
   const dates=state.archive.history.map(x=>x.date).concat(state.sales.map(x=>x.date));
   const lastDate=dates.sort().at(-1)||null;
   return {backup:{format:'barraca-pilot-v1',data:state},source:'drive',email:final.email,version:b.id,rows:dates.length,lastDate,cutover:state.cutover,newRows:state.sales.length};
  }finally{busy=false}
 }
 return {identify:()=>account(getToken(),null),load,loadBarraca};
}
root.CentralDriveRead={create,chooseHead};
})(globalThis);
