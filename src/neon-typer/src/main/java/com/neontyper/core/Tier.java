package com.neontyper.core;

/**
 * 単語の「期待度」の段階。パチンコの保留・演出の色の序列（白→青→緑→赤→金→虹）と同じ並び。
 * 画面の色・ランプ・効果音はすべてこの序列に合わせるので、プレイヤーは色を見ただけで期待できる。
 *
 *   WHITE   … 通常（ボーナスなし）
 *   BLUE    … チャンス（ボーナスはまれ）
 *   GREEN   … チャンス＋
 *   RED     … BIG CHANCE（ボーナスが多い）
 *   GOLD    … 確定（必ずボーナス）
 *   RAINBOW … スーパーボーナス（必ずボーナス＋特大点＋暗転演出）
 */
public enum Tier {
    WHITE("", 0),
    BLUE("CHANCE", 1),
    GREEN("CHANCE+", 2),
    RED("BIG CHANCE", 3),
    GOLD("BONUS LOCKED", 4),
    RAINBOW("SUPER BONUS", 5);

    private final String caption;
    private final int rank;

    Tier(String caption, int rank) {
        this.caption = caption;
        this.rank = rank;
    }

    /** カードに出す短い見出し（WHITE は空） */
    public String caption() { return caption; }

    /** 序列（大きいほど期待度が高い） */
    public int rank() { return rank; }

    /** ひとつ上の段階（最上位はそのまま） */
    public Tier up() {
        return this == RAINBOW ? RAINBOW : values()[ordinal() + 1];
    }

    public boolean atLeast(Tier other) { return rank >= other.rank; }

    /** ボーナスが確定している段階か */
    public boolean guaranteed() { return atLeast(GOLD); }
}
