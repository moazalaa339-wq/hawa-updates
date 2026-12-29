package __PKG__;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.io.Reader;
import java.io.Writer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/* تخزين القيم الكبيرة (بيانات اللعبة / المشروع) في ملفات داخل التطبيق بدل localStorage المحدود بحوالي 5 ميجا.
   بيستخدمه hawa-bigstore.js عبر window.HawaNative — متزامن وعلى دفعات. ns: "l" = دائم ، "s" = جلسة. */
class HawaKv {
    private final File dir;
    private Writer out;
    private File tmp, target;
    private String reading;

    HawaKv(File base) {
        dir = new File(base, "hawa_kv");
        dir.mkdirs();
    }

    private File file(String ns, String key) throws Exception {
        byte[] h = MessageDigest.getInstance("SHA-1").digest(key.getBytes(StandardCharsets.UTF_8));
        StringBuilder sb = new StringBuilder("s".equals(ns) ? "s_" : "l_");
        for (byte b : h) sb.append(String.format("%02x", b & 0xff));
        return new File(dir, sb.toString());
    }

    synchronized boolean begin(String ns, String key) {
        abort();
        try {
            dir.mkdirs();
            target = file(ns, key);
            tmp = new File(target.getPath() + ".tmp");
            out = new OutputStreamWriter(new FileOutputStream(tmp), StandardCharsets.UTF_8);
            return true;
        } catch (Exception e) { abort(); return false; }
    }

    synchronized boolean append(String chunk) {
        try { out.write(chunk); return true; }
        catch (Exception e) { abort(); return false; }
    }

    synchronized boolean commit() {
        try {
            out.close();
            out = null;
            if (!tmp.renameTo(target)) { abort(); return false; }
            return true;
        } catch (Exception e) { abort(); return false; }
    }

    synchronized void abort() {
        try { if (out != null) out.close(); } catch (Exception ignored) {}
        out = null;
        if (tmp != null) tmp.delete();
    }

    /** بيرجع طول القيمة (بالحروف) أو -1 لو مش موجودة */
    synchronized int open(String ns, String key) {
        reading = null;
        try {
            File f = file(ns, key);
            if (!f.isFile()) return -1;
            StringBuilder sb = new StringBuilder((int) Math.min(f.length(), Integer.MAX_VALUE - 16));
            try (Reader r = new InputStreamReader(new FileInputStream(f), StandardCharsets.UTF_8)) {
                char[] buf = new char[65536];
                int n;
                while ((n = r.read(buf)) >= 0) sb.append(buf, 0, n);
            }
            reading = sb.toString();
            return reading.length();
        } catch (Exception | OutOfMemoryError e) { return -1; }
    }

    synchronized String chunk(int off, int len) {
        if (reading == null || off >= reading.length()) return "";
        int end = Math.min(reading.length(), off + len);
        /* ما نقسمش الإيموجي (زوج surrogate) بين دفعتين */
        if (end < reading.length() && Character.isHighSurrogate(reading.charAt(end - 1))) end--;
        return reading.substring(off, end);
    }

    synchronized void close() { reading = null; }

    synchronized void remove(String ns, String key) {
        try { file(ns, key).delete(); } catch (Exception ignored) {}
    }

    synchronized void clear(String ns) {
        File[] all = dir.listFiles();
        if (all == null) return;
        for (File f : all) if (f.getName().startsWith(ns + "_")) f.delete();
    }
}
