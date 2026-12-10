package com.neontyper.core;

/**
 * 難易度ごとの設定値をまとめた列挙型。
 * 出題する単語の長さ・スコア係数・PERFECT判定の速さ・ランク基準を持つ。
 */
public enum Difficulty {
    //        表示名     説明                           日本語の読み文字数  英単語の文字数  係数  PERFECT速度  ミス減点  ランク基準WPM(S, A, B)
    EASY("EASY", "短い単語でウォームアップ", 1, 5, 1, 5, 1.0, 3.0, false, new double[]{40, 28, 16}),
    NORMAL("NORMAL", "標準的な長さの単語", 5, 9, 5, 8, 1.5, 3.5, false, new double[]{55, 40, 25}),
    HARD("HARD", "長文に挑め。ミスで減点", 9, 99, 8, 99, 2.0, 4.0, true, new double[]{70, 52, 35});

    private final String label;
    private final String description;
    private final int jpMin, jpMax, enMin, enMax;
    private final double scoreFactor;
    private final double perfectSpeed;
    private final boolean missPenalty;
    private final double[] rankWpm;

    Difficulty(String label, String description, int jpMin, int jpMax, int enMin, int enMax,
               double scoreFactor, double perfectSpeed, boolean missPenalty, double[] rankWpm) {
        this.label = label;
        this.description = description;
        this.jpMin = jpMin;
        this.jpMax = jpMax;
        this.enMin = enMin;
        this.enMax = enMax;
        this.scoreFactor = scoreFactor;
        this.perfectSpeed = perfectSpeed;
        this.missPenalty = missPenalty;
        this.rankWpm = rankWpm;
    }

    public String label() { return label; }
    public String description() { return description; }

    /** この難易度で出題してよい長さかどうか（日本語は読みの文字数、英語は文字数） */
    public boolean accepts(GameMode mode, Word word) {
        int len = word.reading().length();
        return mode == GameMode.JAPANESE
                ? len >= jpMin && len <= jpMax
                : len >= enMin && len <= enMax;
    }

    /** スコアにかかる係数 */
    public double scoreFactor() { return scoreFactor; }

    /** PERFECT判定に必要な速さ（1秒あたりの打鍵数） */
    public double perfectSpeed() { return perfectSpeed; }

    /** ミスしたときにスコアを減らすか */
    public boolean hasMissPenalty() { return missPenalty; }

    /** 次のランクまでに足りない分（S なら null） */
    public record RankGap(String nextRank, double wpmShort, double accuracyShort) {}

    private static final String[] RANKS = {"S", "A", "B"};
    private static final double[] RANK_ACC = {95, 90, 80};

    /** 今のランクの1つ上に必要な WPM・正確率との差 */
    public RankGap nextRankGap(double wpm, double accuracy) {
        String now = rankOf(wpm, accuracy);
        int idx = switch (now) {
            case "S" -> -1;
            case "A" -> 0;
            case "B" -> 1;
            default -> 2;
        };
        if (idx < 0) return null;
        return new RankGap(RANKS[idx],
                Math.max(0, rankWpm[idx] - wpm),
                Math.max(0, RANK_ACC[idx] - accuracy));
    }

    /** WPMと正確率からランク(S/A/B/C)を決める */
    public String rankOf(double wpm, double accuracy) {
        if (wpm >= rankWpm[0] && accuracy >= 95) return "S";
        if (wpm >= rankWpm[1] && accuracy >= 90) return "A";
        if (wpm >= rankWpm[2] && accuracy >= 80) return "B";
        return "C";
    }
}
