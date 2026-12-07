/* ============================================================
   JONATHAN v3.4 — NATIVE ANDROID ALARM & FULL-SCREEN SLOT REMINDER INJECTOR
   Run automatically by GitHub Actions after `npx cap sync android`.
   Injects:
     1) JonathanAlarmService.java  (Looping Alarm / Ringtone Foreground Service + Full-Screen Intent)
     2) JonathanAlarmReceiver.java (Exact AlarmClock BroadcastReceiver)
     3) JonathanAlarmPlugin.java   (Capacitor 8 bridge for Alarms & Full-Screen Slot Reminders)
     4) MainActivity.java          (Lock-screen wake + plugin registration)
     5) AndroidManifest.xml        (Permissions, Queries, Receiver, Service)
   ============================================================ */
const fs = require('fs');
const path = require('path');

const PKG_DIR = path.join('android', 'app', 'src', 'main', 'java', 'com', 'srujan', 'jonathan');
const MANIFEST_PATH = path.join('android', 'app', 'src', 'main', 'AndroidManifest.xml');

fs.mkdirSync(PKG_DIR, { recursive: true });

const alarmServiceJava = `package com.srujan.jonathan;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.IBinder;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import androidx.core.app.NotificationCompat;

public class JonathanAlarmService extends Service {
    public static final String ALARM_CHANNEL_ID = "jonathan_alarm_channel_v1";
    public static final String SLOT_CHANNEL_ID = "jonathan_slot_reminder_channel_v1";
    public static final int NOTIF_ID = 9001;
    public static volatile boolean isRinging = false;

    private MediaPlayer mediaPlayer;
    private Vibrator vibrator;

    private String safeExtra(Intent intent, String key, String fallback) {
        if (intent == null) return fallback;
        String v = intent.getStringExtra(key);
        return v != null ? v : fallback;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : null;
        if ("STOP_ALARM".equals(action)) {
            stopAlarmNow();
            stopSelf();
            return START_NOT_STICKY;
        }

        String mode = safeExtra(intent, "alarm_mode", "alarm");
        String alarmId = safeExtra(intent, "alarm_id", "alarm");
        String label = safeExtra(intent, "alarm_label", "slot_reminder".equals(mode) ? "Routine Slot Reminder" : "Jonathan Alarm");
        String challenge = safeExtra(intent, "alarm_challenge", "math");
        String difficulty = safeExtra(intent, "alarm_difficulty", "medium");
        String ringtone = safeExtra(intent, "alarm_ringtone", "");
        String slotNotes = safeExtra(intent, "slot_notes", "");
        String slotTime = safeExtra(intent, "slot_time", "");
        String soundType = safeExtra(intent, "sound_type", "slot_reminder".equals(mode) ? "ringtone" : "alarm");

        boolean isSlotMode = "slot_reminder".equals(mode);

        JonathanAlarmPlugin.setPendingAlarm(mode, alarmId, label, challenge, difficulty, ringtone, slotNotes, slotTime, soundType);
        createChannels();

        Intent fullScreenIntent = new Intent(this, MainActivity.class);
        fullScreenIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        fullScreenIntent.putExtra("jonathan_alarm_trigger", true);
        fullScreenIntent.putExtra("alarm_mode", mode);
        fullScreenIntent.putExtra("alarm_id", alarmId);
        fullScreenIntent.putExtra("alarm_label", label);
        fullScreenIntent.putExtra("alarm_challenge", challenge);
        fullScreenIntent.putExtra("alarm_difficulty", difficulty);
        fullScreenIntent.putExtra("alarm_ringtone", ringtone);
        fullScreenIntent.putExtra("slot_notes", slotNotes);
        fullScreenIntent.putExtra("slot_time", slotTime);
        fullScreenIntent.putExtra("sound_type", soundType);

        PendingIntent fullScreenPi = PendingIntent.getActivity(
            this,
            isSlotMode ? 9003 : 9002,
            fullScreenIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        String notifTitle = isSlotMode ? ("📣 Slot Time: " + label) : ("⏰ " + label);
        String notifBody = isSlotMode
            ? ((slotTime.length() > 0 ? slotTime + " — " : "") + (slotNotes.length() > 0 ? slotNotes : "Tap to start your routine slot!"))
            : "Tap to open Jonathan wake-up challenge";

        String activeChannel = isSlotMode ? SLOT_CHANNEL_ID : ALARM_CHANNEL_ID;

        Notification notif = new NotificationCompat.Builder(this, activeChannel)
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle(notifTitle)
            .setContentText(notifBody)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(isSlotMode ? NotificationCompat.CATEGORY_REMINDER : NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .setOngoing(true)
            .setAutoCancel(false)
            .setContentIntent(fullScreenPi)
            .setFullScreenIntent(fullScreenPi, true)
            .build();

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        } else {
            startForeground(NOTIF_ID, notif);
        }

        if (!"silent".equals(soundType)) {
            startLoopingSound(soundType);
        }
        startVibration(isSlotMode);
        isRinging = true;

        try {
            startActivity(fullScreenIntent);
        } catch (Exception ignored) {}

        return START_STICKY;
    }

    private void createChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;

            if (nm.getNotificationChannel(ALARM_CHANNEL_ID) == null) {
                NotificationChannel ch = new NotificationChannel(
                    ALARM_CHANNEL_ID,
                    "Jonathan Wake-Up Alarms",
                    NotificationManager.IMPORTANCE_HIGH
                );
                ch.setDescription("Loud full-screen wake-up alarms for Jonathan");
                ch.setBypassDnd(true);
                ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                ch.setSound(null, null);
                ch.enableVibration(false);
                nm.createNotificationChannel(ch);
            }

            if (nm.getNotificationChannel(SLOT_CHANNEL_ID) == null) {
                NotificationChannel ch2 = new NotificationChannel(
                    SLOT_CHANNEL_ID,
                    "Jonathan Full-Screen Slot Reminders",
                    NotificationManager.IMPORTANCE_HIGH
                );
                ch2.setDescription("Full-screen ringing reminders for scheduled routine slots");
                ch2.setBypassDnd(true);
                ch2.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                ch2.setSound(null, null);
                ch2.enableVibration(false);
                nm.createNotificationChannel(ch2);
            }
        }
    }

    private void startLoopingSound(String soundType) {
        stopMediaPlayer();
        try {
            Uri soundUri;
            if ("ringtone".equals(soundType)) {
                soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
                if (soundUri == null) soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
            } else if ("notification".equals(soundType)) {
                soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
                if (soundUri == null) soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
            } else {
                soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
                if (soundUri == null) soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
            }
            if (soundUri == null) soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);

            mediaPlayer = new MediaPlayer();
            mediaPlayer.setDataSource(this, soundUri);
            int usage = "notification".equals(soundType)
                ? AudioAttributes.USAGE_NOTIFICATION_RINGTONE
                : AudioAttributes.USAGE_ALARM;
            AudioAttributes attrs = new AudioAttributes.Builder()
                .setUsage(usage)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();
            mediaPlayer.setAudioAttributes(attrs);
            mediaPlayer.setLooping(true);
            mediaPlayer.prepare();
            mediaPlayer.start();
        } catch (Exception ignored) {}
    }

    private void startVibration(boolean gentle) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                VibratorManager vm = (VibratorManager) getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                if (vm != null) vibrator = vm.getDefaultVibrator();
            } else {
                vibrator = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            }
            if (vibrator != null && vibrator.hasVibrator()) {
                long[] pattern = gentle ? new long[]{0, 450, 750} : new long[]{0, 800, 500};
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    vibrator.vibrate(VibrationEffect.createWaveform(pattern, 0));
                } else {
                    vibrator.vibrate(pattern, 0);
                }
            }
        } catch (Exception ignored) {}
    }

    private void stopMediaPlayer() {
        try {
            if (mediaPlayer != null) {
                if (mediaPlayer.isPlaying()) mediaPlayer.stop();
                mediaPlayer.release();
                mediaPlayer = null;
            }
        } catch (Exception ignored) {}
    }

    private void stopAlarmNow() {
        isRinging = false;
        stopMediaPlayer();
        try {
            if (vibrator != null) vibrator.cancel();
        } catch (Exception ignored) {}
        try {
            stopForeground(true);
        } catch (Exception ignored) {}
    }

    @Override
    public void onDestroy() {
        stopAlarmNow();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
`;

