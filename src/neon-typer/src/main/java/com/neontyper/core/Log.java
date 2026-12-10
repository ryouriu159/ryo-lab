package com.neontyper.core;

import java.io.IOException;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/**
 * かんたんなログ。セーブデータと同じフォルダの neontyper.log に追記する。
 * 512KB を超えたら neontyper.log.old に回して新しく始める。
 * 不具合の報告をもらうときは、このファイルを送ってもらえばよい。
 */
public final class Log {

    private static final long MAX_BYTES = 512 * 1024;
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

    private Log() {}

    public static Path file() {
        return SaveFile.dataDir().resolve("neontyper.log");
    }

    public static void info(String msg) { write("INFO ", msg, null); }

    public static void warn(String msg) { write("WARN ", msg, null); }

    public static void error(String msg, Throwable t) { write("ERROR", msg, t); }

    private static synchronized void write(String level, String msg, Throwable t) {
        StringBuilder sb = new StringBuilder();
        sb.append(LocalDateTime.now().format(TIME)).append(' ').append(level).append(' ').append(msg).append('\n');
        if (t != null) {
            StringWriter sw = new StringWriter();
            t.printStackTrace(new PrintWriter(sw));
            sb.append(sw);
        }
        System.err.print(sb);
        try {
            Path f = file();
            Files.createDirectories(f.getParent());
            if (Files.exists(f) && Files.size(f) > MAX_BYTES) {
                Files.move(f, f.resolveSibling("neontyper.log.old"), StandardCopyOption.REPLACE_EXISTING);
            }
            Files.writeString(f, sb, StandardCharsets.UTF_8, StandardOpenOption.CREATE, StandardOpenOption.APPEND);
        } catch (IOException ignored) {
            // ログが書けなくてもゲームは続ける
        }
    }
}
