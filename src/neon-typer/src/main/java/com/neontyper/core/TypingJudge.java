package com.neontyper.core;

/**
 * 1単語分の入力判定を行うインターフェース。
 * 日本語(RomajiJudge)と英語(EnglishJudge)で実装を切り替える。
 * 画面側はこのインターフェースだけを使えばよい。
 */
public interface TypingJudge {

    /** 1文字入力した結果 */
    enum Result {
        CORRECT,  // 正しい（単語はまだ途中）
        MISS,     // 間違い
        COMPLETE  // 正しく、単語を打ち切った
    }

    /** 1文字入力する */
    Result input(char c);

    /** これまでに正しく打った文字列 */
    String typed();

    /** 残りの打鍵ガイド（ローマ字は、ユーザーの打ち方に合わせて変わる） */
    String remaining();

    /** 読み（ひらがな等）の何文字目まで確定したか */
    int readingProgress();

    /** 出題中の単語 */
    Word word();

    /** 打ち切ったか */
    boolean isComplete();
}
