package com.neontyper.ui;

import com.neontyper.App;
import com.neontyper.core.GameMode;
import com.neontyper.core.GameResult;
import com.neontyper.core.Achievement;
import com.neontyper.core.Difficulty;
import com.neontyper.core.HighScoreStore;
import com.neontyper.core.PlayerProfile;
import javafx.animation.AnimationTimer;
import javafx.animation.ScaleTransition;
import javafx.geometry.Insets;
import javafx.geometry.Point2D;
import javafx.geometry.Pos;
import javafx.scene.Node;
import javafx.scene.Parent;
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
import java.util.function.DoubleConsumer;
import java.util.function.DoubleFunction;

/**
 * リザルト画面。
 * 左に巨大なランク、右に数値タイル。
 * スコア → WPM → 正確率 → 最大コンボ の順にカウントアップし、最後にランクをドンッと叩きつける。
 * ハイスコア更新なら NEW RECORD! 演出。
 */
public class ResultScene implements Screen {

    /** 演出の1ステップ（時間・開始時・進行中(0→1)・終了時） */
    private record Step(double duration, Runnable onStart, DoubleConsumer onProgress, Runnable onEnd) {}

    private static final double RIGHT_X = 600;
    private static final double RIGHT_W = NeonStyle.WIDTH - 96 - RIGHT_X;
    private static final double TILE_GAP = 16;
    private static final double SMALL_TILE_W = (RIGHT_W - TILE_GAP * 2) / 3;

    private final App app;
    private final SoundManager sound;
    private final GameResult result;
    private final boolean newRecord;
    private final int previousBest;

    private final StackPane root = NeonStyle.createRoot();
    private final Pane layer = NeonStyle.fixedPane();
    private final NeonBackground background = new NeonBackground();
    private final EffectManager effects = new EffectManager();
    private final Text rankText;
    private final VBox rankCaption;
    private final StackPane recordBadge;
    private final Text bestText;
    private final Text hint;
    private final PlayerProfile.Gain gain;
    private final int xpBefore;
    private final VBox xpBox;
    private final Text xpLevel = new Text();
    private final Text xpGainText;
    private final Rectangle xpFill = new Rectangle(0, 4, NeonStyle.CYAN);
    private final Text unlockText = new Text();
    private int shownLevel;
    private final List<Achievement> unlocked;
    private final VBox toasts = new VBox(8);

    private final List<Step> steps = new ArrayList<>();
    private int stepIndex;
    private double stepTime;
    private boolean stepStarted;
    private double speed = 1;
    private double clock;
    private double lastCountSound;
    private boolean finished;
    private AnimationTimer loop;

