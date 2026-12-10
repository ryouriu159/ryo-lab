package com.neontyper.core;

import java.nio.file.Path;
import java.util.Properties;

/**
 * プレイヤーの育成データ（経験値・レベル・選んでいる打鍵音）。
 * 保存先: セーブフォルダ/profile.properties
 *
 * 経験値は 1プレイごとに「正しく打った文字数 ＋ ボーナス1回につき 50」もらえる。
 * レベル L から L+1 に上がるのに必要な経験値は 300 × L（だんだん増える）。
 */
public class PlayerProfile {

    /** 1プレイ分の経験値を足した結果 */
    public record Gain(int xpGained, int levelBefore, int levelAfter, KeySound unlocked) {
        public boolean leveledUp() { return levelAfter > levelBefore; }
    }

    private static final int XP_PER_JACKPOT = 50;

    private final Path file;
    private final Properties props;

    public PlayerProfile() {
        this(SaveFile.dataDir().resolve("profile.properties"));
    }

    public PlayerProfile(Path file) {
        this.file = file;
        this.props = SaveFile.load(file);
    }

    public int getXp() {
        try {
            return Math.max(0, Integer.parseInt(props.getProperty("xp", "0")));
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    public int getLevel() { return levelOf(getXp()); }

    /** レベル L になるのに必要な累計経験値 */
    public static int xpForLevel(int level) {
        // 300×1 + 300×2 + … + 300×(L-1)
        return 150 * level * (level - 1);
    }

    public static int levelOf(int xp) {
        int level = 1;
        while (xpForLevel(level + 1) <= xp) level++;
        return level;
    }

    /** 今のレベルの中での進み具合（0〜1） */
    public double levelProgress() {
        int xp = getXp();
        int lv = levelOf(xp);
        int from = xpForLevel(lv);
        int to = xpForLevel(lv + 1);
        return (xp - from) / (double) (to - from);
    }

    /** 次のレベルまでに必要な経験値 */
    public int xpToNext() {
        int xp = getXp();
        return xpForLevel(levelOf(xp) + 1) - xp;
    }

    /** 1プレイの結果から経験値を足して保存する */
    public Gain addResult(GameResult r) {
        int gained = r.correctKeys() + r.jackpots() * XP_PER_JACKPOT;
        int before = getLevel();
        props.setProperty("xp", String.valueOf(getXp() + gained));
        int after = getLevel();
        KeySound unlocked = null;
        for (int lv = before + 1; lv <= after; lv++) {
            KeySound k = KeySound.unlockedExactlyAt(lv);
            if (k != null) unlocked = k;
        }
        save();
        return new Gain(gained, before, after, unlocked);
    }

    /** 選んでいる打鍵音（解放されていなければ NEON） */
    public KeySound getKeySound() {
        try {
            KeySound k = KeySound.valueOf(props.getProperty("keySound", "NEON"));
            return k.unlockedAt(getLevel()) ? k : KeySound.NEON;
        } catch (IllegalArgumentException e) {
            return KeySound.NEON;
        }
    }

    public void setKeySound(KeySound k) {
        props.setProperty("keySound", k.name());
        save();
    }

    private void save() {
        SaveFile.store(file, props, "NEON//TYPER player profile");
    }
}
