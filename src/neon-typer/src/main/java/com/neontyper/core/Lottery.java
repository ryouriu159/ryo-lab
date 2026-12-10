package com.neontyper.core;

import java.util.Random;

/**
 * 単語ごとの「ボーナス抽選」（パチンコの保留抽選と同じ考え方）。
 *
 * 1. 単語が出題キューに入った瞬間に、ボーナスかどうかを抽選する。
 * 2. ボーナス／ハズレに応じて「本当の色(tier)」を決める。赤はボーナスが出やすく、金と虹は必ずボーナス。
 * 3. 画面に出す色(shown)は本当の色より低いことがあり、キューを進むうちに上がっていく（保留変化）。
 *    最後まで上がりきらなければ、打ち切った瞬間に「サプライズ」として明かされる。
 *
 * コンボの段階が高いほどボーナスが出やすい（＝腕が抽選に効く）。FEVER 中はさらにボーナスが出やすく、連続ボーナスが起きる。
 */
public class Lottery {

    /** 抽選の結果。shown だけが書き換わる */
    public static final class Draw {
        private final boolean jackpot;
        private final Tier tier;
        private Tier shown;

        Draw(boolean jackpot, Tier tier, Tier shown) {
            this.jackpot = jackpot;
            this.tier = tier;
            this.shown = shown;
        }

        /** ボーナスか */
        public boolean jackpot() { return jackpot; }

        /** 本当の色 */
        public Tier tier() { return tier; }

        /** 今画面に出している色 */
        public Tier shown() { return shown; }

        /** 本当の色より低く見せているか（＝まだ変化やサプライズの余地がある） */
        public boolean hidden() { return shown.rank() < tier.rank(); }
    }

    /** 基本のボーナス確率（約 1/14） */
    static final double BASE_CHANCE = 1.0 / 14;
    /** コンボ段階1つごとに足される確率 */
    static final double LEVEL_BONUS = 0.012;
    /** FEVER 中のボーナス確率（連続ボーナス） */
    static final double FEVER_CHANCE = 1.0 / 5;

    // 本当の色の振り分け（ボーナス時 / ハズレ時）。並びは BLUE, GREEN, RED, GOLD, RAINBOW
    private static final double[] JACKPOT_TIERS = {0.10, 0.15, 0.37, 0.30, 0.08};
    // 並びは WHITE, BLUE, GREEN, RED
    private static final double[] MISS_TIERS = {0.82, 0.13, 0.04, 0.01};

    private final Random random;
    private Draw forced;

    public Lottery() {
        this(new Random());
    }

    public Lottery(Random random) {
        this.random = random;
    }

    /** ボーナス確率 */
    public static double chance(int comboLevel, boolean fever) {
        if (fever) return FEVER_CHANCE;
        return BASE_CHANCE + LEVEL_BONUS * Math.max(0, comboLevel);
    }

    /** 1単語分の抽選をする */
    public Draw draw(int comboLevel, boolean fever) {
        if (forced != null) {
            Draw d = forced;
            forced = null;
            return d;
        }
        boolean jackpot = random.nextDouble() < chance(comboLevel, fever);
        Tier tier = jackpot
                ? pick(JACKPOT_TIERS, Tier.BLUE)
                : pick(MISS_TIERS, Tier.WHITE);
        return new Draw(jackpot, tier, initialShown(tier));
    }

    /** 最初に見せる色：本当の色から 0〜2 段下げる（金・虹は赤より下には下げない） */
    private Tier initialShown(Tier tier) {
        int drop = switch (random.nextInt(10)) {
            case 0, 1, 2, 3, 4 -> 0;
            case 5, 6, 7 -> 1;
            default -> 2;
        };
        int floor = tier.guaranteed() ? Tier.BLUE.ordinal() : 0;
        int idx = Math.max(floor, tier.ordinal() - drop);
        return Tier.values()[idx];
    }

    /**
     * キューを1つ進んだときの保留変化。
     * @param chanceOfUp 上がる確率（0〜1）
     * @return 色が上がったら true
     */
    public boolean advance(Draw d, double chanceOfUp) {
        if (!d.hidden()) return false;
        if (random.nextDouble() < chanceOfUp) {
            d.shown = d.shown.up();
            return true;
        }
        return false;
    }

    /** 打ち切ったときに本当の色を明かす。サプライズ（見せていた色より上だった）なら true */
    public static boolean reveal(Draw d) {
        boolean upset = d.hidden();
        d.shown = d.tier;
        return upset;
    }

    /** 次の抽選結果を固定する（テストや演出確認用） */
    public void forceNext(boolean jackpot, Tier tier, Tier shown) {
        forced = new Draw(jackpot, tier, shown);
    }

    private Tier pick(double[] weights, Tier first) {
        double r = random.nextDouble();
        double acc = 0;
        for (int i = 0; i < weights.length; i++) {
            acc += weights[i];
            if (r < acc) return Tier.values()[first.ordinal() + i];
        }
        return Tier.values()[first.ordinal() + weights.length - 1];
    }
}