const alarmReceiverJava = `package com.srujan.jonathan;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.PowerManager;

public class JonathanAlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        PowerManager.WakeLock wl = null;
        try {
            if (pm != null) {
                wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Jonathan:AlarmWakeLock");
                wl.acquire(15000L);
            }
        } catch (Exception ignored) {}

        Intent svc = new Intent(context, JonathanAlarmService.class);
        if (intent != null) {
            svc.putExtra("alarm_mode", intent.getStringExtra("alarm_mode"));
            svc.putExtra("alarm_id", intent.getStringExtra("alarm_id"));
            svc.putExtra("alarm_label", intent.getStringExtra("alarm_label"));
            svc.putExtra("alarm_challenge", intent.getStringExtra("alarm_challenge"));
            svc.putExtra("alarm_difficulty", intent.getStringExtra("alarm_difficulty"));
            svc.putExtra("alarm_ringtone", intent.getStringExtra("alarm_ringtone"));
            svc.putExtra("slot_notes", intent.getStringExtra("slot_notes"));
            svc.putExtra("slot_time", intent.getStringExtra("slot_time"));
            svc.putExtra("sound_type", intent.getStringExtra("sound_type"));
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.startForegroundService(svc);
        } else {
            context.startService(svc);
        }

        try {
            if (wl != null && wl.isHeld()) wl.release();
        } catch (Exception ignored) {}
    }
}
`;