    public ResultScene(App app, SoundManager sound, HighScoreStore store, PlayerProfile profile, GameResult result) {
        this.app = app;
        this.sound = sound;
        this.result = result;
        this.previousBest = store.getBest(result.mode(), result.difficulty(), result.rule());
        this.newRecord = store.submit(result);
        this.gain = profile.addResult(result);
        this.xpBefore = profile.getXp() - gain.xpGained();
        this.shownLevel = gain.levelBefore();
        this.unlocked = app.stats().record(result, profile.getLevel());

        Color rc = rankColor();

        // ---- 左：ランク ----
        Text rankLabel = NeonStyle.label("RANK", NeonStyle.CYAN);
        rankText = new Text(result.rank());
        rankText.setFont(NeonStyle.displayItalic(330));
        rankText.setFill(NeonStyle.core(rc));
        rankText.setEffect(NeonStyle.glow(rc, 46));
        rankText.setOpacity(0);
        Text captionEn = new Text(rankWord());
        captionEn.setFont(NeonStyle.displayItalic(30));
        captionEn.setFill(Color.WHITE);
        Text captionJp = new Text(rankWordJp());
        captionJp.setFont(NeonStyle.jpLight(15));
        captionJp.setFill(NeonStyle.withAlpha(NeonStyle.TEXT, 0.65));
        // 「あと少し」で次のランク：何が足りないかを具体的に見せる（もう1回やりたくなる一番の理由）
        Text gapText = new Text(rankGapText());
        gapText.setFont(NeonStyle.jp(16));
        gapText.setFill(NeonStyle.core(NeonStyle.GOLD));
        gapText.setEffect(NeonStyle.glow(NeonStyle.GOLD, 8));
        rankCaption = new VBox(2, captionEn, captionJp, gapText);
        VBox.setMargin(gapText, new Insets(8, 0, 0, 0));
        rankCaption.setOpacity(0);
        VBox left = new VBox(0, rankLabel, rankText, rankCaption);
        VBox.setMargin(rankCaption, new Insets(-60, 0, 0, 10)); // 文字の下の余白を詰めてランクに寄せる
        left.setLayoutX(96);
        left.setLayoutY(70);
        layer.getChildren().add(left);

        // ---- 右：数値タイル ----
        String modeName = result.mode() == GameMode.JAPANESE ? "JAPANESE" : "ENGLISH";
        Text title = new Text("RESULT");
        title.setFont(NeonStyle.displayItalic(56));
        title.setFill(Color.WHITE);
        title.setEffect(NeonStyle.glow(NeonStyle.CYAN, 16));
        String ruleName = DifficultyScene.ruleName(result.rule());
        Text sub = NeonStyle.label(modeName + " / " + result.difficulty().label() + " / " + ruleName);
        VBox head = new VBox(0, NeonStyle.label("STEP 03", NeonStyle.CYAN), title, sub);

        StackPane scoreTile = tile("SCORE", result.score(), v -> String.format("%,d", Math.round(v)),
                NeonStyle.CYAN, RIGHT_W, 76, 1.0);
        HBox row = new HBox(TILE_GAP,
                tile("WPM", result.wpm(), v -> String.format("%.1f", v), NeonStyle.GREEN,
                        SMALL_TILE_W, 40, Math.min(1, result.wpm() / 100)),
                tile("ACCURACY", result.accuracy(), v -> String.format("%.1f%%", v), NeonStyle.MAGENTA,
                        SMALL_TILE_W, 40, result.accuracy() / 100),
                tile("MAX COMBO", result.maxCombo(), v -> String.valueOf(Math.round(v)), NeonStyle.GOLD,
                        SMALL_TILE_W, 40, Math.min(1, result.maxCombo() / 100.0)));

        String feverInfo = result.jackpots() > 0
                ? String.format("     BONUS %d", result.jackpots()) : "";
        String timeInfo = result.rule().endless() ? String.format("     TIME %.0fs", result.elapsedSeconds()) : "";
        Text detail = NeonStyle.label(String.format("WORDS %d     KEYS %d     MISS %d",
                result.wordsCompleted(), result.correctKeys(), result.missKeys()) + feverInfo + timeInfo);
        Text weakLine = new Text(weakKeysText());
        weakLine.setFont(NeonStyle.jp(14));
        weakLine.setFill(NeonStyle.withAlpha(NeonStyle.TEXT, 0.75));

        // ---- 経験値（やり込みの進み具合） ----
        xpLevel.setFont(NeonStyle.displayItalic(22));
        xpLevel.setFill(Color.WHITE);
        xpGainText = NeonStyle.label("+" + gain.xpGained() + " XP", NeonStyle.CYAN);
        Region xs = new Region();
        HBox.setHgrow(xs, Priority.ALWAYS);
        HBox xpHead = new HBox(12, NeonStyle.label("PLAYER"), xpLevel, xs, xpGainText);
        xpHead.setAlignment(Pos.CENTER_LEFT);
        Rectangle xpTrack = new Rectangle(RIGHT_W, 4, NeonStyle.LINE);
        xpFill.setEffect(NeonStyle.glow(NeonStyle.CYAN, 8));
        Pane xpBar = new Pane(xpTrack, xpFill);
        unlockText.setFont(NeonStyle.jp(14));
        unlockText.setFill(NeonStyle.core(NeonStyle.GOLD));
        xpBox = new VBox(6, xpHead, xpBar, unlockText);
        xpBox.setOpacity(0);
        setXp(xpBefore);

        VBox right = new VBox(14, head, scoreTile, row, detail, weakLine, xpBox);
        right.setLayoutX(RIGHT_X);
        right.setLayoutY(70);
        right.setPrefWidth(RIGHT_W);
        layer.getChildren().add(right);

        // ---- 右下：NEW RECORD / BEST・操作ヒント ----
        Text recordText = new Text("NEW RECORD!");
        recordText.setFont(NeonStyle.displayItalic(26));
        recordText.setFill(NeonStyle.BG);
        recordBadge = new StackPane(recordText);
        recordBadge.setPadding(new Insets(8, 22, 8, 22));
        recordBadge.setStyle("-fx-background-color: " + NeonStyle.rgba(NeonStyle.GOLD, 1) + ";");
        recordBadge.setEffect(NeonStyle.glow(NeonStyle.GOLD, 26));
        recordBadge.setOpacity(0);

        int best = Math.max(previousBest, result.score());
        bestText = new Text(result.score() < best
                ? String.format(T.t("BEST  %,d   あと %,d", "BEST  %,d   %,d TO GO"), best, best - result.score())
                : String.format("BEST  %,d", best));
        bestText.setFont(NeonStyle.display(20));
        bestText.setFill(NeonStyle.withAlpha(NeonStyle.TEXT, 0.7));
        bestText.setOpacity(0);

        hint = new Text(T.t("ENTER  もう一度      ESC  選択画面へ", "ENTER  RETRY      ESC  MENU"));
        hint.setFont(NeonStyle.jp(15));
        hint.setFill(NeonStyle.TEXT);
        hint.setOpacity(0);

        StackPane recordSlot = new StackPane(recordBadge, bestText);
        recordSlot.setAlignment(Pos.CENTER_LEFT);
        Region s = new Region();
        HBox.setHgrow(s, Priority.ALWAYS);
        HBox bottom = new HBox(recordSlot, s, hint);
        bottom.setAlignment(Pos.CENTER_LEFT);
        bottom.setPrefWidth(RIGHT_W);
        bottom.setLayoutX(RIGHT_X);
        bottom.setLayoutY(NeonStyle.HEIGHT - 128);
        layer.getChildren().add(bottom);

        Pane frame = NeonStyle.hudFrame(NeonStyle.CYAN, "NEON//TYPER", "03 / RESULT",
                modeName + " / " + result.difficulty().label() + " / " + ruleName, "ENTER = RETRY   ESC = MENU");

        // 実績の通知（右上に積む）
        toasts.setLayoutX(NeonStyle.WIDTH - 96 - 320);
        toasts.setLayoutY(64);
        toasts.setPrefWidth(320);
        toasts.setAlignment(Pos.TOP_RIGHT);
        layer.getChildren().add(toasts);

        root.getChildren().addAll(background.getCanvas(), NeonStyle.vignette(), effects.getBackLayer(),
                frame, layer, effects.getFrontLayer(), NeonStyle.scanlines());
        effects.setShakeTarget(layer);
        background.setTheme(Color.web("#b14cff"));
        background.setSpeed(0.35);
        background.setGridAlpha(0.6);

        buildRankSteps();
    }

