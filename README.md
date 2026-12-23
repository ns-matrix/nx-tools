<p align="center"><a href="https://ns-matrix.github.io/nx-tools/"><img src="assets/nx-tools-logo.webp" width="128" alt="NX Tools official neon toolbox logo"></a></p>
<h1 align="center">NX Tools</h1>
<p align="center"><strong>Build once. Deploy automatically. Run anywhere.</strong></p>
<p align="center">Offline-first modular web workspace and automated Android WebView APK factory by NX Matrix.</p>
<p align="center">
<a href="https://ns-matrix.github.io/nx-tools/">Live workspace</a> · <a href="https://ns-matrix.github.io/nx-tools/builder.html">APK Builder</a> · <a href="https://github.com/ns-matrix/nx-tools/releases">Releases</a> · <a href="https://github.com/ns-matrix/nx-tools/actions">Automation</a>
</p>
<p align="center">
<img src="https://github.com/ns-matrix/nx-tools/actions/workflows/pages.yml/badge.svg" alt="Pages deployment">
<img src="https://github.com/ns-matrix/nx-tools/actions/workflows/web-smoke.yml/badge.svg" alt="Offline smoke test">
<img src="https://github.com/ns-matrix/nx-tools/actions/workflows/android.yml/badge.svg" alt="Android build">
<img src="https://github.com/ns-matrix/nx-tools/actions/workflows/builder.yml/badge.svg" alt="Custom APK build">
</p>

## Repository overview

NX Tools separates web application delivery from native Android packaging. A versioned JSON catalog describes independently deployed modules and their offline dependencies. GitHub Actions handles web deployment, browser smoke tests and APK compilation. Updating a web module normally does not require rebuilding the Android shell.

## Architecture

<p align="center">
<img src="assets/architecture.svg" alt="NX Tools architecture: source repository to website deployment, offline caching, and Android APK builds" width="100%" />
</p>

<details>
<summary>Architecture description (text alternative)</summary>

The GitHub repository drives two independent delivery paths: **GitHub Pages** publishes static web assets and version metadata, while **Android Gradle** compiles the WebView shell or custom APK. Web clients use Service Worker Cache Storage for downloaded modules and IndexedDB for local documents. GitHub Actions also runs an independent offline browser test. Custom APK builds are started through a manually authorized workflow dispatch.

</details>

## Automation workflows

| Workflow | Trigger | Responsibility | Output |
| --- | --- | --- | --- |
| [Pages](.github/workflows/pages.yml) | Web changes on main or manual | Bundle dependencies, validate and deploy | Hosted workspace |
| [Offline smoke](.github/workflows/web-smoke.yml) | Relevant web/test changes or manual | Syntax validation and Playwright browser tests | CI test result |
| [Android](.github/workflows/android.yml) | Android changes on main or manual | Gradle build, optional release signing | APK artifacts and versioned release |
| [Custom APK](.github/workflows/builder.yml) | Manual JSON dispatch | Validate configuration, customize and compile | Custom APK artifact and release |

Pages deployment and smoke testing run independently; a passing smoke test is not currently a deployment gate.

## Build an Android application

