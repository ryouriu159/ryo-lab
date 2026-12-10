package com.neontyper.ui;

import com.neontyper.App;
import javafx.animation.AnimationTimer;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.Parent;
import javafx.scene.effect.BlendMode;
import javafx.scene.input.KeyEvent;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Pane;
import javafx.scene.layout.StackPane;
import javafx.scene.layout.VBox;
import javafx.scene.paint.Color;
import javafx.scene.shape.Rectangle;
import javafx.scene.text.Text;

import java.util.Random;

/**
 * タイトル画面。
 * 左寄せの大きなロゴ（ときどきグリッチ）、地平線に沈む太陽、下を流れるティッカー。
 */
public class TitleScene implements Screen {

    private static final Color THEME = Color.web("#b14cff");
    private static final String TICKER = "TYPE FAST  //  FEEL EVERYTHING  //  COMBO x5  //  "
            + "JAPANESE + ENGLISH  //  BONUS WORDS  //  FEVER  //  ";

    private final App app;
    private final SoundManager sound;
    private final StackPane root = NeonStyle.createRoot();
    private final NeonBackground background = new NeonBackground();
    private final EffectManager effects = new EffectManager();
    private final Random rnd = new Random();

    private final Text titleMain;
    private final Text titleCyan;
    private final Text titleMagenta;
    private final StackPane titleBox;
    private final HBox cta;
    private final Text ticker;
    private final double tickerWidth;

    private AnimationTimer loop;
    private double clock;
    private double glitchTimer = 1.2;
    private double glitchLeft;
    private double sparkleTimer;

