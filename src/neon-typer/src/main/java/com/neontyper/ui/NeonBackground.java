package com.neontyper.ui;

import javafx.scene.canvas.Canvas;
import javafx.scene.canvas.GraphicsContext;
import javafx.scene.paint.Color;
import javafx.scene.paint.CycleMethod;
import javafx.scene.paint.LinearGradient;
import javafx.scene.paint.RadialGradient;
import javafx.scene.paint.Stop;

import java.util.Random;

/**
 * 奥へ流れるネオングリッド（シンセウェーブ風）の背景。
 * テーマ色・流れる速さ・脈打ち（pulse）・赤点滅（alarm）を外から操作できる。
 * 毎フレーム update(dt) を呼んで描画する。
 */
public class NeonBackground {

    private static final double W = NeonStyle.WIDTH;
    private static final double H = NeonStyle.HEIGHT;
    private static final double HORIZON = H * 0.58;

    private final Canvas canvas = new Canvas(W, H);
    private final double[][] stars = new double[90][3]; // x, y, 瞬きの位相

    private Color theme = NeonStyle.CYAN;
    private Color target = NeonStyle.CYAN;
    private boolean rainbow;
    private double speed = 0.5;
    private double targetSpeed = 0.5;
    private double phase;
    private double time;
    private double pulse;
    private double autoPulseInterval;
    private double autoPulseTimer;
    private boolean alarm;
    private boolean sun;
    private double sunX = W / 2;
    private double gridAlpha = 1.0;

    public NeonBackground() {
        Random r = new Random();
        for (double[] s : stars) {
            s[0] = r.nextDouble() * W;
            s[1] = r.nextDouble() * HORIZON * 0.9;
            s[2] = r.nextDouble() * Math.PI * 2;
        }
        canvas.setMouseTransparent(true);
    }

    public Canvas getCanvas() { return canvas; }

    /** テーマ色を変える（なめらかに移行） */
    public void setTheme(Color c) { target = c; rainbow = false; }

    /** 虹色モード（100コンボ用） */
    public void setRainbow(boolean on) { rainbow = on; }

    /** グリッドが流れる速さ */
    public void setSpeed(double s) { targetSpeed = s; }

    /** 背景をドクンと光らせる */
    public void kick(double amount) {
        if (NeonStyle.reducedFlashes) amount *= 0.3;
        pulse = Math.min(1.3, pulse + amount);
    }

    /** 打鍵1回ぶんの小さな脈打ち。速く打っても明るさが大きく上下しないよう上限を設けている（点滅の安全対策） */
    public void tap(double amount) {
        double cap = NeonStyle.reducedFlashes ? 0.08 : 0.3;
        if (pulse < cap) pulse = Math.min(cap, pulse + amount);
    }

    /** 一定間隔で自動的に脈打つ（0で停止）。1秒に3回より速くはしない */
    public void setAutoPulse(double intervalSec) {
        if (NeonStyle.reducedFlashes) intervalSec = 0;
        autoPulseInterval = intervalSec <= 0 ? 0 : Math.max(1 / NeonStyle.MAX_FLASH_HZ, intervalSec);
    }

    /** 残り時間わずかの赤点滅 */
    public void setAlarm(boolean on) { alarm = on; }

    /** 地平線に沈む縞模様の太陽を出す（x は太陽の中心） */
    public void setSun(boolean on, double x) { sun = on; sunX = x; }

    /** グリッドの濃さ（0〜1）。文字が多い画面では薄くする */
    public void setGridAlpha(double a) { gridAlpha = a; }

    public double getPulse() { return pulse; }

    public Color getTheme() { return theme; }

    public void update(double dt) {
        time += dt;
        speed += (targetSpeed - speed) * Math.min(1, dt * 3);
        phase = (phase + speed * dt) % 1.0;
        Color goal = rainbow ? NeonStyle.rainbow(time) : target;
        theme = theme.interpolate(goal, Math.min(1, dt * 5));

        if (autoPulseInterval > 0) {
            autoPulseTimer += dt;
            if (autoPulseTimer >= autoPulseInterval) {
                autoPulseTimer -= autoPulseInterval;
                kick(0.45);
            }
        }
        pulse *= Math.pow(0.03, dt);
        draw();
    }

