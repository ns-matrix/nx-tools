import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const origin='http://127.0.0.1:8765/';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,serviceWorkers:'allow'});
const page=await ctx.newPage();
page.setDefaultTimeout(90000);
try{
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  await page.waitForSelector('.tool');
  assert.match(await page.locator('h1').innerText(),/My applications/);
  await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,{timeout:30000});
  // Follow the version selected by the application catalog rather than a stale hardcoded path.
  const catalog=await page.evaluate(async()=>{const response=await fetch('apps.json');if(!response.ok)throw Error('App catalog HTTP '+response.status);return response.json()});
  const editor=catalog.find(app=>app.id==='document-editor');
  assert.ok(editor,'Document Editor must exist in the catalog');
  const latest=[...editor.versions].sort((a,b)=>b.version.localeCompare(a.version,undefined,{numeric:true}))[0];
  assert.ok(latest?.path,'Document Editor must provide a versioned entry point');
  const editorPath='**/'+latest.path;
  await page.locator('.tool').filter({hasText:'Document Editor'}).click();
  await page.waitForURL(editorPath,{timeout:120000});
  assert.match(await page.locator('header').first().innerText(),new RegExp('Document Editor V'+latest.version.split('.')[0]+'(?:\\.0)?\\b'));
  const cached=await page.evaluate(async()=>{const c=await caches.open('nx-tools-apps-v1');return (await c.keys()).length});
  assert(cached>=11,'All OCR assets and document editor should be cached; found '+cached);
  await ctx.setOffline(true);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.Tesseract&&!!window.pdfjsLib&&!!window.jspdf,{timeout:30000});
  const result=await page.evaluate(async()=>{
    const prefix=new URL('../../../vendor/',location.href).href;
    const worker=await Tesseract.createWorker('eng',1,{workerPath:prefix+'worker.min.js',corePath:prefix+'tesseract-core.wasm.js',langPath:prefix,workerBlobURL:false});
    try{
      const c=document.createElement('canvas');c.width=630;c.height=170;
      const x=c.getContext('2d');x.fillStyle='white';x.fillRect(0,0,c.width,c.height);x.fillStyle='black';x.font='bold 64px Arial';x.fillText('HELLO NX',24,110);
      const r=await worker.recognize(c);return r.data.text;
    }finally{await worker.terminate()}
  });
  assert.match(result,/HELLO/i,'Offline OCR should recognize sample text. Saw: '+result);
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.NXVault,{timeout:30000});
  await page.evaluate(async()=>{const bytes=Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO8BWZ0AAAAASUVORK5CYII='),c=>c.charCodeAt(0));await NXVault.put(new File([bytes],'local-test.png',{type:'image/png'}))});
  await page.locator('[data-page="library"]').click();
  await page.getByText('local-test.png').waitFor();
  await page.locator('.file-row').filter({hasText:'local-test.png'}).getByRole('button',{name:'Edit'}).click();
  await page.waitForURL(editorPath,{timeout:30000});
  await page.waitForFunction(()=>document.querySelector('#file')?.files?.length===1,{timeout:30000});
  assert.equal(await page.locator('#file').evaluate(x=>x.files[0].name),'local-test.png');
  console.log('PASS: mobile launcher, fully cached app, offline OCR, private file library and reopen.');
}finally{await browser.close()}