const alarmPluginJava = `package com.srujan.jonathan;

import android.app.AlarmManager;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "JonathanAlarm")
public class JonathanAlarmPlugin extends Plugin {
    private static JonathanAlarmPlugin activeInstance;
    private static JSObject pendingAlarm = null;

    @Override
    public void load() {
        activeInstance = this;
    }

    public static void setPendingAlarm(
        String mode,
        String id,
        String label,
        String challenge,
        String difficulty,
        String ringtone,
        String slotNotes,
        String slotTime,
        String soundType
    ) {
        JSObject obj = new JSObject();
        obj.put("mode", mode != null ? mode : "alarm");
        obj.put("id", id != null ? id : "alarm");
        obj.put("label", label != null ? label : "Jonathan Alarm");
        obj.put("challenge", challenge != null ? challenge : "math");
        obj.put("difficulty", difficulty != null ? difficulty : "medium");
        obj.put("ringtoneMediaId", ringtone != null ? ringtone : "");
        obj.put("slotNotes", slotNotes != null ? slotNotes : "");
        obj.put("slotTime", slotTime != null ? slotTime : "");
        obj.put("soundType", soundType != null ? soundType : "alarm");
        obj.put("ringing", true);
        pendingAlarm = obj;
        if (activeInstance != null) {
            activeInstance.notifyListeners("alarmTriggered", obj, true);
        }
    }

    public static void handleAlarmIntent(Intent intent) {
        if (intent == null || !intent.getBooleanExtra("jonathan_alarm_trigger", false)) return;
        setPendingAlarm(
            intent.getStringExtra("alarm_mode"),
            intent.getStringExtra("alarm_id"),
            intent.getStringExtra("alarm_label"),
            intent.getStringExtra("alarm_challenge"),
            intent.getStringExtra("alarm_difficulty"),
            intent.getStringExtra("alarm_ringtone"),
            intent.getStringExtra("slot_notes"),
            intent.getStringExtra("slot_time"),
            intent.getStringExtra("sound_type")
        );
    }

    @PluginMethod
    public void scheduleAlarm(PluginCall call) {
        Context ctx = getContext();
        int reqCode = call.getInt("requestCode", 2001);
        long triggerAtMs = call.getLong("triggerAtMs", System.currentTimeMillis() + 60000L);
        String mode = call.getString("mode", "alarm");
        String alarmId = call.getString("id", "alarm");
        String label = call.getString("label", "Morning Wake Up");
        String challenge = call.getString("challenge", "math");
        String difficulty = call.getString("difficulty", "medium");
        String ringtone = call.getString("ringtoneMediaId", "");
        String slotNotes = call.getString("slotNotes", "");
        String slotTime = call.getString("slotTime", "");
        String soundType = call.getString("soundType", "slot_reminder".equals(mode) ? "ringtone" : "alarm");

        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) {
            call.reject("AlarmManager unavailable");
            return;
        }

        Intent intent = new Intent(ctx, JonathanAlarmReceiver.class);
        intent.putExtra("alarm_mode", mode);
        intent.putExtra("alarm_id", alarmId);
        intent.putExtra("alarm_label", label);
        intent.putExtra("alarm_challenge", challenge);
        intent.putExtra("alarm_difficulty", difficulty);
        intent.putExtra("alarm_ringtone", ringtone);
        intent.putExtra("slot_notes", slotNotes);
        intent.putExtra("slot_time", slotTime);
        intent.putExtra("sound_type", soundType);

        PendingIntent opPi = PendingIntent.getBroadcast(
            ctx,
            reqCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Intent showIntent = new Intent(ctx, MainActivity.class);
        PendingIntent showPi = PendingIntent.getActivity(
            ctx,
            reqCode + 5000,
            showIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        try {
            AlarmManager.AlarmClockInfo info = new AlarmManager.AlarmClockInfo(triggerAtMs, showPi);
            am.setAlarmClock(info, opPi);
            JSObject ret = new JSObject();
            ret.put("scheduled", true);
            ret.put("requestCode", reqCode);
            ret.put("mode", mode);
            call.resolve(ret);
        } catch (SecurityException se) {
            call.reject("Exact alarm permission required: " + se.getMessage());
        } catch (Exception e) {
            call.reject("Failed to schedule alarm: " + e.getMessage());
        }
    }

    @PluginMethod
    public void cancelAlarm(PluginCall call) {
        Context ctx = getContext();
        int reqCode = call.getInt("requestCode", 2001);
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am != null) {
            Intent intent = new Intent(ctx, JonathanAlarmReceiver.class);
            PendingIntent opPi = PendingIntent.getBroadcast(
                ctx,
                reqCode,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            am.cancel(opPi);
        }
        JSObject ret = new JSObject();
        ret.put("cancelled", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void stopRinging(PluginCall call) {
        Context ctx = getContext();
        pendingAlarm = null;
        Intent stopIntent = new Intent(ctx, JonathanAlarmService.class);
        stopIntent.setAction("STOP_ALARM");
        try {
            ctx.startService(stopIntent);
        } catch (Exception ignored) {}
        try {
            ctx.stopService(new Intent(ctx, JonathanAlarmService.class));
        } catch (Exception ignored) {}
        JSObject ret = new JSObject();
        ret.put("stopped", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void getPendingAlarm(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("ringing", JonathanAlarmService.isRinging);
        if (pendingAlarm != null) {
            ret.put("alarm", pendingAlarm);
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void checkFullScreenPermission(PluginCall call) {
        boolean granted = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
            granted = nm != null && nm.canUseFullScreenIntent();
        }
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        call.resolve(ret);
    }

    @PluginMethod
    public void openFullScreenPermissionSettings(PluginCall call) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                Intent i = new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT);
                i.setData(Uri.parse("package:" + getContext().getPackageName()));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i);
            } else {
                Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                i.putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName());
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i);
            }
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }
}
`;

