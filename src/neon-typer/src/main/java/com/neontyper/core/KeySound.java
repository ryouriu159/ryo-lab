package com.neontyper.core;

/**
 * 打鍵音のセット。プレイヤーレベルが上がると解放される（やり込みのご褒美）。
 * 音そのものは ui.SoundManager が合成する。ここでは名前と解放レベルだけを持つ。
 */
public enum KeySound {
    NEON("NEON", "ネオン", 1),
    CHIME("CHIME", "チャイム", 3),
    BIT8("8-BIT", "ファミコン風", 5),
    CRYSTAL("CRYSTAL", "クリスタル", 8),
    PACHI("PACHI", "玉はじき", 12);

    private final String label;
    private final String description;
    private final int unlockLevel;

    KeySound(String label, String description, int unlockLevel) {
        this.label = label;
        this.description = description;
        this.unlockLevel = unlockLevel;
    }

    public String label() { return label; }
    public String description() { return description; }
    public int unlockLevel() { return unlockLevel; }

    public boolean unlockedAt(int level) { return level >= unlockLevel; }

    /** このレベルにちょうど上がったときに解放されるもの（なければ null） */
    public static KeySound unlockedExactlyAt(int level) {
        for (KeySound k : values()) {
            if (k.unlockLevel == level && level > 1) return k;
        }
        return null;
    }
}
