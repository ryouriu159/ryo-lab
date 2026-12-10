package com.neontyper.core;

/** ゲームモード（日本語ローマ字入力 / 英単語）と、使う単語ファイルの場所 */
public enum GameMode {
    JAPANESE("日本語（ローマ字）", "words/japanese.txt"),
    ENGLISH("ENGLISH", "words/english.txt");

    private final String label;
    private final String wordFile;

    GameMode(String label, String wordFile) {
        this.label = label;
        this.wordFile = wordFile;
    }

    public String label() { return label; }

    /** 単語リストのパス（作業フォルダ → クラスパスの順に探す） */
    public String wordFile() { return wordFile; }
}
