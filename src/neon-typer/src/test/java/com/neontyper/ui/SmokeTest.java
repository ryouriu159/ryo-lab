package com.neontyper.ui;

import com.neontyper.App;
import com.neontyper.core.Difficulty;
import com.neontyper.core.GameMode;
import com.neontyper.core.Rule;
import com.neontyper.core.Tier;
import javafx.application.Platform;
import javafx.scene.input.KeyCode;
import javafx.scene.input.KeyEvent;
import javafx.stage.Stage;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Path;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.TimeUnit;
import java.util.function.Supplier;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 画面の通し確認（スモークテスト）。実際にウィンドウを開いて、全画面を巡り、ゲームを1回最後まで遊ぶ。
 * 画面が必要なので、Linux で画面がない環境（CI など）では xvfb-run の中で動かす。画面がなければスキップする。
 */
class SmokeTest {

    @TempDir
    static Path data;

    private static final List<Throwable> errors = new CopyOnWriteArrayList<>();
    private static App app;

    @BeforeAll
    static void startUp() throws Exception {
        boolean linux = System.getProperty("os.name", "").toLowerCase().contains("linux");
        Assumptions.assumeFalse(linux && System.getenv("DISPLAY") == null, "画面がないのでスキップ（xvfb-run で実行してください）");
        System.setProperty("neontyper.dataDir", data.toString());
        CompletableFuture<Void> ready = new CompletableFuture<>();
        try {
            Platform.startup(() -> ready.complete(null));
        } catch (IllegalStateException alreadyStarted) {
            ready.complete(null);
        }
        ready.get(20, TimeUnit.SECONDS);
        fx(() -> {
            app = new App();
            app.start(new Stage());
            Thread.setDefaultUncaughtExceptionHandler((t, e) -> errors.add(e));
            return null;
        });
    }

    /** FX スレッドで実行して結果を待つ */
    private static <T> T fx(Supplier<T> s) throws Exception {
        CompletableFuture<T> f = new CompletableFuture<>();
        Platform.runLater(() -> {
            try {
                f.complete(s.get());
            } catch (Throwable t) {
                errors.add(t);
                f.completeExceptionally(t);
            }
        });
        return f.get(30, TimeUnit.SECONDS);
    }

    private static void run(Runnable r) throws Exception {
        fx(() -> { r.run(); return null; });
    }

    private static void press(KeyCode code) throws Exception {
        run(() -> app.stage().getScene().getOnKeyPressed()
                .handle(new KeyEvent(KeyEvent.KEY_PRESSED, "", "", code, false, false, false, false)));
    }

    private static void typeChar(char c) throws Exception {
        run(() -> app.stage().getScene().getOnKeyTyped()
                .handle(new KeyEvent(KeyEvent.KEY_TYPED, String.valueOf(c), "", KeyCode.UNDEFINED, false, false, false, false)));
    }

    private static GameScene game() throws Exception {
        return fx(() -> (GameScene) app.currentScreen());
    }

    /** 条件を満たすまで待つ */
    private static void waitFor(String what, Supplier<Boolean> cond, long millis) throws Exception {
        long end = System.currentTimeMillis() + millis;
        while (System.currentTimeMillis() < end) {
            if (fx(cond)) return;
            Thread.sleep(100);
        }
        throw new AssertionError("待っても " + what + " にならなかった");
    }

    @Test
    void everyScreenOpensAndAGameCanBeFinished() throws Exception {
        // メニュー系の画面を一通り開く
        run(() -> app.showTitle());
        run(() -> app.showSettings());
        press(KeyCode.DOWN);
        press(KeyCode.RIGHT);
        run(() -> app.showStats());
        run(() -> app.showCredits());
        run(() -> app.showHowTo(app::showTitle));
        press(KeyCode.RIGHT);
        press(KeyCode.ESCAPE);
        assertEquals("TitleScene", fx(() -> app.currentScreen().getClass().getSimpleName()));
        run(() -> app.showDifficulty());
        press(KeyCode.R);
        press(KeyCode.TAB);

        // ゲームを1回遊ぶ
        run(() -> app.showGame(GameMode.ENGLISH, Difficulty.EASY, Rule.SPRINT));
        waitFor("プレイ中", () -> "PLAYING".equals(((GameScene) app.currentScreen()).debugState()), 15_000);
        // 遅い PC・CI でも途中で時間切れにならないように、持ち時間を長くしておく
        run(() -> ((GameScene) app.currentScreen()).debugSetTimeLeft(600));
        run(() -> ((GameScene) app.currentScreen()).debugForceBonus(Tier.GOLD));

        // 一時停止と再開
        press(KeyCode.ESCAPE);
        assertEquals("PAUSED", game().debugState());
        press(KeyCode.ESCAPE);
        assertEquals("PLAYING", game().debugState());

        // 何語か打つ（途中でボーナス演出が入る）
        int words = 0;
        long end = System.currentTimeMillis() + 60_000;
        while (words < 8 && System.currentTimeMillis() < end) {
            GameScene g = game();
            String state = fx(g::debugState);
            if (!"PLAYING".equals(state)) { Thread.sleep(150); continue; }
            String guide = fx(g::debugGuide);
            if (guide.isEmpty()) { Thread.sleep(50); continue; }
            typeChar(guide.charAt(0));
            if (guide.length() == 1) words++;
        }
        assertTrue(words >= 8, "8語打てた");

        // 時間切れにしてリザルトへ
        run(() -> ((GameScene) app.currentScreen()).debugSetTimeLeft(0.05));
        waitFor("リザルト画面", () -> app.currentScreen() instanceof ResultScene, 20_000);
        assertEquals(1, app.stats().getPlays(), "成績が記録された");
        assertTrue(app.highScores().getBest(GameMode.ENGLISH, Difficulty.EASY) > 0, "ハイスコアが保存された");
        assertTrue(fx(() -> app.stats().history().size()) == 1);

        assertTrue(errors.isEmpty(), "予期しないエラーがない: " + errors);
    }
}
