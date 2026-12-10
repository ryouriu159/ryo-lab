package com.neontyper.core;

/**
 * スコア・コンボ・倍率・WPM・正確率を管理するクラス（JavaFXに依存しない）。
 *
 * コンボ倍率:  0〜9 → ×1 / 10〜24 → ×2 / 25〜49 → ×3 / 50〜 → ×5
 * コンボ段階:  10・25・50・100 に到達するごとに演出レベルが1上がる（0〜4）
 * FEVER 中は、さらに全体が ×2 になる（setFeverMultiplier で GameScene から設定）
 */
public class ScoreManager {

    /** 演出が派手になるコンボ数 */
    public static final int[] COMBO_MILESTONES = {10, 25, 50, 100};

    /** 1打鍵あたりの基本点 */
    private static final int POINT_PER_KEY = 10;

    /** 単語を打ち切ったときの判定 */
    public enum Judgement {
        PERFECT("PERFECT!", 30),
        GREAT("GREAT!", 20),
        GOOD("GOOD", 10),
        CLEAR("CLEAR", 5);

        private final String label;
        private final int bonusPerKey;

        Judgement(String label, int bonusPerKey) {
            this.label = label;
            this.bonusPerKey = bonusPerKey;
        }

        public String label() { return label; }
        public int bonusPerKey() { return bonusPerKey; }
    }

    private final Difficulty difficulty;
    private int score;
    private int combo;
    private int maxCombo;
    private int correctKeys;
    private int missKeys;
    private int wordsCompleted;
    private int missInWord;
    private int feverMultiplier = 1;

    // 直前に打ち切った単語の内訳（「基本点 × 倍率」の演出用）
    private int lastBase;
    private int lastMultiplier = 1;
    private double lastPerfectGap = -1;

    public ScoreManager(Difficulty difficulty) {
        this.difficulty = difficulty;
    }

    /**
     * 正しく1文字打ったときに呼ぶ。
     * @return コンボの節目(10/25/50/100)に到達したらその数、それ以外は 0
     */
    public int onCorrect() {
        combo++;
        correctKeys++;
        maxCombo = Math.max(maxCombo, combo);
        score += (int) Math.round(POINT_PER_KEY * totalMultiplier() * difficulty.scoreFactor());
        for (int m : COMBO_MILESTONES) {
            if (combo == m) return m;
        }
        return 0;
    }

    /** ミスしたときに呼ぶ。コンボが途切れる */
    public void onMiss() {
        combo = 0;
        missKeys++;
        missInWord++;
        if (difficulty.hasMissPenalty()) {
            score = Math.max(0, score - 30);
        }
    }

    /**
     * 単語を打ち切ったときに呼ぶ。判定を決めてボーナスを加算する。
     * @param keyCount その単語で打った文字数
     * @param seconds  最初の1打から打ち切るまでの秒数
     */
    public Judgement onWordComplete(int keyCount, double seconds) {
        double keysPerSec = keyCount <= 1 ? 99 : (keyCount - 1) / Math.max(seconds, 0.05);
        Judgement j;
        if (missInWord == 0 && keysPerSec >= difficulty.perfectSpeed()) j = Judgement.PERFECT;
        else if (missInWord == 0) j = Judgement.GREAT;
        else if (missInWord <= 2) j = Judgement.GOOD;
        else j = Judgement.CLEAR;

        lastBase = (int) Math.round(keyCount * (POINT_PER_KEY + j.bonusPerKey()) * difficulty.scoreFactor());
        lastMultiplier = totalMultiplier();
        score += (int) Math.round(keyCount * j.bonusPerKey() * totalMultiplier() * difficulty.scoreFactor());

        // ノーミスなのに PERFECT を逃したら「あと何秒速ければ PERFECT だったか」を記録（惜しい表示用）
        lastPerfectGap = -1;
        if (j == Judgement.GREAT && keyCount > 1) {
            double needed = (keyCount - 1) / difficulty.perfectSpeed();
            lastPerfectGap = Math.max(0.01, seconds - needed);
        }
        wordsCompleted++;
        missInWord = 0;
        return j;
    }

    /**
     * ボーナス単語のボーナス点を加える。
     * FEVER の倍率はかけない（連続ボーナスで点が爆発して、運だけで順位が決まらないようにする）。
     * @return 加えた点数
     */
    public int onJackpot(Tier tier, int keyCount) {
        int perKey = tier == Tier.RAINBOW ? 150 : 50;
        int bonus = (int) Math.round(Math.max(1, keyCount) * perKey * multiplier() * difficulty.scoreFactor());
        score += bonus;
        return bonus;
    }

    /** FEVER の倍率（1 か 2）を設定する */
    public void setFeverMultiplier(int m) { feverMultiplier = Math.max(1, m); }

    /** コンボ倍率 × FEVER 倍率 */
    public int totalMultiplier() { return multiplier() * feverMultiplier; }

    /** 直前の単語の基本点（倍率をかける前） */
    public int lastBase() { return lastBase; }

    /** 直前の単語にかかった倍率 */
    public int lastMultiplier() { return lastMultiplier; }

    /** 直前の単語が PERFECT まであと何秒だったか（該当しなければ -1） */
    public double lastPerfectGap() { return lastPerfectGap; }

    /** 今の単語でのミス数 */
    public int getMissInWord() { return missInWord; }

    /** 現在のコンボ倍率 */
    public int multiplier() {
        if (combo >= 50) return 5;
        if (combo >= 25) return 3;
        if (combo >= 10) return 2;
        return 1;
    }

    /** 演出レベル（0〜4）。到達した節目の数 */
    public int comboLevel() {
        int level = 0;
        for (int m : COMBO_MILESTONES) {
            if (combo >= m) level++;
        }
        return level;
    }

    /** WPM（1単語=5打鍵として、1分あたりの単語数） */
    public double wpm(double elapsedSeconds) {
        if (elapsedSeconds <= 0) return 0;
        return (correctKeys / 5.0) / (elapsedSeconds / 60.0);
    }

    /** 正確率（%） */
    public double accuracy() {
        int total = correctKeys + missKeys;
        return total == 0 ? 0 : correctKeys * 100.0 / total;
    }

    /** リザルト画面に渡すデータを作る */
    public GameResult toResult(GameMode mode, double elapsedSeconds) {
        return toResult(mode, Rule.SPRINT, elapsedSeconds, 0, 0, 0, new int[0],
                new int[GameResult.KEY_SLOTS], new int[GameResult.KEY_SLOTS]);
    }

    public GameResult toResult(GameMode mode, Rule rule, double elapsedSeconds, int jackpots, int superBonuses,
                               int maxChain, int[] trace, int[] keyOk, int[] keyMiss) {
        double wpm = wpm(elapsedSeconds);
        double acc = accuracy();
        return new GameResult(mode, rule, difficulty, score, wpm, acc, maxCombo,
                correctKeys, missKeys, wordsCompleted, difficulty.rankOf(wpm, acc), jackpots, superBonuses,
                maxChain, elapsedSeconds, trace, keyOk, keyMiss);
    }

    public int getScore() { return score; }
    public int getCombo() { return combo; }
    public int getMaxCombo() { return maxCombo; }
    public int getCorrectKeys() { return correctKeys; }
    public int getMissKeys() { return missKeys; }
    public int getWordsCompleted() { return wordsCompleted; }
}
