
# Google Apps Script connector — EOD Studio 4.1

Use the generic [Code.gs](Code.gs) backend with a dedicated Google Apps Script project and a private Google spreadsheet. It provides token-authenticated connection testing, date-specific retrieval, and revision-checked save of the reviewed report and QA checklist. Raw local notes are not transmitted. A row stores readable report columns, a readable QA list and a JSON sync record. Do not edit the revision or JSON columns manually. This is manual, one-date-at-a-time synchronization, not automatic two-way sync.

1. Create a private spreadsheet or select a dedicated file that you control. Copy the ID between `/d/` and `/edit` from its URL.
2. In your Apps Script editor, replace the contents of a dedicated project's `Code.gs` with this repository's backend, and save. Back up any existing code before replacing it.
3. Open NX EOD Studio 4.1 → Skills & Connections → Apps Script. Click Generate token, then Copy token. Keep this token private.
4. In Apps Script Project Settings → Script properties add `NX_SPREADSHEET_ID` (spreadsheet ID) and `NX_SYNC_TOKEN` (the generated 64-character token). Optional `NX_SHEET_TAB` defaults to `NX EOD Sync`.
5. Deploy → Manage deployments → Edit → New version (or New deployment → Web app). Execute as yourself and allow anonymous access if your organization's policy permits it. This is necessary because the client authenticates with a random secret in the POST body, not a Google login. Authorize the script for Sheets. Keep the spreadsheet itself private; the endpoint rejects all data operations without the token. Rotate the token and redeploy/disable the endpoint if compromised. If your organization prohibits anonymous web apps, use the existing Google OAuth connection instead.
6. Paste the Web App `/exec` URL and token in NX EOD Studio, and click Test connection. The URL is stored locally, but the token is session-only. The public GET endpoint exposes only a service identifier, not spreadsheet data.
7. Select the work date. Save a reviewed EOD from the report screen, or sync testing tasks from Test checklist. On retrieval, original work notes are preserved and an existing local report/checklist requires confirmation.

The connector uses a simple POST and validates the JSON response. Apps Script / ContentService redirects and browser cross-origin restrictions may prevent requests in some environments. A failed or opaque response is never treated as a successful sync. If the browser blocks the deployed endpoint, use the OAuth or CSV/Sheets shortcut fallback.

The backend restricts writes to one configured sheet/tab, validates inputs, uses a script lock and revision check to prevent concurrent overwrites, and neutralizes formula-like report cells. Keep the sheet private and dedicated to the app. No credentials, deployment URL or private notes should be committed to this public repository. Apps Script quotas apply. Live Google deployment requires manual authorization and setup; repository tests use mocks.

Reference: [Apps Script web apps](https://developers.google.com/apps-script/guides/web), [Script properties](https://developers.google.com/apps-script/guides/properties).
