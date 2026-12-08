(function(){
'use strict';
const $=id=>document.getElementById(id),APP_CACHE='nx-tools-apps-v1',REPO='https://api.github.com/repos/ns-matrix/nx-tools';
let catalog=[],activePage='home',pins=read('nx.pins',{}),saved=read('nx.saved',{}),busy=new Set(),lastCheck=0,suppressUntil=0;
function read(k,defaultValue){try{const v=JSON.parse(localStorage.getItem(k));return v===null?defaultValue:v}catch{return defaultValue}}
function write(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}
const versions=a=>[...(a.versions||[])].sort((a,b)=>b.version.localeCompare(a.version,undefined,{numeric:true}));
const picked=a=>versions(a).find(v=>v.version===pins[a.id])||versions(a)[0];
function formatSize(n){return n>=1048576?(n/1048576).toFixed(1)+' MB':Math.round(n/1024)+' KB'}
function el(tag,cls,txt){const x=document.createElement(tag);if(cls)x.className=cls;if(txt!==undefined)x.textContent=txt;return x}
function action(name,fn,detail){const b=el('button','modal-action');const strong=el('strong','',name);b.append(strong);if(detail)b.append(el('small','',detail));b.onclick=fn;return b}
function toast(msg){const t=$('toast');t.textContent=msg;t.hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>{t.hidden=true},4300)}
function modal(title){$('modalTitle').textContent=title;$('modalBody').replaceChildren();if(!$('modal').open)$('modal').showModal();return $('modalBody')}
function close(){$('modal').close()}
$('closeModal').onclick=close;$('modal').onclick=e=>{if(e.target===$('modal'))close()};
function safePath(path){try{const u=new URL(path,location.href),base=new URL('apps/',location.href);if(u.origin!==base.origin||!u.pathname.startsWith(base.pathname))throw Error('Invalid application URL');return u.href}catch{throw Error('Invalid application path')}}
function appFileUrls(v){const list=[safePath(v.path)];for(const p of v.dependencies||[]){const u=new URL(p,location.href),root=new URL('./',location.href);if(u.origin!==root.origin||!u.pathname.startsWith(root.pathname))throw Error('Untrusted app dependency');list.push(u.href)}return [...new Set(list)]}
async function cached(v){try{const c=await caches.open(APP_CACHE);for(const u of appFileUrls(v))if(!await c.match(u))return false;return true}catch{return false}}
async function download(a,v){const key=v.path;if(busy.has(key))return false;busy.add(key);renderApps();try{
if(navigator.storage?.persist)navigator.storage.persist().catch(()=>{});
const files=appFileUrls(v),cache=await caches.open(APP_CACHE);
for(let n=0;n<files.length;n++){const u=files[n];if(!await cache.match(u)){const r=await fetch(u,{cache:'no-cache'});if(!r.ok)throw Error('Download failed ('+r.status+')');await cache.put(u,r.clone())}
$('statusLabel').textContent='Downloading '+a.name+': '+Math.round((n+1)/files.length*100)+'%';}
saved[key]=true;write('nx.saved',saved);$('statusLabel').textContent='';toast(a.name+' is available offline');return true
}catch(e){toast('Could not download '+a.name+': '+e.message);$('statusLabel').textContent='';return false}finally{busy.delete(key);renderApps();if(activePage==='downloads')renderDownloads()}}
async function openApp(a,v,docId){if(!v){toast('Application has no versions');return}close();if(!await cached(v)){if(!navigator.onLine){toast('Connect once to download this application');return}if(!await download(a,v))return}else if(!saved[v.path]){saved[v.path]=true;write('nx.saved',saved)}
if(docId)sessionStorage.setItem('nx.openFile',docId);location.assign(safePath(v.path))}
function menu(a){const body=modal(a.name+' · Versions');const arr=versions(a);for(const v of arr){const isPicked=picked(a)===v;body.append(action('Version '+v.version+(isPicked?' · selected':''),()=>{pins[a.id]=v.version;write('nx.pins',pins);openApp(a,v)},saved[v.path]?'Installed locally':'Downloads on first open'))}
body.append(action('Use latest automatically',()=>{delete pins[a.id];write('nx.pins',pins);close();renderApps()},'Always open the newest listed version'));
body.append(action('Remove application download',async()=>{if(!confirm('Remove downloaded files for '+a.name+'? Your document library will remain unchanged.'))return;const cache=await caches.open(APP_CACHE);for(const v of a.versions){await cache.delete(safePath(v.path));delete saved[v.path]}write('nx.saved',saved);close();renderApps();renderDownloads();toast('Removed downloaded app pages')},'Preserves your documents and other tools'));
}
function card(a){const v=picked(a);if(!v)return null;const tile=el('article','tool');tile.tabIndex=0;tile.setAttribute('role','button');tile.setAttribute('aria-label',a.name+'. Tap to open; long press for versions.');tile.append(el('div','appicon',a.icon||'▣'),el('div','appname',a.name));
const subtitle=el('span','appmeta'+(saved[v.path]?' ready':''),busy.has(v.path)?'Downloading…':saved[v.path]?'● Offline ready':'v'+v.version+' · Tap to download');tile.append(subtitle);
if(busy.has(v.path)){const prog=el('progress');prog.removeAttribute('value');tile.append(prog)}
let timer=0,press=false,sx=0,sy=0;function stop(){clearTimeout(timer)}tile.onpointerdown=e=>{if(e.button!==0)return;press=false;sx=e.clientX;sy=e.clientY;timer=setTimeout(()=>{press=true;suppressUntil=Date.now()+750;menu(a)},570)};
tile.onpointermove=e=>{if(Math.hypot(e.clientX-sx,e.clientY-sy)>12)stop()};tile.onpointerup=tile.onpointercancel=stop;
tile.oncontextmenu=e=>{e.preventDefault();stop();press=true;suppressUntil=Date.now()+750;menu(a)};
tile.onclick=()=>{if(!press&&Date.now()>suppressUntil)openApp(a,v)};
tile.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();openApp(a,v)}else if(e.key===' '){e.preventDefault();menu(a)}};return tile}
function renderApps(){const grid=$('appGrid');grid.replaceChildren();const query=$('search').value.toLowerCase().trim();let n=0;for(const a of catalog){if((a.name+' '+(a.description||'')).toLowerCase().includes(query)){const c=card(a);if(c){grid.append(c);n++}}}$('appCount').textContent=catalog.length+' tools';$('homeEmpty').classList.toggle('hidden',n>0)}
async function renderDownloads(){const list=$('downloadList');list.replaceChildren();let n=0;for(const a of catalog){for(const v of versions(a)){if(!await cached(v))continue;const row=el('div','file-row');row.append(el('div','file-icon',a.icon||'▣'));const main=el('div','file-main');main.append(el('strong','',a.name),el('small','','Version '+v.version+' · Offline ready'));row.append(main);const b=el('button','','Open');b.onclick=()=>openApp(a,v);row.append(b);list.append(row);n++}}if(!n)list.append(el('div','empty','No apps downloaded. Tap an app on Home to install its offline files.'))}
async function renderFiles(){const list=$('fileList');list.replaceChildren();try{const files=await NXVault.list();$('fileCount').textContent=files.length+' files';for(const f of files){const row=el('div','file-row');row.append(el('div','file-icon',f.type==='application/pdf'?'▤':'▧'));const main=el('div','file-main');main.append(el('strong','',f.name),el('small','',formatSize(f.size)+' · '+new Date(f.added).toLocaleDateString()));row.append(main);
const edit=el('button','','Edit');edit.onclick=()=>{const a=catalog.find(x=>x.id==='document-editor');if(!a){toast('Document Editor is missing');return}openApp(a,picked(a),f.id)};row.append(edit);
const menuButton=el('button','','⋯');menuButton.setAttribute('aria-label','File options');menuButton.onclick=()=>{const body=modal(f.name);body.append(action('Save copy to Downloads',async()=>{const item=await NXVault.get(f.id);if(item)NXVault.saveAs(item.blob,item.name);close()}));body.append(action('Delete document',async()=>{if(!confirm('Permanently delete '+f.name+' from this device?'))return;await NXVault.remove(f.id);close();renderFiles()},'This cannot be undone'))};row.append(menuButton);list.append(row)}
if(!files.length)list.append(el('div','empty','Your library is empty. Import a PDF or image to keep it on this device.'));
if(navigator.storage?.estimate){const e=await navigator.storage.estimate();$('storageInfo').textContent='Local storage used: '+formatSize(e.usage||0)+(e.quota?' of approximately '+formatSize(e.quota):'')}else $('storageInfo').textContent='Stored locally using IndexedDB';
}catch(e){toast('Could not read file library: '+e.message)}}
function switchPage(page){activePage=page;for(const x of ['home','library','downloads','settings'])$('view-'+x).classList.toggle('hidden',x!==page);for(const b of document.querySelectorAll('.bottomnav button'))b.classList.toggle('active',b.dataset.page===page);const titles={home:'My applications',library:'My files',downloads:'Offline apps',settings:'Settings'};$('heading').textContent=titles[page];$('subhead').textContent=page==='library'?'Private documents stored on this device.':page==='downloads'?'Your apps without a network connection.':page==='settings'?'Manage updates, security and downloads.':'Your tools, ready when you are.';if(page==='library')renderFiles();if(page==='downloads')renderDownloads()}
async function syncCatalog(){const existing=read('nx.catalog',[]);if(Array.isArray(existing))catalog=existing;renderApps();try{const r=await fetch('apps.json',{cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);const current=await r.json();if(!Array.isArray(current))throw Error('Invalid catalog');const changed=JSON.stringify(current)!==JSON.stringify(catalog);catalog=current;write('nx.catalog',catalog);renderApps();if(changed&&existing.length)toast('Application catalog updated');backgroundUpdates()}catch{if(!catalog.length)toast('Offline: app catalog not available yet')}}
async function backgroundUpdates(){
if(!read('nx.autoUpdates',true)||!navigator.onLine||navigator.connection?.saveData||navigator.connection?.type==='cellular')return;
for(const a of catalog){
const latest=versions(a)[0];if(!latest||saved[latest.path])continue;
if(a.versions.some(v=>saved[v.path]))await download(a,latest);
}}
function refreshAuto(){const b=$('autoUpdates');b.textContent=read('nx.autoUpdates',true)?'On':'Off';b.setAttribute('aria-pressed',read('nx.autoUpdates',true)?'true':'false')}
function isNewer(a,b){return a.localeCompare(b,undefined,{numeric:true})>0}
async function checkUpdates(manual){if(!navigator.onLine){if(manual)toast('Connect to the internet to check releases');return}const installed=window.NXVersion?.getVersion?.();if(!installed){if(manual)toast('APK update check is available inside NX Tools Android');return}
if(!manual&&Date.now()-lastCheck<20*60*1000)return;lastCheck=Date.now();
try{const res=await fetch(REPO+'/releases?per_page=20',{cache:'no-store'});if(!res.ok)throw Error('GitHub '+res.status);const releases=await res.json();const latest=releases.find(x=>!x.draft&&/^v\d+\.\d+\.\d+$/.test(x.tag_name)&&x.assets.some(y=>/^NX-Tools.*\.apk$/i.test(y.name)));
if(!latest||!isNewer(latest.tag_name.slice(1),installed)){if(manual)toast('NX Tools is up to date');return}
if(!manual&&read('nx.dismissedUpdate','')===latest.tag_name)return;
const asset=latest.assets.find(a=>/^NX-Tools.*\.apk$/i.test(a.name));const body=modal('NX Tools '+latest.tag_name+' available');
body.append(el('p','hint','Installed: '+installed+' · Update: '+latest.tag_name+'. An Android installation confirmation is required. Previous debug-signed APKs may need a one-time reinstall when release signing changes.'));
body.append(action('Download update',()=>{close();if(window.NXUpdates?.downloadApk){window.NXUpdates.downloadApk(asset.browser_download_url);toast('APK download started. Confirm installation when prompted.')}else location.href=asset.browser_download_url},'Download from the official GitHub release'));
body.append(action('Later',()=>{write('nx.dismissedUpdate',latest.tag_name);close()}))
}catch(e){if(manual)toast('Could not check GitHub releases: '+e.message)}}
function connectivity(){$('connectivity').textContent=navigator.onLine?'● Online':'● Offline';$('connectivity').classList.toggle('offline',!navigator.onLine)}
$('search').oninput=renderApps;$('settingsShortcut').onclick=()=>switchPage('settings');
document.querySelectorAll('.bottomnav button').forEach(b=>b.onclick=()=>switchPage(b.dataset.page));
$('checkUpdates').onclick=()=>checkUpdates(true);$('autoUpdates').onclick=()=>{write('nx.autoUpdates',!read('nx.autoUpdates',true));refreshAuto();if(read('nx.autoUpdates',true))backgroundUpdates()};refreshAuto();
$('requestStorage').onclick=async()=>{const granted=await NXVault.protect();toast(granted?'Persistent storage granted':'Storage persistence not available or not granted. Keep document backups.');$('persistStatus').textContent=granted?'Storage protection granted':'Local data can be cleared by Android'};
$('importDocs').onclick=()=>$('filePicker').click();$('filePicker').onchange=async e=>{const files=[...e.target.files];for(const file of files){try{if(!(file.type==='application/pdf'||file.type.startsWith('image/')||/\.(pdf|png|jpe?g|webp)$/i.test(file.name)))throw Error('Unsupported file type');await NXVault.put(file);toast('Saved '+file.name)}catch(err){toast('Save failed: '+err.message)}}$('filePicker').value='';renderFiles()};
window.addEventListener('online',()=>{connectivity();syncCatalog();checkUpdates(false)});window.addEventListener('offline',connectivity);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkUpdates(false)});
(async()=>{connectivity();$('installedVersion').textContent=window.NXVersion?.getVersion?.()?'Installed APK v'+window.NXVersion.getVersion():'Web edition';if('serviceWorker' in navigator){try{await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready}catch(e){toast('Offline support could not initialize')}}await syncCatalog();checkUpdates(false)})();
})();