package com.neontyper.ui;

import javafx.animation.FadeTransition;
import javafx.animation.Interpolator;
import javafx.animation.KeyFrame;
import javafx.animation.KeyValue;
import javafx.animation.Timeline;
import javafx.geometry.Point2D;
import javafx.geometry.VPos;
import javafx.scene.Node;
import javafx.scene.canvas.Canvas;
import javafx.scene.canvas.GraphicsContext;
import javafx.scene.effect.BlendMode;
import javafx.scene.layout.Pane;
import javafx.scene.paint.Color;
import javafx.scene.paint.CycleMethod;
import javafx.scene.paint.RadialGradient;
import javafx.scene.paint.Stop;
import javafx.scene.shape.Rectangle;
import javafx.scene.text.Text;
import javafx.util.Duration;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Random;

/**
 * 「気持ちよさ」の演出をまとめたクラス。
 *
 * 文字が演出で隠れないように、2枚のレイヤーに分けている。
 *   背面レイヤー（getBackLayer）… UIより後ろ。爆発・衝撃波・紙吹雪・流れる大きな文字(sweep)
 *   前面レイヤー（getFrontLayer）… UIより手前。小さな火花・判定文字(slotText)・画面の縁のフラッシュ
 *
 * 画面側は「背景 → 背面レイヤー → UI → 前面レイヤー」の順に重ね、毎フレーム update(dt) を呼ぶ。
 */
public class EffectManager {

    private static final double W = NeonStyle.WIDTH;
    private static final double H = NeonStyle.HEIGHT;
    private static final int MAX_PARTICLES = 1800;
    /** 描画が重いPC（GPUなし等）での上限 */
    private static final int LOW_PARTICLES = 260;
    private static final Random RND = new Random();

    // 背面
    private final Pane backLayer = NeonStyle.fixedPane();
    private final Canvas backCanvas = new Canvas(W, H);
    private final Pane backText = NeonStyle.fixedPane();
    // 前面
    private final Pane frontLayer = NeonStyle.fixedPane();
    private final Canvas frontCanvas = new Canvas(W, H);
    private final Pane frontText = NeonStyle.fixedPane();
    private final Rectangle edgeFlash = new Rectangle(W, H);
    private final Rectangle fullFlash = new Rectangle(W, H);

    private final List<Particle> backParticles = new ArrayList<>();
    private final List<Particle> frontParticles = new ArrayList<>();
    private final List<Ring> rings = new ArrayList<>();
    private FadeTransition edgeFade;
    private FadeTransition fullFade;
    // 点滅の安全対策：フラッシュは 1/3 秒に1回まで（1秒に3回を超えない）
    private static final long FLASH_GAP_NANOS = (long) (1e9 / NeonStyle.MAX_FLASH_HZ);
    private long lastEdgeFlash;
    private long lastFullFlash;
    private Text slotCurrent;
    private Timeline slotAnim;
    private Node shakeTarget;
    private double shakePower;
    // 自動軽量化：実際のフレーム時間を測り、重ければパーティクルを減らす
    private long lastFrameNanos = -1;
    private double frameAvg = 1 / 60.0;
    private int particleCap = MAX_PARTICLES;

    /** 粒子1つ分 */
    private static final class Particle {
        double x, y, vx, vy, life, maxLife, size, gravity;
        Color color;
        boolean spark; // true: 線状の火花 / false: 丸い光
    }

    /** 広がる衝撃波リング */
    private static final class Ring {
        double x, y, maxRadius, life, maxLife, width;
        Color color;
    }

    public EffectManager() {
        edgeFlash.setOpacity(0);
        fullFlash.setOpacity(0);
        fullFlash.setFill(Color.WHITE);
        backLayer.getChildren().addAll(backCanvas, backText);
        frontLayer.getChildren().addAll(frontCanvas, frontText, edgeFlash, fullFlash);
        for (Pane p : new Pane[]{backLayer, frontLayer}) {
            p.setMouseTransparent(true);
            p.setPickOnBounds(false);
        }
    }

