package com.nxmatrix.tools;

import android.app.Activity;
import android.app.DownloadManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.IntentFilter;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Environment;
import android.database.Cursor;
import java.io.File;
import android.os.Bundle;
import android.content.Intent;
import android.net.Uri;
import android.webkit.*;
import android.widget.*;
import android.view.*;
import android.graphics.Color;
import android.util.Base64;
import java.io.OutputStream;
import org.json.JSONObject;

public class MainActivity extends Activity {
    private WebView web;
    private ValueCallback<Uri[]> picker;
    private byte[] pending;
    private String pendingMime;
    private final String home = BuildConfig.HOME_URL;
    private LinearLayout splash;
    private long updateDownloadId = -1L;
    private String updateFilename;
    private BroadcastReceiver updateReceiver;

    private boolean trusted(String url) {
        if (url == null) return false;
        Uri a = Uri.parse(url), b = Uri.parse(home);
        return "https".equalsIgnoreCase(a.getScheme()) && b.getHost() != null && b.getHost().equalsIgnoreCase(a.getHost()) && a.getPort() == b.getPort();
    }

    @Override public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        FrameLayout frame = new FrameLayout(this);
        web = new WebView(this);
        frame.addView(web);
        setContentView(frame);

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        if (home.startsWith("https://ns-matrix.github.io/nx-tools/")) web.addJavascriptInterface(new ExportBridge(), "NXExport");
        web.addJavascriptInterface(new Object(){ @JavascriptInterface public String getVersion(){ return BuildConfig.VERSION_NAME; } }, "NXVersion");
        web.addJavascriptInterface(new UpdateBridge(), "NXUpdates");
        registerUpdateReceiver();

        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (!request.isForMainFrame()) return false;
                if (trusted(request.getUrl().toString())) return false;
                if (request.isForMainFrame()) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, request.getUrl())); } catch (Exception ignored) {}
                }
                return true;
            }
            @Override public void onPageFinished(WebView view, String url) {
                if (trusted(url)) splash.setVisibility(View.GONE);
            }
            @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) splash.setVisibility(View.VISIBLE);
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (picker != null) picker.onReceiveValue(null);
                picker = callback;
                try { startActivityForResult(params.createIntent(), 10); }
                catch (Exception e) { picker.onReceiveValue(null); picker = null; }
                return true;
            }
        });

        web.setDownloadListener((url, userAgent, disposition, mimeType, length) -> {
            if (url.startsWith("blob:") || url.startsWith("data:")) {
                web.evaluateJavascript("fetch(" + JSONObject.quote(url) + ").then(r=>r.blob()).then(b=>{const f=new FileReader();f.onload=()=>NXExport.save(f.result);f.readAsDataURL(b)})", null);
            } else if (url.startsWith("https:")) {
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception ignored) {}
            }
        });

        splash = new LinearLayout(this);
        splash.setOrientation(LinearLayout.VERTICAL);
        splash.setGravity(Gravity.CENTER);
        splash.setBackgroundColor(Color.parseColor(getString(R.string.splash_color)));
        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.logo);
        splash.addView(logo, new LinearLayout.LayoutParams(144,144));
        TextView title = new TextView(this);
        title.setText(R.string.app_name);
        title.setTextSize(28);
        title.setTextColor(Color.WHITE);
        splash.addView(title);
        Button retry = new Button(this);
        retry.setText("Reload workspace");
        retry.setOnClickListener(v -> web.loadUrl(home));
        splash.addView(retry);
        frame.addView(splash, new FrameLayout.LayoutParams(-1,-1));
        web.loadUrl(home);
    }

    private class ExportBridge {
        @JavascriptInterface public void save(String data) {
            runOnUiThread(() -> {
                if (!trusted(web.getUrl()) || data == null || data.length() > 60000000) return;
                try {
                    int comma = data.indexOf(',');
                    if (comma < 0 || !data.startsWith("data:")) return;
                    pendingMime = data.substring(5, data.indexOf(';') > 0 ? data.indexOf(';') : comma);
                    if (!pendingMime.equals("application/pdf") && !pendingMime.equals("image/png")) return;
                    pending = Base64.decode(data.substring(comma+1), Base64.DEFAULT);
                    Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.setType(pendingMime);
                    intent.putExtra(Intent.EXTRA_TITLE, pendingMime.equals("application/pdf") ? "NX-document.pdf" : "NX-document.png");
                    startActivityForResult(intent, 11);
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Export failed", Toast.LENGTH_SHORT).show();
                }
            });
        }
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == 10 && picker != null) {
            picker.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
            picker = null;
        }
        if (requestCode == 11) {
            try {
                if (resultCode == RESULT_OK && data != null && pending != null) {
                    try (OutputStream output = getContentResolver().openOutputStream(data.getData())) {
                        if (output != null) output.write(pending);
                    }
                }
            } catch (Exception e) {
                Toast.makeText(this, "Save failed", Toast.LENGTH_SHORT).show();
            } finally { pending = null; pendingMime = null; }
        }
    }

    // Public NX Tools releases are downloaded without a GitHub API key.
    // Android always asks the user to confirm an APK installation.
    private class UpdateBridge {
        @JavascriptInterface public void downloadApk(String url) {
            if (url == null || !url.matches("^https://github\\.com/ns-matrix/nx-tools/releases/download/v[0-9]+\\.[0-9]+\\.[0-9]+/NX-Tools[-A-Za-z0-9.]*\\.apk$")) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "Untrusted update URL", Toast.LENGTH_LONG).show());
                return;
            }
            runOnUiThread(() -> {
                try {
                    updateFilename = "nx-tools-update-" + System.currentTimeMillis() + ".apk";
                    DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
                    request.setTitle("NX Tools update");
                    request.setDescription("Downloading signed Android APK from GitHub");
                    request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                    request.setMimeType("application/vnd.android.package-archive");
                    request.setDestinationInExternalFilesDir(MainActivity.this, Environment.DIRECTORY_DOWNLOADS, updateFilename);
                    DownloadManager manager = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
                    updateDownloadId = manager.enqueue(request);
                    Toast.makeText(MainActivity.this, "Update download started", Toast.LENGTH_LONG).show();
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Download could not start: " + e.getMessage(), Toast.LENGTH_LONG).show();
                }
            });
        }
    }
    private void registerUpdateReceiver() {
        updateReceiver = new BroadcastReceiver() {
            @Override public void onReceive(Context context, Intent intent) {
                if (!DownloadManager.ACTION_DOWNLOAD_COMPLETE.equals(intent.getAction())) return;
                long id = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1);
                if (id < 0 || id != updateDownloadId) return;
                DownloadManager manager = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
                try (Cursor cursor = manager.query(new DownloadManager.Query().setFilterById(id))) {
                    if (cursor == null || !cursor.moveToFirst() ||
                        cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS)) != DownloadManager.STATUS_SUCCESSFUL) {
                        Toast.makeText(MainActivity.this, "APK download failed", Toast.LENGTH_LONG).show();
                        return;
                    }
                    File file = new File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), updateFilename);
                    PackageInfo info = getPackageManager().getPackageArchiveInfo(file.getAbsolutePath(), 0);
                    if (info == null || !BuildConfig.APPLICATION_ID.equals(info.packageName)) {
                        Toast.makeText(MainActivity.this, "Downloaded APK has the wrong package ID", Toast.LENGTH_LONG).show();
                        file.delete();
                        return;
                    }
                    Uri uri = manager.getUriForDownloadedFile(id);
                    if (uri == null) throw new IllegalStateException("Download provider unavailable");
                    Intent install = new Intent(Intent.ACTION_VIEW);
                    install.setDataAndType(uri, "application/vnd.android.package-archive");
                    install.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(install);
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Open downloaded APK from Downloads: " + e.getMessage(), Toast.LENGTH_LONG).show();
                } finally {
                    updateDownloadId = -1L;
                }
            }
        };
        IntentFilter filter = new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE);
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(updateReceiver, filter, Context.RECEIVER_EXPORTED);
        else registerReceiver(updateReceiver, filter);
    }
    @Override protected void onDestroy() {
        if (updateReceiver != null) unregisterReceiver(updateReceiver);
        super.onDestroy();
    }

    @Override public void onBackPressed() {
        if (web.canGoBack()) web.goBack(); else super.onBackPressed();
    }
}
