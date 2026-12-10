package com.neontyper.core;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Path;
import java.util.EnumMap;
import java.util.Map;
import java.util.Random;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** 当たり抽選・FEVER・経験値など「ハマる仕組み」のテスト */
class HookSystemTest {

    /** 色ごとの当たり率がパチンコの序列どおり（白<青<緑<赤<金=虹）になっているか */
    @Test
    void tierReliabilityFollowsColorOrder() {
        Lottery lot = new Lottery(new Random(1));
        Map<Tier, int[]> count = new EnumMap<>(Tier.class); // [出現数, 当たり数]
        for (Tier t : Tier.values()) count.put(t, new int[2]);
        int jackpots = 0;
        int n = 200_000;
        for (int i = 0; i < n; i++) {
            Lottery.Draw d = lot.draw(0, false);
            int[] c = count.get(d.tier());
            c[0]++;
            if (d.jackpot()) { c[1]++; jackpots++; }
        }
        double white = rate(count.get(Tier.WHITE));
        double blue = rate(count.get(Tier.BLUE));
        double green = rate(count.get(Tier.GREEN));
        double red = rate(count.get(Tier.RED));
        assertEquals(0, white, 1e-9, "白は当たらない");
        assertTrue(blue < green && green < red, "青<緑<赤 " + blue + " " + green + " " + red);
        assertTrue(red > 0.6, "赤は激熱（6割以上）: " + red);
        assertEquals(1.0, rate(count.get(Tier.GOLD)), 1e-9, "金は確定");
        assertEquals(1.0, rate(count.get(Tier.RAINBOW)), 1e-9, "虹は確定");
        assertEquals(Lottery.chance(0, false), jackpots / (double) n, 0.005);
    }

    private static double rate(int[] c) {
        return c[0] == 0 ? 0 : c[1] / (double) c[0];
    }

    @Test
    void comboAndFeverRaiseChance() {
        assertTrue(Lottery.chance(4, false) > Lottery.chance(0, false));
        assertTrue(Lottery.chance(0, true) > Lottery.chance(4, false));
    }

    /** 保留変化は本当の色を超えない。逆転は見せていた色が低かったときだけ */
    @Test
    void holdChangeNeverExceedsTrueTier() {
        Lottery lot = new Lottery(new Random(7));
        for (int i = 0; i < 20_000; i++) {
            Lottery.Draw d = lot.draw(2, false);
            assertTrue(d.shown().rank() <= d.tier().rank());
            if (d.tier().guaranteed()) assertTrue(d.shown().atLeast(Tier.BLUE), "金・虹は白に化けない");
            for (int k = 0; k < 5; k++) lot.advance(d, 0.5);
            assertTrue(d.shown().rank() <= d.tier().rank());
            boolean hiddenBefore = d.hidden();
            assertEquals(hiddenBefore, Lottery.reveal(d));
            assertEquals(d.tier(), d.shown());
        }
    }

    @Test
    void forcedDrawIsUsedOnce() {
        Lottery lot = new Lottery(new Random(3));
        lot.forceNext(true, Tier.RAINBOW, Tier.RED);
        Lottery.Draw d = lot.draw(0, false);
        assertTrue(d.jackpot());
        assertEquals(Tier.RAINBOW, d.tier());
        assertEquals(Tier.RED, d.shown());
    }

    @Test
    void feverStartsExtendsAndEnds() {
        Fever f = new Fever();
        assertEquals(1, f.multiplier());
        assertEquals(1, f.hit(Tier.GOLD, false));
        assertTrue(f.isActive());
        assertEquals(2, f.multiplier());
        assertEquals(Fever.GOLD_SECONDS, f.getTimeLeft(), 1e-9);

        f.update(4);
        assertEquals(2, f.hit(Tier.GOLD, true), "FEVER 中の当たりは連チャン");
        assertEquals(6 + Fever.GOLD_SECONDS + Fever.PERFECT_BONUS, f.getTimeLeft(), 1e-9);

        for (int i = 0; i < 5; i++) f.hit(Tier.RAINBOW, true);
        assertEquals(Fever.MAX_SECONDS, f.getTimeLeft(), 1e-9, "延長には上限がある");
        assertEquals(7, f.getMaxChain());
        assertEquals(7, f.getJackpots());

        assertTrue(f.update(100));
        assertFalse(f.isActive());
        assertEquals(1, f.multiplier());
    }

