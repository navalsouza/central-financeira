(function(){
'use strict';
const $=id=>document.getElementById(id),select=$('month'),prev=$('monthPrev'),next=$('monthNext'),latest=$('monthLatest');
if(!select||!prev||!next||!latest)return;
const key='central-financeira-preferred-month-v1';
let preference='';
try{const v=localStorage.getItem(key);if(/^\d{4}-(0[1-9]|1[0-2])$/.test(v||''))preference=v}catch{}
function months(){return [...new Set(Array.from(select.options,o=>o.value).filter(v=>/^\d{4}-(0[1-9]|1[0-2])$/.test(v)))].sort()}
function update(){const a=months(),i=a.indexOf(select.value);prev.disabled=i<=0;next.disabled=i<0||i>=a.length-1;latest.disabled=!a.length||select.value===a[a.length-1]}
function remember(){if(!months().includes(select.value))return;preference=select.value;try{localStorage.setItem(key,preference)}catch{}}
function choose(v){if(!months().includes(v)||select.value===v){update();return}select.value=v;select.dispatchEvent(new Event('change',{bubbles:true}));update()}
select.addEventListener('change',()=>{remember();update()});
prev.addEventListener('click',()=>{const a=months();choose(a[a.indexOf(select.value)-1])});
next.addEventListener('click',()=>{const a=months();choose(a[a.indexOf(select.value)+1])});
latest.addEventListener('click',()=>{const a=months();choose(a[a.length-1])});
new MutationObserver(()=>{const a=months();if(a.includes(preference)&&select.value!==preference)choose(preference);update()}).observe(select,{childList:true});
update();
})();
