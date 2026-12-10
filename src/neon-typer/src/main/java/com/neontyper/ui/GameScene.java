package com.neontyper.ui;

import com.neontyper.App;
import com.neontyper.core.Difficulty;
import com.neontyper.core.EnglishJudge;
import com.neontyper.core.Fever;
import com.neontyper.core.GameMode;
import com.neontyper.core.HighScoreStore;
import com.neontyper.core.KeySound;
import com.neontyper.core.Lottery;
import com.neontyper.core.PlayStats;
import com.neontyper.core.PlayerProfile;
import com.neontyper.core.GameResult;
import com.neontyper.core.Rule;
import com.neontyper.core.RomajiJudge;
import com.neontyper.core.ScoreManager;
import com.neontyper.core.Tier;
import com.neontyper.core.TypingJudge;
import com.neontyper.core.Word;
import com.neontyper.core.WordProvider;
import javafx.animation.AnimationTimer;
import javafx.animation.FadeTransition;
import javafx.animation.KeyFrame;
import javafx.animation.KeyValue;
import javafx.animation.PauseTransition;
import javafx.animation.ScaleTransition;
import javafx.animation.Timeline;
import javafx.geometry.Bounds;
import javafx.geometry.Insets;
import javafx.geometry.Point2D;
import javafx.geometry.Pos;
import javafx.scene.Group;
import javafx.scene.Node;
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
import javafx.scene.paint.CycleMethod;
import javafx.scene.paint.LinearGradient;
import javafx.scene.paint.Stop;
import javafx.scene.shape.Rectangle;
import javafx.scene.shape.Shape;
import javafx.scene.text.Text;
import javafx.scene.text.TextAlignment;
import javafx.scene.text.TextFlow;
import javafx.util.Duration;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * プレイ画面（60秒）。
 * 入力 → TypingJudge で判定 → ScoreManager で得点 → EffectManager / SoundManager で演出、の流れ。
 *
 * レイアウト（上から順に、それぞれ高さ固定の「枠」に置くので要素同士が重ならない）
 *   HUD（スコア / 時間・ペース / 倍率・FEVER） → 時間ゲージ → 判定の枠 → 単語カード → 保留（NEXT） → コンボ数 → コンボメーター
 *
 * ハマる仕組み（パチンコの演出を参考にしている）
 *   ・単語ごとにボーナス抽選（Lottery）。期待度の色（白→青→緑→赤→金→虹）がカード・保留・画面の縁のランプに出る
 *   ・保留変化：次の単語の色が「ポコッ」と上がることがある
 *   ・煽り：赤以上の単語は、残り3打で画面が暗くなり音が上がっていく
 *   ・ボーナス：キュインと光・「BONUS!!」表示 → FEVER（スコア×2、延長あり）。入力も時間も止めない
 *   ・虹：暗転して無音 → 爆発
 *   ・自己ベストとのペース比較、PERFECT まであと何秒だったかの表示
 */
public class GameScene implements Screen {

    private enum State { COUNTDOWN, PLAYING, CELEBRATE, PAUSED, FINISHED }

    /** 出題を待っている単語（保留）。単語と抽選結果のセット */
    private record Entry(Word word, Lottery.Draw draw) {}

    /** 時間ゲージの目盛りの数（1秒＝1目盛り） */
    private static final double GAUGE_SECONDS = 60.0;
    /** ENDLESS で記録するペースの最大秒数 */
    private static final int MAX_TRACE_SECONDS = 900;
    private static final double SIDE = 56;
    private static final double INNER_W = NeonStyle.WIDTH - SIDE * 2;
    private static final double CARD_W = 920;
    private static final double CARD_H = 214;
    private static final double METER_W = 300;
    private static final int HOLD_SIZE = 3;
    private static final double PILL_W = 220;
    private static final double PILL_H = 38;
    /** 煽りが始まる残り打鍵数 */
    private static final int AORI_KEYS = 3;
    /** FEVER の BGM の1拍（140BPM）。背景の脈打ちを合わせる */
    private static final double FEVER_BEAT = 60.0 / 140;

    private final App app;
    private final SoundManager sound;
    private final GameMode mode;
    private final Difficulty difficulty;
    private final Rule rule;
    private final PlayStats stats;
    private final WordProvider words;
    private final ScoreManager score;
    private final Lottery lottery = new Lottery();
    private final Fever fever = new Fever();
    private final KeySound keySound;
    private final int[] bestTrace;
    private final int[] trace;
    private final int[] keyOk = new int[GameResult.KEY_SLOTS];
    private final int[] keyMiss = new int[GameResult.KEY_SLOTS];
    private final Map<Word, Double> weakWeight = new HashMap<>();

    private final StackPane root = NeonStyle.createRoot();
    private final VBox content = new VBox();
    private final NeonBackground background = new NeonBackground();
    private final EffectManager effects = new EffectManager();
    private final Pane frame;
    private final Rectangle dim = new Rectangle(NeonStyle.WIDTH, NeonStyle.HEIGHT, Color.BLACK);
    private final Rectangle blackout = new Rectangle(NeonStyle.WIDTH, NeonStyle.HEIGHT, Color.BLACK);
    private final Rectangle lamp = new Rectangle();

    // ---- HUD ----
    private final Text scoreValue = new Text("0");
    private final Text scoreDelta = new Text();
    private final Text timeValue = new Text("60.0");
    private final Text paceText = new Text();
    private final Text multiplierValue = new Text("×1");
    private final List<Rectangle> pips = new ArrayList<>();
    private final List<Rectangle> timeSegments = new ArrayList<>();
    private final Text feverText = new Text();
    private final Rectangle feverBar = new Rectangle(0, 3, NeonStyle.GOLD);

    // ---- 判定の枠 ----
    private final Region judgeSlot = new Region();

    // ---- 単語カード ----
    private final StackPane card = new StackPane();
    private final Group cardBrackets;
    private final Rectangle shimmer = new Rectangle(CARD_W, CARD_H);
    private final Text wordIndex = NeonStyle.label("WORD 001");
    private final Text tierCaption = new Text();
    private final Text nearMiss = new Text();
    private final VBox wordBox = new VBox(6);
    private final Text displayText = new Text();
    private final Text kanaDone = new Text();
    private final Text kanaRest = new Text();
    private final Text typedText = new Text();
    private final Text nextCharText = new Text();
    private final Text restText = new Text();
    private final TextFlow romajiFlow = new TextFlow(typedText, nextCharText, restText);

    // ---- 保留（次の単語） ----
    private final Deque<Entry> queue = new ArrayDeque<>();
    private final List<StackPane> pills = new ArrayList<>();
    private final List<Region> pillBgs = new ArrayList<>();
    private final List<Text> pillTexts = new ArrayList<>();

    // ---- コンボ ----
    private final Text comboValue = new Text("0");
    private final Text comboLabel = NeonStyle.label("COMBO");
    private final Rectangle meterFill = new Rectangle(0, 4);
    private final Text nextLabel = NeonStyle.label("NEXT 10");

    private final Map<Node, ScaleTransition> punches = new HashMap<>();
    private final List<javafx.animation.Animation> pending = new ArrayList<>();
    private TypingJudge judge;
    private Lottery.Draw draw;
    private State state = State.COUNTDOWN;
    private State pausedFrom;
    private double timeLeft;
    private double played;
    private int superBonuses;
    private int imePending;
    private boolean alarmOn;
    private double lampEffectTimer;
    private Color lampColor;
    private double holdRefreshTimer;
    private final StackPane pauseOverlay = new StackPane();
    private final Text pauseMessage = new Text();
    private int lastTickSecond = 99;
    private long wordStartNanos = -1;
    private int scoreAtWordStart;
    private int wordCount;
    private int keyStep;
    private boolean aori;
    private double displayedScore;
    private double clock;
    private int level;
    private AnimationTimer loop;
    private Timeline countdown;
    private PauseTransition endDelay;
    private Timeline missColorReset;
    private Timeline comboLabelReset;
    private Timeline deltaAnim;
    private FadeTransition nearMissFade;
    private Timeline dimAnim;

