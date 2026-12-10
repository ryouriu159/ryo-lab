package com.neontyper.core;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Locale;
import java.util.Properties;

/**
 * セーブデータの読み書き。
 *
 * 書き込み中にアプリが落ちてもデータが壊れないように、
 *   1. 同じフォルダの一時ファイルに書く
 *   2. 今のファイルを .bak にコピー
 *   3. 一時ファイルを本物の名前に置き換える（できる環境では「原子的」に一瞬で）
 * の順で保存する。読み込みに失敗したら .bak から復元する。
 */
public final class SaveFile {

    private SaveFile() {}

    /**
     * セーブデータの置き場所。
     *   システムプロパティ neontyper.dataDir があればそこ（テスト用）
     *   Windows    … %APPDATA%\NEON-TYPER
     *   それ以外   … ユーザーフォルダ/.neontyper
     */
    public static Path dataDir() {
        String override = System.getProperty("neontyper.dataDir");
        if (override != null && !override.isBlank()) return Path.of(override);
        String os = System.getProperty("os.name", "").toLowerCase(Locale.ROOT);
        String appData = System.getenv("APPDATA");
        if (os.contains("win") && appData != null && !appData.isBlank()) {
            return Path.of(appData, "NEON-TYPER");
        }
        return Path.of(System.getProperty("user.home"), ".neontyper");
    }

    /** ファイルを読む。壊れていたらバックアップから読む。どちらもなければ空 */
    public static Properties load(Path file) {
        Properties p = new Properties();
        if (file == null) return p;
        if (tryLoad(file, p)) return p;
        Path bak = backupOf(file);
        p.clear();
        if (Files.exists(bak) && tryLoad(bak, p)) {
            Log.warn("セーブデータが読めなかったのでバックアップから復元: " + file);
            return p;
        }
        p.clear();
        return p;
    }

    private static boolean tryLoad(Path f, Properties p) {
        if (!Files.exists(f)) return false;
        try (InputStream in = Files.newInputStream(f)) {
            p.load(in);
            return true;
        } catch (IOException | IllegalArgumentException e) {
            Log.warn("読み込み失敗: " + f + " (" + e.getMessage() + ")");
            return false;
        }
    }

    /** 安全に保存する（失敗してもゲームは止めない） */
    public static void store(Path file, Properties p, String comment) {
        if (file == null) return;
        try {
            Files.createDirectories(file.toAbsolutePath().getParent());
            Path tmp = file.resolveSibling(file.getFileName() + ".tmp");
            try (OutputStream out = Files.newOutputStream(tmp)) {
                p.store(out, comment);
            }
            if (Files.exists(file)) {
                Files.copy(file, backupOf(file), StandardCopyOption.REPLACE_EXISTING);
            }
            try {
                Files.move(tmp, file, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
            } catch (AtomicMoveNotSupportedException e) {
                Files.move(tmp, file, StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException e) {
            Log.error("保存失敗: " + file, e);
        }
    }

    static Path backupOf(Path file) {
        return file.resolveSibling(file.getFileName() + ".bak");
    }

    /** 数値を読む（壊れていたら既定値） */
    public static int getInt(Properties p, String key, int def) {
        try {
            return Integer.parseInt(p.getProperty(key, String.valueOf(def)).trim());
        } catch (NumberFormatException e) {
            return def;
        }
    }

    public static double getDouble(Properties p, String key, double def) {
        try {
            return Double.parseDouble(p.getProperty(key, String.valueOf(def)).trim());
        } catch (NumberFormatException e) {
            return def;
        }
    }
}