    @Test
    void feverDoublesScoreAndJackpotAddsBonus() {
        ScoreManager normal = new ScoreManager(Difficulty.EASY);
        ScoreManager fever = new ScoreManager(Difficulty.EASY);
        fever.setFeverMultiplier(2);
        for (int i = 0; i < 5; i++) { normal.onCorrect(); fever.onCorrect(); }
        assertEquals(normal.getScore() * 2, fever.getScore());

        int before = fever.getScore();
        int bonus = fever.onJackpot(Tier.GOLD, 5);
        assertEquals(5 * 50, bonus, "当たりボーナスには FEVER 倍率をかけない");
        assertEquals(before + bonus, fever.getScore());
        assertTrue(fever.onJackpot(Tier.RAINBOW, 5) > bonus, "虹は金よりボーナスが大きい");
    }

    @Test
    void wordBreakdownAndPerfectGap() {
        ScoreManager s = new ScoreManager(Difficulty.NORMAL); // PERFECT は 3.5打/秒
        for (int i = 0; i < 10; i++) s.onCorrect();          // コンボ10 → ×2
        assertEquals(ScoreManager.Judgement.GREAT, s.onWordComplete(8, 3.0));
        assertEquals(2, s.lastMultiplier());
        assertEquals((int) Math.round(8 * (10 + 20) * 1.5), s.lastBase());
        assertEquals(3.0 - 7 / 3.5, s.lastPerfectGap(), 1e-9, "あと何秒で PERFECT だったか");

        assertEquals(ScoreManager.Judgement.PERFECT, s.onWordComplete(8, 0.5));
        assertEquals(-1, s.lastPerfectGap());
    }

    @Test
    void nextRankGap() {
        Difficulty d = Difficulty.NORMAL; // S=55, A=40, B=25
        assertNull(d.nextRankGap(60, 99));
        Difficulty.RankGap g = d.nextRankGap(50, 96);   // A
        assertNotNull(g);
        assertEquals("S", g.nextRank());
        assertEquals(5, g.wpmShort(), 1e-9);
        assertEquals(0, g.accuracyShort(), 1e-9);
        Difficulty.RankGap c = d.nextRankGap(10, 70);   // C
        assertEquals("B", c.nextRank());
        assertEquals(15, c.wpmShort(), 1e-9);
        assertEquals(10, c.accuracyShort(), 1e-9);
    }

    @Test
    void profileLevelsAndUnlocks(@TempDir Path dir) {
        assertEquals(1, PlayerProfile.levelOf(0));
        assertEquals(2, PlayerProfile.levelOf(300));
        assertEquals(3, PlayerProfile.levelOf(900));

        Path file = dir.resolve("profile.properties");
        PlayerProfile p = new PlayerProfile(file);
        assertEquals(KeySound.NEON, p.getKeySound());
        p.setKeySound(KeySound.PACHI);
        assertEquals(KeySound.NEON, p.getKeySound(), "未解放の打鍵音は使えない");

        GameResult r = GameResult.simple(GameMode.ENGLISH, Difficulty.EASY, 1000, 30, 95, 20,
                800, 10, 40, "A", 3, 2, new int[0]);
        PlayerProfile.Gain g = p.addResult(r);
        assertEquals(800 + 3 * 50, g.xpGained());
        assertTrue(g.leveledUp());
        assertEquals(KeySound.CHIME, g.unlocked(), "LV3 で CHIME が解放される");

        PlayerProfile reloaded = new PlayerProfile(file);
        assertEquals(950, reloaded.getXp(), "保存されている");
    }

    @Test
    void bestTraceIsSaved(@TempDir Path dir) {
        HighScoreStore store = new HighScoreStore(dir.resolve("hs.properties"));
        int[] trace = {0, 100, 250, 400};
        GameResult r = GameResult.simple(GameMode.JAPANESE, Difficulty.HARD, 400, 30, 95, 20,
                100, 1, 10, "B", 0, 0, trace);
        assertTrue(store.submit(r));
        HighScoreStore again = new HighScoreStore(dir.resolve("hs.properties"));
        assertEquals(400, again.getBest(GameMode.JAPANESE, Difficulty.HARD));
        int[] loaded = again.getTrace(GameMode.JAPANESE, Difficulty.HARD);
        assertEquals(4, loaded.length);
        assertEquals(250, loaded[2]);
    }
}
