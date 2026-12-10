package com.neontyper.ui;

import com.neontyper.App;
import com.neontyper.core.Achievement;
import com.neontyper.core.PlayStats;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.Node;
import javafx.scene.canvas.Canvas;
import javafx.scene.canvas.GraphicsContext;
import javafx.scene.input.KeyEvent;
import javafx.scene.layout.FlowPane;
import javafx.scene.layout.HBox;
import javafx.scene.layout.StackPane;
import javafx.scene.layout.VBox;
import javafx.scene.paint.Color;
import javafx.scene.shape.Rectangle;
import javafx.scene.text.Text;

import java.util.List;

/**
 * 記録画面。
 *   左上：合計の数字と、最近のプレイの WPM の推移
 *   右上：キーボードのどのキーでミスしやすいか（色＋％の数字。色だけに頼らない）
 *   下  ：実績
 */
public class StatsScene extends BaseScreen {

    private static final String[] ROWS = {"qwertyuiop", "asdfghjkl", "zxcvbnm-"};
    private static final double KEY = 42;

    public StatsScene(App app) {
        super(app, Color.web("#00a3c4"), "RECORDS", "", T.t("ESC = もどる", "ESC = BACK"));
        PlayStats st = app.stats();
        layer.getChildren().add(header("RECORDS", T.t("記録", "RECORDS"), null));

        // ---- 合計 ----
        HBox totals = new HBox(14,
                tile(T.t("プレイ回数", "PLAYS"), String.valueOf(st.getPlays())),
                tile(T.t("合計打鍵", "TOTAL KEYS"), String.format("%,d", st.getTotalKeys())),
                tile(T.t("最高 WPM", "BEST WPM"), String.format("%.1f", st.getBestWpm())),
                tile(T.t("レベル", "LEVEL"), "LV " + app.profile().getLevel()));
        totals.setLayoutX(96);
        totals.setLayoutY(170);
        layer.getChildren().add(totals);

        // ---- WPM の推移 ----
        VBox chart = new VBox(6, NeonStyle.label(T.t("最近のWPM", "RECENT WPM"), NeonStyle.CYAN), wpmChart(st, 520, 120));
        chart.setLayoutX(96);
        chart.setLayoutY(258);
        layer.getChildren().add(chart);

        // ---- 苦手キー ----
        VBox keys = new VBox(6, NeonStyle.label(T.t("キー別のミス率", "MISS RATE BY KEY"), NeonStyle.CYAN));
        for (int r = 0; r < ROWS.length; r++) {
            HBox row = new HBox(4);
            row.setPadding(new Insets(0, 0, 0, r * 18));
            for (char c : ROWS[r].toCharArray()) row.getChildren().add(keyCap(st, c));
            keys.getChildren().add(row);
        }
        List<Character> weak = st.weakKeys(5);
        StringBuilder w = new StringBuilder();
        for (char c : weak) w.append(Character.toUpperCase(c)).append("  ");
        Text weakText = new Text(weak.isEmpty()
                ? T.t("もう少し遊ぶと苦手なキーがわかる", "Play a little more to find your weak keys")
                : T.t("苦手キー：", "WEAK KEYS: ") + w.toString().trim());
        weakText.setFont(NeonStyle.jp(16));
        weakText.setFill(weak.isEmpty() ? NeonStyle.withAlpha(NeonStyle.TEXT, 0.6) : NeonStyle.core(NeonStyle.GOLD));
        keys.getChildren().add(weakText);
        VBox.setMargin(weakText, new Insets(6, 0, 0, 0));
        keys.setLayoutX(680);
        keys.setLayoutY(170);
        layer.getChildren().add(keys);

        // ---- 実績 ----
        FlowPane ach = new FlowPane(10, 6);
        ach.setPrefWrapLength(NeonStyle.WIDTH - 192);
        for (Achievement a : Achievement.values()) ach.getChildren().add(achievement(a, st.isUnlocked(a)));
        VBox achBox = new VBox(8, NeonStyle.label(T.t("実績", "ACHIEVEMENTS") + String.format("   %d / %d",
                st.unlockedCount(), Achievement.values().length), NeonStyle.CYAN), ach);
        achBox.setLayoutX(96);
        achBox.setLayoutY(424);
        layer.getChildren().add(achBox);
    }

    private static Node tile(String label, String value) {
        Text v = new Text(value);
        v.setFont(NeonStyle.display(26));
        v.setFill(Color.WHITE);
        VBox box = new VBox(2, NeonStyle.label(label), v);
        box.setPadding(new Insets(10, 16, 10, 16));
        box.setPrefWidth(120);
        box.setStyle("-fx-background-color: rgba(20,16,44,0.72); -fx-border-color: rgba(255,255,255,0.10);");
        return box;
    }

