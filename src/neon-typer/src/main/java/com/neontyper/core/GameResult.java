package com.neontyper.core;

/**
 * 1プレイの結果。ゲーム画面からリザルト画面へ渡す。
 *
 * trace   … 経過秒ごとのスコア（trace[i] = i 秒時点のスコア）。自己ベストとのペース比較に使う
 * keyOk   … キーごとに正しく打った回数（添字は文字コード。'a' なら keyOk['a']）
 * keyMiss … キーごとに、そのキーを打つべきところで間違えた回数
 */
public record GameResult(
        GameMode mode,
        Rule rule,
        Difficulty difficulty,
        int score,
        double wpm,
        double accuracy,
        int maxCombo,
        int correctKeys,
        int missKeys,
        int wordsCompleted,
        String rank,
        int jackpots,
        int superBonuses,
        int maxChain,
        double elapsedSeconds,
        int[] trace,
        int[] keyOk,
        int[] keyMiss) {

    /** キー別の配列の長さ（ASCII の範囲だけ数える） */
    public static final int KEY_SLOTS = 128;

    /** テストや簡単な用途向け：細かい記録なしの結果 */
    public static GameResult simple(GameMode mode, Difficulty difficulty, int score, double wpm, double accuracy,
                                    int maxCombo, int correctKeys, int missKeys, int wordsCompleted, String rank,
                                    int jackpots, int maxChain, int[] trace) {
        return new GameResult(mode, Rule.SPRINT, difficulty, score, wpm, accuracy, maxCombo, correctKeys, missKeys,
                wordsCompleted, rank, jackpots, 0, maxChain, 60, trace,
                new int[KEY_SLOTS], new int[KEY_SLOTS]);
    }
}
