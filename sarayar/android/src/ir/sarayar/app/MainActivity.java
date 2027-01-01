package ir.sarayar.app;

import android.app.Activity;
import android.app.NotificationManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.database.Cursor;
import android.graphics.Color;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.hardware.fingerprint.FingerprintManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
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

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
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
import java.util.zip.Deflater;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

/**
 * سرایار — پوسته‌ی اندروید.
 * رابط کاربری (HTML/JS) از پوشه‌ی assets/www روی یک نشانی https مجازی بارگذاری می‌شود؛
 * اطلاعات کاربر در حافظه‌ی داخلی برنامه (files/data.json) ذخیره می‌شود و هر روز یک نسخه‌ی پشتیبان خودکار نگه داشته می‌شود.
 */
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    static final String BASE = "https://" + HOST + "/www/";
    static final int REQ_FILE = 11, REQ_SAVE = 12, REQ_NOTIFY = 13, REQ_RESTORE = 14, REQ_SAVE_ZIP = 15, REQ_CAMERA = 16;
    static final int KEEP_BACKUPS = 14, KEEP_DOWNLOADS = 10;
    static final long MAX_IN = 80L * 1024 * 1024;        // حداکثر اندازه‌ی فایل ورودی
    static final String ATT_ID = "[A-Za-z0-9_-]{1,64}";

    private WebView web;
    private FrameLayout root;
    private ValueCallback<Uri[]> fileCb;
    private Uri captureUri;
    private File captureFile;
    private String pendingSave;
    private File pendingZip;
    private WebView printView;
    private final Object lock = new Object();
    private int barColor = 0, navColor = 0;
    private boolean lightIcons = true;
    private volatile String incoming;      // محتوای رسیده از برنامه‌ی دیگر (پیامک بانک، فایل پشتیبان) تا صفحه آن را بردارد
    private ClipboardManager clip;
    private CancellationSignal bioCancel;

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
        if (path.startsWith("att/")) return serveAttachment(path.substring(4));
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

    /* عکس‌های پیوست (فاکتور، قبض، رسید) از حافظه‌ی داخلی: /att/<id>.jpg */
    WebResourceResponse serveAttachment(String name) {
        if (!name.matches(ATT_ID + "\\.jpg")) return notFound();
        File f = new File(attDir(), name);
        if (!f.exists()) return notFound();
        try {
            WebResourceResponse r = new WebResourceResponse("image/jpeg", null, new FileInputStream(f));
            Map<String, String> h = new HashMap<>();
            h.put("Cache-Control", "max-age=31536000, immutable");
            h.put("Access-Control-Allow-Origin", "*");
            r.setResponseHeaders(h);
            return r;
        } catch (Exception e) { return notFound(); }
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
                shareUri(f, mime, null);
            } catch (Exception e) { toast("ارسال پرونده ناموفق بود"); }
        }

        @JavascriptInterface public void shareImage(final String b64, final String name, final String text) {
            try {
                File f = shareTarget(name);
                FileOutputStream out = new FileOutputStream(f);
                out.write(Base64.decode(b64, Base64.DEFAULT));
                out.close();
                shareUri(f, "image/png", text);
            } catch (Exception e) { toast("ارسال تصویر ناموفق بود"); }
        }

        @JavascriptInterface public void setBars(final String bg, final String nav, final boolean light) {
            runOnUiThread(new Runnable() { public void run() {
                try { barColor = Color.parseColor(bg); navColor = Color.parseColor(nav); lightIcons = light; applyBars(); } catch (Exception ignored) { }
            }});
        }

        /* اندازه‌ی متن انتخاب‌شده در تنظیمات گوشی (برای حالت «مطابق گوشی») */
        @JavascriptInterface public float fontScale() { return getResources().getConfiguration().fontScale; }

        @JavascriptInterface public String readClipboard() {
            try {
                if (clip == null || !clip.hasPrimaryClip()) return "";
                ClipData c = clip.getPrimaryClip();
                if (c == null) return "";
                StringBuilder sb = new StringBuilder();
                for (int i = 0; i < c.getItemCount(); i++) {
                    CharSequence t = c.getItemAt(i).coerceToText(MainActivity.this);
                    if (t == null || t.length() == 0) continue;
                    if (sb.length() > 0) sb.append("\n\n");
                    sb.append(t);
                }
                return sb.toString();
            } catch (Exception e) { return ""; }
        }

        @JavascriptInterface public void openUrl(final String url) {
            if (url == null || !url.matches("(?i)^https?://.+")) return;
            runOnUiThread(new Runnable() { public void run() { safeStart(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } });
        }

        /* ---------- عکس‌های پیوست ---------- */
        @JavascriptInterface public boolean attSave(String id, String b64) {
            if (id == null || !id.matches(ATT_ID) || b64 == null) return false;
            try {
                File tmp = new File(attDir(), id + ".tmp");
                FileOutputStream out = new FileOutputStream(tmp);
                out.write(Base64.decode(b64, Base64.DEFAULT));
                out.getFD().sync();
                out.close();
                File f = new File(attDir(), id + ".jpg");
                return tmp.renameTo(f) || f.exists();
            } catch (Exception e) { return false; }
        }
        @JavascriptInterface public void attDelete(String id) { if (id != null && id.matches(ATT_ID)) new File(attDir(), id + ".jpg").delete(); }
        @JavascriptInterface public String attRead(String id) {
            if (id == null || !id.matches(ATT_ID)) return "";
            File f = new File(attDir(), id + ".jpg");
            if (!f.exists()) return "";
            InputStream in = null;
            try { in = new FileInputStream(f); return Base64.encodeToString(readBytes(in, MAX_IN), Base64.NO_WRAP); }
            catch (Exception e) { return ""; }
            finally { try { if (in != null) in.close(); } catch (Exception ignored) { } }
        }

        /* ---------- محتوای رسیده از برنامه‌های دیگر ---------- */
        @JavascriptInterface public String takeIncoming() { String s = incoming; incoming = null; return s == null ? "" : s; }

        /* ---------- پشتیبان خودکار در Download/Sarayar (اندروید ۱۰ به بعد، بدون نیاز به مجوز) ---------- */
        @JavascriptInterface public boolean dlSupported() { return Build.VERSION.SDK_INT >= 29; }
        @JavascriptInterface public boolean dlBackup(String json) { return Build.VERSION.SDK_INT >= 29 && json != null && json.length() > 2 && saveToDownloads(json); }

        /* ---------- پشتیبان کامل همراه با عکس‌ها (ZIP) و بازیابی ---------- */
        @JavascriptInterface public void fullBackup(final String mode) {
            new Thread(new Runnable() { public void run() {
                try {
                    final File zip = shareTarget("sarayar-full-" + today() + ".zip");
                    int photos = writeZip(zip);
                    if ("share".equals(mode)) {
                        shareUri(zip, "application/zip", null);
                        result("fullBackup", true, String.valueOf(photos));
                    } else {
                        runOnUiThread(new Runnable() { public void run() {
                            pendingZip = zip;
                            Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                                .setType("application/zip").putExtra(Intent.EXTRA_TITLE, zip.getName());
                            try { startActivityForResult(i, REQ_SAVE_ZIP); }
                            catch (ActivityNotFoundException e) { pendingZip = null; shareUri(zip, "application/zip", null); }
                        }});
                    }
                } catch (Exception e) { result("fullBackup", false, "ساخت فایل پشتیبان ممکن نشد"); }
            }}).start();
        }
        @JavascriptInterface public void pickRestore() {
            runOnUiThread(new Runnable() { public void run() {
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                try { startActivityForResult(i, REQ_RESTORE); }
                catch (ActivityNotFoundException e) {
                    try { startActivityForResult(Intent.createChooser(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), "انتخاب فایل پشتیبان"), REQ_RESTORE); }
                    catch (ActivityNotFoundException e2) { toast("مدیر فایل در دسترس نیست"); }
                }
            }});
        }

        /* ---------- اثر انگشت / چهره ---------- */
        @JavascriptInterface public boolean bioAvailable() { return biometricAvailable(); }
        @JavascriptInterface public void bioAuth(final String title) { runOnUiThread(new Runnable() { public void run() { startBiometric(title); } }); }

        /* ---------- یادآورهای اعلانی ---------- */
        @JavascriptInterface public void schedule(String json) { Reminders.schedule(getApplicationContext(), json); }
        @JavascriptInterface public void requestNotify() {
            runOnUiThread(new Runnable() { public void run() {
                if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, REQ_NOTIFY);
                } else notifyResult();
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

        clip = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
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
                boolean image = false;
                String[] acc = params.getAcceptTypes();
                if (acc != null) for (String t : acc) if (t != null && t.startsWith("image")) image = true;
                // عکس فاکتور با دوربین (بدون نیاز به مجوز دوربین؛ برنامه‌ی دوربین گوشی عکس را می‌گیرد)
                if (image && params.isCaptureEnabled() && openCamera()) return true;
                Intent pick = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(image ? "image/*" : "*/*");
                if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try { startActivityForResult(Intent.createChooser(pick, image ? "انتخاب عکس" : "انتخاب فایل"), REQ_FILE); }
                catch (ActivityNotFoundException e) { fileCb = null; return false; }
                return true;
            }
        });

        if (state != null) web.restoreState(state);
        else {
            handleIntent(getIntent());
            web.loadUrl(BASE + "index.html");
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIntent(intent);
    }

    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        js("window.App && App.applyScale && App.applyScale()");
    }

    /* ---------- پیامک بانک یا فایل پشتیبانی که از برنامه‌ی دیگر «ارسال» یا «باز» شده ---------- */
    @SuppressWarnings("deprecation")
    void handleIntent(Intent it) {
        if (it == null) return;
        String a = it.getAction();
        try {
            if (Intent.ACTION_SEND.equals(a)) {
                Uri stream = it.getParcelableExtra(Intent.EXTRA_STREAM);
                CharSequence text = it.getCharSequenceExtra(Intent.EXTRA_TEXT);
                if (stream != null) readIncomingAsync(stream);
                else if (text != null && text.length() > 0) deliver("text", text.toString(), "");
            } else if (Intent.ACTION_VIEW.equals(a) && it.getData() != null) {
                readIncomingAsync(it.getData());
            }
        } catch (Exception e) { toast("خواندن محتوا ممکن نشد"); }
    }

    void readIncomingAsync(final Uri uri) {
        new Thread(new Runnable() { public void run() {
            try { readIncoming(uri); }
            catch (Exception e) { toast("خواندن فایل ممکن نشد"); }
        }}).start();
    }

    /** فایل JSON یا ZIP (پشتیبان کامل): عکس‌های ZIP در حافظه‌ی داخلی باز می‌شوند و متن اطلاعات به صفحه می‌رود. */
    void readIncoming(Uri uri) throws Exception {
        String name = displayName(uri);
        ContentResolver cr = getContentResolver();
        BufferedInputStream in = new BufferedInputStream(cr.openInputStream(uri));
        in.mark(8);
        byte[] head = new byte[4];
        int n = in.read(head);
        in.reset();
        if (n == 4 && head[0] == 'P' && head[1] == 'K' && head[2] == 3 && head[3] == 4) {
            String json;
            try { json = unzip(in); } finally { in.close(); }
            if (json == null) { toast("این فایل ZIP پشتیبان سرایار نیست"); return; }
            deliver("file", json, name);
        } else {
            byte[] data;
            try { data = readBytes(in, MAX_IN); } finally { in.close(); }
            deliver("file", new String(data, "UTF-8"), name);
        }
    }

    void deliver(String kind, String text, String name) {
        try {
            JSONObject o = new JSONObject();
            o.put("kind", kind); o.put("text", text); o.put("name", name == null ? "" : name);
            incoming = o.toString();
            js("window.__pullIncoming && window.__pullIncoming()");
        } catch (Exception ignored) { }
    }

    String displayName(Uri uri) {
        String name = uri.getLastPathSegment();
        try {
            Cursor c = getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null);
            if (c != null) { if (c.moveToFirst() && !c.isNull(0)) name = c.getString(0); c.close(); }
        } catch (Exception ignored) { }
        return name == null ? "" : name;
    }

    /* ---------- دوربین ---------- */
    boolean openCamera() {
        try {
            File dir = new File(getCacheDir(), "capture");
            if (!dir.exists()) dir.mkdirs();
            File[] old = dir.listFiles();
            if (old != null) for (File f : old) if (System.currentTimeMillis() - f.lastModified() > 86400_000L) f.delete();
            String name = "cap-" + System.currentTimeMillis() + ".jpg";
            captureFile = new File(dir, name);
            captureUri = Uri.parse("content://" + ShareProvider.AUTHORITY + "/capture/" + name);
            Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, captureUri)
                .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            cam.setClipData(ClipData.newRawUri("", captureUri));
            startActivityForResult(cam, REQ_CAMERA);
            return true;
        } catch (Exception e) { captureUri = null; captureFile = null; return false; }
    }

    /* ---------- اثر انگشت ---------- */
    @SuppressWarnings("deprecation")
    boolean biometricAvailable() {
        try {
            if (Build.VERSION.SDK_INT >= 30) {
                BiometricManager bm = getSystemService(BiometricManager.class);
                return bm != null && bm.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_WEAK) == BiometricManager.BIOMETRIC_SUCCESS;
            }
            if (Build.VERSION.SDK_INT == 29) {
                BiometricManager bm = getSystemService(BiometricManager.class);
                return bm != null && bm.canAuthenticate() == BiometricManager.BIOMETRIC_SUCCESS;
            }
            if (Build.VERSION.SDK_INT == 28) {
                FingerprintManager fm = (FingerprintManager) getSystemService(Context.FINGERPRINT_SERVICE);
                return fm != null && fm.isHardwareDetected() && fm.hasEnrolledFingerprints();
            }
        } catch (Exception ignored) { }
        return false;
    }

    void startBiometric(String title) {
        if (Build.VERSION.SDK_INT < 28 || !biometricAvailable()) { result("bio", false, "اثر انگشت روی این گوشی در دسترس نیست"); return; }
        try {
            if (bioCancel != null) bioCancel.cancel();
            BiometricPrompt.Builder b = new BiometricPrompt.Builder(this)
                .setTitle(title == null || title.isEmpty() ? "سرایار" : title)
                .setNegativeButton("استفاده از رمز", getMainExecutor(), new DialogInterface.OnClickListener() {
                    @Override public void onClick(DialogInterface d, int w) { result("bio", false, ""); }
                });
            if (Build.VERSION.SDK_INT >= 29) b.setConfirmationRequired(false);
            if (Build.VERSION.SDK_INT >= 30) b.setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_WEAK);
            bioCancel = new CancellationSignal();
            b.build().authenticate(bioCancel, getMainExecutor(), new BiometricPrompt.AuthenticationCallback() {
                @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) { bioCancel = null; result("bio", true, ""); }
                @Override public void onAuthenticationError(int code, CharSequence msg) {
                    bioCancel = null;
                    boolean quiet = code == BiometricPrompt.BIOMETRIC_ERROR_USER_CANCELED || code == BiometricPrompt.BIOMETRIC_ERROR_CANCELED;
                    result("bio", false, quiet || msg == null ? "" : msg.toString());
                }
            });
        } catch (Exception e) { result("bio", false, "اثر انگشت در دسترس نیست"); }
    }

    /* ---------- اعلان‌ها ---------- */
    void notifyResult() {
        boolean ok = true;
        try {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) { Reminders.channel(this, nm); ok = nm.areNotificationsEnabled(); }
        } catch (Exception ignored) { }
        result("notify", ok, "");
    }

    @Override
    public void onRequestPermissionsResult(int req, String[] perms, int[] res) {
        super.onRequestPermissionsResult(req, perms, res);
        if (req == REQ_NOTIFY) notifyResult();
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
            Uri[] picked = null;
            if (res == RESULT_OK && data != null) {
                ClipData cd = data.getClipData();
                if (cd != null && cd.getItemCount() > 0) {
                    picked = new Uri[cd.getItemCount()];
                    for (int i = 0; i < cd.getItemCount(); i++) picked[i] = cd.getItemAt(i).getUri();
                } else if (data.getData() != null) picked = new Uri[]{data.getData()};
            }
            if (fileCb != null) fileCb.onReceiveValue(picked);
            fileCb = null;
        } else if (req == REQ_CAMERA) {
            boolean ok = res == RESULT_OK && captureFile != null && captureFile.exists() && captureFile.length() > 0;
            if (fileCb != null) fileCb.onReceiveValue(ok ? new Uri[]{captureUri} : null);
            fileCb = null;
            captureUri = null; captureFile = null;
        } else if (req == REQ_RESTORE) {
            if (res == RESULT_OK && data != null && data.getData() != null) readIncomingAsync(data.getData());
        } else if (req == REQ_SAVE_ZIP) {
            final File zip = pendingZip; pendingZip = null;
            if (res != RESULT_OK || data == null || data.getData() == null || zip == null) return;
            final Uri target = data.getData();
            new Thread(new Runnable() { public void run() {
                boolean ok = false;
                try {
                    OutputStream out = getContentResolver().openOutputStream(target, "wt");
                    InputStream in = new FileInputStream(zip);
                    if (out != null) { copy(in, out); out.close(); ok = true; }
                    in.close();
                } catch (Exception ignored) { }
                result("fullBackup", ok, ok ? "" : "ذخیره‌ی فایل ممکن نشد");
            }}).start();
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

    File attDir() { File d = new File(getFilesDir(), "att"); if (!d.exists()) d.mkdirs(); return d; }

    static String today() { return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date()); }

    /** اطلاعات (sarayar-data.json) + همه‌ی عکس‌ها (att/*.jpg) در یک فایل ZIP؛ تعداد عکس‌ها را برمی‌گرداند. */
    int writeZip(File zip) throws Exception {
        String json;
        synchronized (lock) { json = dataFile().exists() ? readFile(dataFile()) : ""; }
        if (json.length() < 2) throw new IllegalStateException("no data");
        ZipOutputStream zo = new ZipOutputStream(new BufferedOutputStream(new FileOutputStream(zip)));
        zo.setLevel(Deflater.BEST_SPEED);
        zo.putNextEntry(new ZipEntry("sarayar-data.json"));
        zo.write(json.getBytes("UTF-8"));
        zo.closeEntry();
        int n = 0;
        File[] atts = attDir().listFiles();
        if (atts != null) for (File f : atts) {
            if (!f.getName().endsWith(".jpg")) continue;
            zo.putNextEntry(new ZipEntry("att/" + f.getName()));
            InputStream in = new FileInputStream(f);
            copy(in, zo);
            in.close();
            zo.closeEntry();
            n++;
        }
        zo.close();
        return n;
    }

    /** باز کردن ZIP پشتیبان کامل: عکس‌ها در att/ نوشته می‌شوند و متن sarayar-data.json برگردانده می‌شود. */
    String unzip(InputStream raw) throws Exception {
        ZipInputStream zi = new ZipInputStream(raw);
        String json = null;
        ZipEntry e;
        int count = 0;
        long total = 0;
        while ((e = zi.getNextEntry()) != null && count < 20000) {
            count++;
            String name = e.getName();
            if (e.isDirectory()) continue;
            if (name.endsWith(".json") && !name.contains("/") && json == null) {
                byte[] b = readBytes(zi, MAX_IN);
                total += b.length;
                json = new String(b, "UTF-8");
            } else if (name.startsWith("att/") && name.substring(4).matches(ATT_ID + "\\.jpg")) {
                byte[] b = readBytes(zi, 20L * 1024 * 1024);
                total += b.length;
                if (total > 2000L * 1024 * 1024) break;
                File f = new File(attDir(), name.substring(4));
                if (!f.exists()) { FileOutputStream out = new FileOutputStream(f); out.write(b); out.close(); }
            }
            zi.closeEntry();
        }
        return json;
    }

    /** نسخه‌ی روزانه در Download/Sarayar؛ با حذف برنامه پاک نمی‌شود. فقط ۱۰ نسخه‌ی آخر نگه داشته می‌شود. */
    boolean saveToDownloads(String json) {
        try {
            ContentResolver cr = getContentResolver();
            Uri coll = MediaStore.Downloads.EXTERNAL_CONTENT_URI;
            String rel = Environment.DIRECTORY_DOWNLOADS + "/Sarayar/";
            String name = "sarayar-backup-" + today() + ".json";
            Uri target = null;
            Cursor q = cr.query(coll, new String[]{MediaStore.MediaColumns._ID},
                MediaStore.MediaColumns.DISPLAY_NAME + "=? AND " + MediaStore.MediaColumns.RELATIVE_PATH + "=?", new String[]{name, rel}, null);
            if (q != null) { if (q.moveToFirst()) target = ContentUris.withAppendedId(coll, q.getLong(0)); q.close(); }
            if (target == null) {
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                v.put(MediaStore.MediaColumns.MIME_TYPE, "application/json");
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, rel);
                v.put(MediaStore.MediaColumns.IS_PENDING, 1);
                target = cr.insert(coll, v);
                if (target == null) return false;
            }
            OutputStream out = cr.openOutputStream(target, "wt");
            if (out == null) return false;
            out.write(json.getBytes("UTF-8"));
            out.close();
            ContentValues done = new ContentValues();
            done.put(MediaStore.MediaColumns.IS_PENDING, 0);
            cr.update(target, done, null, null);
            Cursor all = cr.query(coll, new String[]{MediaStore.MediaColumns._ID},
                MediaStore.MediaColumns.RELATIVE_PATH + "=? AND " + MediaStore.MediaColumns.DISPLAY_NAME + " LIKE 'sarayar-backup-%'", new String[]{rel},
                MediaStore.MediaColumns.DISPLAY_NAME + " DESC");
            if (all != null) {
                int i = 0;
                while (all.moveToNext()) if (++i > KEEP_DOWNLOADS) cr.delete(ContentUris.withAppendedId(coll, all.getLong(0)), null, null);
                all.close();
            }
            return true;
        } catch (Exception e) { return false; }
    }

    File shareTarget(String name) {
        File dir = new File(getCacheDir(), "share");
        if (!dir.exists()) dir.mkdirs();
        File[] old = dir.listFiles();
        if (old != null) for (File f : old) if (System.currentTimeMillis() - f.lastModified() > 3600_000L) f.delete();
        String safe = (name == null ? "file" : name).replaceAll("[\\\\/:*?\"<>|]", "_");
        return new File(dir, safe);
    }

    void shareUri(final File f, final String mime, final String text) {
        runOnUiThread(new Runnable() { public void run() {
            Uri uri = Uri.parse("content://" + ShareProvider.AUTHORITY + "/" + Uri.encode(f.getName()));
            Intent i = new Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            if (text != null && !text.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, text);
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

    static byte[] readBytes(InputStream in, long max) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[65536]; int n; long total = 0;
        while ((n = in.read(buf)) > 0) {
            total += n;
            if (total > max) throw new IllegalStateException("too large");
            out.write(buf, 0, n);
        }
        return out.toByteArray();
    }

    static void copy(InputStream in, OutputStream out) throws Exception {
        byte[] buf = new byte[65536]; int n;
        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
    }

    static void writeFile(File f, String text) throws Exception {
        FileOutputStream out = new FileOutputStream(f);
        out.write(text.getBytes("UTF-8"));
        out.getFD().sync();
        out.close();
    }

    /* ---------- کمکی ---------- */
    void result(String kind, boolean ok, String msg) {
        js("window.__nativeResult && __nativeResult(" + JSONObject.quote(kind) + ", " + ok + ", " + JSONObject.quote(msg == null ? "" : msg) + ")");
    }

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
