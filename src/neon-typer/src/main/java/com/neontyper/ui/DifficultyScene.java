package com.neontyper.ui;

import com.neontyper.App;
import com.neontyper.core.Difficulty;
import com.neontyper.core.GameMode;
import com.neontyper.core.HighScoreStore;
import com.neontyper.core.KeySound;
import com.neontyper.core.PlayerProfile;
import com.neontyper.core.Rule;
import javafx.animation.PauseTransition;
import javafx.animation.AnimationTimer;
import javafx.animation.Interpolator;
import javafx.animation.KeyFrame;
import javafx.animation.KeyValue;
import javafx.animation.Timeline;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.Parent;
import javafx.scene.input.KeyCode;
import javafx.scene.input.KeyEvent;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Pane;
import javafx.scene.layout.Priority;
import javafx.scene.layout.Region;
import javafx.scene.layout.StackPane;
import javafx.scene.layout.VBox;
import javafx.scene.paint.Color;
import javafx.scene.shape.Rectangle;
import javafx.scene.text.Text;
import javafx.util.Duration;

import java.util.ArrayList;
import java.util.List;

/**
 * モード（日本語/英語）と難易度（EASY/NORMAL/HARD）の選択画面。
 * 選んだカードは浮き上がって発光し、背景の色もその難易度の色に変わる。
 */
public class DifficultyScene implements Screen {

    /** 難易度ごとのテーマ色 */
    private static final Color[] DIFF_COLORS = {NeonStyle.CYAN, NeonStyle.MAGENTA, NeonStyle.RED};
    private static final String[] LENGTH_TEXT = {"SHORT", "MEDIUM", "LONG"};
    private static final double CARD_W = 340;
    private static final double CARD_H = 330;

    private final App app;
    private final SoundManager sound;
    private final HighScoreStore highScores;
    private final StackPane root = NeonStyle.createRoot();
    private final NeonBackground background = new NeonBackground();
    private final EffectManager effects = new EffectManager();

    private final GameMode[] modes = GameMode.values();
    private final Difficulty[] diffs = Difficulty.values();
    private final Rule[] rules = Rule.values();
    // 前回の選択を覚えておく（リザルトから戻ったときに同じ場所にいる）
    private static int modeIndex = 0;
    private static int diffIndex = 1;
    private static int ruleIndex = 0;
    private final List<StackPane> ruleSegments = new ArrayList<>();
    private final List<Text> ruleTexts = new ArrayList<>();
    private final Text ruleNote = new Text();

    private final List<StackPane> modeSegments = new ArrayList<>();
    private final List<Text> modeTexts = new ArrayList<>();
    private final List<StackPane> cards = new ArrayList<>();
    private final List<Region> cardFrames = new ArrayList<>();
    private final List<Rectangle> cardAccents = new ArrayList<>();
    private final List<Text> cardNames = new ArrayList<>();
    private final List<Text> cardBests = new ArrayList<>();
    private final List<Timeline> cardLifts = new ArrayList<>();
    private AnimationTimer loop;
    private final PlayerProfile profile;
    private final Text soundName = new Text();
    private final Text soundNote = new Text();
    private KeySound soundChoice;

