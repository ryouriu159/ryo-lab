package com.neontyper.core;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** スコア計算・単語読み込みのテスト */
class ScoreManagerTest {

    @Test
    void multiplierAndLevelGoUpWithCombo() {
        ScoreManager s = new ScoreManager(Difficulty.NORMAL);
        int milestone = 0;
        for (int i = 0; i < 10; i++) milestone = s.onCorrect();
        assertEquals(10, milestone);
        assertEquals(2, s.multiplier());
        assertEquals(1, s.comboLevel());

        for (int i = 0; i < 15; i++) s.onCorrect();
        assertEquals(3, s.multiplier());
        for (int i = 0; i < 25; i++) s.onCorrect();
        assertEquals(5, s.multiplier());
        for (int i = 0; i < 50; i++) s.onCorrect();
        assertEquals(4, s.comboLevel());
    }

    @Test
    void missBreaksCombo() {
        ScoreManager s = new ScoreManager(Difficulty.EASY);
        for (int i = 0; i < 12; i++) s.onCorrect();
        s.onMiss();
        assertEquals(0, s.getCombo());
        assertEquals(1, s.multiplier());
        assertEquals(12, s.getMaxCombo());
        assertEquals(12 * 100.0 / 13, s.accuracy(), 0.001);
    }

    @Test
    void judgement() {
        ScoreManager s = new ScoreManager(Difficulty.NORMAL);
        assertEquals(ScoreManager.Judgement.PERFECT, s.onWordComplete(10, 1.0));
        assertEquals(ScoreManager.Judgement.GREAT, s.onWordComplete(10, 10.0));
        s.onMiss();
        assertEquals(ScoreManager.Judgement.GOOD, s.onWordComplete(10, 1.0));
    }

    @Test
    void wordsAreLoadedFromFiles() {
        for (GameMode m : GameMode.values()) {
            List<Word> all = WordProvider.load(m);
            assertTrue(all.size() > 30, m + " の単語が少なすぎる");
            for (Difficulty d : Difficulty.values()) {
                assertTrue(new WordProvider(all, m, d).size() >= 10, m + "/" + d + " の単語が少なすぎる");
            }
        }
    }

    @Test
    void everyJapaneseWordIsTypable() {
        // 単語リストの全単語が、表示されるガイド通りに打ち切れるか
        for (Word w : WordProvider.load(GameMode.JAPANESE)) {
            RomajiJudge j = new RomajiJudge(w);
            String guide = j.remaining();
            for (char c : guide.toCharArray()) {
                assertTrue(j.input(c) != TypingJudge.Result.MISS, w + " をガイド " + guide + " で打てない");
            }
            assertTrue(j.isComplete(), w.toString());
        }
    }
}
