package com.neontyper.ui;

import com.neontyper.core.Tier;
import javafx.geometry.Pos;
import javafx.scene.Group;
import javafx.scene.Node;
import javafx.scene.effect.BlurType;
import javafx.scene.effect.DropShadow;
import javafx.scene.effect.Effect;
import javafx.scene.layout.Background;
import javafx.scene.layout.BackgroundFill;
import javafx.scene.layout.Pane;
import javafx.scene.layout.Region;
import javafx.scene.layout.StackPane;
import javafx.scene.paint.Color;
import javafx.scene.paint.CycleMethod;
import javafx.scene.paint.LinearGradient;
import javafx.scene.paint.RadialGradient;
import javafx.scene.paint.Stop;
import javafx.scene.shape.Line;
import javafx.scene.shape.Polyline;
import javafx.scene.shape.Rectangle;
import javafx.scene.text.Font;
import javafx.scene.text.FontWeight;
import javafx.scene.text.Text;

import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import java.util.Locale;

/**
 * デザインの共通定義（デザインシステム）。
 * 色・フォント・発光・HUDフレーム・ガラスパネルなど、全画面で使う部品をまとめている。
 * 見た目を統一したいときはここだけ直せばよい。
 */
public final class NeonStyle {

    private NeonStyle() {}

    /**
     * 「点滅を減らす」設定。true のときは画面全体のフラッシュ・揺れ・脈打ちを弱くし、ランプも点滅させない。
     * App が設定から読み込んで入れる（全画面で共通）。
     */
    public static boolean reducedFlashes = false;

    /**
     * 点滅の上限（回/秒）。光過敏性発作を防ぐガイドライン（WCAG 2.3.1）にならって 3 回以下にする。
     */
    public static final double MAX_FLASH_HZ = 3.0;

    /** 画面の基準サイズ（ウィンドウサイズに合わせて拡大縮小される） */
    public static final double WIDTH = 1280;
    public static final double HEIGHT = 720;

    /** 画面端からHUDフレームまでの余白 */
    public static final double INSET = 24;

    // ---- カラーパレット ----
    public static final Color BG = Color.web("#06040f");
    public static final Color CYAN = Color.web("#00f0ff");
    public static final Color MAGENTA = Color.web("#ff2bd6");
    public static final Color GREEN = Color.web("#3dffb0");
    public static final Color GOLD = Color.web("#ffc400");
    public static final Color RED = Color.web("#ff3355");
    public static final Color BLUE = Color.web("#3b8cff");
    public static final Color DIM = Color.web("#5a6080");
    public static final Color TEXT = Color.web("#eef6ff");
    public static final Color LINE = Color.rgb(255, 255, 255, 0.14);

    // ---- フォント ----
    // 同梱フォント（SIL Open Font License）: Chakra Petch / Share Tech Mono
    private static final List<String> FAMILIES = Font.getFamilies();
    private static final String DISPLAY = load("ChakraPetch-Bold.ttf", "Arial Black");
    private static final String DISPLAY_ITALIC = load("ChakraPetch-BoldItalic.ttf", DISPLAY);
    private static final String SEMI = load("ChakraPetch-SemiBold.ttf", DISPLAY);
    private static final String MONO = load("ShareTechMono-Regular.ttf", "Consolas");
    private static final String JP = pick("Yu Gothic UI", "Meiryo", "Hiragino Sans", "Noto Sans CJK JP", "MS Gothic", "System");

    private static String load(String file, String fallback) {
        try (InputStream in = NeonStyle.class.getResourceAsStream("/fonts/" + file)) {
            if (in != null) {
                Font f = Font.loadFont(in, 12);
                if (f != null) return f.getName();
            }
        } catch (IOException ignored) {
            // 読み込めなければ代わりのフォントを使う
        }
        return fallback;
    }

    private static String pick(String... names) {
        for (String n : names) {
            if (FAMILIES.contains(n)) return n;
        }
        return names[names.length - 1];
    }

    /** 見出し・数字用（Chakra Petch Bold） */
    public static Font display(double size) { return new Font(DISPLAY, size); }

    /** 斜体の見出し（勢いを出したいところ） */
    public static Font displayItalic(double size) { return new Font(DISPLAY_ITALIC, size); }

    /** やや細い見出し */
    public static Font semi(double size) { return new Font(SEMI, size); }

    /** 等幅（HUDラベル・ローマ字） */
    public static Font mono(double size) { return new Font(MONO, size); }

