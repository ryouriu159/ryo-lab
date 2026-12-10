package com.neontyper.ui;

import javafx.scene.Parent;
import javafx.scene.input.KeyEvent;

/**
 * 画面（タイトル・難易度選択・ゲーム・リザルトなど）の共通インターフェース。
 * App が画面を切り替えるときに start() / dispose() を呼ぶ。
 */
public interface Screen {

    /** 画面のルートノード */
    Parent getRoot();

    /** 表示されたときに呼ばれる（アニメーション開始など） */
    default void start() {}

    /** キーが押されたとき（Enter・Esc・矢印など） */
    default void onKeyPressed(KeyEvent e) {}

    /** 文字が入力されたとき（タイピング用） */
    default void onKeyTyped(KeyEvent e) {}

    /** ウィンドウが別のアプリに切り替わったとき（プレイ中なら一時停止する） */
    default void onFocusLost() {}

    /** この画面で流す BGM（null なら画面側で自分で管理する） */
    default SoundManager.Bgm bgm() { return SoundManager.Bgm.MENU; }

    /** 別の画面に切り替わるときに呼ばれる（タイマー停止など） */
    default void dispose() {}
}