    /** 数値タイル1枚を作り、カウントアップのステップを登録する */
    private StackPane tile(String label, double target, DoubleFunction<String> format, Color color,
                           double width, double fontSize, double barRatio) {
        Text v = new Text(format.apply(0));
        v.setFont(NeonStyle.display(fontSize));
        v.setFill(NeonStyle.core(color));
        v.setEffect(NeonStyle.glow(color, 14));

        Rectangle track = new Rectangle(width - 40, 3, NeonStyle.LINE);
        Rectangle bar = new Rectangle(0, 3, color);
        bar.setEffect(NeonStyle.glow(color, 8));
        Pane barPane = new Pane(track, bar);

        VBox body = new VBox(4, NeonStyle.label(label), v, barPane);
        body.setPadding(new Insets(16, 20, 18, 20));
        Region glass = NeonStyle.glassPanel();
        StackPane tile = new StackPane(glass, body);
        tile.setPrefWidth(width);
        tile.setMaxWidth(width);
        tile.setOpacity(0);

        steps.add(new Step(0.85,
                () -> {
                    tile.setOpacity(1);
                    tile.setTranslateY(16);
                    sound.play(SoundManager.Sfx.SELECT);
                },
                t -> {
                    double e = 1 - Math.pow(1 - t, 3); // だんだんゆっくり
                    tile.setTranslateY(16 * (1 - Math.min(1, t * 4)));
                    v.setText(format.apply(target * e));
                    bar.setWidth((width - 40) * barRatio * e);
                    if (clock - lastCountSound > 0.045 && t < 1) {
                        lastCountSound = clock;
                        sound.play(SoundManager.Sfx.COUNTUP, 0.5);
                    }
                },
                () -> {
                    v.setText(format.apply(target));
                    punch(v, 1.25);
                    sound.play(SoundManager.Sfx.COUNT, 0.7);
                    Point2D p = centerOf(v);
                    effects.sparkle(p.getX(), p.getY(), color, 24);
                    background.kick(0.4);
                }));
        steps.add(new Step(0.15, () -> { }, t -> { }, () -> { }));
        return tile;
    }

