package com.neontyper.ui;

import com.neontyper.core.Settings;

/**
 * 表示言語の切り替え（日本語 / English）。
 * 画面の文字は T.t("日本語", "English") のように両方を並べて書き、今の言語の方が使われる。
 * 言語は設定画面で切り替えられ、App が起動時に setLang を呼ぶ。
 */
public final class T {

    private static Settings.Lang lang = Settings.Lang.JA;

    private T() {}

    public static void setLang(Settings.Lang l) { lang = l; }

    public static Settings.Lang lang() { return lang; }

    public static boolean en() { return lang == Settings.Lang.EN; }

    /** 今の言語の文字列 */
    public static String t(String ja, String en) { return lang == Settings.Lang.EN ? en : ja; }
}
