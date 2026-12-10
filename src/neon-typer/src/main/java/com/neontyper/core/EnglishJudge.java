package com.neontyper.core;

/** 英単語モードの入力判定。1文字ずつそのまま比較する（大文字小文字は区別しない） */
public class EnglishJudge implements TypingJudge {

    private final Word word;
    private final String target;
    private int pos;

    public EnglishJudge(Word word) {
        this.word = word;
        this.target = word.reading();
    }

    @Override
    public Result input(char c) {
        if (isComplete()) return Result.COMPLETE;
        if (Character.toLowerCase(c) == Character.toLowerCase(target.charAt(pos))) {
            pos++;
            return isComplete() ? Result.COMPLETE : Result.CORRECT;
        }
        return Result.MISS;
    }

    @Override public String typed() { return target.substring(0, pos); }
    @Override public String remaining() { return target.substring(pos); }
    @Override public int readingProgress() { return pos; }
    @Override public Word word() { return word; }
    @Override public boolean isComplete() { return pos >= target.length(); }
}
