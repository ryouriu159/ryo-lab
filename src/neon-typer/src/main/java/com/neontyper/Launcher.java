package com.neontyper;

import javafx.application.Application;

/**
 * IDE（IntelliJ / Eclipse）から実行するための起動クラス。
 * Application を継承しないクラスから起動すると、JavaFX のモジュール設定なしでも動く。
 */
public final class Launcher {
    public static void main(String[] args) {
        Application.launch(App.class, args);
    }
}