    /** ランク表示と NEW RECORD のステップ */
    private void buildRankSteps() {
        Color rc = rankColor();
        steps.add(new Step(0.3, () -> { }, t -> { }, () -> { }));
        steps.add(new Step(0.28,
                () -> rankText.setOpacity(0),
                t -> {
                    double s = 3.2 - 2.2 * t * t; // 巨大 → 等倍に叩きつける
                    rankText.setScaleX(s);
                    rankText.setScaleY(s);
                    rankText.setOpacity(Math.min(1, t * 2));
                },
                () -> {
                    rankText.setScaleX(1);
                    rankText.setScaleY(1);
                    rankCaption.setOpacity(1);
                    sound.play(SoundManager.Sfx.SLAM, 1.0);
                    effects.shake(26);
                    effects.flash(rc, 0.8, 380);
                    Point2D p = centerOf(rankText);
                    effects.shockwave(p.getX(), p.getY(), rc, 700, 0.8);
                    effects.shockwave(p.getX(), p.getY(), Color.WHITE, 400, 0.5);
                    effects.burst(p.getX(), p.getY(), rc, 160, 1100);
                    background.setTheme(rc);
                    background.kick(1.3);
                    if (result.rank().equals("S")) background.setRainbow(true);
                }));
        steps.add(new Step(0.45, () -> { }, t -> { }, () -> { }));
        // 経験値バーが伸びる。レベルが上がったらファンファーレ
        steps.add(new Step(1.1,
                () -> xpBox.setOpacity(1),
                t -> {
                    int xp = (int) Math.round(xpBefore + gain.xpGained() * (1 - Math.pow(1 - t, 2)));
                    setXp(xp);
                    if (clock - lastCountSound > 0.06 && t < 1) {
                        lastCountSound = clock;
                        sound.play(SoundManager.Sfx.COUNTUP, 0.35);
                    }
                },
                () -> setXp(xpBefore + gain.xpGained())));
        steps.add(new Step(0.6,
                () -> {
                    if (newRecord) {
                        recordBadge.setOpacity(1);
                        punch(recordBadge, 1.8);
                        sound.play(SoundManager.Sfx.RECORD);
                        effects.confetti(200, NeonStyle.HEIGHT, 150, 1100);
                        effects.confetti(NeonStyle.WIDTH - 200, NeonStyle.HEIGHT, 150, 1100);
                        effects.flash(NeonStyle.GOLD, 0.6, 400);
                        background.setAutoPulse(0.45);
                    } else {
                        bestText.setOpacity(1);
                    }
                    showAchievements();
                },
                t -> hint.setOpacity(t),
                () -> finished = true));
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

        if (stepIndex < steps.size()) {
            Step s = steps.get(stepIndex);
            if (!stepStarted) {
                s.onStart().run();
                stepStarted = true;
            }
            stepTime += dt * speed;
            double t = Math.min(1, stepTime / s.duration());
            s.onProgress().accept(t);
            if (t >= 1) {
                s.onEnd().run();
                stepIndex++;
                stepTime = 0;
                stepStarted = false;
            }
        }

        // S ランクは虹色、NEW RECORD はバッジが呼吸して紙吹雪が舞い続ける
        if (result.rank().equals("S") && rankText.getOpacity() > 0) {
            Color c = NeonStyle.rainbow(clock);
            rankText.setFill(NeonStyle.core(c));
            rankText.setEffect(NeonStyle.glow(c, 46));
        }
        if (newRecord && recordBadge.getOpacity() > 0) {
            recordBadge.setOpacity(0.75 + 0.25 * Math.abs(Math.sin(clock * 5)));
            if (Math.random() < dt * 4) {
                effects.confetti(Math.random() * NeonStyle.WIDTH, NeonStyle.HEIGHT + 10, 25, 900);
            }
        }
    }