    public DifficultyScene(App app, SoundManager sound, HighScoreStore highScores, PlayerProfile profile) {
        this.app = app;
        this.sound = sound;
        this.highScores = highScores;
        this.profile = profile;
        this.soundChoice = profile.getKeySound();

        Pane layer = NeonStyle.fixedPane();

        // ---- 見出し ----
        Text step = NeonStyle.label("STEP 02", NeonStyle.CYAN);
        Text title = new Text("SELECT MODE");
        title.setFont(NeonStyle.displayItalic(64));
        title.setFill(Color.WHITE);
        title.setEffect(NeonStyle.glow(NeonStyle.CYAN, 18));
        Text sub = new Text(T.t("モード・ルール・難易度を選んでください", "Choose a mode, rule and difficulty"));
        sub.setFont(NeonStyle.jpLight(15));
        sub.setFill(NeonStyle.withAlpha(NeonStyle.TEXT, 0.6));
        VBox header = new VBox(4, step, title, sub);
        header.setLayoutX(96);
        header.setLayoutY(70);
        layer.getChildren().add(header);

        // ---- ルール切り替え ----
        HBox ruleSeg = new HBox(0);
        for (int i = 0; i < rules.length; i++) {
            final int idx = i;
            Text t = new Text(ruleName(rules[i]));
            t.setFont(NeonStyle.display(14));
            StackPane seg = new StackPane(t);
            seg.setPrefSize(132, 32);
            seg.setOnMouseClicked(e -> { ruleIndex = idx; refresh(true); });
            ruleTexts.add(t);
            ruleSegments.add(seg);
            ruleSeg.getChildren().add(seg);
        }
        ruleNote.setFont(NeonStyle.jpLight(13));
        ruleNote.setFill(NeonStyle.withAlpha(NeonStyle.TEXT, 0.6));
        HBox ruleRow = new HBox(14, NeonStyle.label("RULE  [ R ]"), ruleSeg, ruleNote);
        ruleRow.setAlignment(Pos.CENTER_LEFT);
        ruleRow.setLayoutX(96);
        ruleRow.setLayoutY(200);
        layer.getChildren().add(ruleRow);

        // ---- モード切り替え（セグメントボタン） ----
        HBox segment = new HBox(0);
        for (int i = 0; i < modes.length; i++) {
            final int idx = i;
            Text t = new Text(modes[i] == GameMode.JAPANESE ? T.t("日本語（ローマ字）", "JAPANESE") : "ENGLISH");
            t.setFont(NeonStyle.jp(17));
            StackPane seg = new StackPane(t);
            seg.setPrefSize(220, 48);
            seg.setOnMouseClicked(e -> { modeIndex = idx; refresh(true); });
            modeTexts.add(t);
            modeSegments.add(seg);
            segment.getChildren().add(seg);
        }
        VBox modeBox = new VBox(8, NeonStyle.label("MODE   [ TAB ]"), segment);
        modeBox.setAlignment(Pos.TOP_RIGHT);
        modeBox.setLayoutX(NeonStyle.WIDTH - 96 - 440);
        modeBox.setLayoutY(104);
        layer.getChildren().add(modeBox);

        // ---- 難易度カード ----
        double gap = 34;
        double startX = (NeonStyle.WIDTH - (CARD_W * 3 + gap * 2)) / 2;
        for (int i = 0; i < diffs.length; i++) {
            StackPane card = buildCard(i);
            card.setLayoutX(startX + i * (CARD_W + gap));
            card.setLayoutY(256);
            layer.getChildren().add(card);
        }

        // ---- プレイヤーレベルと打鍵音の選択 ----
        Text lv = new Text("LV " + profile.getLevel());
        lv.setFont(NeonStyle.displayItalic(24));
        lv.setFill(Color.WHITE);
        lv.setEffect(NeonStyle.glow(NeonStyle.CYAN, 10));
        Rectangle lvTrack = new Rectangle(140, 4, NeonStyle.LINE);
        Rectangle lvFill = new Rectangle(140 * profile.levelProgress(), 4, NeonStyle.CYAN);
        Pane lvBar = new Pane(lvTrack, lvFill);
        lvBar.setPrefSize(140, 4);
        lvBar.setMaxSize(140, 4);
        Text toNext = NeonStyle.label("NEXT " + profile.xpToNext() + " XP");
        HBox lvRow = new HBox(12, lv, lvBar, toNext);
        lvRow.setAlignment(Pos.CENTER_LEFT);

        soundName.setFont(NeonStyle.displayItalic(22));
        soundNote.setFont(NeonStyle.jpLight(14));
        HBox soundRow = new HBox(12, NeonStyle.label("KEY SOUND   [ K ]"), soundName, soundNote);
        soundRow.setAlignment(Pos.CENTER_LEFT);
        Region bs = new Region();
        HBox.setHgrow(bs, Priority.ALWAYS);
        HBox bottom = new HBox(lvRow, bs, soundRow);
        bottom.setAlignment(Pos.CENTER_LEFT);
        bottom.setLayoutX(96);
        bottom.setLayoutY(624);
        bottom.setPrefWidth(NeonStyle.WIDTH - 192);
        layer.getChildren().add(bottom);
        renderSound();

        Pane frame = NeonStyle.hudFrame(NeonStyle.CYAN, "NEON//TYPER", "02 / SELECT",
                "< >  DIFFICULTY   TAB  MODE   R  RULE   K  SOUND", "ENTER = START   ESC = BACK");

        root.getChildren().addAll(background.getCanvas(), NeonStyle.vignette(), effects.getBackLayer(),
                frame, layer, effects.getFrontLayer(), NeonStyle.scanlines());
        background.setSpeed(0.6);
        background.setAutoPulse(0.75);
        background.setGridAlpha(0.7);
        refresh(false);
    }