    public GameScene(App app, SoundManager sound, GameMode mode, Difficulty difficulty, Rule rule,
                     HighScoreStore highScores, PlayerProfile profile) {
        this.app = app;
        this.sound = sound;
        this.mode = mode;
        this.difficulty = difficulty;
        this.rule = rule;
        this.stats = app.stats();
        this.words = new WordProvider(mode, difficulty);
        this.score = new ScoreManager(difficulty);
        this.keySound = profile.getKeySound();
        this.bestTrace = highScores.getTrace(mode, difficulty, rule);
        this.timeLeft = rule.startSeconds();
        this.trace = new int[(rule.endless() ? MAX_TRACE_SECONDS : (int) rule.startSeconds()) + 1];

        String modeName = mode == GameMode.JAPANESE ? "JAPANESE" : "ENGLISH";
        frame = NeonStyle.hudFrame(NeonStyle.CYAN, "NEON//TYPER", DifficultyScene.ruleName(rule),
                modeName + " / " + difficulty.label(), T.t("ESC = 一時停止", "ESC = PAUSE"));
        cardBrackets = NeonStyle.brackets(0, 0, CARD_W, CARD_H, 16, NeonStyle.CYAN, 2);

        content.setPrefSize(NeonStyle.WIDTH, NeonStyle.HEIGHT);
        content.setMinSize(NeonStyle.WIDTH, NeonStyle.HEIGHT);
        content.setMaxSize(NeonStyle.WIDTH, NeonStyle.HEIGHT);
        content.setAlignment(Pos.TOP_CENTER);
        content.setPadding(new Insets(48, SIDE, 0, SIDE));
        content.getChildren().addAll(buildHud(), buildTimeGauge(), buildJudgeSlot(), buildCard(),
                buildHold(), buildCombo(), buildComboMeter(), buildImeHint());

        // 台枠ランプ：画面の縁が期待度の色で点滅する
        double li = NeonStyle.INSET - 9;
        lamp.setX(li);
        lamp.setY(li);
        lamp.setWidth(NeonStyle.WIDTH - li * 2);
        lamp.setHeight(NeonStyle.HEIGHT - li * 2);
        lamp.setFill(Color.TRANSPARENT);
        lamp.setStrokeWidth(4);
        lamp.setArcWidth(18);
        lamp.setArcHeight(18);
        lamp.setOpacity(0);
        lamp.setMouseTransparent(true);
        Pane lampLayer = NeonStyle.fixedPane();
        lampLayer.setMouseTransparent(true);
        lampLayer.getChildren().add(lamp);

        dim.setOpacity(0);
        dim.setMouseTransparent(true);
        blackout.setOpacity(0);
        blackout.setMouseTransparent(true);

        buildPauseOverlay();
        root.getChildren().addAll(background.getCanvas(), NeonStyle.vignette(), dim, effects.getBackLayer(),
                frame, lampLayer, content, effects.getFrontLayer(), NeonStyle.scanlines(), blackout, pauseOverlay);
        effects.setShakeTarget(content);
        background.setGridAlpha(0.8);
        applyLevel(0);
        updateHud();
        renderHold();
    }

    // ---------------------------------------------------------------
    // 画面の組み立て
    // ---------------------------------------------------------------

    private Node buildHud() {
        scoreValue.setFont(NeonStyle.display(46));
        scoreDelta.setFont(NeonStyle.mono(17));
        scoreDelta.setFill(NeonStyle.GOLD);
        scoreDelta.setOpacity(0);
        VBox left = new VBox(0, NeonStyle.label("SCORE"), scoreValue, scoreDelta);
        left.setAlignment(Pos.TOP_LEFT);

        timeValue.setFont(NeonStyle.display(50));
        timeValue.setFill(NeonStyle.TEXT);
        paceText.setFont(NeonStyle.mono(14));
        paceText.setFill(NeonStyle.DIM);
        VBox center = new VBox(0, NeonStyle.label("TIME"), timeValue, paceText);
        center.setAlignment(Pos.TOP_CENTER);

        multiplierValue.setFont(NeonStyle.displayItalic(50));
        HBox pipBox = new HBox(4);
        pipBox.setAlignment(Pos.CENTER_RIGHT);
        for (int i = 0; i < ScoreManager.COMBO_MILESTONES.length; i++) {
            Rectangle r = new Rectangle(18, 4);
            pips.add(r);
            pipBox.getChildren().add(r);
        }
        feverText.setFont(NeonStyle.displayItalic(15));
        feverText.setFill(NeonStyle.core(NeonStyle.GOLD));
        feverText.setEffect(NeonStyle.glow(NeonStyle.GOLD, 10));
        Rectangle feverTrack = new Rectangle(84, 3, NeonStyle.LINE);
        Pane feverGauge = new Pane(feverTrack, feverBar);
        feverGauge.setPrefSize(84, 3);
        feverGauge.setMaxSize(84, 3);
        HBox feverRow = new HBox(8, feverText, feverGauge);
        feverRow.setAlignment(Pos.CENTER_RIGHT);
        feverRow.visibleProperty().bind(feverText.textProperty().isNotEmpty());
        // FEVER の残り時間は、コンボの目盛りと同じ行の左側に出す（HUD の高さを増やさない）
        HBox pipRow = new HBox(14, feverRow, pipBox);
        pipRow.setAlignment(Pos.CENTER_RIGHT);
        VBox right = new VBox(0, NeonStyle.label("MULTIPLIER"), multiplierValue, pipRow);
        right.setAlignment(Pos.TOP_RIGHT);

        left.setPrefWidth(300);
        right.setPrefWidth(300);
        Region s1 = new Region();
        Region s2 = new Region();
        HBox.setHgrow(s1, Priority.ALWAYS);
        HBox.setHgrow(s2, Priority.ALWAYS);
        HBox hud = new HBox(left, s1, center, s2, right);
        fixHeight(hud, 96);
        return hud;
    }

    /** 1秒＝1目盛りのゲージ */
    private Node buildTimeGauge() {
        int n = (int) GAUGE_SECONDS;
        double gap = 3;
        double w = (INNER_W - gap * (n - 1)) / n;
        HBox bar = new HBox(gap);
        for (int i = 0; i < n; i++) {
            Rectangle r = new Rectangle(w, 3);
            timeSegments.add(r);
            bar.getChildren().add(r);
        }
        bar.setAlignment(Pos.CENTER_LEFT);
        fixHeight(bar, 18);
        return bar;
    }

    /** 判定文字（PERFECT! など）専用の枠。何も描かず、位置だけを決める */
    private Node buildJudgeSlot() {
        fixHeight(judgeSlot, 62);
        judgeSlot.setMaxWidth(Double.MAX_VALUE);
        return judgeSlot;
    }

