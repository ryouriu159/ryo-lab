package com.neontyper;

import com.neontyper.core.Difficulty;
import com.neontyper.core.GameMode;
import com.neontyper.core.GameResult;
import com.neontyper.core.HighScoreStore;
import com.neontyper.core.Log;
import com.neontyper.core.PlayStats;
import com.neontyper.core.PlayerProfile;
import com.neontyper.core.Rule;
import com.neontyper.core.Settings;
import com.neontyper.ui.CreditsScene;
import com.neontyper.ui.DifficultyScene;
import com.neontyper.ui.GameScene;
import com.neontyper.ui.HowToScene;
import com.neontyper.ui.NeonStyle;
import com.neontyper.ui.ResultScene;
import com.neontyper.ui.Screen;
import com.neontyper.ui.SettingsScene;
import com.neontyper.ui.SoundManager;
import com.neontyper.ui.StatsScene;
import com.neontyper.ui.T;
import com.neontyper.ui.TitleScene;
import com.neontyper.ui.WarningScene;
import javafx.application.Application;
import javafx.application.Platform;
import javafx.scene.Parent;
import javafx.scene.Scene;
import javafx.scene.image.Image;
import javafx.scene.input.KeyCode;
import javafx.scene.input.KeyCombination;
import javafx.scene.layout.StackPane;
import javafx.scene.paint.Color;
import javafx.stage.Stage;

import java.io.InputStream;

/**
 * アプリのエントリーポイント。
 * ウィンドウ(Stage)を1つ持ち、画面(Screen)を切り替える役割。
 * 画面は 1280x720 基準で作り、ウィンドウサイズに合わせて拡大縮小する。
 * 音・設定・セーブデータはここで1つだけ作り、各画面は getter から使う。
 */
public class App extends Application {

    public static final String VERSION = "1.1.0";

    private final StackPane frame = new StackPane();
    private Stage stage;
    private Screen current;
    private SoundManager sound;
    private HighScoreStore highScores;
    private PlayerProfile profile;
    private Settings settings;
    private PlayStats stats;

    @Override
    public void start(Stage stage) {
        this.stage = stage;
        // 予期しないエラーはログに残す（不具合報告のときに neontyper.log を送ってもらう）
        Thread.setDefaultUncaughtExceptionHandler((t, e) -> Log.error("予期しないエラー (" + t.getName() + ")", e));
        Log.info("起動 v" + VERSION + " / Java " + System.getProperty("java.version")
                + " / " + System.getProperty("os.name"));

        this.settings = new Settings();
        this.sound = new SoundManager();
        this.highScores = new HighScoreStore();
        this.profile = new PlayerProfile();
        this.stats = new PlayStats();
        applySettings();

        frame.setStyle("-fx-background-color: black;");
        Scene scene = new Scene(frame, NeonStyle.WIDTH, NeonStyle.HEIGHT, Color.BLACK);

        // キー入力は現在の画面に渡す（F11 は全画面切り替え）
        scene.setOnKeyPressed(e -> {
            if (e.getCode() == KeyCode.F11) {
                setFullscreen(!stage.isFullScreen());
                return;
            }
            if (current != null) current.onKeyPressed(e);
        });
        scene.setOnKeyTyped(e -> {
            if (current != null) current.onKeyTyped(e);
        });
        frame.widthProperty().addListener(o -> fitToWindow());
        frame.heightProperty().addListener(o -> fitToWindow());
        // 別のウィンドウに切り替えたら一時停止（プレイ中のタイマーが進まないように）
        stage.focusedProperty().addListener((o, was, now) -> {
            if (!now && current != null) current.onFocusLost();
        });

        stage.setTitle("NEON//TYPER");
        loadIcons();
        stage.setScene(scene);
        stage.setFullScreenExitHint("");
        stage.setFullScreenExitKeyCombination(KeyCombination.NO_MATCH); // Esc はポーズに使うので全画面解除には使わない
        stage.setMinWidth(640);
        stage.setMinHeight(400);
        showWarning();
        stage.show();
        stage.setFullScreen(settings.isFullscreen());
    }

    private void loadIcons() {
        for (int size : new int[]{16, 32, 48, 64, 128, 256}) {
            try (InputStream in = App.class.getResourceAsStream("/icons/icon-" + size + ".png")) {
                if (in != null) stage.getIcons().add(new Image(in));
            } catch (Exception e) {
                Log.warn("アイコンを読めません: " + size);
            }
        }
    }

    /** 設定を画面・音に反映する（設定画面で値を変えたときにも呼ぶ） */
    public void applySettings() {
        T.setLang(settings.getLang());
        NeonStyle.reducedFlashes = settings.isReduceFlashes();
        sound.setVolumes(settings.getBgmVolume(), settings.getSfxVolume());
    }

    public void setFullscreen(boolean on) {
        stage.setFullScreen(on);
        settings.setFullscreen(on);
    }

    /** 画面を切り替える */
    private void switchTo(Screen next) {
        if (current != null) current.dispose();
        current = next;
        frame.getChildren().setAll(next.getRoot());
        fitToWindow();
        SoundManager.Bgm bgm = next.bgm();
        if (bgm != null) sound.playBgm(bgm);
        next.start();
    }

    /** ウィンドウサイズに合わせて画面を拡大縮小（縦横比は維持） */
    private void fitToWindow() {
        if (current == null) return;
        double k = Math.min(frame.getWidth() / NeonStyle.WIDTH, frame.getHeight() / NeonStyle.HEIGHT);
        if (!(k > 0)) k = 1;
        Parent root = current.getRoot();
        root.setScaleX(k);
        root.setScaleY(k);
    }

    // ---- 画面の切り替え ----

    public void showWarning() { switchTo(new WarningScene(this)); }

    public void showTitle() { switchTo(new TitleScene(this, sound)); }

    public void showDifficulty() { switchTo(new DifficultyScene(this, sound, highScores, profile)); }

    public void showGame(GameMode mode, Difficulty difficulty) { showGame(mode, difficulty, Rule.SPRINT); }

    public void showGame(GameMode mode, Difficulty difficulty, Rule rule) {
        switchTo(new GameScene(this, sound, mode, difficulty, rule, highScores, profile));
    }

    public void showResult(GameResult result) {
        switchTo(new ResultScene(this, sound, highScores, profile, result));
    }

    public void showSettings() { switchTo(new SettingsScene(this)); }

    /** 設定画面を、指定の項目を選んだ状態で開く */
    public void showSettingsAt(int index) { switchTo(new SettingsScene(this, index)); }

    /** 遊び方。見終わったら then を実行する */
    public void showHowTo(Runnable then) { switchTo(new HowToScene(this, then)); }

    public void showStats() { switchTo(new StatsScene(this)); }

    public void showCredits() { switchTo(new CreditsScene(this)); }

    public void quit() {
        Platform.exit();
    }

    // ---- 共有オブジェクト ----

    public SoundManager sound() { return sound; }
    public Settings settings() { return settings; }
    public PlayStats stats() { return stats; }
    public PlayerProfile profile() { return profile; }
    public HighScoreStore highScores() { return highScores; }
    public Stage stage() { return stage; }

    /** 今表示している画面（テスト用） */
    public Screen currentScreen() { return current; }

    @Override
    public void stop() {
        if (current != null) current.dispose();
        if (sound != null) sound.dispose();
        Log.info("終了");
    }

    public static void main(String[] args) {
        launch(args);
    }
}
