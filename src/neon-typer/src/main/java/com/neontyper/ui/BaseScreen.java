package com.neontyper.ui;

import com.neontyper.App;
import javafx.animation.AnimationTimer;
import javafx.scene.Parent;
import javafx.scene.layout.Pane;
import javafx.scene.layout.StackPane;
import javafx.scene.paint.Color;
import javafx.scene.text.Text;

/**
 * メニュー系の画面（設定・遊び方・記録・クレジット・注意書き）の共通部分。
 * 背景 → ビネット → 背面エフェクト → HUDフレーム → layer（各画面の中身）→ 前面エフェクト → 走査線 の順に重ねる。
 */
public abstract class BaseScreen implements Screen {

    protected final App app;
    protected final SoundManager sound;
    protected final StackPane root = NeonStyle.createRoot();
    protected final Pane layer = NeonStyle.fixedPane();
    protected final NeonBackground background = new NeonBackground();
    protected final EffectManager effects = new EffectManager();
    protected double clock;
    private AnimationTimer loop;

    protected BaseScreen(App app, Color theme, String topRight, String bottomLeft, String bottomRight) {
        this.app = app;
        this.sound = app.sound();
        Pane frame = NeonStyle.hudFrame(NeonStyle.CYAN, "NEON//TYPER", topRight, bottomLeft, bottomRight);
        root.getChildren().addAll(background.getCanvas(), NeonStyle.vignette(), effects.getBackLayer(),
                frame, layer, effects.getFrontLayer(), NeonStyle.scanlines());
        background.setTheme(theme);
        background.setSpeed(0.35);
        background.setGridAlpha(0.45);
    }

    /** 見出し（小さなラベル＋大きなタイトル） */
    protected static javafx.scene.layout.VBox header(String step, String title, String sub) {
        Text s = NeonStyle.label(step, NeonStyle.CYAN);
        Text t = new Text(title);
        t.setFont(NeonStyle.displayItalic(56));
        t.setFill(Color.WHITE);
        t.setEffect(NeonStyle.glow(NeonStyle.CYAN, 16));
        javafx.scene.layout.VBox box = new javafx.scene.layout.VBox(2, s, t);
        if (sub != null) {
            Text d = new Text(sub);
            d.setFont(NeonStyle.jpLight(15));
            d.setFill(NeonStyle.withAlpha(NeonStyle.TEXT, 0.65));
            box.getChildren().add(d);
        }
        box.setLayoutX(96);
        box.setLayoutY(64);
        return box;
    }

    @Override
    public Parent getRoot() { return root; }

    @Override
    public void start() {
        loop = new AnimationTimer() {
            private long last = -1;

            @Override
            public void handle(long now) {
                double dt = last < 0 ? 0 : Math.min(0.05, (now - last) / 1e9);
                last = now;
                clock += dt;
                background.update(dt);
                effects.update(dt);
                tick(dt);
            }
        };
        loop.start();
    }

    /** 毎フレームの追加処理（必要な画面だけ上書きする） */
    protected void tick(double dt) {}

    @Override
    public void dispose() {
        if (loop != null) loop.stop();
    }
}
