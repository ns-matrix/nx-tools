# NX Tools

Offline-first Android WebView workspace and modular web application launcher.

**Website:** https://ns-matrix.github.io/nx-tools/
**Android test APK:** https://github.com/ns-matrix/nx-tools/releases/download/v2.1.0/NX-Tools-v2.1.0-test.apk
**APK Builder:** https://ns-matrix.github.io/nx-tools/builder.html

## Features
- Tap an application to open it; press and hold for older versions or removal.
- Download complete tool packages, including same-origin OCR/PDF dependencies, to Cache Storage for offline use.
- Automatically download updates for previously installed tools when allowed in Settings. Mobile data saver and known cellular connections are respected.
- Files tab: import PDF/images into a local IndexedDB library, reopen in Document Editor V6, download copies, and explicitly delete files.
- Updates tab in Settings: check official GitHub Releases and offer APK downloads; Android requires user confirmation to install updates.
- APK Builder: set app name, package ID, splash colour, version, destination and icon. It asks for a fine-grained GitHub Actions token only when starting a build, and never stores it.

## How offline use works
1. Connect to the internet and open NX Tools.
2. Tap Document Editor. The package is downloaded (OCR worker, language models, WASM, PDF libraries, HTML).
3. Once the tile says **Offline ready**, reopen it without a network connection. Files in My Files are local.
4. To save edited output, use **Export → Save PDF to My Files** in Document Editor V6.

Offline apps use Service Worker Cache Storage; documents use IndexedDB. Android may clear web storage under pressure. Use **Files → ... → Save copy** to back up important PDFs before clearing app data, uninstalling or changing signing certificates.

## Releases and signing
- Current test release: **v2.1.0**, APK is **debug-signed**. It is not guaranteed to upgrade an existing V1 install in place.
- For reliable production upgrades, sign every APK for the same package ID with the **same** private signing key and use increasing Android version codes.
- To configure your own permanent key from Windows, clone the repository and run:
  ```powershell
  gh auth login
  powershell -ExecutionPolicy Bypass -File .\scripts\setup-signing.ps1
  ```
- The script generates or reuses `private/nx-release.jks`, confirms the password and uploads only encrypted GitHub Actions secrets. Keep an offline backup of the JKS and password. The `private/` directory is ignored by Git.
- Required secrets: `NX_KEYSTORE_BASE64`, `NX_KEYSTORE_PASSWORD`, `NX_KEY_PASSWORD`, `NX_KEY_ALIAS`.
- The release workflow uses these keys for a signed production APK. Without them, it publishes a clearly marked test prerelease and does not claim upgrade compatibility.

## Adding a new tool
1. Create `web/apps/<tool-id>/<version>/index.html`.
2. Add its metadata and any required offline dependencies to `web/apps.json`.
3. Push to `main`. GitHub Pages serves it automatically and the launcher discovers the new version.
4. Existing app users can download newer versions. They can still open cached older versions while offline.

## Development and QA
- Web app files: `web/index.html`, `web/app.js`, `web/vault.js`, `web/sw.js`.
- Local OCR runtime: `scripts/vendor-ocr.sh` downloads required public libraries during Pages build.
- Web offline test: `tests/offline-smoke.mjs` runs in GitHub Actions.
- Android Java wrapper: `android/app/src/main/java/com/nxmatrix/tools/MainActivity.java`.
- GitHub Actions: `pages.yml`, `android.yml`, `builder.yml`.

## Limitations
- GitHub Pages is public and does not provide private user accounts or a secure permission backend.
- PDF edits are visual overlays; they do not securely redact original text.
- Offline support requires one successful full download first. Features depending on external servers remain online-only.
- Android cannot silently install APKs. A download and installation always require device-user approval.
- Signing secrets and physical Android-device testing remain separate prerequisites for a production claim.
