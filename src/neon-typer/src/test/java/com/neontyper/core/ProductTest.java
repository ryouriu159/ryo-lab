package com.neontyper.core;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Properties;
import java.util.Random;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** 製品向けの仕組み（保存・設定・統計・実績・ルール・単語読み込み）のテスト */
class ProductTest {

    @TempDir
    static Path logDir;

    @BeforeAll
    static void isolateLogs() {
        System.setProperty("neontyper.dataDir", logDir.toString());
    }

    @Test
    void saveFileIsAtomicAndRecoversFromBackup(@TempDir Path dir) throws IOException {
        Path f = dir.resolve("a.properties");
        Properties p = new Properties();
        p.setProperty("x", "1");
        SaveFile.store(f, p, null);
        p.setProperty("x", "2");
        SaveFile.store(f, p, null);                 // 1 は .bak に残る
        assertEquals("2", SaveFile.load(f).getProperty("x"));
        assertFalse(Files.exists(dir.resolve("a.properties.tmp")), "一時ファイルは残らない");

        Files.write(f, new byte[]{'\\', 'u', 'Z', 'Z'}); // 壊れたファイル
        assertEquals("1", SaveFile.load(f).getProperty("x"), "壊れていたらバックアップから読む");
    }

    @Test
    void settingsPersistAndClamp(@TempDir Path dir) {
        Path f = dir.resolve("settings.properties");
        Settings s = new Settings(f);
        assertFalse(s.isTutorialSeen());
        s.setBgmVolume(99);
        s.setReduceFlashes(true);
        s.setLang(Settings.Lang.EN);
        s.setTutorialSeen(true);
        Settings again = new Settings(f);
        assertEquals(Settings.VOLUME_MAX, again.getBgmVolume());
        assertTrue(again.isReduceFlashes());
        assertEquals(Settings.Lang.EN, again.getLang());
        assertTrue(again.isTutorialSeen());
    }

    private static GameResult result(Rule rule, double wpm, int combo, String rank, int jackpots,
                                     int supers, int chain, double elapsed, int[] ok, int[] miss) {
        return new GameResult(GameMode.ENGLISH, rule, Difficulty.NORMAL, 5000, wpm, 92, combo, 300, 20, 40,
                rank, jackpots, supers, chain, elapsed, new int[0], ok, miss);
    }

    @Test
    void statsFindWeakKeysAndUnlockAchievements(@TempDir Path dir) {
        Path f = dir.resolve("stats.properties");
        PlayStats st = new PlayStats(f);
        int[] ok = new int[GameResult.KEY_SLOTS];
        int[] miss = new int[GameResult.KEY_SLOTS];
        for (char c = 'a'; c <= 'z'; c++) { ok[c] = 50; miss[c] = 1; }
        miss['q'] = 20;  // q と z が苦手
        miss['z'] = 12;
        List<Achievement> got = st.record(result(Rule.SPRINT, 62, 120, "S", 2, 1, 3, 60, ok, miss), 2);
        assertTrue(got.contains(Achievement.FIRST_PLAY));
        assertTrue(got.contains(Achievement.COMBO_100));
        assertTrue(got.contains(Achievement.RANK_S));
        assertTrue(got.contains(Achievement.SUPER_BONUS));
        assertTrue(got.contains(Achievement.FEVER_CHAIN));
        assertTrue(got.contains(Achievement.WPM_60));
        assertFalse(got.contains(Achievement.WPM_90));

        List<Character> weak = st.weakKeys(3);
        assertEquals('q', weak.get(0));
        assertEquals('z', weak.get(1));
        assertTrue(st.weakness('q') > st.weakness('a'));

        // 保存されていて、2回目は同じ実績が出ない
        PlayStats again = new PlayStats(f);
        assertEquals(1, again.history().size());
        assertEquals(62, again.history().get(0).wpm(), 1e-9);
        assertTrue(again.isUnlocked(Achievement.RANK_S));
        List<Achievement> second = again.record(result(Rule.ENDLESS, 40, 10, "B", 0, 0, 0, 130, ok, miss), 2);
        assertFalse(second.contains(Achievement.FIRST_PLAY));
        assertTrue(second.contains(Achievement.ENDLESS_120));
        assertEquals(2, again.getPlays());
    }