1. Open the [APK Builder](https://ns-matrix.github.io/nx-tools/builder.html).
2. Set the destination HTTPS URL, application name, package ID, version, icon and splash colour.
3. Supply a repository-scoped GitHub token with Actions write access when dispatching the build. Do not commit or share it.
4. GitHub Actions validates the configuration, prepares the Java WebView project and compiles it using Gradle.
5. Download the APK from the resulting release or workflow artifact and confirm installation on Android.

Public releases and web updates do not require a token. Custom release assets are public in this public repository. Do not embed private credentials in build configuration.

## Repository structure

```text
nx-tools/
├── .github/workflows/   # CI/CD automation
├── android/             # Java WebView shell and Gradle configuration
├── assets/              # Repository branding
├── scripts/             # APK configuration, runtime bundling and signing
├── tests/               # Offline browser smoke tests
└── web/
    ├── apps/            # Independently versioned modules
    ├── apps.json        # Module catalog and dependency manifest
    ├── app.js           # Launcher and update orchestration
    ├── app.css          # Responsive workspace
    ├── builder.html     # APK build interface
    ├── vault.js         # Local document storage
    └── sw.js            # Service worker and caching
```

## Development and release lifecycle

Add a versioned module under `web/apps/<tool-id>/<version>/index.html`, register its metadata and offline dependencies in `web/apps.json`, then push to main. Pages publishes the new catalog and modules. Existing clients can discover and download updates; cached versions remain available offline. Native shell changes require a new APK build.

For local web development, bundle dependencies with `bash scripts/vendor-ocr.sh` (Bash/WSL), then run `python -m http.server 8765 --directory web`. Open http://localhost:8765/. For native builds use JDK 17, Android SDK 35, build-tools 35.0.0 and Gradle 8.9:

```sh
gradle -p android assembleDebug --no-daemon
```

## Signing and update integrity

For persistent release signing on Windows:

```powershell
gh auth login
powershell -ExecutionPolicy Bypass -File .\scripts\setup-signing.ps1
```

Required Actions secrets: `NX_KEYSTORE_BASE64`, `NX_KEYSTORE_PASSWORD`, `NX_KEY_PASSWORD`, `NX_KEY_ALIAS`. Keep the private key and passwords backed up outside Git. Without secrets, workflows publish debug-signed test APKs. In-place upgrades require the same package ID, signing certificate and increasing version code. The native workflow currently targets v2.1.0 and preserves an existing release with that tag; change version configuration and release naming for a new native release.

<h2 align="center">Technology and repository metrics</h2>

<p align="center"><sub>Repository configuration and supported build environments</sub></p>

<table align="center" width="640">
  <thead>
    <tr><th align="center">Metric</th><th align="center">Value</th></tr>
  </thead>
  <tbody>
    <tr><td align="center">Automation workflows</td><td align="center"><b>4</b></td></tr>
    <tr><td align="center">Delivery targets</td><td align="center">Web and Android</td></tr>
    <tr><td align="center">Web stack</td><td align="center">HTML, CSS, JavaScript</td></tr>
    <tr><td align="center">Native stack</td><td align="center">Java, Android WebView, Gradle</td></tr>
    <tr><td align="center">Android minimum SDK</td><td align="center">26</td></tr>
    <tr><td align="center">Android compile SDK</td><td align="center">35</td></tr>
    <tr><td align="center">CI runtime</td><td align="center">Java 17 / Node.js 22</td></tr>
    <tr><td align="center">Local persistence</td><td align="center">Cache Storage and IndexedDB</td></tr>
  </tbody>
</table>

<p align="center">
<img src="https://img.shields.io/github/stars/ns-matrix/nx-tools?style=flat-square" alt="Stars">
<img src="https://img.shields.io/github/forks/ns-matrix/nx-tools?style=flat-square" alt="Forks">
<img src="https://img.shields.io/github/last-commit/ns-matrix/nx-tools?style=flat-square" alt="Last commit">
<img src="https://img.shields.io/github/v/release/ns-matrix/nx-tools?include_prereleases&style=flat-square" alt="Release">
<img src="https://img.shields.io/github/repo-size/ns-matrix/nx-tools?style=flat-square" alt="Repository size">
</p>

## Operational notes

Offline operation requires a successful initial download of all dependencies. Local browser storage may be cleared by the OS or user; maintain backups. GitHub Pages is public static hosting, not a private authentication backend. Android installation requires user confirmation. CI smoke tests do not replace physical device testing.

<p align="center"><strong>NX Matrix · Modular architecture · Automated delivery</strong></p>


## EOD Studio v4.0

Open Daily Task Planner & EOD, then select version 4.0. It provides a responsive daily workspace, recurring activity checklist, application-specific AI test plans, reviewable bullet-point EOD reports, dated history, CSV and JSON backups and Google Sheets integration.

- Existing v3 records are copied on first v4 launch (same browser/origin). The old version is untouched. Use **Import missing v3 dates** to copy additional days. CSV and JSON imports skip dates that already exist.
- Add work notes or structured entries. Use **Test checklist** to generate proposed cases with your configured OpenAI-compatible LLM or use offline templates. Enter actual observations before recording a result.
- In **EOD report**, generate an offline or AI draft, review and save. Report sections follow the eight-column monthly EOD format. AI may make mistakes; verify the report against original notes and test results.
- Monthly CSV includes every date, including weekends, leave, missing updates and future weekdays. Exports may include drafts. JSON backup contains day records but excludes credentials and connection settings.
- In Skills & connections configure an approved API provider, base URL and model. New keys are session-only; previous v3 saved keys may be prefilled from that app's existing local settings. LLM calls require explicit action; optional timed offline drafts run only while the page is open.
- To save to Sheets, enable Google Sheets API, create a Google OAuth **web** client with the app origin (e.g. `https://ns-matrix.github.io`) as an authorized JavaScript origin, configure consent/test users, and enter the client ID and a private spreadsheet URL with a dedicated blank EOD tab. Connect via Google, then use **Save to Google Sheets** on a reviewed report. Rows are appended or replaced after date matching and explicit confirmation; this is one-way manual sync, not continuous bidirectional synchronization. For restricted environments use **Copy Sheets row**, **Open Google Sheets**, or CSV import instead. OAuth tokens remain in memory. See [Google authorization](https://developers.google.com/identity/oauth2/web/guides/use-token-model) and [Sheets API](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets.values/update).
- Do not commit personal reports, work notes or credentials to this public repository. Only send data to systems authorized by your organization. Local browser storage is not encrypted.
- Previous planner versions remain available from the NX Tools launcher.
- Local tests: `node tests/eod-v4-core.cjs`; start `python -m http.server 8080 --directory web` and run `node tests/eod-v4-browser.cjs` with Playwright Chromium installed.


## EOD Studio v4.1 — Apps Script connection

Version 4.1 adds an alternative to Google OAuth: deploy the generic Apps Script backend, configure a private spreadsheet ID and random sync token, and enter the deployment URL in Skills & Connections. It supports authenticated connection testing, selected-day report/QA save and retrieval, revision checks, and local sync activity logs. Existing v4 data remains available through the same local storage. See [Apps Script setup](integrations/apps-script/README.md). Live authorization must be configured in your own Google account.


## EOD Studio 5.0 — daily planning and verified reporting

Open the latest Task Planner in NX Tools or `/apps/task-planner/v5/index.html`. Existing V4.1 remains available. V5 uses the same browser data key to retain existing local notes, QA cases and EOD history on the same origin. Export a JSON backup before switching versions.

### Workflow

1. Generate today's plan from focus notes using offline parsing or your configured LLM. Recurring tasks appear once per working day when the app is open; edit the templates in Settings. Carry forward pending tasks explicitly. AI suggestions are plans, never completed work.
2. Track planned, in-progress, blocked, done and deferred work, with priority, category and estimated minutes. Before completing a task, supply action/impact verb, actual work, actual method and verified outcome (numeric only if known). Record blockers separately.
3. Draft EOD from verified completed tasks and saved work notes; review before saving. The existing eight-column history and QA tools remain. Export daily tasks (CSV), a selected day's EOD (Markdown), monthly EOD CSV or a full JSON backup including routines and tasks. Import backup/CSV from older releases.
4. Local browser storage is per origin/device/browser profile; persistent-storage requests are best effort. Download backups regularly and transfer via JSON import. Network access is optional except when invoking a configured AI provider or syncing Google Sheets. Review work data for confidentiality before using third-party LLMs. Existing Apps Script and OAuth sync continues for EOD/QA; individual daily-plan tasks and templates remain local and in backup/task exports.

### Design research

- [Todoist recurring dates](https://www.todoist.com/help/articles/introduction-to-recurring-dates-YUYVJJAV): configurable routines.
- [Sunsama](https://www.sunsama.com/): guided planning and time estimates.
- [Structured](https://structured.app/): AI-assisted breakdown of notes into tasks.
- [Obsidian](https://obsidian.md/): local-first, user-portable data.
- [TickTick](https://ticktick.com/): priority and progress views.

Architecture: `planner.js` validates plans, statuses and verified outcomes; `core.js` transforms actuals into EOD text and handles portable history; `app.js` owns local persistence, UI, optional LLM and sync; `index.html`/`style.css` provide responsive views. Core and Chromium tests cover routine deduplication, carry-forward, evidence requirements, AI suggestions, EOD, import/export and desktop/mobile behavior.
