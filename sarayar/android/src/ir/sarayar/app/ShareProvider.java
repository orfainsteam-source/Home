package ir.sarayar.app;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;

import java.io.File;
import java.io.FileNotFoundException;
import java.util.List;

/**
 * دسترسی موقت برنامه‌های دیگر به پرونده‌های سرایار:
 *  - content://ir.sarayar.app.share/<نام>         فقط خواندنی، از پوشه‌ی cache/share (رسید، پشتیبان، اکسل)
 *  - content://ir.sarayar.app.share/capture/<نام> برای نوشتن عکس توسط برنامه‌ی دوربین (cache/capture)
 */
public class ShareProvider extends ContentProvider {
    static final String AUTHORITY = "ir.sarayar.app.share";

    @Override public boolean onCreate() { return true; }

    private static boolean safe(String name) {
        return name != null && !name.isEmpty() && !name.contains("/") && !name.contains("\\") && !name.contains("..");
    }

    private boolean isCapture(Uri uri) {
        List<String> seg = uri.getPathSegments();
        return seg.size() == 2 && "capture".equals(seg.get(0));
    }

    private File file(Uri uri) throws FileNotFoundException {
        List<String> seg = uri.getPathSegments();
        if (isCapture(uri) && safe(seg.get(1))) return new File(new File(getContext().getCacheDir(), "capture"), seg.get(1));
        if (seg.size() == 1 && safe(seg.get(0))) return new File(new File(getContext().getCacheDir(), "share"), seg.get(0));
        throw new FileNotFoundException(String.valueOf(uri));
    }

    @Override public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        File f = file(uri);
        boolean write = mode != null && mode.contains("w");
        if (write) {
            if (!isCapture(uri)) throw new FileNotFoundException("read-only");
            File dir = f.getParentFile();
            if (dir != null && !dir.exists()) dir.mkdirs();
            return ParcelFileDescriptor.open(f, ParcelFileDescriptor.parseMode(mode) | ParcelFileDescriptor.MODE_CREATE);
        }
        if (!f.exists()) throw new FileNotFoundException(f.getName());
        return ParcelFileDescriptor.open(f, ParcelFileDescriptor.MODE_READ_ONLY);
    }

    @Override public Cursor query(Uri uri, String[] projection, String selection, String[] args, String sort) {
        try {
            File f = file(uri);
            MatrixCursor c = new MatrixCursor(new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE});
            c.addRow(new Object[]{f.getName(), f.exists() ? f.length() : 0});
            return c;
        } catch (FileNotFoundException e) { return null; }
    }

    @Override public String getType(Uri uri) {
        String n = String.valueOf(uri.getLastPathSegment()).toLowerCase();
        if (n.endsWith(".png")) return "image/png";
        if (n.endsWith(".jpg") || n.endsWith(".jpeg")) return "image/jpeg";
        if (n.endsWith(".csv")) return "text/csv";
        if (n.endsWith(".json")) return "application/json";
        if (n.endsWith(".zip")) return "application/zip";
        if (n.endsWith(".pdf")) return "application/pdf";
        return "application/octet-stream";
    }

    @Override public Uri insert(Uri uri, ContentValues values) { return null; }
    @Override public int delete(Uri uri, String s, String[] a) { return 0; }
    @Override public int update(Uri uri, ContentValues v, String s, String[] a) { return 0; }
}