    /** UIより後ろに置くレイヤー */
    public Pane getBackLayer() { return backLayer; }

    /** UIより手前に置くレイヤー */
    public Pane getFrontLayer() { return frontLayer; }

    /** 揺らす対象（通常はメインUI） */
    public void setShakeTarget(Node node) { this.shakeTarget = node; }

    /** シーン座標の点を、エフェクトの座標に変換する */
    public Point2D toLocal(double sceneX, double sceneY) {
        return frontLayer.sceneToLocal(sceneX, sceneY);
    }

    // ---------------------------------------------------------------
    // パーティクル
    // ---------------------------------------------------------------

    /** 打鍵ごとの小さな火花（前面）。文字列を隠さないよう上下に散る */
    public void sparkle(double x, double y, Color color, int count) {
        for (int i = 0; i < count; i++) {
            double dir = RND.nextBoolean() ? -1 : 1;
            double a = dir * (Math.PI / 2) + (RND.nextDouble() - 0.5) * 1.6;
            double sp = 160 + RND.nextDouble() * 320;
            Particle p = make(x, y, Math.cos(a) * sp, Math.sin(a) * sp,
                    0.22 + RND.nextDouble() * 0.28, 1.2 + RND.nextDouble() * 2,
                    RND.nextDouble() < 0.25 ? Color.WHITE : color, true);
            p.gravity = 300;
            addTo(frontParticles, p);
        }
    }

    /** 大きな爆発（背面） */
    public void burst(double x, double y, Color color, int count, double power) {
        for (int i = 0; i < count; i++) {
            double a = RND.nextDouble() * Math.PI * 2;
            double sp = power * (0.25 + RND.nextDouble() * 0.85);
            Particle p = make(x, y, Math.cos(a) * sp, Math.sin(a) * sp,
                    0.5 + RND.nextDouble() * 0.8, 2 + RND.nextDouble() * 4,
                    RND.nextDouble() < 0.2 ? Color.WHITE : color, RND.nextDouble() < 0.6);
            p.gravity = 260;
            addTo(backParticles, p);
        }
    }

    /** 虹色の紙吹雪（背面） */
    public void confetti(double x, double y, int count, double power) {
        for (int i = 0; i < count; i++) {
            double a = -Math.PI / 2 + (RND.nextDouble() - 0.5) * 1.6;
            double sp = power * (0.5 + RND.nextDouble() * 0.7);
            Particle p = make(x, y, Math.cos(a) * sp, Math.sin(a) * sp,
                    1.2 + RND.nextDouble() * 1.2, 2.5 + RND.nextDouble() * 3.5,
                    Color.hsb(RND.nextDouble() * 360, 0.8, 1.0), false);
            p.gravity = 420;
            addTo(backParticles, p);
        }
    }

    /** 今の描画負荷でのパーティクル上限（重いPCでは自動的に下がる） */
    public int getParticleCap() { return particleCap; }

    private static Particle make(double x, double y, double vx, double vy, double life, double size, Color c, boolean spark) {
        Particle p = new Particle();
        p.x = x; p.y = y; p.vx = vx; p.vy = vy;
        p.life = p.maxLife = life;
        p.size = size; p.color = c; p.spark = spark;
        return p;
    }

    private void addTo(List<Particle> list, Particle p) {
        if (list.size() < particleCap) list.add(p);
    }

    /** 衝撃波リング（背面） */
    public void shockwave(double x, double y, Color color, double maxRadius, double seconds) {
        Ring r = new Ring();
        r.x = x; r.y = y; r.maxRadius = maxRadius;
        r.life = r.maxLife = seconds;
        r.width = 10; r.color = color;
        rings.add(r);
    }

    // ---------------------------------------------------------------
    // 揺れ・フラッシュ
    // ---------------------------------------------------------------

    /** 画面を揺らす（強さはピクセル） */
    public void shake(double power) {
        if (NeonStyle.reducedFlashes) power *= 0.35;
        shakePower = Math.max(shakePower, power);
    }

