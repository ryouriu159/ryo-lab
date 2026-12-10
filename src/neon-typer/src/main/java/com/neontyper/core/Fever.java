package com.neontyper.core;

/**
 * FEVER モードの状態。ボーナス単語を打ち切ると始まり、FEVER 中にまたボーナスが出ると延長される（連続ボーナス）。
 * FEVER 中はスコアが ×2 になり、ボーナスも出やすくなる（Lottery 側で判定）。
 */
public class Fever {

    /** 金のボーナスで得られる FEVER 秒数 */
    public static final double GOLD_SECONDS = 10;
    /** 虹のボーナスで得られる FEVER 秒数 */
    public static final double RAINBOW_SECONDS = 15;
    /** PERFECT で打ち切ったときの追加秒数 */
    public static final double PERFECT_BONUS = 2;
    /** 延長できる上限 */
    public static final double MAX_SECONDS = 25;

    private boolean active;
    private double timeLeft;
    private double total;
    private int chain;
    private int maxChain;
    private int jackpots;

    /**
     * ボーナスを1回記録して FEVER を始める（または延長する）。
     * @return 今回の連続ボーナス数（1 = 新しく突入）
     */
    public int hit(Tier tier, boolean perfect) {
        double add = (tier == Tier.RAINBOW ? RAINBOW_SECONDS : GOLD_SECONDS) + (perfect ? PERFECT_BONUS : 0);
        jackpots++;
        if (active) {
            chain++;
            timeLeft = Math.min(MAX_SECONDS, timeLeft + add);
            total = Math.max(total, timeLeft);   // ゲージの満タン基準を広げる
        } else {
            active = true;
            chain = 1;
            timeLeft = add;
            total = timeLeft;
        }
        maxChain = Math.max(maxChain, chain);
        return chain;
    }

    /**
     * 時間を進める。
     * @return このフレームで FEVER が終わったら true
     */
    public boolean update(double dt) {
        if (!active) return false;
        timeLeft -= dt;
        if (timeLeft <= 0) {
            timeLeft = 0;
            active = false;
            chain = 0;
            return true;
        }
        return false;
    }

    /** スコアにかかる倍率 */
    public int multiplier() { return active ? 2 : 1; }

    public boolean isActive() { return active; }
    public double getTimeLeft() { return timeLeft; }

    /** ゲージ表示用の残り割合（0〜1） */
    public double ratio() { return total <= 0 ? 0 : Math.max(0, Math.min(1, timeLeft / total)); }

    public int getChain() { return chain; }
    public int getMaxChain() { return maxChain; }
    public int getJackpots() { return jackpots; }
}
