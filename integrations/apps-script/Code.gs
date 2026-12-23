// NX EOD Studio v4.1 — generic token-authenticated Apps Script endpoint.
// Store NX_SPREADSHEET_ID and NX_SYNC_TOKEN in Project Settings > Script properties.
// Optional: NX_SHEET_TAB; defaults to "NX EOD Sync". Use a private dedicated sheet.
const NX_SERVICE = 'nx-eod-sync';
const NX_PROTOCOL = 1;
const NX_KEYS = ['routine','deliverables','impact','blockers','goals','remarks'];
const NX_STATUSES = ['Working','Leave','Weekend','Holiday','Update Missing','Upcoming'];
const NX_TEST_STATES = ['Pending','Passed','Failed','Blocked','Skipped'];
const NX_HEADERS = ['Date','Status','Routine Activities','Key Deliverables','Impact / Output','Blockers',"Tomorrow's Goal",'Remarks','Report state','QA checklist','Updated (UTC)','Revision','Sync record JSON'];

function nxJson_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
function nxReply_(data) { return nxJson_(Object.assign({ok:true,service:NX_SERVICE,protocol:NX_PROTOCOL},data)); }
function nxError_(code,message) { return nxJson_({ok:false,service:NX_SERVICE,protocol:NX_PROTOCOL,code:code,error:message}); }
function nxFail_(code,message) { const e=new Error(message); e.nxCode=code; throw e; }
function nxToken_(value) { return typeof value==='string' && /^[A-Za-z0-9_-]{32,128}$/.test(value); }
function nxEqual_(a,b) {
  if (!nxToken_(a)||!nxToken_(b)) return false;
  let diff=a.length^b.length;
  for(let i=0;i<128;i++) diff|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);
  return diff===0;
}
function nxDate_(d) {
  if(typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d))return false;
  const date=new Date(d+'T12:00:00Z');
  return !isNaN(date)&&date.toISOString().slice(0,10)===d;
}
function nxText_(v,max) {
  if(typeof v!=='string'||v.length>max) nxFail_('INVALID_DATA','A report or test field is invalid or too long.');
  return v;
}
function nxPayload_(p,date) {
  if(!p||p.date!==date||!NX_STATUSES.includes(p.status)||!Array.isArray(p.tests)||p.tests.length>100) nxFail_('INVALID_DATA','Invalid date, status or test list.');
  let report=null;
  if(p.report!==null){
    if(!p.report||typeof p.report!=='object'||Array.isArray(p.report)||p.reviewed!==true)nxFail_('INVALID_DATA','Only reviewed reports may be synchronized.');
    report={};
    NX_KEYS.forEach(k=>report[k]=nxText_(p.report[k],10000));
  }
  const ids=new Set();
  const tests=p.tests.map(t=>{
    if(!t||!NX_TEST_STATES.includes(t.status)||!['test','routine'].includes(t.kind)) nxFail_('INVALID_DATA','Invalid test result.');
    const row={};
    [['id',150],['project',500],['kind',20],['title',500],['steps',5000],['expected',3000],['status',20],['actual',5000],['evidence',3000]].forEach(([k,max])=>row[k]=nxText_(t[k],max));
    if(!row.id||!row.title.trim()||ids.has(row.id))nxFail_('INVALID_DATA','Test IDs and titles must be unique and present.');
    ids.add(row.id);
    return row;
  });
  const clean={date:date,status:p.status,report:report,reviewed:!!report,tests:tests};
  if(JSON.stringify(clean).length>45000)nxFail_('TOO_LARGE','Selected day exceeds the spreadsheet cell limit; shorten the report or checklist.');
  return clean;
}
function nxConfig_() {
  const p=PropertiesService.getScriptProperties();
  return {token:p.getProperty('NX_SYNC_TOKEN'),sheetId:p.getProperty('NX_SPREADSHEET_ID'),tab:p.getProperty('NX_SHEET_TAB')||'NX EOD Sync'};
}
function nxSheet_(cfg,create) {
  if(!cfg.sheetId||!/^[-\w]+$/.test(cfg.sheetId))nxFail_('NOT_CONFIGURED','Set NX_SPREADSHEET_ID in Script properties.');
  const ss=SpreadsheetApp.openById(cfg.sheetId);
  let sheet=ss.getSheetByName(cfg.tab);
  if(!sheet && create)sheet=ss.insertSheet(cfg.tab);
  if(!sheet)return null;
  if(sheet.getLastRow()===0){
    if(create){
      sheet.getRange(1,1,1,NX_HEADERS.length).setValues([NX_HEADERS]).setFontWeight('bold').setBackground('#dcece4').setWrap(true);
      sheet.setFrozenRows(1);
      sheet.setColumnWidth(1,110);
      sheet.setColumnWidth(2,120);
      for(let c=3;c<=10;c++)sheet.setColumnWidth(c,240);
      sheet.setColumnWidth(11,165);
      sheet.setColumnWidth(12,200);
      sheet.setColumnWidth(13,300);
    }
    return sheet;
  }
  const headers=sheet.getRange(1,1,1,NX_HEADERS.length).getDisplayValues()[0];
  if(NX_HEADERS.some((h,i)=>headers[i]!==h))nxFail_('HEADER_CONFLICT','Use a dedicated blank tab or the existing NX EOD Sync tab.');
  return sheet;
}
function nxLocate_(sheet,date) {
  if(!sheet||sheet.getLastRow()<2)return null;
  const rows=sheet.getRange(2,1,sheet.getLastRow()-1,1).getDisplayValues();
  const matches=[];
  rows.forEach((row,i)=>{if(row[0]===date)matches.push(i+2)});
  if(matches.length>1)nxFail_('DUPLICATE_DATE','Duplicate dates found in the sheet; resolve them manually.');
  if(!matches.length)return null;
  const n=matches[0],v=sheet.getRange(n,12,1,2).getValues()[0];
  if(typeof v[0]!=='string'||!v[0]||typeof v[1]!=='string'||!v[1])nxFail_('INVALID_REMOTE','Existing row is not a valid NX sync record.');
  let payload;
  try{payload=nxPayload_(JSON.parse(v[1]),date)}catch(e){nxFail_('INVALID_REMOTE','Existing sync record is invalid. Restore it manually.');}
  return {row:n,revision:v[0],payload:payload};
}
// Force spreadsheet cells starting with formula markers to remain text.
function nxCell_(s){s=String(s??'');return /^\s*[=+@-]|^[\t\r]/.test(s)?"'"+s:s;}
function doGet() { return nxReply_({message:'NX EOD sync endpoint. Authenticated POST required.'}); }
function doPost(e) {
  let lock;
  try {
    const raw=e&&e.postData&&e.postData.contents;
    if(typeof raw!=='string'||raw.length>65000)return nxError_('INVALID_REQUEST','Send a valid JSON request below 65 KB.');
    let req;
    try{req=JSON.parse(raw)}catch(err){return nxError_('INVALID_REQUEST','Invalid JSON request.');}
    const cfg=nxConfig_();
    if(!cfg.token||!nxToken_(cfg.token))return nxError_('NOT_CONFIGURED','Set a strong NX_SYNC_TOKEN in Script properties.');
    if(!req||!nxEqual_(req.token,cfg.token))return nxError_('UNAUTHORIZED','Invalid sync token.');
    if(!['ping','get','put'].includes(req.action)||req.protocol!==NX_PROTOCOL)return nxError_('INVALID_REQUEST','Unsupported action or protocol.');
    if(req.action==='ping'){
      nxSheet_(cfg,false);
      return nxReply_({message:'Authenticated and spreadsheet accessible.'});
    }
    if(!nxDate_(req.date))return nxError_('INVALID_DATE','Use an ISO date (YYYY-MM-DD).');
    const payload=req.action==='put'?nxPayload_(req.payload,req.date):null;
    lock=LockService.getScriptLock();
    if(!lock.tryLock(10000))return nxError_('BUSY','Sheet is busy. Try again.');
    const sheet=nxSheet_(cfg,req.action==='put'),current=nxLocate_(sheet,req.date);
    if(req.action==='get')return nxReply_({record:current?{revision:current.revision,payload:current.payload}:null});
    if((current?current.revision:null)!==req.expectedRevision)return nxError_('CONFLICT','This date changed since it was read. Retrieve it and try again.');
    const revision=Utilities.getUuid(),updated=new Date().toISOString(),r=payload.report||{};
    const checklist=payload.tests.map(t=>[t.status,t.project,t.title,t.actual,t.evidence].filter(Boolean).join(' | ')).join('\n').slice(0,18000);
    const cells=[payload.date,payload.status,...NX_KEYS.map(k=>r[k]||''),payload.reviewed?'Reviewed':'No report',checklist,updated,revision,JSON.stringify(payload)].map(nxCell_);
    const n=current?current.row:sheet.getLastRow()+1;
    sheet.getRange(n,1,1,NX_HEADERS.length).setNumberFormat('@').setValues([cells]).setWrap(true);
    SpreadsheetApp.flush();
    return nxReply_({date:req.date,revision:revision,updatedAt:updated,testCount:payload.tests.length,reportSaved:payload.reviewed});
  } catch(err) {
    return nxError_(err.nxCode||'SERVER_ERROR',err.nxCode?err.message:'Unable to access the spreadsheet. Verify its ID, permissions and Apps Script authorization.');
  } finally { if(lock&&lock.hasLock())lock.releaseLock(); }
}