    /** 画面の縁だけを光らせる（中央の文字は隠さない） */
    public void flash(Color color, double opacity, double millis) {
        long now = System.nanoTime();
        if (now - lastEdgeFlash < FLASH_GAP_NANOS) return;
        lastEdgeFlash = now;
        if (NeonStyle.reducedFlashes) opacity *= 0.3;
        if (edgeFade != null) edgeFade.stop();
        edgeFlash.setFill(new RadialGradient(0, 0, 0.5, 0.5, 0.72, true, CycleMethod.NO_CYCLE,
                new Stop(0.35, Color.TRANSPARENT), new Stop(1, color)));
        edgeFade = fade(edgeFlash, opacity, millis);
    }

    /** 画面全体を白く光らせる（GO! や TIME UP など、文字を読む必要がない瞬間だけ使う） */
    public void flashFull(double opacity, double millis) {
        long now = System.nanoTime();
        if (now - lastFullFlash < FLASH_GAP_NANOS) return;
        lastFullFlash = now;
        if (NeonStyle.reducedFlashes) opacity *= 0.15;
        if (fullFade != null) fullFade.stop();
        fullFade = fade(fullFlash, opacity, millis);
    }

    private static FadeTransition fade(Node n, double from, double millis) {
        n.setOpacity(from);
        FadeTransition ft = new FadeTransition(Duration.millis(millis), n);
        ft.setFromValue(from);
        ft.setToValue(0);
        ft.play();
        return ft;
    }

    // ---------------------------------------------------------------
    // 文字演出
    // ---------------------------------------------------------------

    /**
     * 判定文字（PERFECT! など）を、決められた「枠」の中に出す（前面）。
     * 枠は単語やHUDと重ならない位置にあり、前の判定文字は新しいものに置き換わる。
     */
    public void slotText(String text, double x, double y, Color color, double size) {
        if (slotAnim != null) slotAnim.stop();
        if (slotCurrent != null) frontText.getChildren().remove(slotCurrent);

        Text t = NeonStyle.neonText(text, NeonStyle.displayItalic(size), color, 22);
        placeCentered(frontText, t, x, y);
        slotCurrent = t;
        slotAnim = new Timeline(
                new KeyFrame(Duration.ZERO,
                        new KeyValue(t.scaleXProperty(), 0.4), new KeyValue(t.scaleYProperty(), 0.4),
                        new KeyValue(t.translateYProperty(), 10), new KeyValue(t.opacityProperty(), 0)),
                new KeyFrame(Duration.millis(90),
                        new KeyValue(t.scaleXProperty(), 1.18, Interpolator.EASE_OUT),
                        new KeyValue(t.scaleYProperty(), 1.18, Interpolator.EASE_OUT),
                        new KeyValue(t.translateYProperty(), 0), new KeyValue(t.opacityProperty(), 1)),
                new KeyFrame(Duration.millis(180),
                        new KeyValue(t.scaleXProperty(), 1.0), new KeyValue(t.scaleYProperty(), 1.0)),
                new KeyFrame(Duration.millis(560),
                        new KeyValue(t.opacityProperty(), 1), new KeyValue(t.translateYProperty(), 0)),
                new KeyFrame(Duration.millis(820),
                        new KeyValue(t.opacityProperty(), 0),
                        new KeyValue(t.translateYProperty(), -8, Interpolator.EASE_IN)));
        slotAnim.setOnFinished(e -> frontText.getChildren().remove(t));
        slotAnim.play();
    }

