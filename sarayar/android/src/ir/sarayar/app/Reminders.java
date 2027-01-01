package ir.sarayar.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * یادآورهای اعلانی سرایار.
 * صفحه فهرست یادآورهای آینده را می‌فرستد ({id, at, title, body})؛ این کلاس آن‌ها را با AlarmManager زمان‌بندی می‌کند،
 * هنگام رسیدن زمان اعلان نشان می‌دهد و پس از روشن شدن دوباره‌ی گوشی یا به‌روزرسانی برنامه، دوباره زمان‌بندی می‌کند.
 */
public class Reminders extends BroadcastReceiver {
    static final String ACTION = "ir.sarayar.app.REMIND";
    static final String CHANNEL = "reminders";
    static final String PREF = "reminders";
    static final int MAX = 64;

    @Override
    public void onReceive(Context c, Intent it) {
        String a = it == null ? null : it.getAction();
        if (ACTION.equals(a)) {
            show(c, it.getIntExtra("id", 0), it.getStringExtra("title"), it.getStringExtra("body"));
        } else if (Intent.ACTION_BOOT_COMPLETED.equals(a) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) {
            SharedPreferences p = c.getSharedPreferences(PREF, Context.MODE_PRIVATE);
            schedule(c, p.getString("json", "[]"));
        }
    }

    /** جایگزینی همه‌ی یادآورهای قبلی با فهرست تازه. */
    static synchronized void schedule(Context c, String json) {
        SharedPreferences p = c.getSharedPreferences(PREF, Context.MODE_PRIVATE);
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        for (String s : p.getString("ids", "").split(",")) {
            if (s.isEmpty()) continue;
            try {
                PendingIntent old = PendingIntent.getBroadcast(c, Integer.parseInt(s), base(c), PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
                if (old != null) { am.cancel(old); old.cancel(); }
            } catch (Exception ignored) { }
        }
        StringBuilder ids = new StringBuilder();
        JSONArray keep = new JSONArray();
        try {
            JSONArray a = new JSONArray(json == null || json.trim().isEmpty() ? "[]" : json);
            long now = System.currentTimeMillis();
            for (int i = 0; i < a.length() && keep.length() < MAX; i++) {
                JSONObject o = a.getJSONObject(i);
                long at = o.optLong("at", 0);
                if (at < now - 60000L) continue;
                int id = o.optInt("id", i + 1);
                Intent in = base(c).putExtra("id", id).putExtra("title", o.optString("title", "سرایار")).putExtra("body", o.optString("body", ""));
                PendingIntent pi = PendingIntent.getBroadcast(c, id, in, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                // بدون نیاز به مجوز «هشدار دقیق»؛ در حالت کم‌مصرف هم اجرا می‌شود (با چند دقیقه تأخیر احتمالی)
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, Math.max(at, now + 5000L), pi);
                ids.append(id).append(',');
                keep.put(o);
            }
        } catch (Exception ignored) { }
        p.edit().putString("ids", ids.toString()).putString("json", keep.toString()).apply();
    }

    static Intent base(Context c) { return new Intent(c, Reminders.class).setAction(ACTION); }

    static void channel(Context c, NotificationManager nm) {
        if (Build.VERSION.SDK_INT < 26 || nm == null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "یادآورها", NotificationManager.IMPORTANCE_DEFAULT);
        ch.setDescription("سررسید کارها، قبوض، اقساط، مهلت پرداخت و صدور شارژ");
        nm.createNotificationChannel(ch);
    }

    @SuppressWarnings("deprecation")
    static void show(Context c, int id, String title, String body) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        channel(c, nm);
        Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent cp = PendingIntent.getActivity(c, id, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CHANNEL) : new Notification.Builder(c);
        String t = title == null || title.isEmpty() ? "سرایار" : title, s = body == null ? "" : body;
        b.setSmallIcon(R.drawable.ic_stat_notify)
            .setContentTitle(t)
            .setContentText(s)
            .setStyle(new Notification.BigTextStyle().bigText(s))
            .setColor(0xFF0E7C66)
            .setAutoCancel(true)
            .setShowWhen(true)
            .setContentIntent(cp);
        if (Build.VERSION.SDK_INT < 26) b.setPriority(Notification.PRIORITY_DEFAULT).setDefaults(Notification.DEFAULT_SOUND | Notification.DEFAULT_LIGHTS);
        try { nm.notify(id, b.build()); } catch (Exception ignored) { }
    }
}
