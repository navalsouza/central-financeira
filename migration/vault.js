/* Cofre gerencial local, AES-GCM/PBKDF2. A senha e a chave não são persistidas.
 * Não sincroniza entre aparelhos; exportações JSON continuam independentes.
 */
(function(root){'use strict';
const check=(v,m)=>{if(!v)throw Error(m)},keyName='central.management.vault.v1',format='central-management-vault-v1',iterations=600000,maxBytes=2*1024*1024;
function create({storage,cryptoApi=crypto,encode=s=>new TextEncoder().encode(s),decode=b=>new TextDecoder('utf-8',{fatal:true}).decode(b),validate=s=>root.CentralManagement.replay(s)}){
 let key=null,salt=null,base=null,busy=false;
 const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
 const bytes=(s,max)=>{check(typeof s==='string'&&s.length%2===0&&s.length<=max*2&&/^[0-9a-f]+$/.test(s),'Cofre inválido.');return Uint8Array.from(s.match(/../g),v=>parseInt(v,16))};
 const random=n=>cryptoApi.getRandomValues(new Uint8Array(n));
 const raw=()=>storage.getItem(keyName);
 const aad=encode(format);
 async function derive(password,s){
  check(typeof password==='string'&&password.length>=12&&password.length<=256,'Use uma senha de 12 a 256 caracteres.');
  const material=await cryptoApi.subtle.importKey('raw',encode(password),'PBKDF2',false,['deriveKey']);
  return cryptoApi.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:s,iterations},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 }
 function parse(r){check(typeof r==='string'&&r.length<=maxBytes*2+1024,'Cofre ausente ou grande demais.');const p=JSON.parse(r);check(p.format===format&&p.iterations===iterations,'Formato incompatível.');const s=bytes(p.salt,16),iv=bytes(p.iv,12),cipher=bytes(p.cipher,maxBytes+16);check(s.length===16&&iv.length===12&&cipher.length>=16,'Cofre inválido.');return {s,iv,cipher}}
 async function exclusive(fn){check(!busy,'Operação do cofre em andamento.');busy=true;try{return await fn()}finally{busy=false}}
 async function open(password){return exclusive(async()=>{
  check(!key,'Bloqueie o cofre antes de abrir novamente.');const before=raw(),p=parse(before),k=await derive(password,p.s);
  let plain;try{plain=await cryptoApi.subtle.decrypt({name:'AES-GCM',iv:p.iv,additionalData:aad},k,p.cipher)}catch{throw Error('Senha incorreta ou cofre corrompido.')}
  const state=JSON.parse(decode(plain));validate(state);check(raw()===before,'Cofre alterado em outra aba.');key=k;salt=p.s;base=before;return state;
 })}
 async function write(state,k,s,expected){validate(state);const plain=encode(JSON.stringify(state));check(plain.length<=maxBytes,'Registros excedem limite do cofre.');const iv=random(12),cipher=await cryptoApi.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},k,plain);const envelope=JSON.stringify({format,iterations,salt:hex(s),iv:hex(iv),cipher:hex(cipher)});check(raw()===expected,'Outra aba alterou o cofre. Reabra antes de salvar.');storage.setItem(keyName,envelope);check(raw()===envelope,'Gravação do cofre não confirmada.');return envelope}
 async function initialize(password,state){return exclusive(async()=>{check(!key&&raw()===null,'Já existe um cofre. Abra-o em vez de substituir.');const s=random(16),k=await derive(password,s),r=await write(state,k,s,null);key=k;salt=s;base=r;return true})}
 async function save(state){return exclusive(async()=>{check(key,'Abra o cofre antes de salvar.');base=await write(state,key,salt,base);return true})}
 function lock(){check(!busy,'Aguarde a operação do cofre.');key=null;salt=null;base=null}
 return {exists:()=>raw()!==null,unlocked:()=>!!key,initialize,open,save,lock,keyName};
}
root.CentralVault={create};
})(globalThis);