    /**
     * 巨大な文字が画面を横切る（背面）。「25 COMBO」など。
     * UIの後ろを流れるので、単語やコンボ数を隠さない。
     */
    public void sweep(String text, Color color, double size, double y) {
        Text t = new Text(text);
        t.setFont(NeonStyle.displayItalic(size));
        t.setFill(NeonStyle.withAlpha(color, 0.16));
        t.setStroke(NeonStyle.withAlpha(color, 0.85));
        t.setStrokeWidth(2);
        t.setEffect(NeonStyle.glow(color, 24));
        t.setTextOrigin(VPos.CENTER);
        t.setLayoutY(y);
        double w = t.getLayoutBounds().getWidth();
        backText.getChildren().add(t);

        double start = W + 40;
        double mid1 = W / 2 - w / 2 + 60;
        double mid2 = W / 2 - w / 2 - 60;
        double end = -w - 40;
        Timeline tl = new Timeline(
                new KeyFrame(Duration.ZERO, new KeyValue(t.layoutXProperty(), start)),
                new KeyFrame(Duration.millis(260), new KeyValue(t.layoutXProperty(), mid1, Interpolator.EASE_OUT)),
                new KeyFrame(Duration.millis(1100), new KeyValue(t.layoutXProperty(), mid2)),
                new KeyFrame(Duration.millis(1400), new KeyValue(t.layoutXProperty(), end, Interpolator.EASE_IN)));
        tl.setOnFinished(e -> backText.getChildren().remove(t));
        tl.play();
    }

    /** 画面中央に大きな文字をドンと出す（前面）。カウントダウンなど、他に読む文字がないときに使う */
    public void banner(String text, Color color, double size, double holdMillis) {
        Text t = NeonStyle.neonText(text, NeonStyle.displayItalic(size), color, 40);
        placeCentered(frontText, t, W / 2, H / 2);
        Timeline tl = new Timeline(
                new KeyFrame(Duration.ZERO,
                        new KeyValue(t.scaleXProperty(), 2.6), new KeyValue(t.scaleYProperty(), 2.6),
                        new KeyValue(t.opacityProperty(), 0)),
                new KeyFrame(Duration.millis(140),
                        new KeyValue(t.scaleXProperty(), 1.0, Interpolator.EASE_IN),
                        new KeyValue(t.scaleYProperty(), 1.0, Interpolator.EASE_IN),
                        new KeyValue(t.opacityProperty(), 1)),
                new KeyFrame(Duration.millis(140 + holdMillis),
                        new KeyValue(t.scaleXProperty(), 1.06), new KeyValue(t.scaleYProperty(), 1.06),
                        new KeyValue(t.opacityProperty(), 1)),
                new KeyFrame(Duration.millis(140 + holdMillis + 240),
                        new KeyValue(t.scaleXProperty(), 1.4), new KeyValue(t.scaleYProperty(), 1.4),
                        new KeyValue(t.opacityProperty(), 0)));
        tl.setOnFinished(e -> frontText.getChildren().remove(t));
        tl.play();
    }

    /**
     * カットイン：画面を斜めに横切る帯に、大きな文字を乗せてスパッと出す（前面）。
     * ボーナスの瞬間だけ使う（入力を止めている間なので、文字を隠しても問題ない）。
     * @param fill 帯の色（虹なら rainbowGradient を渡す）
     */
    public void cutIn(String main, String sub, javafx.scene.paint.Paint fill, Color glow) {
        double bandH = 150;
        double skew = 70;
        javafx.scene.shape.Polygon band = new javafx.scene.shape.Polygon(
                -skew, H / 2 - bandH / 2, W + skew * 2, H / 2 - bandH / 2,
                W + skew, H / 2 + bandH / 2, -skew * 2, H / 2 + bandH / 2);
        band.setFill(fill);
        band.setEffect(NeonStyle.glow(glow, 30));
        javafx.scene.shape.Rectangle edgeTop = new javafx.scene.shape.Rectangle(-200, H / 2 - bandH / 2 - 10, W + 400, 3);
        javafx.scene.shape.Rectangle edgeBottom = new javafx.scene.shape.Rectangle(-200, H / 2 + bandH / 2 + 7, W + 400, 3);
        edgeTop.setFill(Color.WHITE);
        edgeBottom.setFill(Color.WHITE);

        Text big = new Text(main);
        // 英字は見出し用の斜体フォント、日本語が入るときは日本語フォント
        big.setFont(main.chars().allMatch(ch -> ch < 128) ? NeonStyle.displayItalic(108) : NeonStyle.jp(92));
        big.setFill(NeonStyle.BG);
        big.setTextOrigin(VPos.CENTER);
        big.setLayoutX(W / 2 - big.getLayoutBounds().getWidth() / 2);
        big.setLayoutY(H / 2 - 12);
        Text small = new Text(sub);
        small.setFont(NeonStyle.displayItalic(26));
        small.setFill(NeonStyle.BG);
        small.setTextOrigin(VPos.CENTER);
        small.setLayoutX(W / 2 - small.getLayoutBounds().getWidth() / 2);
        small.setLayoutY(H / 2 + 50);

        javafx.scene.Group g = new javafx.scene.Group(edgeTop, edgeBottom, band, big, small);
        frontText.getChildren().add(g);
        Timeline tl = new Timeline(
                new KeyFrame(Duration.ZERO, new KeyValue(g.translateXProperty(), -W * 1.1),
                        new KeyValue(big.scaleXProperty(), 1.6), new KeyValue(big.scaleYProperty(), 1.6)),
                new KeyFrame(Duration.millis(130), new KeyValue(g.translateXProperty(), 0, Interpolator.EASE_OUT)),
                new KeyFrame(Duration.millis(220),
                        new KeyValue(big.scaleXProperty(), 1.0, Interpolator.EASE_OUT),
                        new KeyValue(big.scaleYProperty(), 1.0, Interpolator.EASE_OUT)),
                new KeyFrame(Duration.millis(820), new KeyValue(g.translateXProperty(), 30)),
                new KeyFrame(Duration.millis(980), new KeyValue(g.translateXProperty(), W * 1.2, Interpolator.EASE_IN)));
        tl.setOnFinished(e -> frontText.getChildren().remove(g));
        tl.play();
    }

