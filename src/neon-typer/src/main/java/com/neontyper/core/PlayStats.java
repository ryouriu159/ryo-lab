package com.neontyper.core;

import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collections;
import java.util.EnumSet;
import java.util.List;
import java.util.Properties;
import java.util.Set;

/**
 * 成績の記録（プレイ履歴・キー別のミス率・実績）。
 * 保存先: セーブフォルダ/stats.properties
 *
 * 苦手キーは「そのキーを打つべきところで間違えた割合」で決める。
 * 少ない回数で決めつけないように、ミス率は (ミス+0.5) / (回数+5) でならしている。
 */
public class PlayStats {

    /** 履歴の1行 */
    public record Entry(long epochSeconds, GameMode mode, Rule rule, Difficulty difficulty,
                        int score, double wpm, double accuracy, String rank) {}

    public static final int HISTORY_MAX = 50;
    /** 苦手キーと判定するのに必要な最低回数 */
    public static final int MIN_SAMPLES = 15;

    private final Path file;
    private final Properties props;
    private final long[] ok = new long[GameResult.KEY_SLOTS];
    private final long[] miss = new long[GameResult.KEY_SLOTS];
    private final List<Entry> history = new ArrayList<>();
    private final Set<Achievement> unlocked = EnumSet.noneOf(Achievement.class);
    private int plays;
    private long totalKeys;
    private double bestWpm;

    public PlayStats() {
        this(SaveFile.dataDir().resolve("stats.properties"));
    }

    public PlayStats(Path file) {
        this.file = file;
        this.props = SaveFile.load(file);
        plays = SaveFile.getInt(props, "plays", 0);
        totalKeys = (long) SaveFile.getDouble(props, "totalKeys", 0);
        bestWpm = SaveFile.getDouble(props, "bestWpm", 0);
        for (int c = 0; c < GameResult.KEY_SLOTS; c++) {
            ok[c] = (long) SaveFile.getDouble(props, "ok." + c, 0);
            miss[c] = (long) SaveFile.getDouble(props, "miss." + c, 0);
        }
        for (Achievement a : Achievement.values()) {
            if (props.containsKey("ach." + a.name())) unlocked.add(a);
        }
        String h = props.getProperty("history", "");
        for (String line : h.split("\n")) {
            Entry e = parseEntry(line);
            if (e != null) history.add(e);
        }
    }

    /**
     * 1プレイ分を記録して保存する。
     * @param level 経験値を足した後のプレイヤーレベル（実績の判定用）
     * @return 今回新しく解放された実績
     */
    public List<Achievement> record(GameResult r, int level) {
        plays++;
        totalKeys += r.correctKeys();
        bestWpm = Math.max(bestWpm, r.wpm());
        if (r.keyOk() != null && r.keyMiss() != null) {
            for (int c = 0; c < GameResult.KEY_SLOTS && c < r.keyOk().length; c++) {
                ok[c] += r.keyOk()[c];
                miss[c] += r.keyMiss()[c];
            }
        }
        history.add(new Entry(System.currentTimeMillis() / 1000, r.mode(), r.rule(), r.difficulty(),
                r.score(), r.wpm(), r.accuracy(), r.rank()));
        while (history.size() > HISTORY_MAX) history.remove(0);

        List<Achievement> fresh = new ArrayList<>();
        Achievement.Context ctx = new Achievement.Context(r, plays, totalKeys, level);
        for (Achievement a : Achievement.values()) {
            if (!unlocked.contains(a) && a.test(ctx)) {
                unlocked.add(a);
                fresh.add(a);
            }
        }
        save();
        return fresh;
    }

    /** キーのミス率（ならし済み、0〜1） */
    public double missRate(char c) {
        if (c >= GameResult.KEY_SLOTS) return 0;
        long total = ok[c] + miss[c];
        return (miss[c] + 0.5) / (total + 5.0);
    }

    /** キーを打った（打つべきだった）回数 */
    public long samples(char c) {
        return c < GameResult.KEY_SLOTS ? ok[c] + miss[c] : 0;
    }

    /** 苦手キー（a〜z と -）をミス率の高い順に n 個。回数が少ないキーは入れない */
    public List<Character> weakKeys(int n) {
        List<Character> keys = new ArrayList<>();
        for (char c = 'a'; c <= 'z'; c++) if (samples(c) >= MIN_SAMPLES) keys.add(c);
        if (samples('-') >= MIN_SAMPLES) keys.add('-');
        keys.sort((a, b) -> Double.compare(missRate(b), missRate(a)));
        // 平均よりミス率が高いものだけを「苦手」とする
        double avg = keys.stream().mapToDouble(this::missRate).average().orElse(0);
        List<Character> weak = new ArrayList<>();
        for (char c : keys) {
            if (weak.size() >= n) break;
            if (missRate(c) > avg * 1.1) weak.add(c);
        }
        return weak;
    }

    /** 苦手キー練習で使う重み：苦手なキーほど大きい（1.0 が平均） */
    public double weakness(char c) {
        if (samples(c) < MIN_SAMPLES) return 1.0;
        double avg = 0;
        int n = 0;
        for (char k = 'a'; k <= 'z'; k++) {
            if (samples(k) >= MIN_SAMPLES) { avg += missRate(k); n++; }
        }
        if (n == 0 || avg == 0) return 1.0;
        avg /= n;
        return Math.max(0.3, Math.min(4.0, missRate(c) / avg));
    }

    public List<Entry> history() { return Collections.unmodifiableList(history); }
    public boolean isUnlocked(Achievement a) { return unlocked.contains(a); }
    public int unlockedCount() { return unlocked.size(); }
    public int getPlays() { return plays; }
    public long getTotalKeys() { return totalKeys; }
    public double getBestWpm() { return bestWpm; }

    private void save() {
        props.clear();
        props.setProperty("plays", String.valueOf(plays));
        props.setProperty("totalKeys", String.valueOf(totalKeys));
        props.setProperty("bestWpm", String.valueOf(bestWpm));
        for (int c = 0; c < GameResult.KEY_SLOTS; c++) {
            if (ok[c] > 0) props.setProperty("ok." + c, String.valueOf(ok[c]));
            if (miss[c] > 0) props.setProperty("miss." + c, String.valueOf(miss[c]));
        }
        for (Achievement a : unlocked) props.setProperty("ach." + a.name(), "1");
        StringBuilder sb = new StringBuilder();
        for (Entry e : history) {
            if (sb.length() > 0) sb.append('\n');
            sb.append(e.epochSeconds()).append('|').append(e.mode().name()).append('|').append(e.rule().name())
                    .append('|').append(e.difficulty().name()).append('|').append(e.score())
                    .append('|').append(e.wpm()).append('|').append(e.accuracy()).append('|').append(e.rank());
        }
        props.setProperty("history", sb.toString());
        SaveFile.store(file, props, "NEON//TYPER stats");
    }

    private static Entry parseEntry(String line) {
        if (line == null || line.isBlank()) return null;
        String[] f = line.trim().split("\\|");
        if (f.length < 8) return null;
        try {
            return new Entry(Long.parseLong(f[0]), GameMode.valueOf(f[1]), Rule.valueOf(f[2]),
                    Difficulty.valueOf(f[3]), Integer.parseInt(f[4]), Double.parseDouble(f[5]),
                    Double.parseDouble(f[6]), f[7]);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }
}
