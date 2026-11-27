package app.sonaq.vocalcoach;

import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.RandomAccessFile;

/** Exposes an audio file shared to the app (ACTION_SEND / ACTION_VIEW) to the WebView in chunks. */
@CapacitorPlugin(name = "ShareTarget")
public class ShareTargetPlugin extends Plugin {
    private static final long MAX_BYTES = 60L * 1024 * 1024;
    private Uri pendingUri = null;
    private String pendingMime = null;
    private File copy = null;

    @Override
    public void load() {
        capture(getActivity().getIntent());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (capture(intent)) notifyListeners("shared", new JSObject());
    }

    @SuppressWarnings("deprecation")
    private boolean capture(Intent intent) {
        if (intent == null) return false;
        String action = intent.getAction();
        Uri uri = null;
        if (Intent.ACTION_SEND.equals(action)) {
            uri = intent.getParcelableExtra(Intent.EXTRA_STREAM);
        } else if (Intent.ACTION_SEND_MULTIPLE.equals(action)) {
            java.util.ArrayList<Uri> list = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            if (list != null && !list.isEmpty()) uri = list.get(0);
        } else if (Intent.ACTION_VIEW.equals(action)) {
            uri = intent.getData();
        }
        if (uri == null) return false;
        pendingUri = uri;
        pendingMime = intent.getType();
        // Mark consumed so a WebView reload or activity recreation does not re-import it.
        getActivity().setIntent(new Intent());
        return true;
    }

    private String displayName(Uri uri) {
        try (Cursor c = getContext().getContentResolver().query(uri, null, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                int i = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (i >= 0) return c.getString(i);
            }
        } catch (Exception ignored) { }
        String last = uri.getLastPathSegment();
        return last != null ? last : "shared-audio";
    }

    @PluginMethod
    public void getPending(PluginCall call) {
        JSObject out = new JSObject();
        if (pendingUri == null) {
            out.put("pending", false);
            call.resolve(out);
            return;
        }
        Uri uri = pendingUri;
        pendingUri = null;
        try {
            if (copy != null) copy.delete();
            copy = new File(getContext().getCacheDir(), "shared-import.bin");
            long total = 0;
            try (InputStream in = getContext().getContentResolver().openInputStream(uri);
                 FileOutputStream os = new FileOutputStream(copy)) {
                if (in == null) throw new Exception("unreadable");
                byte[] buf = new byte[64 * 1024];
                int n;
                while ((n = in.read(buf)) > 0) {
                    total += n;
                    if (total > MAX_BYTES) throw new Exception("too large");
                    os.write(buf, 0, n);
                }
            }
            String mime = pendingMime;
            if (mime == null || mime.equals("*/*")) mime = getContext().getContentResolver().getType(uri);
            out.put("pending", true);
            out.put("name", displayName(uri));
            out.put("mime", mime != null ? mime : "audio/mpeg");
            out.put("size", total);
            call.resolve(out);
        } catch (Exception e) {
            if (copy != null) copy.delete();
            out.put("pending", false);
            out.put("error", String.valueOf(e.getMessage()));
            call.resolve(out);
        }
    }

    @PluginMethod
    public void readChunk(PluginCall call) {
        Long offset = call.getLong("offset", 0L);
        Integer length = call.getInt("length", 0);
        if (copy == null || !copy.exists() || offset == null || length == null || length <= 0) {
            call.reject("no shared file");
            return;
        }
        try (RandomAccessFile raf = new RandomAccessFile(copy, "r")) {
            raf.seek(offset);
            byte[] buf = new byte[length];
            int n = raf.read(buf);
            if (n < 0) n = 0;
            JSObject out = new JSObject();
            out.put("data", Base64.encodeToString(buf, 0, n, Base64.NO_WRAP));
            call.resolve(out);
        } catch (Exception e) {
            call.reject("read failed");
        }
    }

    @PluginMethod
    public void clear(PluginCall call) {
        if (copy != null) copy.delete();
        copy = null;
        call.resolve();
    }
}