    private static Node wpmChart(PlayStats st, double w, double h) {
        Canvas cv = new Canvas(w, h);
        GraphicsContext g = cv.getGraphicsContext2D();
        g.setFill(Color.rgb(20, 16, 44, 0.72));
        g.fillRect(0, 0, w, h);
        List<PlayStats.Entry> hist = st.history();
        int n = Math.min(30, hist.size());
        if (n < 2) {
            g.setFill(NeonStyle.withAlpha(NeonStyle.TEXT, 0.5));
            g.setFont(NeonStyle.jpLight(14));
            g.fillText(T.t("2回以上遊ぶとグラフが出る", "Play twice to see your progress"), 16, h / 2);
            return cv;
        }
        List<PlayStats.Entry> last = hist.subList(hist.size() - n, hist.size());
        double max = 10;
        for (PlayStats.Entry e : last) max = Math.max(max, e.wpm());
        max = Math.ceil(max / 10) * 10;
        g.setStroke(NeonStyle.LINE);
        for (int k = 1; k <= 3; k++) {
            double y = h - 16 - (h - 32) * k / 3.0;
            g.strokeLine(36, y, w - 10, y);
            g.setFill(NeonStyle.DIM);
            g.setFont(NeonStyle.mono(11));
            g.fillText(String.valueOf((int) (max * k / 3)), 6, y + 4);
        }
        g.setStroke(NeonStyle.CYAN);
        g.setLineWidth(2);
        double px = 0, py = 0;
        for (int i = 0; i < n; i++) {
            double x = 40 + (w - 56) * i / (double) (n - 1);
            double y = h - 16 - (h - 32) * last.get(i).wpm() / max;
            if (i > 0) g.strokeLine(px, py, x, y);
            g.setFill(Color.WHITE);
            g.fillOval(x - 2.5, y - 2.5, 5, 5);
            px = x;
            py = y;
        }
        return cv;
    }

    /** ミス率で色を変えたキー。色の違いがわかりにくい人のために、数字（％）も出す */
    private static Node keyCap(PlayStats st, char c) {
        boolean enough = st.samples(c) >= PlayStats.MIN_SAMPLES;
        double rate = st.missRate(c);
        // 0% → 緑、10%以上 → 赤
        double k = Math.min(1, rate / 0.10);
        Color col = enough ? NeonStyle.GREEN.interpolate(NeonStyle.RED, k) : NeonStyle.DIM;
        Rectangle bg = new Rectangle(KEY, KEY);
        bg.setArcWidth(8);
        bg.setArcHeight(8);
        bg.setFill(NeonStyle.withAlpha(col, enough ? 0.25 : 0.08));
        bg.setStroke(NeonStyle.withAlpha(col, enough ? 0.9 : 0.3));
        Text letter = new Text(String.valueOf(Character.toUpperCase(c)));
        letter.setFont(NeonStyle.display(16));
        letter.setFill(Color.WHITE);
        Text pct = new Text(enough ? String.format("%.0f%%", rate * 100) : "—");
        pct.setFont(NeonStyle.mono(10));
        pct.setFill(NeonStyle.withAlpha(NeonStyle.TEXT, 0.75));
        VBox v = new VBox(0, letter, pct);
        v.setAlignment(Pos.CENTER);
        return new StackPane(bg, v);
    }

    private static Node achievement(Achievement a, boolean unlocked) {
        Text t = new Text((unlocked ? "★ " : "☆ ") + a.title(T.lang()));
        t.setFont(NeonStyle.jp(14));
        t.setFill(unlocked ? NeonStyle.core(NeonStyle.GOLD) : NeonStyle.withAlpha(NeonStyle.TEXT, 0.45));
        Text d = new Text(a.description(T.lang()));
        d.setFont(NeonStyle.jpLight(11));
        d.setFill(NeonStyle.withAlpha(NeonStyle.TEXT, unlocked ? 0.7 : 0.4));
        VBox v = new VBox(0, t, d);
        v.setPadding(new Insets(4, 12, 4, 12));
        v.setPrefWidth(262);
        v.setStyle(String.format("-fx-background-color: rgba(20,16,44,0.72); -fx-border-color: %s;",
                unlocked ? NeonStyle.rgba(NeonStyle.GOLD, 0.7) : "rgba(255,255,255,0.08)"));
        return v;
    }

    @Override
    public void onKeyPressed(KeyEvent e) {
        switch (e.getCode()) {
            case ESCAPE, ENTER, BACK_SPACE -> {
                sound.play(SoundManager.Sfx.CONFIRM);
                app.showTitle();
            }
            default -> { }
        }
    }
}
