package com.neontyper.core;

/**
 * 遊び方（ルール）。
 *   SPRINT    … 60秒でどこまで稼げるか（基本）
 *   ENDLESS   … 持ち時間30秒。単語を打ち切るたびに時間が増え、0になったら終わり
 *   WEAK_KEYS … 60秒。自分の苦手なキーを含む単語が多めに出る（練習用）
 */
public enum Rule {
    SPRINT(60, 0, 0),
    ENDLESS(30, 1.4, 3.0),
    WEAK_KEYS(60, 0, 0);

    private final double startSeconds;
    private final double secondsPerWord;
    private final double secondsPerBonus;

    Rule(double startSeconds, double secondsPerWord, double secondsPerBonus) {
        this.startSeconds = startSeconds;
        this.secondsPerWord = secondsPerWord;
        this.secondsPerBonus = secondsPerBonus;
    }

    /** 最初の持ち時間 */
    public double startSeconds() { return startSeconds; }

    /** 単語を打ち切ったときに増える秒数（ENDLESS 以外は 0） */
    public double secondsPerWord() { return secondsPerWord; }

    /** ボーナス単語で増える秒数 */
    public double secondsPerBonus() { return secondsPerBonus; }

    /** 時間が増えるルールか */
    public boolean endless() { return this == ENDLESS; }
}
