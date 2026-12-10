package com.neontyper.core;

import java.nio.file.Path;
import java.util.Properties;

/**
 * ハイスコアをローカルファイルに保存・読み込みするクラス。
 * 保存先: セーブフォルダ/highscore.properties
 * モード×難易度×ルールごとに最高スコアと、そのときのペース（経過秒ごとのスコア）を記録する。
 */
public class HighScoreStore {

    private final Path file;
    private final Properties props;

    public HighScoreStore() {
        this(SaveFile.dataDir().resolve("highscore.properties"));
    }

    public HighScoreStore(Path file) {
        this.file = file;
        this.props = SaveFile.load(file);
    }

    /** 60秒ルールの最高スコア（なければ 0） */
    public int getBest(GameMode mode, Difficulty difficulty) {
        return getBest(mode, difficulty, Rule.SPRINT);
    }

    public int getBest(GameMode mode, Difficulty difficulty, Rule rule) {
        return SaveFile.getInt(props, key(mode, difficulty, rule), 0);
    }

    /**
     * 結果を登録する。
     * @return ハイスコアを更新したら true
     */
    public boolean submit(GameResult result) {
        int best = getBest(result.mode(), result.difficulty(), result.rule());
        if (result.score() <= best || result.score() <= 0) return false;
        String k = key(result.mode(), result.difficulty(), result.rule());
        props.setProperty(k, String.valueOf(result.score()));
        if (result.trace() != null && result.trace().length > 0) {
            StringBuilder sb = new StringBuilder();
            for (int v : result.trace()) {
                if (sb.length() > 0) sb.append(',');
                sb.append(v);
            }
            props.setProperty(k + ".trace", sb.toString());
        }
        SaveFile.store(file, props, "NEON//TYPER high scores");
        return true;
    }

    /**
     * 自己ベストを出したときの「経過秒ごとのスコア」。ゴースト（ペース比較）に使う。
     * @return 記録がなければ長さ0の配列
     */
    public int[] getTrace(GameMode mode, Difficulty difficulty) {
        return getTrace(mode, difficulty, Rule.SPRINT);
    }

    public int[] getTrace(GameMode mode, Difficulty difficulty, Rule rule) {
        String s = props.getProperty(key(mode, difficulty, rule) + ".trace", "");
        if (s.isBlank()) return new int[0];
        String[] parts = s.split(",");
        int[] r = new int[parts.length];
        try {
            for (int i = 0; i < parts.length; i++) r[i] = Integer.parseInt(parts[i].trim());
        } catch (NumberFormatException e) {
            return new int[0];
        }
        return r;
    }

    /** 60秒ルールは以前と同じキー（MODE.DIFF）。ほかのルールは末尾にルール名を付ける */
    private static String key(GameMode mode, Difficulty difficulty, Rule rule) {
        String base = mode.name() + "." + difficulty.name();
        return rule == Rule.SPRINT ? base : base + "." + rule.name();
    }
}