    /** 日本語 */
    public static Font jp(double size) { return Font.font(JP, FontWeight.BOLD, size); }

    /** 日本語（細め・説明文用） */
    public static Font jpLight(double size) { return Font.font(JP, FontWeight.NORMAL, size); }

    // ---- 発光 ----

    /** ネオン発光エフェクト（内側の細い光＋外側のにじみ） */
    public static Effect glow(Color c, double radius) {
        DropShadow inner = new DropShadow(BlurType.GAUSSIAN, c, Math.max(2, radius * 0.25), 0.25, 0, 0);
        DropShadow outer = new DropShadow(BlurType.GAUSSIAN, withAlpha(c, 0.85), radius, 0.06, 0, 0);
        outer.setInput(inner);
        return outer;
    }

    /** ネオン管の「芯」の色。白に寄せることで、光っていても文字がくっきり読める */
    public static Color core(Color c) {
        return c.interpolate(Color.WHITE, 0.35);
    }

    /** 発光する文字 */
    public static Text neonText(String s, Font font, Color color, double glowRadius) {
        Text t = new Text(s);
        t.setFont(font);
        t.setFill(glowRadius > 0 ? core(color) : color);
        if (glowRadius > 0) t.setEffect(glow(color, glowRadius));
        return t;
    }

    /** 小さなHUDラベル（字間を空けた等幅の英字） */
    public static Text label(String s) {
        return label(s, DIM);
    }

    public static Text label(String s, Color color) {
        Text t = new Text(spaced(s));
        t.setFont(mono(13));
        t.setFill(color);
        return t;
    }

