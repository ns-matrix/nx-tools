(function(){
'use strict';
const NAME='nx-tools-user-library',STORE='documents';
let connection;
function database(){if(connection)return connection;connection=new Promise((resolve,reject)=>{const req=indexedDB.open(NAME,1);req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE,{keyPath:'id'})};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});return connection}
async function transaction(mode,cb){const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,mode);const s=tx.objectStore(STORE);let result;let req;try{req=cb(s);req.onsuccess=()=>{result=req.result}}catch(e){reject(e);return}tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}
async function put(file,name){if(!file||!file.size)throw Error('Cannot store an empty file');if(file.size>200*1024*1024)throw Error('Choose a file smaller than 200 MB');const blob=file instanceof Blob?file:new Blob([file]);const item={id:crypto.randomUUID(),name:(name||file.name||'Document').slice(0,200),type:file.type||'application/octet-stream',size:blob.size,added:Date.now(),blob};await transaction('readwrite',s=>s.put(item));return item.id}
async function list(){const db=await database();return new Promise((resolve,reject)=>{const items=[];const req=db.transaction(STORE,'readonly').objectStore(STORE).openCursor();req.onsuccess=()=>{const cur=req.result;if(!cur){items.sort((a,b)=>b.added-a.added);resolve(items);return}const {id,name,type,size,added}=cur.value;items.push({id,name,type,size,added});cur.continue()};req.onerror=()=>reject(req.error)})}
async function get(id){return transaction('readonly',s=>s.get(id))}
async function remove(id){return transaction('readwrite',s=>s.delete(id))}
function saveAs(blob,name){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name||'document';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
async function protect(){return navigator.storage&&navigator.storage.persist?await navigator.storage.persist():false}
window.NXVault={put,list,get,remove,saveAs,protect}
})();