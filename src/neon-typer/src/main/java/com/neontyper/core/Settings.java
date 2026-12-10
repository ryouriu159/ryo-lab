package com.neontyper.core;

import java.nio.file.Path;
import java.util.Properties;

/**
 * 設定（音量・点滅の軽減・全画面・言語・チュートリアル既読）。
 * 保存先: セーブフォルダ/settings.properties。値を変えるとすぐ保存される。
 */
public class Settings {

    /** 表示言語 */
    public enum Lang { JA, EN }

    public static final int VOLUME_MAX = 10;

    private final Path file;
    private int bgmVolume;
    private int sfxVolume;
    private boolean reduceFlashes;
    private boolean fullscreen;
    private Lang lang;
    private boolean tutorialSeen;

    public Settings() {
        this(SaveFile.dataDir().resolve("settings.properties"));
    }

    public Settings(Path file) {
        this.file = file;
        Properties p = SaveFile.load(file);
        bgmVolume = clamp(SaveFile.getInt(p, "bgmVolume", 6));
        sfxVolume = clamp(SaveFile.getInt(p, "sfxVolume", 8));
        reduceFlashes = Boolean.parseBoolean(p.getProperty("reduceFlashes", "false"));
        fullscreen = Boolean.parseBoolean(p.getProperty("fullscreen", "false"));
        try {
            lang = Lang.valueOf(p.getProperty("lang", "JA"));
        } catch (IllegalArgumentException e) {
            lang = Lang.JA;
        }
        tutorialSeen = Boolean.parseBoolean(p.getProperty("tutorialSeen", "false"));
    }

    private static int clamp(int v) {
        return Math.max(0, Math.min(VOLUME_MAX, v));
    }

    public int getBgmVolume() { return bgmVolume; }
    public int getSfxVolume() { return sfxVolume; }
    public boolean isReduceFlashes() { return reduceFlashes; }
    public boolean isFullscreen() { return fullscreen; }
    public Lang getLang() { return lang; }
    public boolean isTutorialSeen() { return tutorialSeen; }

    public void setBgmVolume(int v) { bgmVolume = clamp(v); save(); }
    public void setSfxVolume(int v) { sfxVolume = clamp(v); save(); }
    public void setReduceFlashes(boolean b) { reduceFlashes = b; save(); }
    public void setFullscreen(boolean b) { fullscreen = b; save(); }
    public void setLang(Lang l) { lang = l; save(); }
    public void setTutorialSeen(boolean b) { tutorialSeen = b; save(); }

    private void save() {
        Properties p = new Properties();
        p.setProperty("bgmVolume", String.valueOf(bgmVolume));
        p.setProperty("sfxVolume", String.valueOf(sfxVolume));
        p.setProperty("reduceFlashes", String.valueOf(reduceFlashes));
        p.setProperty("fullscreen", String.valueOf(fullscreen));
        p.setProperty("lang", lang.name());
        p.setProperty("tutorialSeen", String.valueOf(tutorialSeen));
        SaveFile.store(file, p, "NEON//TYPER settings");
    }
}