    private void draw() {
        GraphicsContext g = canvas.getGraphicsContext2D();

        // 空
        g.setFill(new LinearGradient(0, 0, 0, HORIZON, false, CycleMethod.NO_CYCLE,
                new Stop(0, NeonStyle.BG),
                new Stop(1, theme.deriveColor(0, 1, 0.22 + pulse * 0.2, 1))));
        g.fillRect(0, 0, W, HORIZON);

        // 星
        for (double[] s : stars) {
            double a = 0.25 + 0.35 * Math.sin(time * 2 + s[2]);
            g.setFill(Color.rgb(255, 255, 255, Math.max(0, a)));
            g.fillRect(s[0], s[1], 2, 2);
        }

        if (sun) drawSun(g);

        // 地面
        g.setFill(new LinearGradient(0, HORIZON, 0, H, false, CycleMethod.NO_CYCLE,
                new Stop(0, theme.deriveColor(0, 1, 0.18, 1)), new Stop(1, NeonStyle.BG)));
        g.fillRect(0, HORIZON, W, H - HORIZON);

        // 縦線（地平線の一点に集まる）
        g.setLineWidth(1.2);
        g.setStroke(NeonStyle.withAlpha(theme, 0.3 * gridAlpha));
        for (int i = -24; i <= 24; i++) {
            g.strokeLine(W / 2 + i * 16, HORIZON, W / 2 + i * 140, H);
        }

        // 横線（手前に流れてくる）
        int rows = 18;
        for (int k = 0; k < rows; k++) {
            double t = (k + phase) / rows;
            double y = HORIZON + (H - HORIZON) * t * t;
            g.setStroke(NeonStyle.withAlpha(theme, (0.06 + 0.55 * t) * gridAlpha));
            g.setLineWidth(1 + 2.2 * t);
            g.strokeLine(0, y, W, y);
        }

        // 地平線の光
        g.setFill(new RadialGradient(0, 0, W / 2, HORIZON, 460 + pulse * 200, false, CycleMethod.NO_CYCLE,
                new Stop(0, NeonStyle.withAlpha(theme, 0.32 + pulse * 0.35)), new Stop(1, Color.TRANSPARENT)));
        g.fillRect(0, 0, W, H);
        g.setStroke(NeonStyle.withAlpha(theme.interpolate(Color.WHITE, 0.4), 0.9));
        g.setLineWidth(2.5);
        g.strokeLine(0, HORIZON, W, HORIZON);

        // 脈打ち（画面全体がふわっと光る）
        if (pulse > 0.01) {
            g.setFill(NeonStyle.withAlpha(theme, pulse * 0.12));
            g.fillRect(0, 0, W, H);
        }

        // 残り時間わずか：赤く点滅
        if (alarm) {
            // 1秒に1回のゆっくりした点滅（点滅を減らす設定ではずっと薄い赤）
            double a = NeonStyle.reducedFlashes ? 0.35 : 0.5 + 0.5 * Math.cos(time * Math.PI * 2);
            g.setFill(Color.rgb(255, 20, 60, 0.3 * a * a));
            g.fillRect(0, 0, W, H);
        }
    }

    /** 縞模様の太陽（シンセウェーブの定番モチーフ） */
    private void drawSun(GraphicsContext g) {
        double r = 170 + pulse * 10;
        double cx = sunX;
        double cy = HORIZON - 40;

        g.setFill(new RadialGradient(0, 0, cx, cy, r * 2.2, false, CycleMethod.NO_CYCLE,
                new Stop(0, NeonStyle.withAlpha(NeonStyle.MAGENTA, 0.32 + pulse * 0.2)), new Stop(1, Color.TRANSPARENT)));
        g.fillRect(0, 0, W, HORIZON);

        g.setFill(new LinearGradient(0, cy - r, 0, cy + r, false, CycleMethod.NO_CYCLE,
                new Stop(0, NeonStyle.GOLD), new Stop(0.5, Color.web("#ff4f8b")), new Stop(1, Color.web("#8a2bff"))));
        g.fillOval(cx - r, cy - r, r * 2, r * 2);

        // 下半分を横縞で切り抜く（ゆっくり下へ流れる）
        Color skyLow = theme.deriveColor(0, 1, 0.22 + pulse * 0.2, 1);
        int bands = 7;
        double drift = (time * 0.2) % 1.0;
        for (int i = 0; i < bands; i++) {
            double t = (i + drift) / bands;
            double y = cy + r * 0.08 + t * r;
            double h = 2 + t * 13;
            g.setFill(NeonStyle.BG.interpolate(skyLow, Math.min(1, y / HORIZON)));
            g.fillRect(cx - r - 2, y, r * 2 + 4, h);
        }
    }
}
