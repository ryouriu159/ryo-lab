package com.neontyper.core;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.function.ToDoubleFunction;

/**
 * 外部テキストファイルから単語を読み込み、ランダムに出題するクラス。
 *
 * ファイル形式（1行1単語、# で始まる行はコメント）
 *   日本語: 表示|よみ   例) 寿司|すし   ※よみはカタカナでもOK（カタカナのまま表示される）
 *   英語  : 単語        例) cyber
 *
 * 作業フォルダに words/xxx.txt があればそちらを優先するので、
 * ビルドし直さなくても単語を差し替えられる。
 * 外部ファイルが読めない・空・打てない単語しかない場合は、同梱の単語リストに戻す（ログに記録）。
 */
public class WordProvider {

    /** 重み付きで選ぶときに、一度に見比べる候補の数 */
    private static final int WEIGHTED_SAMPLES = 24;

    private final List<Word> words;
    private final Random random;
    private Word last;

    public WordProvider(GameMode mode, Difficulty difficulty) {
        this(load(mode), mode, difficulty);
    }

    /** テスト用：単語リストを直接渡す */
    public WordProvider(List<Word> all, GameMode mode, Difficulty difficulty) {
        this(all, mode, difficulty, new Random());
    }

    public WordProvider(List<Word> all, GameMode mode, Difficulty difficulty, Random random) {
        this.random = random;
        List<Word> filtered = new ArrayList<>();
        for (Word w : all) {
            if (difficulty.accepts(mode, w)) filtered.add(w);
        }
        // 条件に合う単語がなければ全単語を使う
        this.words = filtered.isEmpty() ? new ArrayList<>(all) : filtered;
        if (words.isEmpty()) {
            throw new IllegalStateException("単語リストが空です: " + mode.wordFile());
        }
    }

    /** 次の単語（直前と同じ単語は避ける） */
    public Word next() {
        Word w;
        do {
            w = words.get(random.nextInt(words.size()));
        } while (words.size() > 1 && w.equals(last));
        last = w;
        return w;
    }

    /**
     * 重み付きで次の単語を選ぶ（苦手キー練習用）。
     * 毎回ランダムに数十語を候補にして、その中から重みに比例した確率で選ぶ。
     */
    public Word next(ToDoubleFunction<Word> weight) {
        Word[] cand = new Word[WEIGHTED_SAMPLES];
        double[] w = new double[WEIGHTED_SAMPLES];
        double sum = 0;
        for (int i = 0; i < WEIGHTED_SAMPLES; i++) {
            Word c = words.get(random.nextInt(words.size()));
            cand[i] = c;
            w[i] = c.equals(last) && words.size() > 1 ? 0 : Math.max(0, weight.applyAsDouble(c));
            sum += w[i];
        }
        if (sum <= 0) return next();
        double r = random.nextDouble() * sum;
        for (int i = 0; i < WEIGHTED_SAMPLES; i++) {
            r -= w[i];
            if (r <= 0) {
                last = cand[i];
                return cand[i];
            }
        }
        last = cand[WEIGHTED_SAMPLES - 1];
        return last;
    }

    public int size() {
        return words.size();
    }

    /** モードに対応する単語ファイルを読み込む（外部ファイル → 同梱の順） */
    public static List<Word> load(GameMode mode) {
        Path external = Path.of(mode.wordFile());
        if (Files.isRegularFile(external)) {
            try {
                List<Word> list = parse(Files.readAllLines(external, StandardCharsets.UTF_8), mode);
                if (!list.isEmpty()) return list;
                Log.warn("外部の単語ファイルに使える単語がありません。同梱のリストを使います: " + external.toAbsolutePath());
            } catch (IOException | RuntimeException e) {
                Log.warn("外部の単語ファイルが読めません。同梱のリストを使います: " + external.toAbsolutePath()
                        + " (" + e.getMessage() + ")");
            }
        }
        try (InputStream in = WordProvider.class.getClassLoader().getResourceAsStream(mode.wordFile())) {
            if (in == null) throw new IOException("見つかりません: " + mode.wordFile());
            BufferedReader reader = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8));
            return parse(reader.lines().toList(), mode);
        } catch (IOException e) {
            throw new IllegalStateException("同梱の単語ファイルを読み込めません: " + mode.wordFile(), e);
        }
    }

    /**
     * テキストの各行を Word に変換する。
     * 形式がおかしい行・最後まで打てない単語は飛ばす（ログに記録）。
     */
    public static List<Word> parse(List<String> lines, GameMode mode) {
        List<Word> result = new ArrayList<>();
        int skipped = 0;
        for (String raw : lines) {
            String line = raw.replace("﻿", "").trim(); // BOM対策
            if (line.isEmpty() || line.startsWith("#")) continue;

            Word w;
            if (mode == GameMode.JAPANESE) {
                String[] parts = line.split("\\|", -1);
                String display = parts[0].trim();
                String reading = parts.length > 1 ? parts[1].trim() : display;
                if (display.isEmpty() || reading.isEmpty()) { skipped++; continue; }
                w = new Word(display, reading);
            } else {
                String word = line.toLowerCase();
                w = new Word(word, word);
            }
            if (!isTypable(w, mode)) { skipped++; continue; }
            result.add(w);
        }
        if (skipped > 0) Log.warn("打てない・形式がおかしい単語を " + skipped + " 個飛ばしました (" + mode + ")");
        return result;
    }

    /** 画面のガイド通りに打って最後まで打ち切れるか（半角英数字と記号だけで打てるか） */
    static boolean isTypable(Word w, GameMode mode) {
        TypingJudge j = mode == GameMode.JAPANESE ? new RomajiJudge(w) : new EnglishJudge(w);
        String guide = j.remaining();
        if (guide.isEmpty()) return false;
        for (char c : guide.toCharArray()) {
            if (c <= ' ' || c >= 127) return false;
            if (j.input(c) == TypingJudge.Result.MISS) return false;
        }
        return j.isComplete();
    }
}
