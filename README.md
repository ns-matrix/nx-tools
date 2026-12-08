# NX Tools

Modular Web + Android WebView launcher with an application catalog. The first bundled tool is **Document Editor V4**, supporting OCR and visual PDF/image editing.

## Platform
- Website: https://ns-matrix.github.io/nx-tools/
- APK builds: https://github.com/ns-matrix/nx-tools/actions/workflows/android.yml
- Code: Android Java WebView, HTML/CSS/JS, GitHub Pages
- New tools: place each tool at `web/apps/<tool-id>/<version>/index.html` then add it to `web/apps.json`. Push to main; the Android shell automatically loads the updated catalog.

## Deployment
1. In GitHub repository Settings → Pages, select **Source: GitHub Actions**.
2. Push to main; the Pages and Android workflows start automatically.
3. Download **NX-Tools-APK** from a successful Android workflow's artifacts.
4. Tag `v1.0.0` to publish a test APK in GitHub Releases.

Debug APK is for testing; a stable release-signing keystore is needed for upgradeable production releases.

## Limitations
- No authentication or secure backend yet. GitHub Pages hosts public files.
- OCR and PDF libraries use external CDNs and require internet access.
- PDF text edits use overlays; originals can remain extractable. Do not use for secure redaction.
- A real Android-device and release-build test is required before production use.