    /**
     * 役物（ギミック）落下：巨大な文字が上から落ちてきて、バウンドして止まる（前面）。
     * @param onLand 着地した瞬間に呼ぶ（音・揺れを合わせる用）
     */
    public void gimmickDrop(String text, Color color, double size, Runnable onLand) {
        Text t = NeonStyle.neonText(text, NeonStyle.displayItalic(size), color, 44);
        t.setStroke(Color.WHITE);
        t.setStrokeWidth(2);
        placeCentered(frontText, t, W / 2, H / 2);
        double top = -H / 2 - size;
        Timeline tl = new Timeline(
                new KeyFrame(Duration.ZERO, new KeyValue(t.translateYProperty(), top), new KeyValue(t.opacityProperty(), 1)),
                new KeyFrame(Duration.millis(230), e -> { if (onLand != null) onLand.run(); },
                        new KeyValue(t.translateYProperty(), 0, Interpolator.EASE_IN)),
                new KeyFrame(Duration.millis(340), new KeyValue(t.translateYProperty(), -46, Interpolator.EASE_OUT)),
                new KeyFrame(Duration.millis(440), new KeyValue(t.translateYProperty(), 0, Interpolator.EASE_IN),
                        new KeyValue(t.scaleXProperty(), 1), new KeyValue(t.scaleYProperty(), 1)),
                new KeyFrame(Duration.millis(500), new KeyValue(t.translateYProperty(), -10, Interpolator.EASE_OUT)),
                new KeyFrame(Duration.millis(560), new KeyValue(t.translateYProperty(), 0, Interpolator.EASE_IN)),
                new KeyFrame(Duration.millis(1150), new KeyValue(t.opacityProperty(), 1),
                        new KeyValue(t.scaleXProperty(), 1.04), new KeyValue(t.scaleYProperty(), 1.04)),
                new KeyFrame(Duration.millis(1400), new KeyValue(t.opacityProperty(), 0),
                        new KeyValue(t.scaleXProperty(), 1.5), new KeyValue(t.scaleYProperty(), 1.5)));
        tl.setOnFinished(e -> frontText.getChildren().remove(t));
        tl.play();
    }

    private static void placeCentered(Pane layer, Text t, double x, double y) {
        t.setTextOrigin(VPos.CENTER);
        t.setLayoutX(x - t.getLayoutBounds().getWidth() / 2);
        t.setLayoutY(y);
        layer.getChildren().add(t);
    }