    private StackPane buildCard(int i) {
        Difficulty d = diffs[i];

        Text num = NeonStyle.label(String.format("%02d", i + 1));
        Text name = new Text(d.label());
        name.setFont(NeonStyle.displayItalic(52));
        Text desc = new Text(description(d));
        desc.setFont(NeonStyle.jpLight(15));
        desc.setFill(NeonStyle.withAlpha(NeonStyle.TEXT, 0.75));

        VBox specs = new VBox(8,
                specRow("WORD LENGTH", LENGTH_TEXT[i]),
                specRow("SCORE RATE", String.format("x%.1f", d.scoreFactor())),
                specRow("MISS PENALTY", d.hasMissPenalty() ? "-30" : "NONE"));

        Text best = new Text();
        best.setFont(NeonStyle.display(34));
        best.setFill(NeonStyle.TEXT);
        VBox bestBox = new VBox(0, NeonStyle.label("BEST SCORE"), best);

        VBox body = new VBox(10, num, name, desc, NeonStyle.rule(CARD_W - 56), specs,
                NeonStyle.rule(CARD_W - 56), bestBox);
        body.setPadding(new Insets(26, 28, 24, 28));

        Region frame = new Region();
        Rectangle accent = new Rectangle(CARD_W, 4);
        StackPane.setAlignment(accent, Pos.TOP_CENTER);

        StackPane card = new StackPane(frame, accent, body);
        card.setPrefSize(CARD_W, CARD_H);
        card.setMinSize(CARD_W, CARD_H);
        card.setMaxSize(CARD_W, CARD_H);
        card.setOnMouseClicked(e -> {
            if (diffIndex == i) startGame();
            else { diffIndex = i; refresh(true); }
        });

        cards.add(card);
        cardFrames.add(frame);
        cardAccents.add(accent);
        cardNames.add(name);
        cardBests.add(best);
        cardLifts.add(new Timeline());
        return card;
    }

    private static String description(Difficulty d) {
        return switch (d) {
            case EASY -> T.t("短い単語でウォームアップ", "Short words to warm up");
            case NORMAL -> T.t("標準的な長さの単語", "Standard-length words");
            case HARD -> T.t("長文に挑め。ミスで減点", "Long phrases. Misses cost points");
        };
    }

    static String ruleName(Rule r) {
        return switch (r) {
            case SPRINT -> "60 SEC";
            case ENDLESS -> "ENDLESS";
            case WEAK_KEYS -> "WEAK KEYS";
        };
    }

    private static String ruleDescription(Rule r) {
        return switch (r) {
            case SPRINT -> T.t("60秒でどこまで稼げるか", "Score as much as you can in 60 seconds");
            case ENDLESS -> T.t("30秒から。打ち切るたびに時間が増える", "Start with 30s. Each word adds time");
            case WEAK_KEYS -> T.t("苦手なキーを含む単語が多めに出る", "More words with your weak keys");
        };
    }

    static String keySoundDescription(KeySound k) {
        return switch (k) {
            case NEON -> T.t("ネオン", "Neon");
            case CHIME -> T.t("チャイム", "Chime");
            case BIT8 -> T.t("ファミコン風", "Retro 8-bit");
            case CRYSTAL -> T.t("クリスタル", "Crystal");
            case PACHI -> T.t("玉はじき", "Metal ball");
        };
    }