    /** 今回のプレイで間違えやすかったキー（2回以上ミスしたキーを多い順に3つ） */
    private String weakKeysText() {
        int[] miss = result.keyMiss();
        List<Character> keys = new ArrayList<>();
        if (miss != null) {
            for (char c = 'a'; c <= 'z'; c++) if (miss[c] >= 2) keys.add(c);
            if (miss['-'] >= 2) keys.add('-');
            keys.sort((a, b) -> miss[b] - miss[a]);
        }
        if (keys.isEmpty()) return T.t("今回は苦手なキーなし。いい感じ。", "No weak keys this time. Nice.");
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < Math.min(3, keys.size()); i++) {
            char c = keys.get(i);
            sb.append(Character.toUpperCase(c)).append(" ×").append(miss[c]).append("   ");
        }
        return T.t("間違えやすかったキー： ", "MOST MISSED KEYS: ") + sb.toString().trim();
    }

    /** 新しく解放した実績を右上に出す（最大3つ＋残りの数） */
    private void showAchievements() {
        if (unlocked.isEmpty()) return;
        sound.play(SoundManager.Sfx.LEVELUP, 0.7);
        int shown = 0;
        for (Achievement a : unlocked) {
            if (shown == 3) {
                Text more = NeonStyle.label("+" + (unlocked.size() - 3) + " MORE", NeonStyle.GOLD);
                toasts.getChildren().add(more);
                break;
            }
            Text head = NeonStyle.label(T.t("実績解除", "ACHIEVEMENT"), NeonStyle.GOLD);
            Text name = new Text("★ " + a.title(T.lang()));
            name.setFont(NeonStyle.jp(16));
            name.setFill(Color.WHITE);
            VBox chip = new VBox(2, head, name);
            chip.setPadding(new Insets(8, 14, 8, 14));
            chip.setStyle("-fx-background-color: rgba(30,22,6,0.85); -fx-border-color: " + NeonStyle.rgba(NeonStyle.GOLD, 0.9) + ";");
            chip.setEffect(NeonStyle.glow(NeonStyle.GOLD, 12));
            toasts.getChildren().add(chip);
            punch(chip, 1.3);
            shown++;
        }
    }

    /** 経験値の表示を更新する（レベルが上がった瞬間に演出） */
    private void setXp(int xp) {
        int lv = PlayerProfile.levelOf(xp);
        int from = PlayerProfile.xpForLevel(lv);
        int to = PlayerProfile.xpForLevel(lv + 1);
        xpLevel.setText("LV " + lv);
        xpFill.setWidth(RIGHT_W * (xp - from) / (double) (to - from));
        if (lv > shownLevel) {
            shownLevel = lv;
            sound.play(SoundManager.Sfx.LEVELUP);
            punch(xpLevel, 1.8);
            effects.flash(NeonStyle.CYAN, 0.6, 400);
            Point2D p = centerOf(xpLevel);
            effects.sparkle(p.getX(), p.getY(), NeonStyle.CYAN, 40);
            effects.shockwave(p.getX(), p.getY(), NeonStyle.CYAN, 260, 0.5);
            xpGainText.setText(NeonStyle.spaced("LEVEL UP!"));
            xpGainText.setFill(NeonStyle.core(NeonStyle.GOLD));
            if (gain.unlocked() != null) {
                unlockText.setText(T.t("UNLOCK  打鍵音「" + gain.unlocked().label() + "」— 選択画面の K キーで切り替え",
                        "UNLOCKED  key sound \"" + gain.unlocked().label() + "\" — press K on the select screen"));
            }
        }
    }

    /** 次のランクまでに足りないもの */
    private String rankGapText() {
        Difficulty.RankGap g = result.difficulty().nextRankGap(result.wpm(), result.accuracy());
        if (g == null) return T.t("最高ランク。次はスコア更新を狙え。", "Top rank. Now go for a new high score.");
        StringBuilder sb = new StringBuilder(T.t(g.nextRank() + " まで あと ", "TO RANK " + g.nextRank() + ": "));
        if (g.wpmShort() > 0) sb.append(String.format("+%.1f WPM", g.wpmShort()));
        if (g.wpmShort() > 0 && g.accuracyShort() > 0) sb.append(T.t(" ＋ ", " AND "));
        if (g.accuracyShort() > 0) sb.append(String.format(T.t("正確率 +%.1f%%", "+%.1f%% ACCURACY"), g.accuracyShort()));
        return sb.toString();
    }

    private Color rankColor() {
        return switch (result.rank()) {
            case "S" -> NeonStyle.GOLD;
            case "A" -> NeonStyle.MAGENTA;
            case "B" -> NeonStyle.CYAN;
            default -> Color.web("#8899bb");
        };
    }

    private String rankWord() {
        return switch (result.rank()) {
            case "S" -> "LEGENDARY";
            case "A" -> "EXCELLENT";
            case "B" -> "GREAT";
            default -> "KEEP GOING";
        };
    }

    private String rankWordJp() {
        return switch (result.rank()) {
            case "S" -> T.t("伝説級のタイピング。", "Legendary typing.");
            case "A" -> T.t("かなりの腕前。S まであと少し。", "Seriously good. S is close.");
            case "B" -> T.t("いい調子。コンボをつなごう。", "Nice pace. Keep that combo going.");
            default -> T.t("まずは正確さから。次はもっと光る。", "Accuracy first. You'll shine next time.");
        };
    }

    private void punch(Node n, double from) {
        ScaleTransition st = new ScaleTransition(Duration.millis(220), n);
        st.setFromX(from);
        st.setFromY(from);
        st.setToX(1);
        st.setToY(1);
        st.play();
    }

    private Point2D centerOf(Node n) {
        var b = n.localToScene(n.getBoundsInLocal());
        return effects.toLocal(b.getCenterX(), b.getCenterY());
    }

    @Override
    public void onKeyPressed(KeyEvent e) {
        switch (e.getCode()) {
            case ENTER, SPACE -> {
                if (!finished) {
                    speed = 8; // 演出を早送り
                } else {
                    sound.play(SoundManager.Sfx.CONFIRM);
                    app.showGame(result.mode(), result.difficulty(), result.rule());
                }
            }
            case ESCAPE -> app.showDifficulty();
            default -> { }
        }
    }

    @Override
    public void dispose() {
        if (loop != null) loop.stop();
    }
}
