package com.neontyper.core;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** ローマ字判定のテスト。いろいろな打ち方で最後まで打てるかを確認する */
class RomajiJudgeTest {

    /** すべて正しく打てて、最後が COMPLETE になるか */
    private static void assertTypable(String reading, String romaji) {
        RomajiJudge j = new RomajiJudge(new Word(reading, reading));
        TypingJudge.Result last = null;
        for (char c : romaji.toCharArray()) {
            last = j.input(c);
            assertTrue(last != TypingJudge.Result.MISS,
                    () -> "「" + reading + "」を " + romaji + " で打つと途中でミスになった（typed=" + j.typed() + "）");
        }
        assertEquals(TypingJudge.Result.COMPLETE, last, reading + " / " + romaji);
    }

    /** 途中でミスになる打ち方 */
    private static void assertMissAt(String reading, String romaji, int missIndex) {
        RomajiJudge j = new RomajiJudge(new Word(reading, reading));
        for (int i = 0; i < romaji.length(); i++) {
            TypingJudge.Result r = j.input(romaji.charAt(i));
            if (i == missIndex) {
                assertEquals(TypingJudge.Result.MISS, r);
                return;
            }
            assertTrue(r != TypingJudge.Result.MISS);
        }
    }

    @Test
    void shiAndSi() {
        assertTypable("すし", "sushi");
        assertTypable("すし", "susi");
        assertTypable("すし", "suci");
    }

    @Test
    void tsuAndTu() {
        assertTypable("つきよ", "tsukiyo");
        assertTypable("つきよ", "tukiyo");
    }

    @Test
    void nAndNn() {
        assertTypable("しんぶん", "shinbunn");
        assertTypable("しんぶん", "sinnbunn");
        assertTypable("しんぶん", "shinbuxn");
        // 語尾の「ん」は n 1回では終わらない
        RomajiJudge j = new RomajiJudge(new Word("ほん", "ほん"));
        j.input('h'); j.input('o');
        assertEquals(TypingJudge.Result.CORRECT, j.input('n'));
        assertEquals(TypingJudge.Result.COMPLETE, j.input('n'));
    }

    @Test
    void nBeforeVowelNeedsNn() {
        assertTypable("かんい", "kanni");
        assertMissAt("かんい", "kani", 3);
        assertTypable("でんのう", "dennnou");
    }

    @Test
    void smallTsu() {
        assertTypable("きって", "kitte");
        assertTypable("きって", "kixtute");
        assertTypable("きって", "kiltsute");
        assertTypable("しっぷう", "shippuu");
    }

    @Test
    void youon() {
        assertTypable("ちゃ", "cha");
        assertTypable("ちゃ", "tya");
        assertTypable("ちゃ", "tixya");
        assertTypable("じゃ", "ja");
        assertTypable("じゃ", "zya");
        assertTypable("しょうげき", "shougeki");
        assertTypable("しょうげき", "syougeki");
    }

    @Test
    void katakanaAndChoon() {
        assertTypable(RomajiJudge.toHiragana("コーヒー"), "ko-hi-");
        assertTypable(RomajiJudge.toHiragana("セキュリティ"), "sekyuritexi");
        assertTypable(RomajiJudge.toHiragana("セキュリティ"), "sekyurithi");
    }

    @Test
    void remainingGuideFollowsInput() {
        RomajiJudge j = new RomajiJudge(new Word("し", "し"));
        assertEquals("shi", j.remaining());
        j.input('s');
        assertEquals("hi", j.remaining());
        j.input('i'); // si でも OK
        assertTrue(j.isComplete());
        assertEquals("si", j.typed());
    }

    @Test
    void wrongKeyIsMiss() {
        assertMissAt("ねこ", "nwko", 1);
    }
}
