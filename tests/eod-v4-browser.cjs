const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({headless:true,...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{})});try{
for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
const ctx=await browser.newContext({viewport,acceptDownloads:true});const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
await p.addInitScript(()=>{if(!localStorage.getItem('nx-eod-v1'))localStorage.setItem('nx-eod-v1',JSON.stringify({days:{'2026-12-09':[{what:'Original legacy note'}]},reports:{'2026-12-09':['Original legacy report','','','']},time:'17:30'}))});
await p.route('https://openrouter.ai/api/v1/chat/completions',async route=>{const body=route.request().postDataJSON(),system=body.messages[0].content;const content=system.includes('JSON array')?JSON.stringify([{title:'Login',steps:['Open login','Submit valid details'],expected:'Home loads'}]):system.includes('JSON object')?JSON.stringify({routine:['Tested login with valid details'],deliverables:[],impact:['1 test passed'],blockers:[],goals:[],remarks:[]}):'OK';await route.fulfill({status:200,headers:{'access-control-allow-origin':'*'},json:{choices:[{message:{content}}]}})});
await p.goto('http://127.0.0.1:8080/apps/task-planner/v4/index.html');
await p.locator('#date').fill('2026-12-09');await p.locator('#date').dispatchEvent('change');assert.match(await p.locator('#notes').innerText(),/Original legacy note/);
await p.locator('#date').fill('2026-12-23');await p.locator('#date').dispatchEvent('change');
await p.locator('#quick').fill('Tested application login');await p.locator('#saveNote').click();assert.equal(await p.locator('#noteCount').innerText(),'1');
await p.locator('#routineAdd').click();assert.match(await p.locator('#routinePreview').innerText(),/Pending/);
await p.locator('[data-view=settings]').click();await p.locator('#key').fill('mock-key');await p.locator('#testConnection').click();await p.waitForFunction(()=>document.querySelector('#notice').textContent.includes('succeeded'));
await p.locator('[data-view=tests]').click();await p.locator('#testProject').fill('Demo App');await p.locator('#scope').fill('Login');await p.locator('#aiTests').click();await p.waitForFunction(()=>document.querySelector('#tests').textContent.includes('Login'));
const test=p.locator('.testcard').filter({hasText:'Demo App'});await test.locator('textarea').fill('Home loads');await test.locator('textarea').dispatchEvent('change');await test.locator('select').selectOption('Passed');
await p.locator('[data-view=report]').click();await p.locator('#draft').click();assert.match(await p.locator('#r_impact').inputValue(),/1\/1 tests executed/);
await p.locator('#aiReport').click();await p.waitForFunction(()=>document.querySelector('#r_impact').value.includes('1 test passed'));await p.locator('#saveReport').click();assert.match(await p.locator('#reportSource').innerText(),/reviewed/);
await p.locator('[data-view=history]').click();assert.equal(await p.locator('#historyRows tr').count(),31);const dl=p.waitForEvent('download');await p.locator('#exportMonth').click();assert.match((await dl).suggestedFilename(),/nx-eod-2026-12.csv/);
await p.locator('#importFile').setInputFiles({name:'example.csv',mimeType:'text/csv',buffer:Buffer.from('Date,Status,Routine Activities,Key Deliverables,Impact / Output,Blockers,Tomorrow\'s Goal,Remarks\n01-Dec-26,Working,Tested,Delivered,1 item,,,\n23-Dec-26,Working,Do not overwrite,,,,,')});await p.waitForFunction(()=>document.querySelector('#notice').textContent.includes('1 existing dates skipped'));
await p.reload();await p.locator('#date').fill('2026-12-23');await p.locator('#date').dispatchEvent('change');await p.locator('[data-view=report]').click();assert.match(await p.locator('#r_impact').inputValue(),/1 test passed/);await p.locator('[data-view=settings]').click();assert.equal(await p.locator('#key').inputValue(),'');
for(const name of ['today','tests','report','history','settings']){await p.locator('[data-view='+name+']').click();assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Overflow '+name+' at '+viewport.width)}
assert.deepEqual(errors,[]);await ctx.close();console.log('PASS: v4 browser '+viewport.width+'px');
}
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