    public TitleScene(App app, SoundManager sound) {
        this.app = app;
        this.sound = sound;

        Pane layer = NeonStyle.fixedPane();

        // ---- 左のブロック ----
        Text index = NeonStyle.label("01 — TYPING ACTION — v" + App.VERSION, NeonStyle.CYAN);

        // ロゴ：マゼンタ・シアンのズレた影を重ねてグリッチ風に
        String title = "NEON\n//TYPER";
        titleMagenta = logoLayer(title, NeonStyle.MAGENTA);
        titleCyan = logoLayer(title, NeonStyle.CYAN);
        titleMain = logoLayer(title, NeonStyle.TEXT);
        titleMain.setFill(Color.WHITE);
        titleMain.setEffect(NeonStyle.glow(NeonStyle.CYAN, 30));
        titleMagenta.setBlendMode(BlendMode.ADD);
        titleCyan.setBlendMode(BlendMode.ADD);
        titleBox = new StackPane(titleMagenta, titleCyan, titleMain);
        titleBox.setAlignment(Pos.TOP_LEFT);

        Text tagline = new Text(T.t("打鍵が、光になる。", "Every keystroke becomes light."));
        tagline.setFont(T.en() ? NeonStyle.displayItalic(30) : NeonStyle.jp(30));
        tagline.setFill(NeonStyle.TEXT);
        Text sub = new Text(T.t("打って、つないで、光らせろ。", "Type it. Chain it. Light it up."));
        sub.setFont(NeonStyle.jpLight(16));
        sub.setFill(NeonStyle.withAlpha(NeonStyle.TEXT, 0.6));

        // 「PRESS ENTER」ボタン
        Text ctaText = new Text("PRESS ENTER");
        ctaText.setFont(NeonStyle.display(20));
        ctaText.setFill(Color.WHITE);
        Text arrow = new Text("→");
        arrow.setFont(NeonStyle.display(20));
        arrow.setFill(NeonStyle.CYAN);
        cta = new HBox(18, ctaText, arrow);
        cta.setAlignment(Pos.CENTER);
        cta.setPadding(new Insets(12, 26, 12, 26));
        cta.setStyle("-fx-border-color: " + NeonStyle.rgba(NeonStyle.CYAN, 0.9) + "; -fx-border-width: 1.5;"
                + "-fx-background-color: " + NeonStyle.rgba(NeonStyle.CYAN, 0.08) + ";");
        cta.setEffect(NeonStyle.glow(NeonStyle.CYAN, 14));
        cta.setMaxWidth(HBox.USE_PREF_SIZE);

        // メニュー（キーで直接選ぶ）
        HBox menu = new HBox(10,
                keyChip("H", T.t("遊び方", "HOW TO PLAY")),
                keyChip("R", T.t("記録", "RECORDS")),
                keyChip("S", T.t("設定", "SETTINGS")),
                keyChip("ESC", T.t("終了", "QUIT")));

        menu.setAlignment(Pos.CENTER_LEFT);
        menu.setFillHeight(false);
        HBox ctaRow = new HBox(28, cta, menu);
        ctaRow.setAlignment(Pos.CENTER_LEFT);
        ctaRow.setFillHeight(false);
        VBox left = new VBox(0, index, spacer(18), titleBox, spacer(26), tagline, spacer(6), sub, spacer(30), ctaRow);
        left.setLayoutX(96);
        left.setLayoutY(96);
        layer.getChildren().add(left);

        // ---- 右下の仕様リスト ----
        VBox specs = new VBox(8,
                spec("MODES", "02"), spec("RULES", "03"), spec("LEVELS", "03"), spec("MAX MULTIPLIER", "x10"));
        specs.setLayoutX(NeonStyle.WIDTH - 96 - 240);
        specs.setLayoutY(470);
        layer.getChildren().add(specs);

        // ---- 下を流れるティッカー ----
        ticker = new Text(TICKER.repeat(4));
        ticker.setFont(NeonStyle.mono(14));
        ticker.setFill(NeonStyle.withAlpha(NeonStyle.TEXT, 0.45));
        Text one = new Text(TICKER);
        one.setFont(NeonStyle.mono(14));
        tickerWidth = one.getLayoutBounds().getWidth(); // 1周分の幅（ここまで流したら先頭に戻す）
        Pane tickerPane = new Pane(ticker);
        tickerPane.setLayoutX(NeonStyle.INSET + 1);
        tickerPane.setLayoutY(NeonStyle.HEIGHT - NeonStyle.INSET - 40);
        tickerPane.setPrefSize(NeonStyle.WIDTH - NeonStyle.INSET * 2 - 2, 24);
        tickerPane.setClip(new Rectangle(NeonStyle.WIDTH - NeonStyle.INSET * 2 - 2, 24));
        ticker.setLayoutY(16);
        layer.getChildren().add(tickerPane);

        Pane frame = NeonStyle.hudFrame(NeonStyle.CYAN, "NEON//TYPER", "v" + App.VERSION,
                "ENTER = START   H = HOW TO   R = RECORDS   S = SETTINGS", "F11 = FULLSCREEN   ESC = EXIT");

        root.getChildren().addAll(background.getCanvas(), NeonStyle.vignette(), effects.getBackLayer(),
                frame, layer, effects.getFrontLayer(), NeonStyle.scanlines());
        root.setOnMouseClicked(e -> next());

        background.setTheme(THEME);
        background.setSun(true, 930);
        background.setSpeed(0.45);
        background.setAutoPulse(0.6);
    }

    private static Text logoLayer(String s, Color c) {
        Text t = new Text(s);
        t.setFont(NeonStyle.displayItalic(150));
        t.setFill(c);
        t.setLineSpacing(-48);
        return t;
    }

    private static HBox keyChip(String key, String label) {
        Text k = new Text(key);
        k.setFont(NeonStyle.display(13));
        k.setFill(NeonStyle.BG);
        StackPane kb = new StackPane(k);
        kb.setPadding(new Insets(2, 7, 2, 7));
        kb.setStyle("-fx-background-color: " + NeonStyle.rgba(NeonStyle.TEXT, 0.85) + "; -fx-background-radius: 3;");
        Text l = new Text(label);
        l.setFont(T.en() ? NeonStyle.display(13) : NeonStyle.jp(13));
        l.setFill(NeonStyle.withAlpha(NeonStyle.TEXT, 0.75));
        HBox h = new HBox(7, kb, l);
        h.setAlignment(Pos.CENTER_LEFT);
        h.setFillHeight(false);
        kb.setMaxHeight(javafx.scene.layout.Region.USE_PREF_SIZE);
        h.setPadding(new Insets(0, 8, 0, 0));
        return h;
    }

