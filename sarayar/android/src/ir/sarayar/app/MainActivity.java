package ir.sarayar.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.Arrays;
import java.util.Comparator;
import java.util.Date;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * سرایار — پوسته‌ی اندروید.
 * رابط کاربری (HTML/JS) از پوشه‌ی assets/www روی یک نشانی https مجازی بارگذاری می‌شود؛
 * اطلاعات کاربر در حافظه‌ی داخلی برنامه (files/data.json) ذخیره می‌شود و هر روز یک نسخه‌ی پشتیبان خودکار نگه داشته می‌شود.
 */
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    static final String BASE = "https://" + HOST + "/www/";
    static final int REQ_FILE = 11, REQ_SAVE = 12;
    static final int KEEP_BACKUPS = 14;

    private WebView web;
    private FrameLayout root;
    private ValueCallback<Uri[]> fileCb;
    private String pendingSave;
    private WebView printView;
    private final Object lock = new Object();
    private int barColor = 0, navColor = 0;
    private boolean lightIcons = true;

    /* ---------- بارگذاری پرونده‌های رابط از assets ---------- */
    static final Map<String, String> MIME = new HashMap<>();
    static {
        MIME.put("html", "text/html"); MIME.put("js", "application/javascript"); MIME.put("css", "text/css");
        MIME.put("svg", "image/svg+xml"); MIME.put("png", "image/png"); MIME.put("jpg", "image/jpeg");
        MIME.put("woff2", "font/woff2"); MIME.put("json", "application/json"); MIME.put("txt", "text/plain");
    }

    WebResourceResponse serveAsset(Uri u) {
        if (u == null || !HOST.equals(u.getHost())) return null;
        String path = u.getPath() == null ? "" : u.getPath();
        if (path.startsWith("/")) path = path.substring(1);
        if (path.isEmpty() || path.endsWith("/")) path += "index.html";
        if (path.contains("..")) return notFound();
        try {
            InputStream in = getAssets().open(path);
            String ext = path.substring(path.lastIndexOf('.') + 1).toLowerCase(Locale.US);
            String mime = MIME.containsKey(ext) ? MIME.get(ext) : "application/octet-stream";
            boolean text = mime.startsWith("text/") || mime.contains("javascript") || mime.contains("json") || mime.contains("svg");
            WebResourceResponse r = new WebResourceResponse(mime, text ? "utf-8" : null, in);
            Map<String, String> h = new HashMap<>();
            h.put("Cache-Control", "no-cache");
            h.put("Access-Control-Allow-Origin", "*");
            r.setResponseHeaders(h);
            return r;
        } catch (Exception e) {
            return notFound();
        }
    }

    static WebResourceResponse notFound() {
        WebResourceResponse r = new WebResourceResponse("text/plain", "utf-8", new java.io.ByteArrayInputStream(new byte[0]));
        r.setStatusCodeAndReasonPhrase(404, "Not Found");
        return r;
    }

    /* ---------- پل میان صفحه و اندروید ---------- */
    class Bridge {
        @JavascriptInterface public String version() { return BuildInfo.VERSION; }

        @JavascriptInterface public String loadData() {
            synchronized (lock) {
                File f = dataFile();
                if (!f.exists()) {
                    File tmp = new File(getFilesDir(), "data.json.tmp");
                    if (tmp.exists()) f = tmp; else return "";
                }
                try { return readFile(f); } catch (Exception e) { return ""; }
            }
        }

        @JavascriptInterface public boolean saveData(String json) {
            if (json == null || json.length() < 2) return false;
            synchronized (lock) {
                try {
                    File tmp = new File(getFilesDir(), "data.json.tmp");
                    writeFile(tmp, json);
                    File f = dataFile();
                    if (!tmp.renameTo(f)) { writeFile(f, json); tmp.delete(); }
                    dailyBackup(json);
                    return true;
                } catch (Exception e) { return false; }
            }
        }

        @JavascriptInterface public String listBackups() {
            JSONArray a = new JSONArray();
            File[] files = backupDir().listFiles();
            if (files == null) return "[]";
            Arrays.sort(files, new Comparator<File>() { public int compare(File x, File y) { return y.getName().compareTo(x.getName()); } });
            try {
                for (File f : files) {
                    if (!f.getName().endsWith(".json")) continue;
                    JSONObject o = new JSONObject();
                    o.put("name", f.getName()); o.put("size", f.length()); o.put("time", f.lastModified());
                    a.put(o);
                }
            } catch (Exception ignored) { }
            return a.toString();
        }

        @JavascriptInterface public String readBackup(String name) {
            if (name == null || name.contains("/") || name.contains("..")) return "";
            try { return readFile(new File(backupDir(), name)); } catch (Exception e) { return ""; }
        }

        @JavascriptInterface public void shareText(final String text, final String title) {
            runOnUiThread(new Runnable() { public void run() {
                Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
                safeStart(Intent.createChooser(i, title == null ? "ارسال" : title));
            }});
        }

        @JavascriptInterface public void copy(final String text) {
            runOnUiThread(new Runnable() { public void run() {
                ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("sarayar", text));
            }});
        }

        @JavascriptInterface public void dial(final String phone) {
            runOnUiThread(new Runnable() { public void run() { safeStart(new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + Uri.encode(phone)))); } });
        }

        @JavascriptInterface public void sms(final String phones, final String body) {
            runOnUiThread(new Runnable() { public void run() {
                // سامسونگ گیرنده‌ها را با «,» جدا می‌کند، بقیه با «;»
                String sep = "samsung".equalsIgnoreCase(Build.MANUFACTURER) ? "," : ";";
                String to = phones == null ? "" : phones.replace(";", sep);
                Intent i = new Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:" + to));
                i.putExtra("sms_body", body == null ? "" : body);
                safeStart(i);
            }});
        }

        @JavascriptInterface public void print(final String html, final String name) {
            runOnUiThread(new Runnable() { public void run() { doPrint(html, name); } });
        }

        @JavascriptInterface public void saveFile(final String name, final String mime, final String text) {
            runOnUiThread(new Runnable() { public void run() {
                pendingSave = text;
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(mime == null ? "application/octet-stream" : mime).putExtra(Intent.EXTRA_TITLE, name);
                try { startActivityForResult(i, REQ_SAVE); }
                catch (ActivityNotFoundException e) { pendingSave = null; js("window.__nativeResult && __nativeResult('saveFile', false, 'مدیر فایل در دسترس نیست')"); }
            }});
        }

        @JavascriptInterface public void shareFile(final String name, final String mime, final String text) {
            try {
                File f = shareTarget(name);
                writeFile(f, text);
                shareUri(f, mime);
            } catch (Exception e) { toast("ارسال پرونده ناموفق بود"); }
        }

        @JavascriptInterface public void shareImage(final String b64, final String name, final String text) {
            try {
                File f = shareTarget(name);
                FileOutputStream out = new FileOutputStream(f);
                out.write(Base64.decode(b64, Base64.DEFAULT));
                out.close();
                shareUri(f, "image/png");
            } catch (Exception e) { toast("ارسال تصویر ناموفق بود"); }
        }

        @JavascriptInterface public void setBars(final String bg, final String nav, final boolean light) {
            runOnUiThread(new Runnable() { public void run() {
                try { barColor = Color.parseColor(bg); navColor = Color.parseColor(nav); lightIcons = light; applyBars(); } catch (Exception ignored) { }
            }});
        }
    }

    /* ---------- چرخه‌ی زندگی ---------- */
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        boolean night = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        barColor = night ? 0xFF0D1412 : 0xFFF3F6F5;
        navColor = night ? 0xFF16201D : 0xFFFFFFFF;
        lightIcons = !night;

        root = new FrameLayout(this);
        web = new WebView(this);
        web.setBackgroundColor(barColor);
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        setupInsets();
        applyBars();

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        s.setMediaPlaybackRequiresUserGesture(true);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.addJavascriptInterface(new Bridge(), "SarayarNative");

        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) { return serveAsset(req.getUrl()); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (HOST.equals(u.getHost())) return false;
                safeStart(new Intent(Intent.ACTION_VIEW, u));   // پیوندهای بیرونی در مرورگر
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                Intent pick = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                try { startActivityForResult(Intent.createChooser(pick, "انتخاب فایل پشتیبان"), REQ_FILE); }
                catch (ActivityNotFoundException e) { fileCb = null; return false; }
                return true;
            }
        });

        if (state != null) web.restoreState(state);
        else web.loadUrl(BASE + "index.html");
    }

    /* لبه‌تا‌لبه در اندروید ۱۵ به بعد: فاصله از نوار وضعیت، نوار پیمایش و صفحه‌کلید */
    private void setupInsets() {
        if (Build.VERSION.SDK_INT < 35) return;
        root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                android.graphics.Insets b = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.ime() | WindowInsets.Type.displayCutout());
                v.setPadding(b.left, b.top, b.right, b.bottom);
                return WindowInsets.CONSUMED;
            }
        });
    }

    @SuppressWarnings("deprecation")
    private void applyBars() {
        Window w = getWindow();
        root.setBackgroundColor(barColor);
        if (web != null) web.setBackgroundColor(barColor);
        if (Build.VERSION.SDK_INT < 35) {
            w.setStatusBarColor(barColor);
            w.setNavigationBarColor(navColor);
        }
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = w.getInsetsController();
            if (c != null) {
                int mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                c.setSystemBarsAppearance(lightIcons ? mask : 0, mask);
            }
        } else {
            int flags = w.getDecorView().getSystemUiVisibility();
            int light = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | (Build.VERSION.SDK_INT >= 26 ? View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0);
            w.getDecorView().setSystemUiVisibility(lightIcons ? (flags | light) : (flags & ~light));
        }
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.__back ? window.__back() : 0", new ValueCallback<String>() {
            @Override public void onReceiveValue(String v) { if (!"1".equals(v)) finish(); }
        });
    }

    @Override protected void onPause() { super.onPause(); js("window.__onPause && window.__onPause()"); web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); js("window.__onResume && window.__onResume()"); }
    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req == REQ_FILE) {
            if (fileCb != null) fileCb.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res, data));
            fileCb = null;
        } else if (req == REQ_SAVE) {
            String text = pendingSave; pendingSave = null;
            if (res != RESULT_OK || data == null || data.getData() == null || text == null) return;
            boolean ok = false;
            try {
                OutputStream out = getContentResolver().openOutputStream(data.getData(), "wt");
                if (out != null) { out.write(text.getBytes("UTF-8")); out.close(); ok = true; }
            } catch (Exception ignored) { }
            js("window.__nativeResult && __nativeResult('saveFile', " + ok + ")");
        }
    }

    /* ---------- چاپ و PDF ---------- */
    private void doPrint(String html, final String name) {
        final WebView pv = new WebView(this);
        printView = pv;
        pv.getSettings().setJavaScriptEnabled(false);
        pv.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) { return serveAsset(req.getUrl()); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) { return true; }
            @Override public void onPageFinished(final WebView v, String url) {
                v.postDelayed(new Runnable() { public void run() {
                    PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                    if (pm == null) { toast("چاپ در این گوشی پشتیبانی نمی‌شود"); return; }
                    String job = (name == null ? "سرایار" : name);
                    try {
                        pm.print(job, v.createPrintDocumentAdapter(job), new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
                    } catch (Exception e) { toast("چاپ ممکن نشد"); }
                }}, 400);
            }
        });
        pv.loadDataWithBaseURL(BASE, html, "text/html", "utf-8", null);
    }

    /* ---------- پرونده‌ها ---------- */
    File dataFile() { return new File(getFilesDir(), "data.json"); }
    File backupDir() { File d = new File(getFilesDir(), "backups"); if (!d.exists()) d.mkdirs(); return d; }

    void dailyBackup(String json) {
        try {
            String name = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date()) + ".json";
            File f = new File(backupDir(), name);
            writeFile(f, json);   // نسخه‌ی امروز همیشه آخرین وضعیت همان روز است
            File[] all = backupDir().listFiles();
            if (all != null && all.length > KEEP_BACKUPS) {
                Arrays.sort(all, new Comparator<File>() { public int compare(File x, File y) { return x.getName().compareTo(y.getName()); } });
                for (int i = 0; i < all.length - KEEP_BACKUPS; i++) all[i].delete();
            }
        } catch (Exception ignored) { }
    }

    File shareTarget(String name) {
        File dir = new File(getCacheDir(), "share");
        if (!dir.exists()) dir.mkdirs();
        File[] old = dir.listFiles();
        if (old != null) for (File f : old) if (System.currentTimeMillis() - f.lastModified() > 3600_000L) f.delete();
        String safe = (name == null ? "file" : name).replaceAll("[\\\\/:*?\"<>|]", "_");
        return new File(dir, safe);
    }

    void shareUri(final File f, final String mime) {
        runOnUiThread(new Runnable() { public void run() {
            Uri uri = Uri.parse("content://" + ShareProvider.AUTHORITY + "/" + Uri.encode(f.getName()));
            Intent i = new Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            i.setClipData(ClipData.newRawUri(f.getName(), uri));
            safeStart(Intent.createChooser(i, "ارسال").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
        }});
    }

    static String readFile(File f) throws Exception {
        InputStream in = new FileInputStream(f);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[65536]; int n;
        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        in.close();
        return out.toString("UTF-8");
    }

    static void writeFile(File f, String text) throws Exception {
        FileOutputStream out = new FileOutputStream(f);
        out.write(text.getBytes("UTF-8"));
        out.getFD().sync();
        out.close();
    }

    /* ---------- کمکی ---------- */
    void js(final String code) {
        runOnUiThread(new Runnable() { public void run() { if (web != null) web.evaluateJavascript(code, null); } });
    }
    void toast(final String msg) {
        runOnUiThread(new Runnable() { public void run() { Toast.makeText(MainActivity.this, msg, Toast.LENGTH_SHORT).show(); } });
    }
    void safeStart(Intent i) {
        try { startActivity(i); } catch (ActivityNotFoundException e) { toast("برنامه‌ای برای این کار پیدا نشد"); }
    }
}