    @Test
    void historyIsCapped(@TempDir Path dir) {
        PlayStats st = new PlayStats(dir.resolve("s.properties"));
        int[] z = new int[GameResult.KEY_SLOTS];
        for (int i = 0; i < PlayStats.HISTORY_MAX + 7; i++) st.record(result(Rule.SPRINT, i, 1, "C", 0, 0, 0, 60, z, z), 1);
        assertEquals(PlayStats.HISTORY_MAX, st.history().size());
        assertEquals(PlayStats.HISTORY_MAX + 6, st.history().get(PlayStats.HISTORY_MAX - 1).wpm(), 1e-9);
    }

    @Test
    void endlessRuleAddsTime() {
        assertTrue(Rule.ENDLESS.endless());
        assertTrue(Rule.ENDLESS.secondsPerWord() > 0);
        assertEquals(0, Rule.SPRINT.secondsPerWord(), 1e-9);
        assertEquals(60, Rule.WEAK_KEYS.startSeconds(), 1e-9);
    }

    @Test
    void highScoresAreSeparatedByRule(@TempDir Path dir) {
        HighScoreStore hs = new HighScoreStore(dir.resolve("h.properties"));
        int[] z = new int[GameResult.KEY_SLOTS];
        assertTrue(hs.submit(result(Rule.ENDLESS, 40, 10, "B", 0, 0, 0, 90, z, z)));
        assertEquals(0, hs.getBest(GameMode.ENGLISH, Difficulty.NORMAL));
        assertEquals(5000, hs.getBest(GameMode.ENGLISH, Difficulty.NORMAL, Rule.ENDLESS));
    }

    @Test
    void romajiNewSpellings() {
        assertTrue(WordProvider.isTypable(new Word("抹茶", "まっちゃ"), GameMode.JAPANESE));
        String[][] ok = {{"まっちゃ", "matcha"}, {"ぱっちり", "patchiri"}, {"くぁ", "kwa"}, {"ぐぁ", "gwa"}, {"ヵ", "xka"}};
        for (String[] c : ok) {
            RomajiJudge j = new RomajiJudge(new Word(c[0], c[0]));
            for (char ch : c[1].toCharArray()) {
                assertTrue(j.input(ch) != TypingJudge.Result.MISS, c[0] + " を " + c[1] + " で打てない");
            }
            assertTrue(j.isComplete(), c[0]);
        }
    }

    @Test
    void katakanaReadingIsKeptForDisplay() {
        List<Word> ws = WordProvider.parse(List.of("ネオン|ネオン", "寿司|すし"), GameMode.JAPANESE);
        assertEquals("ネオン", ws.get(0).reading(), "カタカナはカタカナのまま表示する");
        RomajiJudge j = new RomajiJudge(ws.get(0));
        assertEquals("neonn", j.remaining());
    }

    @Test
    void brokenLinesAreSkipped() {
        List<Word> ws = WordProvider.parse(List.of("|", "ok|おけ", "絵文字|😀", "ﾀﾞﾒ|ﾀﾞﾒ", "  "), GameMode.JAPANESE);
        assertEquals(1, ws.size());
        assertEquals("ok", ws.get(0).display());
        assertEquals(1, WordProvider.parse(List.of("hello", "naïve"), GameMode.ENGLISH).size());
    }

    @Test
    void weightedPickPrefersHeavyWords() {
        List<Word> all = new ArrayList<>();
        for (int i = 0; i < 50; i++) all.add(new Word("w" + i, "abcde"));
        all.add(new Word("target", "qqqqq"));
        WordProvider wp = new WordProvider(all, GameMode.ENGLISH, Difficulty.EASY, new Random(4));
        int hits = 0;
        for (int i = 0; i < 2000; i++) {
            if (wp.next(w -> w.display().equals("target") ? 30 : 1).display().equals("target")) hits++;
        }
        assertTrue(hits > 250, "重い単語がよく出る: " + hits);   // 重みなしなら約40回
    }
}