    /** 文字の間に細いスペースを入れて字間を広げる（JavaFXのTextには字間指定がないため） */
    public static String spaced(String s) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < s.length(); i++) {
            if (i > 0) sb.append(' ');
            sb.append(s.charAt(i));
        }
        return sb.toString();
    }

    /**
     * コンボ段階ごとのテーマ色。
     * 期待度の序列（青→緑→赤→金→虹）と同じ並びにして、色の意味をゲーム全体で統一している。
     */
    public static Color comboColor(int level) {
        return switch (level) {
            case 0 -> CYAN;
            case 1 -> GREEN;
            case 2 -> RED;
            case 3 -> GOLD;
            default -> Color.WHITE; // 4 はレインボー（rainbow() で上書き）
        };
    }

    /** 期待度（Tier）の色。虹は時間で色相が回る */
    public static Color tierColor(Tier t, double time) {
        return switch (t) {
            case WHITE -> TEXT;
            case BLUE -> BLUE;
            case GREEN -> GREEN;
            case RED -> RED;
            case GOLD -> GOLD;
            case RAINBOW -> rainbow(time);
        };
    }

    /** 横方向の虹のグラデーション */
    public static LinearGradient rainbowGradient(double width, double offset) {
        Stop[] stops = new Stop[7];
        for (int i = 0; i < stops.length; i++) {
            stops[i] = new Stop(i / 6.0, Color.hsb((offset + i * 60) % 360, 0.75, 1.0));
        }
        return new LinearGradient(0, 0, width, 0, false, CycleMethod.NO_CYCLE, stops);
    }

    /** 時間で色相が回る虹色 */
    public static Color rainbow(double time) {
        return Color.hsb((time * 160) % 360, 0.8, 1.0);
    }

    public static Color withAlpha(Color c, double a) {
        return Color.color(c.getRed(), c.getGreen(), c.getBlue(), Math.max(0, Math.min(1, a)));
    }

    /** CSS 用の rgba() 文字列 */
    public static String rgba(Color c, double a) {
        return String.format(Locale.ROOT, "rgba(%d,%d,%d,%.3f)",
                (int) Math.round(c.getRed() * 255), (int) Math.round(c.getGreen() * 255),
                (int) Math.round(c.getBlue() * 255), a);
    }

    // ---- 画面部品 ----

    /** 各画面のルート（基準サイズ固定・はみ出しはクリップ） */
    public static StackPane createRoot() {
        StackPane root = new StackPane();
        root.setPrefSize(WIDTH, HEIGHT);
        root.setMinSize(WIDTH, HEIGHT);
        root.setMaxSize(WIDTH, HEIGHT);
        root.setBackground(new Background(new BackgroundFill(BG, null, null)));
        root.setClip(new Rectangle(WIDTH, HEIGHT));
        return root;
    }

    /** 画面サイズ固定のレイヤー（子は座標で配置する） */
    public static Pane fixedPane() {
        Pane p = new Pane();
        p.setPrefSize(WIDTH, HEIGHT);
        p.setMinSize(WIDTH, HEIGHT);
        p.setMaxSize(WIDTH, HEIGHT);
        return p;
    }

    /**
     * HUDフレーム：画面の内側を細い線で囲み、四隅にL字のブラケットと小さなラベルを置く。
     * ラベルは null なら表示しない。
     */
    public static Pane hudFrame(Color accent, String topLeft, String topRight, String bottomLeft, String bottomRight) {
        Pane p = fixedPane();
        p.setMouseTransparent(true);
        double x0 = INSET, y0 = INSET, x1 = WIDTH - INSET, y1 = HEIGHT - INSET;

        Rectangle border = new Rectangle(x0, y0, x1 - x0, y1 - y0);
        border.setFill(Color.TRANSPARENT);
        border.setStroke(LINE);
        p.getChildren().add(border);
        p.getChildren().add(brackets(x0, y0, x1 - x0, y1 - y0, 22, accent, 2));

        // ラベルはフレームの線の外側（画面の余白）に置く
        addCornerLabel(p, topLeft, x0 + 30, y0 / 2, false);
        addCornerLabel(p, topRight, x1 - 30, y0 / 2, true);
        addCornerLabel(p, bottomLeft, x0 + 30, y1 + INSET / 2, false);
        addCornerLabel(p, bottomRight, x1 - 30, y1 + INSET / 2, true);
        return p;
    }

    private static void addCornerLabel(Pane p, String s, double x, double centerY, boolean alignRight) {
        if (s == null) return;
        Text t = label(s, withAlpha(TEXT, 0.45));
        t.setTextOrigin(javafx.geometry.VPos.CENTER);
        double w = t.getLayoutBounds().getWidth();
        t.setLayoutX(alignRight ? x - w : x);
        t.setLayoutY(centerY);
        p.getChildren().add(t);
    }

    /** 四隅のL字ブラケット */
    public static Group brackets(double x, double y, double w, double h, double len, Color color, double width) {
        Group g = new Group(
                bracket(x, y + len, x, y, x + len, y),
                bracket(x + w - len, y, x + w, y, x + w, y + len),
                bracket(x, y + h - len, x, y + h, x + len, y + h),
                bracket(x + w - len, y + h, x + w, y + h, x + w, y + h - len));
        for (Node n : g.getChildren()) {
            Polyline pl = (Polyline) n;
            pl.setStroke(color);
            pl.setStrokeWidth(width);
        }
        return g;
    }

    private static Polyline bracket(double... pts) {
        Polyline p = new Polyline(pts);
        p.setFill(null);
        return p;
    }

    /** 半透明のガラス風パネル */
    public static Region glassPanel() {
        Region r = new Region();
        r.setStyle("-fx-background-color: linear-gradient(to bottom, rgba(20,16,44,0.72), rgba(6,4,18,0.78));"
                + "-fx-border-color: rgba(255,255,255,0.10); -fx-border-width: 1;");
        return r;
    }

    /** 細い区切り線 */
    public static Line rule(double length) {
        Line l = new Line(0, 0, length, 0);
        l.setStroke(LINE);
        return l;
    }

    /** ブラウン管風の走査線 */
    public static Rectangle scanlines() {
        Rectangle r = new Rectangle(WIDTH, HEIGHT);
        r.setFill(new LinearGradient(0, 0, 0, 3, false, CycleMethod.REPEAT,
                new Stop(0, Color.TRANSPARENT), new Stop(0.5, Color.TRANSPARENT),
                new Stop(0.5, Color.rgb(0, 0, 0, 0.16)), new Stop(1, Color.rgb(0, 0, 0, 0.16))));
        r.setMouseTransparent(true);
        return r;
    }

    /** 画面の四隅を暗くするビネット */
    public static Rectangle vignette() {
        Rectangle r = new Rectangle(WIDTH, HEIGHT);
        r.setFill(new RadialGradient(0, 0, 0.5, 0.5, 0.75, true, CycleMethod.NO_CYCLE,
                new Stop(0.5, Color.TRANSPARENT), new Stop(1, Color.rgb(0, 0, 0, 0.85))));
        r.setMouseTransparent(true);
        return r;
    }
}