    private Node buildCard() {
        boolean jp = mode == GameMode.JAPANESE;

        displayText.setFont(NeonStyle.jp(60));
        displayText.setFill(NeonStyle.TEXT);
        displayText.setVisible(jp);
        displayText.setManaged(jp);

        kanaDone.setFont(NeonStyle.jp(22));
        kanaRest.setFont(NeonStyle.jp(22));
        kanaRest.setFill(NeonStyle.withAlpha(NeonStyle.TEXT, 0.45));
        TextFlow kanaFlow = new TextFlow(kanaDone, kanaRest);
        kanaFlow.setTextAlignment(TextAlignment.CENTER);
        kanaFlow.setVisible(jp);
        kanaFlow.setManaged(jp);

        // 英語モードは「表示文字＝打つ文字」なので、打鍵行そのものを大きく見せる
        double size = jp ? 36 : 72;
        for (Text t : new Text[]{typedText, nextCharText, restText}) t.setFont(NeonStyle.mono(size));
        nextCharText.setFill(Color.WHITE);
        nextCharText.setUnderline(true);
        restText.setFill(NeonStyle.withAlpha(NeonStyle.TEXT, 0.32));
        romajiFlow.setTextAlignment(TextAlignment.CENTER);

        wordBox.getChildren().addAll(displayText, kanaFlow, romajiFlow);
        wordBox.setAlignment(Pos.CENTER);
        wordBox.setOpacity(0);
        wordBox.setMaxWidth(CARD_W - 60);

        // カード上部：左に単語番号、中央に「惜しい」表示、右に期待度とモード
        tierCaption.setFont(NeonStyle.jp(15));
        nearMiss.setFont(NeonStyle.jp(14));
        nearMiss.setFill(NeonStyle.core(NeonStyle.GOLD));
        nearMiss.setOpacity(0);
        String tag = (jp ? "JP" : "EN") + " / " + difficulty.label();
        Region spacerL = new Region();
        Region spacerR = new Region();
        HBox.setHgrow(spacerL, Priority.ALWAYS);
        HBox.setHgrow(spacerR, Priority.ALWAYS);
        HBox rightTags = new HBox(14, tierCaption, NeonStyle.label(tag));
        rightTags.setAlignment(Pos.CENTER_RIGHT);
        StackPane leftBox = new StackPane(wordIndex);
        leftBox.setAlignment(Pos.CENTER_LEFT);
        leftBox.setPrefWidth(240);
        rightTags.setPrefWidth(240);
        HBox header = new HBox(leftBox, spacerL, nearMiss, spacerR, rightTags);
        header.setAlignment(Pos.CENTER);
        header.setPadding(new Insets(12, 20, 0, 20));
        header.setMaxHeight(32);
        StackPane.setAlignment(header, Pos.TOP_CENTER);

        // 金・虹の単語にだけ流れる斜めの光沢
        shimmer.setMouseTransparent(true);
        shimmer.setVisible(false);
        shimmer.setBlendMode(javafx.scene.effect.BlendMode.ADD);

        Region glass = NeonStyle.glassPanel();
        card.getChildren().addAll(glass, shimmer, cardBrackets, header, wordBox);
        StackPane.setAlignment(cardBrackets, Pos.CENTER);
        StackPane.setMargin(wordBox, new Insets(24, 0, 0, 0)); // 見出しの下に収める
        card.setPrefSize(CARD_W, CARD_H);
        card.setMinSize(CARD_W, CARD_H);
        card.setMaxSize(CARD_W, CARD_H);
        return card;
    }

    /** 保留：次に出る単語を、期待度の色の枠で並べる */
    private Node buildHold() {
        HBox row = new HBox(14);
        row.setAlignment(Pos.CENTER);
        row.getChildren().add(NeonStyle.label("NEXT"));
        for (int i = 0; i < HOLD_SIZE; i++) {
            Region bg = new Region();
            Text t = new Text();
            t.setFont(i == 0 ? NeonStyle.jp(16) : NeonStyle.jp(14));
            StackPane pill = new StackPane(bg, t);
            double w = i == 0 ? PILL_W : PILL_W - 30;
            pill.setPrefSize(w, PILL_H);
            pill.setMinSize(w, PILL_H);
            pill.setMaxSize(w, PILL_H);
            pills.add(pill);
            pillBgs.add(bg);
            pillTexts.add(t);
            row.getChildren().add(pill);
        }
        row.setPadding(new Insets(12, 0, 0, 0));
        fixHeight(row, 54);
        return row;
    }

    private Node buildCombo() {
        comboValue.setFont(NeonStyle.display(76));
        StackPane box = new StackPane(comboValue);
        fixHeight(box, 112);
        return box;
    }

    private Node buildComboMeter() {
        Rectangle track = new Rectangle(METER_W, 4, NeonStyle.LINE);
        Pane meter = new Pane(track, meterFill);
        meter.setPrefSize(METER_W, 4);
        meter.setMaxSize(METER_W, 4);
        HBox row = new HBox(16, comboLabel, meter, nextLabel);
        row.setAlignment(Pos.CENTER);
        fixHeight(row, 24);
        return row;
    }

    private Node buildImeHint() {
        Text t = new Text(T.t("IME は「半角英数」でプレイしてください", "Turn your IME off (direct input) while playing"));
        t.setFont(NeonStyle.jpLight(13));
        t.setFill(NeonStyle.withAlpha(NeonStyle.DIM, 0.8));
        StackPane box = new StackPane(t);
        box.setPadding(new Insets(10, 0, 0, 0));
        return box;
    }

    /** 一時停止の画面（Esc・ウィンドウ切り替え・IME オンの検出で出る） */
    private void buildPauseOverlay() {
        Rectangle shade = new Rectangle(NeonStyle.WIDTH, NeonStyle.HEIGHT, Color.rgb(4, 3, 12, 0.78));
        Text title = NeonStyle.neonText("PAUSE", NeonStyle.displayItalic(96), NeonStyle.CYAN, 26);
        pauseMessage.setFont(NeonStyle.jp(18));
        pauseMessage.setFill(NeonStyle.core(NeonStyle.GOLD));
        VBox menu = new VBox(10,
                pauseRow("ESC / ENTER", T.t("再開する", "RESUME")),
                pauseRow("R", T.t("最初からやり直す", "RESTART")),
                pauseRow("Q", T.t("やめて選択画面へ", "QUIT TO MENU")));
        menu.setAlignment(Pos.CENTER);
        VBox box = new VBox(26, title, pauseMessage, menu);
        box.setAlignment(Pos.CENTER);
        pauseOverlay.getChildren().addAll(shade, box);
        pauseOverlay.setVisible(false);
    }

    private static HBox pauseRow(String key, String label) {
        Text k = new Text(key);
        k.setFont(NeonStyle.display(16));
        k.setFill(NeonStyle.BG);
        StackPane kb = new StackPane(k);
        kb.setPadding(new Insets(3, 10, 3, 10));
        kb.setStyle("-fx-background-color: " + NeonStyle.rgba(NeonStyle.TEXT, 0.9) + "; -fx-background-radius: 3;");
        kb.setMinWidth(130);
        Text l = new Text(label);
        l.setFont(T.en() ? NeonStyle.display(20) : NeonStyle.jp(19));
        l.setFill(Color.WHITE);
        HBox row = new HBox(16, kb, l);
        row.setAlignment(Pos.CENTER_LEFT);
        row.setPrefWidth(420);
        row.setMaxWidth(420);
        return row;
    }

    /** 一時停止する。message はなぜ止まったか（null なら出さない） */
    private void pause(String message) {
        if (state != State.PLAYING && state != State.COUNTDOWN && state != State.CELEBRATE) return;
        pausedFrom = state;
        state = State.PAUSED;
        if (countdown != null) countdown.pause();
        for (javafx.animation.Animation a : pending) a.pause();
        sound.stop(SoundManager.Sfx.RISER);
        sound.playBgm(SoundManager.Bgm.NONE);
        pauseMessage.setText(message == null ? "" : message);
        pauseMessage.setVisible(message != null);
        pauseMessage.setManaged(message != null);
        pauseOverlay.setVisible(true);
        sound.play(SoundManager.Sfx.SELECT);
    }