    // ---------------------------------------------------------------
    // 毎フレームの更新
    // ---------------------------------------------------------------

    public void update(double dt) {
        long now = System.nanoTime();
        if (lastFrameNanos > 0) {
            double real = Math.min(1.0, (now - lastFrameNanos) / 1e9);
            frameAvg += (real - frameAvg) * 0.1;
            if (frameAvg > 0.045 && particleCap == MAX_PARTICLES) {
                // 20fps を切るほど重い：演出を軽くする（以降も軽いまま）
                particleCap = LOW_PARTICLES;
                trim(backParticles);
                trim(frontParticles);
            }
        }
        lastFrameNanos = now;
        updateShake(dt);

        GraphicsContext back = begin(backCanvas);
        drawRings(back, dt);
        drawParticles(back, backParticles, dt);
        back.setGlobalBlendMode(BlendMode.SRC_OVER);

        GraphicsContext front = begin(frontCanvas);
        drawParticles(front, frontParticles, dt);
        front.setGlobalBlendMode(BlendMode.SRC_OVER);
    }

    private void trim(List<Particle> list) {
        while (list.size() > particleCap) list.remove(list.size() - 1);
    }

    private static GraphicsContext begin(Canvas c) {
        GraphicsContext g = c.getGraphicsContext2D();
        g.clearRect(0, 0, W, H);
        g.setGlobalBlendMode(BlendMode.ADD); // 重なるほど明るくなる＝発光感
        return g;
    }

    private void drawRings(GraphicsContext g, double dt) {
        for (Iterator<Ring> it = rings.iterator(); it.hasNext(); ) {
            Ring r = it.next();
            r.life -= dt;
            if (r.life <= 0) { it.remove(); continue; }
            double k = 1 - r.life / r.maxLife;          // 0→1
            double radius = r.maxRadius * (1 - Math.pow(1 - k, 3));
            double alpha = 1 - k;
            g.setStroke(NeonStyle.withAlpha(r.color, alpha * 0.35));
            g.setLineWidth(r.width * alpha * 3 + 2);
            g.strokeOval(r.x - radius, r.y - radius, radius * 2, radius * 2);
            g.setStroke(NeonStyle.withAlpha(r.color.interpolate(Color.WHITE, 0.5), alpha));
            g.setLineWidth(r.width * alpha + 1);
            g.strokeOval(r.x - radius, r.y - radius, radius * 2, radius * 2);
        }
    }

    private static void drawParticles(GraphicsContext g, List<Particle> list, double dt) {
        double drag = Math.pow(0.08, dt);
        for (Iterator<Particle> it = list.iterator(); it.hasNext(); ) {
            Particle p = it.next();
            p.life -= dt;
            if (p.life <= 0) { it.remove(); continue; }
            p.vx *= drag;
            p.vy = p.vy * drag + p.gravity * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            double a = p.life / p.maxLife;

            if (p.spark) {
                g.setStroke(NeonStyle.withAlpha(p.color, a));
                g.setLineWidth(p.size * (0.4 + a * 0.6));
                g.strokeLine(p.x, p.y, p.x - p.vx * 0.035, p.y - p.vy * 0.035);
            } else {
                double r = p.size * 3;
                g.setFill(NeonStyle.withAlpha(p.color, a * 0.25));
                g.fillOval(p.x - r, p.y - r, r * 2, r * 2);
                g.setFill(NeonStyle.withAlpha(p.color.interpolate(Color.WHITE, 0.5), a));
                g.fillOval(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
            }
        }
    }

    private void updateShake(double dt) {
        if (shakeTarget == null) return;
        if (shakePower > 0.3) {
            shakeTarget.setTranslateX((RND.nextDouble() * 2 - 1) * shakePower);
            shakeTarget.setTranslateY((RND.nextDouble() * 2 - 1) * shakePower);
            shakePower *= Math.pow(0.0008, dt);
        } else if (shakePower != 0) {
            shakePower = 0;
            shakeTarget.setTranslateX(0);
            shakeTarget.setTranslateY(0);
        }
    }
}