const mainActivityJava = `package com.srujan.jonathan;

import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(JonathanAlarmPlugin.class);
        super.onCreate(savedInstanceState);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            getWindow().addFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED |
                WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
            );
        }

        JonathanAlarmPlugin.handleAlarmIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        JonathanAlarmPlugin.handleAlarmIntent(intent);
    }
}
`;

fs.writeFileSync(path.join(PKG_DIR, 'JonathanAlarmService.java'), alarmServiceJava, 'utf8');
fs.writeFileSync(path.join(PKG_DIR, 'JonathanAlarmReceiver.java'), alarmReceiverJava, 'utf8');
fs.writeFileSync(path.join(PKG_DIR, 'JonathanAlarmPlugin.java'), alarmPluginJava, 'utf8');
fs.writeFileSync(path.join(PKG_DIR, 'MainActivity.java'), mainActivityJava, 'utf8');

let xml = fs.readFileSync(MANIFEST_PATH, 'utf8');

const perms = [
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.SCHEDULE_EXACT_ALARM',
  'android.permission.USE_EXACT_ALARM',
  'android.permission.USE_FULL_SCREEN_INTENT',
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK',
  'android.permission.VIBRATE',
  'android.permission.RECORD_AUDIO',
  'android.permission.WAKE_LOCK'
];

for (const perm of perms) {
  if (!xml.includes(perm)) {
    xml = xml.replace('<application', `    <uses-permission android:name="${perm}" />\n    <application`);
  }
}

const componentsBlock = `
        <receiver
            android:name=".JonathanAlarmReceiver"
            android:exported="false" />

        <service
            android:name=".JonathanAlarmService"
            android:exported="false"
            android:foregroundServiceType="mediaPlayback" />
`;

if (!xml.includes('JonathanAlarmReceiver')) {
  xml = xml.replace('</application>', `${componentsBlock}    </application>`);
}

const queriesBlock = `    <queries>
        <intent><action android:name="android.intent.action.TTS_SERVICE" /></intent>
        <intent><action android:name="android.speech.RecognitionService" /></intent>
    </queries>\n`;

if (!xml.includes('android.intent.action.TTS_SERVICE')) {
  xml = xml.replace('</manifest>', `${queriesBlock}</manifest>`);
}

fs.writeFileSync(MANIFEST_PATH, xml, 'utf8');
console.log('Successfully injected Jonathan v3.4 Native Alarm & Full-Screen Slot Reminder Engine.');