    private void resume() {
        if (state != State.PAUSED) return;
        state = pausedFrom;
        pauseOverlay.setVisible(false);
        imePending = 0;
        if (countdown != null && state == State.COUNTDOWN) countdown.play();
        for (javafx.animation.Animation a : pending) a.play();
        if (state != State.COUNTDOWN) sound.playBgm(fever.isActive() ? SoundManager.Bgm.FEVER : SoundManager.Bgm.PLAY);
        sound.play(SoundManager.Sfx.CONFIRM);
    }

    @Override
    public void onFocusLost() {
        pause(T.t("ウィンドウが切り替わったので一時停止しました", "Paused because the window lost focus"));
    }

    @Override
    public SoundManager.Bgm bgm() { return SoundManager.Bgm.NONE; }

    private static void fixHeight(Region r, double h) {
        r.setMinHeight(h);
        r.setPrefHeight(h);
        r.setMaxHeight(h);
    }

    @Override
    public Parent getRoot() { return root; }

    // ---------------------------------------------------------------
    // 進行
    // ---------------------------------------------------------------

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

        // 保留を先に埋めておく（カウントダウン中から次の単語の色が見える）
        while (queue.size() < HOLD_SIZE + 1) queue.addLast(newEntry());
        renderHold();

        // 3, 2, 1, GO!
        countdown = new Timeline(
                new KeyFrame(Duration.millis(300), e -> count("3")),
                new KeyFrame(Duration.millis(1000), e -> count("2")),
                new KeyFrame(Duration.millis(1700), e -> count("1")),
                new KeyFrame(Duration.millis(2400), e -> go()));
        countdown.play();
    }

    private void count(String n) {
        Point2D c = centerOf(card);
        effects.banner(n, NeonStyle.CYAN, 150, 380);
        effects.shockwave(c.getX(), c.getY(), NeonStyle.CYAN, 300, 0.5);
        background.kick(0.5);
        sound.play(SoundManager.Sfx.COUNT);
    }

    private void go() {
        Point2D c = centerOf(card);
        effects.banner("GO!", NeonStyle.MAGENTA, 160, 250);
        effects.shockwave(c.getX(), c.getY(), NeonStyle.MAGENTA, 700, 0.7);
        effects.flashFull(0.3, 250);
        background.kick(1.0);
        sound.play(SoundManager.Sfx.GO);
        sound.playBgm(SoundManager.Bgm.PLAY);
        state = State.PLAYING;
        nextWord();
    }

    /** 毎フレームの処理 */
    private void tick(double dt) {
        clock += dt;
        if (state == State.PLAYING) {
            timeLeft -= dt;
            played += dt;
            if (fever.update(dt)) onFeverEnd();
            recordTrace();
            if (timeLeft <= 0) {
                timeLeft = 0;
                finish();
            }
            updateTimer();
        }
        updateFeverHud();
        updateScoreRoll(dt);
        updateLamp();
        updateShimmer();

        // 100コンボ以上は虹色に光る
        if (level >= 4 && score.getCombo() > 0) {
            Color rc = NeonStyle.rainbow(clock);
            comboValue.setFill(NeonStyle.core(rc));
            typedText.setFill(NeonStyle.core(rc));
            meterFill.setFill(rc);
        }
        if (draw != null && (draw.shown() == Tier.RAINBOW || level >= 4)) colorCard();
        // 虹の保留は色が回るので描き直す（重くならないよう 0.1 秒ごと）
        holdRefreshTimer -= dt;
        if (holdRefreshTimer <= 0) {
            holdRefreshTimer = 0.1;
            for (Entry e : queue) {
                if (e.draw().shown() == Tier.RAINBOW) { renderHold(); break; }
            }
        }
        background.update(dt);
        effects.update(dt);
    }

    private void updateTimer() {
        timeValue.setText(String.format("%.1f", timeLeft));
        boolean alarm = timeLeft <= 10;
        int lit = (int) Math.min(GAUGE_SECONDS, Math.ceil(timeLeft));
        if (!alarm && alarmOn) {
            // ENDLESS で時間が増えて10秒を超えたら、赤点滅をやめる
            alarmOn = false;
            lastTickSecond = 99;
            background.setAlarm(false);
            timeValue.setFill(NeonStyle.TEXT);
            timeValue.setEffect(NeonStyle.glow(currentColor(), 16));
        }
        Color on = alarm ? NeonStyle.RED : fever.isActive() ? NeonStyle.GOLD : currentColor();
        for (int i = 0; i < timeSegments.size(); i++) {
            timeSegments.get(i).setFill(i < lit ? on : NeonStyle.LINE);
        }

        int sec = (int) Math.ceil(timeLeft);
        if (alarm && sec != lastTickSecond && sec > 0) {
            if (lastTickSecond > 10) {
                // 残り10秒に突入：背景が赤く点滅
                alarmOn = true;
                background.setAlarm(true);
                timeValue.setFill(NeonStyle.core(NeonStyle.RED));
                timeValue.setEffect(NeonStyle.glow(NeonStyle.RED, 22));
            }
            lastTickSecond = sec;
            sound.play(SoundManager.Sfx.TICK, 0.7);
            punch(timeValue, 1, 1.35);
        }
    }

    /** 経過秒ごとのスコアを記録し、自己ベストとのペースを表示する */
    private void recordTrace() {
        double elapsed = played;
        int idx = Math.min(trace.length - 1, (int) elapsed);
        for (int i = idx; i < trace.length; i++) trace[i] = score.getScore();

        if (bestTrace.length < 2) {
            paceText.setText("");
            return;
        }
        int i0 = Math.min(bestTrace.length - 1, (int) elapsed);
        int i1 = Math.min(bestTrace.length - 1, i0 + 1);
        double f = elapsed - (int) elapsed;
        double bestNow = bestTrace[i0] + (bestTrace[i1] - bestTrace[i0]) * f;
        int diff = (int) Math.round(score.getScore() - bestNow);
        paceText.setText(NeonStyle.spaced("BEST") + String.format("  %s%,d", diff >= 0 ? "+" : "-", Math.abs(diff)));
        paceText.setFill(diff >= 0 ? NeonStyle.core(NeonStyle.GREEN) : NeonStyle.withAlpha(NeonStyle.RED, 0.9));
    }

    private void finish() {
        state = State.FINISHED;
        background.setAlarm(false);
        sound.stop(SoundManager.Sfx.RISER);
        sound.stopFeverLoop();
        setDim(0, 120);
        sound.play(SoundManager.Sfx.SLAM);
        FadeTransition ft = new FadeTransition(Duration.millis(200), wordBox);
        ft.setToValue(0);
        ft.play();
        effects.banner("TIME UP", NeonStyle.MAGENTA, 120, 1100);
        effects.shake(22);
        effects.flashFull(0.4, 400);

        int last = Math.min(trace.length - 1, (int) Math.ceil(played));
        trace[last] = score.getScore();
        int[] finalTrace = java.util.Arrays.copyOf(trace, last + 1);
        double elapsed = Math.max(1, played);
        sound.playBgm(SoundManager.Bgm.NONE);
        endDelay = new PauseTransition(Duration.millis(1900));
        endDelay.setOnFinished(e -> app.showResult(score.toResult(mode, rule, elapsed,
                fever.getJackpots(), superBonuses, fever.getMaxChain(), finalTrace, keyOk.clone(), keyMiss.clone())));
        endDelay.play();
    }

    // ---------------------------------------------------------------
    // 入力
    // ---------------------------------------------------------------

    @Override
    public void onKeyPressed(KeyEvent e) {
        if (state == State.PAUSED) {
            switch (e.getCode()) {
                case ESCAPE, ENTER, SPACE -> resume();
                case R -> app.showGame(mode, difficulty, rule);
                case Q -> app.showDifficulty();
                default -> { }
            }
            return;
        }
        if (e.getCode() == KeyCode.ESCAPE) {
            pause(null);
            return;
        }
        // IME の検出：文字キーを押したのに文字が届かない（変換中）ことが続いたら知らせる
        if (state == State.PLAYING && (e.getCode().isLetterKey() || e.getCode().isDigitKey())) {
            imePending++;
            if (imePending >= 3) pause(imeMessage());
        }
    }

    private static String imeMessage() {
        return T.t("IME（日本語入力）がオンになっています。「半角英数」に切り替えてから再開してください",
                "Your IME seems to be on. Switch to direct (half-width) input, then resume");
    }

    @Override
    public void onKeyTyped(KeyEvent e) {
        if (state != State.PLAYING || judge == null) return;
        String s = e.getCharacter();
        if (s == null || s.isEmpty()) return;
        char c = toHalfWidth(s.charAt(0));
        if (c <= ' ' || c == 127) return; // 制御文字・スペースは無視
        imePending = 0;
        if (c >= 128) {
            // かな入力・IME の文字が届いた：ミスにはせず、切り替えを促す
            pause(imeMessage());
            return;
        }
        char key = Character.toLowerCase(c);

        if (wordStartNanos < 0) wordStartNanos = System.nanoTime();
        String expected = judge.remaining();
        switch (judge.input(c)) {
            case CORRECT -> { keyOk[key]++; onCorrect(); }
            case COMPLETE -> {
                keyOk[key]++;
                onCorrect();
                onWordComplete();
            }
            case MISS -> {
                if (!expected.isEmpty() && expected.charAt(0) < GameResult.KEY_SLOTS) keyMiss[expected.charAt(0)]++;
                onMiss();
            }
        }
    }

    /** IME がオンのまま打たれた全角英数字・記号を半角に直す */
    static char toHalfWidth(char c) {
        if (c >= '！' && c <= '～') return (char) (c - 0xFEE0);
        if (c == 'ー') return '-';
        return c;
    }

    /** 正しく1文字打った */
    private void onCorrect() {
        int milestone = score.onCorrect();
        renderWord();
        Color c = currentColor();

        Point2D p = typedEndPoint();
        effects.sparkle(p.getX(), p.getY(), c, 8 + level * 4);
        sound.playKey(keySound, keyStep++, level);
        background.tap(0.12 + level * 0.04);

        punch(romajiFlow, 1, 1.06);
        punch(comboValue, 1, 1.18);
        updateHud();

        if (milestone > 0) onMilestone(milestone);
        checkAori();
    }

    /** 赤以上の単語は、残り数打で「煽り」に入る（画面が暗くなり、音がせり上がる） */
    private void checkAori() {
        if (aori || judge.isComplete() || draw == null) return;
        boolean hot = draw.tier().atLeast(Tier.RED) || draw.shown().atLeast(Tier.RED);
        if (!hot) return;
        if (judge.remaining().length() > AORI_KEYS) return;
        aori = true;
        sound.play(SoundManager.Sfx.RISER, 0.9);
        setDim(0.65, 200);
        punch(card, 1, 1.05);
        effects.flash(NeonStyle.tierColor(draw.shown(), clock), 0.5, 500);
    }

    /** 単語を打ち切った */
    private void onWordComplete() {
        double seconds = (System.nanoTime() - wordStartNanos) / 1e9;
        ScoreManager.Judgement j = score.onWordComplete(judge.typed().length(), seconds);
        Color c = currentColor();

        Point2D center = centerOf(card);
        Point2D slot = centerOf(judgeSlot);
        Color jColor = switch (j) {
            case PERFECT -> NeonStyle.GOLD;
            case GREAT -> NeonStyle.MAGENTA;
            case GOOD -> NeonStyle.CYAN;
            case CLEAR -> NeonStyle.TEXT;
        };
        // 爆発・衝撃波はカードの後ろ、判定文字は専用の枠に
        // 火花はカードの左右の端から（次の単語がすぐ出るので、真ん中から出すと読みにくい）
        Bounds wb = card.localToScene(card.getBoundsInLocal());
        Point2D wl = effects.toLocal(wb.getMinX(), wb.getCenterY());
        Point2D wr = effects.toLocal(wb.getMaxX(), wb.getCenterY());
        effects.burst(wl.getX(), wl.getY(), c, 25 + level * 10, 700 + level * 120);
        effects.burst(wr.getX(), wr.getY(), c, 25 + level * 10, 700 + level * 120);
        effects.shockwave(center.getX(), center.getY(), c, 420 + level * 60, 0.5);
        effects.slotText(j.label(), slot.getX(), slot.getY(), jColor,
                j == ScoreManager.Judgement.PERFECT ? 46 : 40);
        if (j == ScoreManager.Judgement.PERFECT) {
            effects.flash(NeonStyle.GOLD, 0.35, 220);
            effects.shake(3);
        }
        // 本当に惜しいとき（0.6秒以内）だけ見せる。遠すぎる差は「惜しい」にならない
        if (score.lastPerfectGap() > 0 && score.lastPerfectGap() <= 0.6) {
            showNearMiss(T.t(String.format("PERFECT まで あと %.2f 秒", score.lastPerfectGap()),
                    String.format("%.2fs FROM PERFECT", score.lastPerfectGap())));
        }
        showScoreDelta(score.lastBase(), score.lastMultiplier(), score.getScore() - scoreAtWordStart, null);
        sound.play(SoundManager.Sfx.WORD);
        background.kick(0.7);
        punch(card, 1, 1.03);
        updateHud();

        // 煽りを止めて、本当の色を明かす
        if (rule.endless()) addTime(rule.secondsPerWord() + (j == ScoreManager.Judgement.PERFECT ? 0.4 : 0));

        boolean wasAori = aori;
        aori = false;
        sound.stop(SoundManager.Sfx.RISER);
        setDim(0, 160);
        Lottery.reveal(draw);

        if (draw.jackpot()) {
            celebrate(draw.tier(), j == ScoreManager.Judgement.PERFECT);
        } else {
            if (wasAori) sound.play(SoundManager.Sfx.FAIL, 0.6);
            nextWord();
        }
    }

    /** ENDLESS：持ち時間を増やす */
    private void addTime(double sec) {
        timeLeft += sec;
        timeValue.setFill(NeonStyle.core(NeonStyle.GREEN));
        punch(timeValue, 1, 1.2);
        if (missColorReset != null) missColorReset.stop();
        Timeline back = new Timeline(new KeyFrame(Duration.millis(220), e -> {
            if (!alarmOn) timeValue.setFill(NeonStyle.TEXT);
        }));
        back.play();
    }

    /** ミスした：画面が揺れて縁が赤く光り、コンボが途切れる */
    private void onMiss() {
        int prevCombo = score.getCombo();
        score.onMiss();

        effects.shake(9);
        effects.flash(NeonStyle.RED, 0.5, 240);
        sound.play(SoundManager.Sfx.MISS, 0.6);

        nextCharText.setFill(NeonStyle.RED);
        if (missColorReset != null) missColorReset.stop();
        missColorReset = new Timeline(new KeyFrame(Duration.millis(180), e -> nextCharText.setFill(Color.WHITE)));
        missColorReset.play();

        if (prevCombo >= 10) {
            // 「COMBO」ラベルの位置に BREAK を出す（他の文字に重ならない）
            comboLabel.setText(NeonStyle.spaced("BREAK"));
            comboLabel.setFill(NeonStyle.RED);
            if (comboLabelReset != null) comboLabelReset.stop();
            comboLabelReset = new Timeline(new KeyFrame(Duration.millis(800), e -> {
                comboLabel.setText(NeonStyle.spaced("COMBO"));
                updateHud();
            }));
            comboLabelReset.play();
        }
        applyLevel(0);
        updateHud();
    }

    /** コンボの節目（10/25/50/100）に到達 */
    private void onMilestone(int combo) {
        int newLevel = score.comboLevel();
        applyLevel(newLevel);
        Color c = currentColor();
        Point2D center = centerOf(card);

        // 巨大な文字がカードの「後ろ」を横切る
        effects.sweep(combo + " COMBO", c, 190, center.getY());
        effects.shockwave(center.getX(), center.getY(), c, 900, 0.8);
        effects.shockwave(center.getX(), center.getY(), Color.WHITE, 600, 0.5);
        effects.burst(SIDE + 20, center.getY(), c, 80, 900);
        effects.burst(NeonStyle.WIDTH - SIDE - 20, center.getY(), c, 80, 900);
        effects.flash(c, 0.6, 400);
        effects.shake(8);
        sound.play(SoundManager.Sfx.COMBO);
        punch(multiplierValue, 1, 1.6);
    }

    // ---------------------------------------------------------------
    // ボーナス演出
    // ---------------------------------------------------------------

    /**
     * ボーナス！ 入力も時間も止めない。次の単語はすぐ出て、そのまま打ち続けられる。
     * 演出は文字を隠さないものだけ：
     *   音（キュイン → ファンファーレ）、画面の縁のフラッシュ、カードの後ろの爆発と「FEVER!!」、
     *   判定の枠に「BONUS!! +点数」。虹は背景が虹色になり、紙吹雪が上がる。
     */
    private void celebrate(Tier tier, boolean perfect) {
        int keys = judge.typed().length();
        int chain = fever.hit(tier, perfect);
        score.setFeverMultiplier(fever.multiplier());
        int bonus = score.onJackpot(tier, keys);
        boolean premium = tier == Tier.RAINBOW;
        if (premium) superBonuses++;
        if (rule.endless()) addTime(rule.secondsPerBonus());

        Color c = NeonStyle.tierColor(tier, clock);
        Point2D center = centerOf(card);
        Point2D slot = centerOf(judgeSlot);

        // 音
        if (premium) {
            sound.play(SoundManager.Sfx.PREMIUM);
            if (!sound.playVoice("superbonus")) sound.playVoice("bonus");
        } else {
            sound.play(SoundManager.Sfx.KYUIN);
            sound.playVoice("bonus");
        }
        if (chain == 1) later(0.45, () -> sound.play(SoundManager.Sfx.FANFARE, 0.7));
        sound.startFeverLoop();

        // 見た目（どれも単語カードの文字にはかぶらない）
        effects.flash(premium ? Color.WHITE : c, 0.9, premium ? 600 : 420);          // 画面の縁だけ光る
        effects.shake(premium ? 8 : 5);
        effects.shockwave(center.getX(), center.getY(), c, 1100, 0.9);                // カードの後ろ
        effects.shockwave(center.getX(), center.getY(), Color.WHITE, 700, 0.6);
        // 火花はカードの左右の端から出す（真ん中から出すとローマ字の後ろにかぶって読みにくい）
        Bounds cb = card.localToScene(card.getBoundsInLocal());
        Point2D left = effects.toLocal(cb.getMinX(), cb.getCenterY());
        Point2D right = effects.toLocal(cb.getMaxX(), cb.getCenterY());
        effects.burst(left.getX(), left.getY(), c, premium ? 130 : 90, 1300);
        effects.burst(right.getX(), right.getY(), c, premium ? 130 : 90, 1300);
        effects.sweep(chain >= 2 ? "FEVER EXTEND!!" : "FEVER!!", NeonStyle.GOLD, 190, center.getY());
        effects.slotText(String.format("%s  +%,d", premium ? "SUPER BONUS!!" : "BONUS!!", bonus),
                slot.getX(), slot.getY(), premium ? NeonStyle.rainbow(clock) : NeonStyle.GOLD, 44);
        if (premium) {
            effects.confetti(120, NeonStyle.HEIGHT, 90, 1300);
            effects.confetti(NeonStyle.WIDTH - 120, NeonStyle.HEIGHT, 90, 1300);
        }
        background.kick(1.3);
        showScoreDelta(0, 0, bonus, premium ? "SUPER BONUS" : "BONUS");
        punch(multiplierValue, 1, 1.6);

        applyLevel(level);
        if (premium) background.setRainbow(true);
        updateHud();
        nextWord();
    }

    private void onFeverEnd() {
        score.setFeverMultiplier(1);
        sound.stopFeverLoop();
        sound.play(SoundManager.Sfx.FEVER_END, 0.7);
        effects.slotText("FEVER END", centerOf(judgeSlot).getX(), centerOf(judgeSlot).getY(), NeonStyle.GOLD, 30);
        background.setRainbow(false);
        applyLevel(level);
        updateHud();
    }

    private void updateFeverHud() {
        if (fever.isActive()) {
            feverText.setText("FEVER " + String.format("%.1f", fever.getTimeLeft()));
            feverBar.setWidth(84 * fever.ratio());
        } else {
            feverText.setText("");
        }
    }

    /** 秒数後に処理する（画面を離れたら止まるように記録しておく） */
    private void later(double seconds, Runnable r) {
        if (seconds <= 0) {
            r.run();
            return;
        }
        PauseTransition p = new PauseTransition(Duration.seconds(seconds));
        p.setOnFinished(e -> {
            pending.remove(p);
            r.run();
        });
        pending.add(p);
        p.play();
    }

    // ---------------------------------------------------------------
    // 表示更新
    // ---------------------------------------------------------------

    private Entry newEntry() {
        Word w = rule == Rule.WEAK_KEYS ? words.next(this::weakKeyWeight) : words.next();
        return new Entry(w, lottery.draw(score.comboLevel(), fever.isActive()));
    }

    /** 苦手キー練習：苦手なキーが多い単語ほど選ばれやすい（ガイドのローマ字で数える） */
    private double weakKeyWeight(Word w) {
        return weakWeight.computeIfAbsent(w, k -> {
            TypingJudge j = mode == GameMode.JAPANESE ? new RomajiJudge(k) : new EnglishJudge(k);
            String guide = j.remaining();
            if (guide.isEmpty()) return 1.0;
            double sum = 0;
            for (char c : guide.toCharArray()) sum += stats.weakness(Character.toLowerCase(c));
            double mean = sum / guide.length();
            return mean * mean * mean;
        });
    }

    private void nextWord() {
        Entry e = queue.pollFirst();
        if (e == null) e = newEntry();
        // 保留は常に HOLD_SIZE 個（画面の枠の数と同じ）
        while (queue.size() < HOLD_SIZE) queue.addLast(newEntry());
        Word w = e.word();
        draw = e.draw();
        judge = mode == GameMode.JAPANESE ? new RomajiJudge(w) : new EnglishJudge(w);
        displayText.setText(w.display());
        wordStartNanos = -1;
        scoreAtWordStart = score.getScore();
        keyStep = 0;
        aori = false;
        wordCount++;
        wordIndex.setText(NeonStyle.spaced(String.format("WORD %03d", wordCount)));

        // 保留変化：キューを1つ進むたびに、色が上がるチャンスがある
        int changedPill = -1;
        int idx = 0;
        for (Entry q : queue) {
            if (idx >= HOLD_SIZE) break;
            if (lottery.advance(q.draw(), 0.3) && changedPill < 0) changedPill = idx;
            idx++;
        }
        boolean currentChanged = lottery.advance(draw, 0.55);
        renderHold();
        colorCard();
        renderWord();
        if (changedPill >= 0) holdChange(changedPill);
        if (currentChanged) {
            sound.play(SoundManager.Sfx.POKO, 0.9);
            effects.flash(NeonStyle.tierColor(draw.shown(), clock), 0.45, 300);
        }

        // 新しい単語がシュッと現れる
        wordBox.setOpacity(0);
        FadeTransition ft = new FadeTransition(Duration.millis(120), wordBox);
        ft.setToValue(1);
        ft.play();
        punch(wordBox, wordScale(), 1.2);
    }

    /** 保留の色が上がった：ポコッと弾む */
    private void holdChange(int i) {
        if (i < 0 || i >= pills.size()) return;
        StackPane pill = pills.get(i);
        sound.play(SoundManager.Sfx.POKO, 0.8);
        punch(pill, 1, 1.35);
        Bounds b = pill.localToScene(pill.getBoundsInLocal());
        Point2D p = effects.toLocal(b.getCenterX(), b.getCenterY());
        Entry e = queue.stream().skip(i).findFirst().orElse(null);
        Color c = e == null ? NeonStyle.TEXT : NeonStyle.tierColor(e.draw().shown(), clock);
        effects.sparkle(p.getX(), p.getY(), c, 24);
        effects.shockwave(p.getX(), p.getY(), c, 90, 0.35);
    }

    /** 保留の表示を作り直す */
    private void renderHold() {
        int i = 0;
        for (Entry e : queue) {
            if (i >= HOLD_SIZE) break;
            Tier t = e.draw().shown();
            Color c = NeonStyle.tierColor(t, clock + i * 0.3);
            String d = e.word().display();
            String word = d.length() > 8 ? d.substring(0, 7) + "…" : d;
            // 色だけに頼らない：期待度を ★ と数字でも出す（色の見分けが苦手な人向け）
            pillTexts.get(i).setText(t == Tier.WHITE ? word : "★" + t.rank() + "  " + word);
            boolean plain = t == Tier.WHITE;
            pillBgs.get(i).setStyle(String.format(
                    "-fx-background-color: %s; -fx-border-color: %s; -fx-border-width: %s;"
                            + "-fx-background-radius: 19; -fx-border-radius: 19;",
                    plain ? "rgba(255,255,255,0.04)" : NeonStyle.rgba(c, 0.18),
                    plain ? "rgba(255,255,255,0.16)" : NeonStyle.rgba(c, 1),
                    plain ? "1" : "2"));
            pillBgs.get(i).setEffect(plain ? null : NeonStyle.glow(c, t.atLeast(Tier.GOLD) ? 18 : 10));
            pillTexts.get(i).setFill(plain ? NeonStyle.withAlpha(NeonStyle.TEXT, 0.55) : NeonStyle.core(c));
            pills.get(i).setOpacity(1 - i * 0.18);
            i++;
        }
        for (; i < HOLD_SIZE; i++) pillTexts.get(i).setText("");
    }

    /** カードの枠と見出しを、期待度の色に合わせる */
    private void colorCard() {
        if (draw == null) return;
        Tier t = draw.shown();
        Color c = t == Tier.WHITE ? currentColor() : NeonStyle.tierColor(t, clock);
        recolor(cardBrackets, c);
        tierCaption.setText(t.caption());
        tierCaption.setFill(NeonStyle.core(c));
        tierCaption.setEffect(t == Tier.WHITE ? null : NeonStyle.glow(c, 10));
        shimmer.setVisible(t.atLeast(Tier.GOLD));
    }

    /** 金・虹の単語の光沢（斜めの光の帯が流れ続ける） */
    private void updateShimmer() {
        if (!shimmer.isVisible() || draw == null) return;
        double k = (clock * 0.9) % 1.6 - 0.3;               // -0.3 → 1.3
        double x = k * (CARD_W + 300) - 150;
        Color c = draw.shown() == Tier.RAINBOW ? NeonStyle.rainbow(clock) : NeonStyle.GOLD;
        shimmer.setFill(new LinearGradient(x - 120, 0, x + 120, 60, false, CycleMethod.NO_CYCLE,
                new Stop(0, Color.TRANSPARENT),
                new Stop(0.5, NeonStyle.withAlpha(c.interpolate(Color.WHITE, 0.4), 0.28)),
                new Stop(1, Color.TRANSPARENT)));
    }

    /** 台枠ランプ：期待度が高いほど速く点滅。煽り中はさらに速く、FEVER 中は金色 */
    private void updateLamp() {
        Tier t = draw == null || state == State.COUNTDOWN ? Tier.WHITE : draw.shown();
        Color c;
        double hz;
        if (t != Tier.WHITE) {
            c = NeonStyle.tierColor(t, clock);
            // 点滅は 1秒に3回まで（光過敏性発作の対策）。期待度が高いほど速いが、上限は 3Hz
            hz = switch (t) {
                case BLUE -> 1.0;
                case GREEN -> 1.5;
                case RED -> 2.0;
                case GOLD -> 2.5;
                default -> 3.0;
            };
            if (aori) hz = NeonStyle.MAX_FLASH_HZ;
        } else if (fever.isActive()) {
            c = NeonStyle.GOLD;
            hz = 1 / FEVER_BEAT;
        } else {
            lamp.setOpacity(0);
            return;
        }
        hz = Math.min(hz, NeonStyle.MAX_FLASH_HZ);
        double s = NeonStyle.reducedFlashes ? 0.8 : Math.abs(Math.sin(Math.PI * hz * clock));
        lamp.setStroke(c);
        // 光のエフェクトは作り直しが重いので、色が変わったときだけ（虹は 0.1 秒ごと）
        lampEffectTimer -= 1 / 60.0;
        if (lampColor == null || (!c.equals(lampColor) && lampEffectTimer <= 0)) {
            lamp.setEffect(NeonStyle.glow(c, 18));
            lampColor = c;
            lampEffectTimer = 0.1;
        }
        lamp.setOpacity(0.25 + 0.75 * s);
    }

    /** 入力状況に合わせて単語の表示を作り直す */
    private void renderWord() {
        Word w = judge.word();
        if (mode == GameMode.JAPANESE) {
            int p = Math.min(judge.readingProgress(), w.reading().length());
            kanaDone.setText(w.reading().substring(0, p));
            kanaRest.setText(w.reading().substring(p));
        }
        String rem = judge.remaining();
        typedText.setText(judge.typed());
        nextCharText.setText(rem.isEmpty() ? "" : rem.substring(0, 1));
        restText.setText(rem.length() > 1 ? rem.substring(1) : "");
    }

    private void updateHud() {
        multiplierValue.setText("×" + score.totalMultiplier());

        int combo = score.getCombo();
        comboValue.setText(String.valueOf(combo));
        Color c = combo == 0 ? NeonStyle.DIM : currentColor();
        comboValue.setFill(combo == 0 ? c : NeonStyle.core(c));
        comboValue.setEffect(combo == 0 ? null : NeonStyle.glow(c, 16 + level * 5));
        if (comboLabelReset == null || comboLabelReset.getStatus() != javafx.animation.Animation.Status.RUNNING) {
            comboLabel.setFill(combo == 0 ? NeonStyle.DIM : c);
        }

        // 次の節目までのメーター
        int prev = 0;
        int next = -1;
        for (int m : ScoreManager.COMBO_MILESTONES) {
            if (combo >= m) prev = m;
            else { next = m; break; }
        }
        if (next < 0) {
            meterFill.setWidth(METER_W);
            nextLabel.setText(NeonStyle.spaced("MAX"));
        } else {
            meterFill.setWidth(METER_W * (combo - prev) / (double) (next - prev));
            nextLabel.setText(NeonStyle.spaced("NEXT " + next));
        }
        meterFill.setFill(c);
        for (int i = 0; i < pips.size(); i++) {
            pips.get(i).setFill(i < level ? currentColor() : NeonStyle.LINE);
        }
        Color mc = fever.isActive() ? NeonStyle.GOLD : level == 0 ? NeonStyle.MAGENTA : currentColor();
        multiplierValue.setFill(NeonStyle.core(mc));
        multiplierValue.setEffect(NeonStyle.glow(mc, 16 + level * 5 + (fever.isActive() ? 10 : 0)));
    }

    /** スコアの数字は一気に変えず、スロットのリールのように回して追いつかせる */
    private void updateScoreRoll(double dt) {
        int target = score.getScore();
        if (displayedScore == target) return;
        double step = (target - displayedScore) * Math.min(1, dt * 9);
        if (Math.abs(step) < 1) step = Math.signum(target - displayedScore) * Math.min(Math.abs(target - displayedScore), 7);
        displayedScore += step;
        if (Math.abs(target - displayedScore) < 0.5) displayedScore = target;
        scoreValue.setText(String.format("%,d", Math.round(displayedScore)));
    }

    /**
     * 獲得点の表示。「+基本点 ×倍率」を見せてから「= +合計」に変わる（Balatro 風の内訳）。
     * @param label null でなければ「+点数 ラベル」だけを出す（ボーナスのボーナスなど）
     */
    private void showScoreDelta(int base, int mult, int total, String label) {
        if (total <= 0) return;
        if (deltaAnim != null) deltaAnim.stop();
        scoreDelta.setOpacity(1);
        scoreDelta.setTranslateY(0);
        if (label != null) {
            scoreDelta.setText(String.format("+%,d  %s", total, label));
            scoreDelta.setFill(NeonStyle.core(NeonStyle.GOLD));
            punch(scoreDelta, 1, 1.5);
        } else if (mult > 1) {
            scoreDelta.setText(String.format("+%,d  ×%d", base, mult));
            scoreDelta.setFill(NeonStyle.core(currentColor()));
        } else {
            scoreDelta.setText(String.format("+%,d", total));
            scoreDelta.setFill(NeonStyle.GOLD);
        }
        boolean twoStep = label == null && mult > 1;
        deltaAnim = new Timeline(
                new KeyFrame(Duration.millis(twoStep ? 260 : 1), e -> {
                    if (twoStep) {
                        scoreDelta.setText(String.format("= +%,d", total));
                        scoreDelta.setFill(NeonStyle.GOLD);
                        punch(scoreDelta, 1, 1.4);
                        punch(scoreValue, 1, 1.12);
                    }
                }),
                new KeyFrame(Duration.millis(900),
                        new KeyValue(scoreDelta.opacityProperty(), 1),
                        new KeyValue(scoreDelta.translateYProperty(), 0)),
                new KeyFrame(Duration.millis(1300),
                        new KeyValue(scoreDelta.opacityProperty(), 0),
                        new KeyValue(scoreDelta.translateYProperty(), -10)));
        deltaAnim.play();
    }

    private void showNearMiss(String text) {
        nearMiss.setText(text);
        if (nearMissFade != null) nearMissFade.stop();
        nearMiss.setOpacity(1);
        nearMissFade = new FadeTransition(Duration.millis(500), nearMiss);
        nearMissFade.setDelay(Duration.millis(1100));
        nearMissFade.setToValue(0);
        nearMissFade.play();
    }

    /** 周りを暗くする（煽り用）。単語カードは暗くしない */
    private void setDim(double to, double millis) {
        if (dimAnim != null) dimAnim.stop();
        dimAnim = new Timeline(new KeyFrame(Duration.millis(millis), new KeyValue(dim.opacityProperty(), to)));
        dimAnim.play();
    }

    /** コンボ段階に応じて画面全体の雰囲気を変える */
    private void applyLevel(int newLevel) {
        level = newLevel;
        Color c = currentColor();

        if (fever.isActive()) {
            // FEVER 中は金色で、BGM の拍に合わせて背景が脈打つ
            background.setTheme(NeonStyle.GOLD);
            background.setSpeed(2.8);
            background.setAutoPulse(FEVER_BEAT);
        } else {
            background.setTheme(c);
            background.setRainbow(level >= 4);
            background.setSpeed(0.5 + level * 0.55);
            background.setAutoPulse(switch (level) {
                case 0, 1 -> 0;      // 脈打ちなし
                case 2 -> 0.5;       // ゆっくり鼓動
                case 3 -> 0.35;      // 速い鼓動
                default -> 0.35;     // 100コンボ：激しく（それでも 1秒に3回以下）
            });
        }

        typedText.setFill(NeonStyle.core(c));
        typedText.setEffect(NeonStyle.glow(c, 10 + level * 3));
        kanaDone.setFill(NeonStyle.core(c));
        kanaDone.setEffect(NeonStyle.glow(c, 8));
        displayText.setEffect(NeonStyle.glow(c, 16 + level * 4));
        scoreValue.setFill(NeonStyle.core(c));
        scoreValue.setEffect(NeonStyle.glow(c, 14));
        if (lastTickSecond > 10) timeValue.setEffect(NeonStyle.glow(c, 16));
        comboValue.setFont(NeonStyle.display(76 + level * 10));   // コンボ数がどんどん大きく
        colorCard();
        recolorFrame(fever.isActive() ? NeonStyle.GOLD : c);

        double s = wordScale();
        wordBox.setScaleX(s);
        wordBox.setScaleY(s);
    }

    private void recolorFrame(Color c) {
        for (Node n : frame.getChildren()) {
            if (n instanceof Group g) recolor(g, c);
        }
    }

    private static void recolor(Group g, Color c) {
        for (Node n : g.getChildren()) {
            if (n instanceof Shape s) s.setStroke(c);
        }
    }

    private Color currentColor() {
        return level >= 4 ? NeonStyle.rainbow(clock) : NeonStyle.comboColor(level);
    }

    /** コンボ段階が上がるほど単語が大きく表示される */
    private double wordScale() {
        return 1 + level * 0.04;
    }

    /** ポンッと弾むアニメーション */
    private void punch(Node n, double base, double amount) {
        ScaleTransition st = punches.computeIfAbsent(n, k -> new ScaleTransition(Duration.millis(130), k));
        st.stop();
        st.setFromX(base * amount);
        st.setFromY(base * amount);
        st.setToX(base);
        st.setToY(base);
        st.playFromStart();
    }

    /** 最後に打った文字の位置（火花の発生点） */
    private Point2D typedEndPoint() {
        romajiFlow.applyCss();
        romajiFlow.layout();
        Text ref = typedText.getText().isEmpty() ? nextCharText : typedText;
        Bounds b = ref.localToScene(ref.getBoundsInLocal());
        double x = typedText.getText().isEmpty() ? b.getMinX() : b.getMaxX();
        return effects.toLocal(x, b.getCenterY());
    }

    private Point2D centerOf(Node n) {
        Bounds b = n.localToScene(n.getBoundsInLocal());
        return effects.toLocal(b.getCenterX(), b.getCenterY());
    }

    // ---- テスト用（同じパッケージの SmokeTest から使う） ----

    String debugGuide() { return judge == null ? "" : judge.remaining(); }

    String debugState() { return state.name(); }

    void debugSetTimeLeft(double t) { timeLeft = t; }

    void debugForceBonus(Tier tier) { lottery.forceNext(true, tier, tier); }

    @Override
    public void dispose() {
        if (loop != null) loop.stop();
        if (countdown != null) countdown.stop();
        if (endDelay != null) endDelay.stop();
        if (missColorReset != null) missColorReset.stop();
        if (comboLabelReset != null) comboLabelReset.stop();
        for (javafx.animation.Animation a : new ArrayList<>(pending)) a.stop();
        pending.clear();
        sound.stop(SoundManager.Sfx.RISER);
        sound.stopFeverLoop();
        sound.playBgm(SoundManager.Bgm.NONE);
    }
}