    private static HBox specRow(String label, String value) {
        Text v = new Text(value);
        v.setFont(NeonStyle.display(16));
        v.setFill(NeonStyle.TEXT);
        Region s = new Region();
        HBox.setHgrow(s, Priority.ALWAYS);
        HBox row = new HBox(NeonStyle.label(label), s, v);
        row.setAlignment(Pos.CENTER_LEFT);
        return row;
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
                background.update(dt);
                effects.update(dt);
            }
        };
        loop.start();
    }

    /** 選択状態に合わせて見た目を更新 */
    private void refresh(boolean withSound) {
        for (int i = 0; i < modeSegments.size(); i++) {
            boolean sel = i == modeIndex;
            modeSegments.get(i).setStyle(String.format(
                    "-fx-background-color: %s; -fx-border-color: %s; -fx-border-width: 1.5;",
                    sel ? NeonStyle.rgba(NeonStyle.CYAN, 0.9) : NeonStyle.rgba(Color.BLACK, 0.35),
                    sel ? NeonStyle.rgba(NeonStyle.CYAN, 1) : NeonStyle.rgba(Color.WHITE, 0.18)));
            modeSegments.get(i).setEffect(sel ? NeonStyle.glow(NeonStyle.CYAN, 14) : null);
            modeTexts.get(i).setFill(sel ? NeonStyle.BG : NeonStyle.withAlpha(NeonStyle.TEXT, 0.6));
        }

        GameMode mode = modes[modeIndex];
        for (int i = 0; i < cards.size(); i++) {
            boolean sel = i == diffIndex;
            Color c = DIFF_COLORS[i];
            cardFrames.get(i).setStyle(String.format(
                    "-fx-background-color: linear-gradient(to bottom, %s, %s); -fx-border-color: %s; -fx-border-width: %s;",
                    sel ? NeonStyle.rgba(c, 0.20) : "rgba(20,16,44,0.65)",
                    sel ? "rgba(6,4,18,0.85)" : "rgba(6,4,18,0.80)",
                    sel ? NeonStyle.rgba(c, 1) : NeonStyle.rgba(Color.WHITE, 0.12),
                    sel ? "1.5" : "1"));
            cardFrames.get(i).setEffect(sel ? NeonStyle.glow(c, 28) : null);
            cardAccents.get(i).setFill(sel ? c : NeonStyle.withAlpha(c, 0.25));
            cardNames.get(i).setFill(sel ? Color.WHITE : NeonStyle.withAlpha(NeonStyle.TEXT, 0.45));
            cardNames.get(i).setEffect(sel ? NeonStyle.glow(c, 14) : null);
            cards.get(i).setOpacity(sel ? 1 : 0.72);
            cardBests.get(i).setText(String.format("%,d", highScores.getBest(mode, diffs[i], rules[ruleIndex])));

            // 選ばれたカードはふわっと浮き上がる
            Timeline lift = cardLifts.get(i);
            lift.stop();
            lift.getKeyFrames().setAll(new KeyFrame(Duration.millis(180),
                    new KeyValue(cards.get(i).translateYProperty(), sel ? -14 : 0, Interpolator.EASE_OUT)));
            lift.playFromStart();
        }

        for (int i = 0; i < ruleSegments.size(); i++) {
            boolean sel = i == ruleIndex;
            ruleSegments.get(i).setStyle(String.format(
                    "-fx-background-color: %s; -fx-border-color: %s; -fx-border-width: 1.5;",
                    sel ? NeonStyle.rgba(NeonStyle.GOLD, 0.9) : NeonStyle.rgba(Color.BLACK, 0.35),
                    sel ? NeonStyle.rgba(NeonStyle.GOLD, 1) : NeonStyle.rgba(Color.WHITE, 0.18)));
            ruleTexts.get(i).setFill(sel ? NeonStyle.BG : NeonStyle.withAlpha(NeonStyle.TEXT, 0.6));
        }
        ruleNote.setText(ruleDescription(rules[ruleIndex]));

        background.setTheme(DIFF_COLORS[diffIndex]);
        if (withSound) {
            sound.play(SoundManager.Sfx.SELECT);
            background.kick(0.35);
        }
    }

    /** 打鍵音を次のものに切り替える。未解放なら何レベルで解放されるかを見せる */
    private void cycleSound() {
        KeySound[] all = KeySound.values();
        soundChoice = all[(soundChoice.ordinal() + 1) % all.length];
        if (soundChoice.unlockedAt(profile.getLevel())) {
            profile.setKeySound(soundChoice);
            // 試し聞き：ドレミソと上がる
            for (int i = 0; i < 4; i++) {
                final int step = i;
                PauseTransition p = new PauseTransition(Duration.millis(90 * i + 1));
                p.setOnFinished(e -> sound.playKey(soundChoice, step, 0));
                p.play();
            }
        } else {
            sound.play(SoundManager.Sfx.SELECT);
        }
        renderSound();
    }

    private void renderSound() {
        boolean ok = soundChoice.unlockedAt(profile.getLevel());
        soundName.setText(soundChoice.label());
        soundName.setFill(ok ? NeonStyle.core(NeonStyle.CYAN) : NeonStyle.DIM);
        soundName.setEffect(ok ? NeonStyle.glow(NeonStyle.CYAN, 10) : null);
        soundNote.setText(ok ? keySoundDescription(soundChoice)
                : T.t("LV " + soundChoice.unlockLevel() + " で解放", "Unlocks at LV " + soundChoice.unlockLevel()));
        soundNote.setFill(ok ? NeonStyle.withAlpha(NeonStyle.TEXT, 0.7) : NeonStyle.withAlpha(NeonStyle.GOLD, 0.8));
    }

    private void startGame() {
        sound.play(SoundManager.Sfx.CONFIRM);
        app.showGame(modes[modeIndex], diffs[diffIndex], rules[ruleIndex]);
    }

    @Override
    public void onKeyPressed(KeyEvent e) {
        switch (e.getCode()) {
            case LEFT, A -> { diffIndex = (diffIndex + diffs.length - 1) % diffs.length; refresh(true); }
            case RIGHT, D -> { diffIndex = (diffIndex + 1) % diffs.length; refresh(true); }
            case UP, DOWN, TAB, W, S -> { modeIndex = (modeIndex + 1) % modes.length; refresh(true); }
            case K -> cycleSound();
            case R -> { ruleIndex = (ruleIndex + 1) % rules.length; refresh(true); }
            case ENTER, SPACE -> startGame();
            case ESCAPE -> app.showTitle();
            default -> { }
        }
        if (e.getCode() == KeyCode.TAB) e.consume();
    }

    @Override
    public void dispose() {
        if (loop != null) loop.stop();
    }
}