    private static HBox spec(String label, String value) {
        Text l = NeonStyle.label(label);
        Text v = new Text(value);
        v.setFont(NeonStyle.display(18));
        v.setFill(NeonStyle.TEXT);
        javafx.scene.layout.Region s = new javafx.scene.layout.Region();
        HBox.setHgrow(s, javafx.scene.layout.Priority.ALWAYS);
        HBox row = new HBox(l, s, v);
        row.setAlignment(Pos.CENTER_LEFT);
        row.setPrefWidth(240);
        row.setStyle("-fx-border-color: transparent transparent " + NeonStyle.rgba(Color.WHITE, 0.14)
                + " transparent; -fx-padding: 0 0 6 0;");
        return row;
    }

    private static javafx.scene.layout.Region spacer(double h) {
        javafx.scene.layout.Region r = new javafx.scene.layout.Region();
        r.setMinHeight(h);
        r.setPrefHeight(h);
        return r;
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
                tick(dt);
            }
        };
        loop.start();
    }

    private void tick(double dt) {
        clock += dt;
        background.update(dt);
        effects.update(dt);

        // ときどき激しくグリッチ
        glitchTimer -= dt;
        if (glitchTimer <= 0) {
            glitchLeft = 0.16;
            glitchTimer = 1.4 + rnd.nextDouble() * 2.6;
        }
        if (glitchLeft > 0) {
            glitchLeft -= dt;
            titleMagenta.setTranslateX((rnd.nextDouble() - 0.5) * 30);
            titleMagenta.setTranslateY((rnd.nextDouble() - 0.5) * 8);
            titleCyan.setTranslateX((rnd.nextDouble() - 0.5) * 30);
            titleMain.setTranslateX((rnd.nextDouble() - 0.5) * 8);
        } else {
            titleMagenta.setTranslateX(-4 + Math.sin(clock * 2) * 2);
            titleMagenta.setTranslateY(0);
            titleCyan.setTranslateX(4 - Math.sin(clock * 2) * 2);
            titleMain.setTranslateX(0);
        }

        // 鼓動に合わせて CTA が呼吸する
        cta.setOpacity(0.55 + 0.45 * Math.abs(Math.sin(clock * 2.6)));

        // ティッカーを左へ流す
        ticker.setLayoutX(-((clock * 40) % tickerWidth));

        // 太陽のまわりで火花
        sparkleTimer -= dt;
        if (sparkleTimer <= 0) {
            sparkleTimer = 0.3;
            effects.sparkle(780 + rnd.nextDouble() * 300, 200 + rnd.nextDouble() * 160,
                    rnd.nextBoolean() ? NeonStyle.GOLD : NeonStyle.MAGENTA, 5);
        }
    }

    /** はじめての人には、難易度選択の前に遊び方を見せる */
    private void next() {
        sound.play(SoundManager.Sfx.CONFIRM);
        if (!app.settings().isTutorialSeen()) app.showHowTo(app::showDifficulty);
        else app.showDifficulty();
    }

    @Override
    public void onKeyPressed(KeyEvent e) {
        switch (e.getCode()) {
            case ENTER, SPACE -> next();
            case H -> { sound.play(SoundManager.Sfx.CONFIRM); app.showHowTo(app::showTitle); }
            case R -> { sound.play(SoundManager.Sfx.CONFIRM); app.showStats(); }
            case S -> { sound.play(SoundManager.Sfx.CONFIRM); app.showSettings(); }
            case ESCAPE -> app.quit();
            default -> { }
        }
    }

    @Override
    public void dispose() {
        if (loop != null) loop.stop();
    }
}
