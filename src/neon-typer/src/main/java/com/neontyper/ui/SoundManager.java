package com.neontyper.ui;

import com.neontyper.core.KeySound;
import javafx.scene.media.AudioClip;

import java.io.IOException;
import java.net.URL;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;

/**
 * 効果音をプログラムで合成して再生するクラス。外部の音声素材は不要。
 * 起動時に波形を計算 → 一時フォルダに WAV として書き出し → javafx.scene.media.AudioClip で再生する。
 * 音が出ない環境でもゲームは止まらない（無音で続行）。
 *
 * 音の設計ルール（パチンコ・パチスロの音作りを参考にしている）
 *   1. ボーナス音（KYUIN）はボーナスのときにしか鳴らさない。チャンスの場面で似た音を使わない。
 *   2. 一番大きい音は KYUIN と PREMIUM。鳴っている間は他の音を小さくする（ダッキング）。
 *   3. 打鍵音は1打ごとにペンタトニック（ドレミソラ）で上がっていく。どう並んでもきれいに聞こえる。
 *   4. 「無音」も演出。虹のボーナスの直前は stopAll() で全部止める。
 *   5. 自分たちの声を入れたいときは sounds/bonus.wav などを置けば鳴る（playVoice）。
 */
public class SoundManager {

    /** 効果音の種類 */
    public enum Sfx {
        WORD,      // 単語完成（ドミソの和音）
        COMBO,     // コンボ到達
        MISS,      // ミス（短く小さめ）
        TICK,      // 残り10秒のカウント
        COUNT,     // 開始前カウントダウン
        GO,        // スタート
        SLAM,      // ランク表示・タイムアップの重低音
        SELECT,    // メニュー移動
        CONFIRM,   // 決定
        COUNTUP,   // 数字カウント
        RECORD,    // NEW RECORD!
        KYUIN,     // ★ボーナス音。ボーナス単語を打ち切った瞬間だけ
        POKO,      // 保留変化「ポコッ」
        RISER,     // 煽り（だんだん上がっていく）
        FAIL,      // 煽りがハズレたとき（小さく「ヒュン」）
        GAKON,     // 役物落下「ガコン」
        FANFARE,   // FEVER 突入のファンファーレ
        PREMIUM,   // 虹のボーナス（暗転明け）
        CUTIN,     // カットインの「シャキーン」
        FEVER_END, // FEVER 終了
        LEVELUP,   // レベルアップ
        SPARKLE    // 高コンボ時に打鍵音へ重ねるキラキラ
    }

    /** BGM の種類 */
    public enum Bgm { NONE, MENU, PLAY, FEVER }

    private static final int RATE = 44100;
    private static final int NOTES = 14;
    /** C のメジャーペンタトニック（半音の数）。2オクターブ＋α */
    private static final int[] PENTATONIC = {0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31};
    /** 大きい音が鳴っている間、他の音にかける音量 */
    private static final double DUCK_VOLUME = 0.3;

    private final Map<Sfx, AudioClip> clips = new EnumMap<>(Sfx.class);
    private final Map<KeySound, AudioClip[]> keyPacks = new EnumMap<>(KeySound.class);
    private final Map<String, AudioClip> voices = new HashMap<>();
    private final List<Path> files = new ArrayList<>();
    private final Map<Bgm, AudioClip> bgms = new EnumMap<>(Bgm.class);
    private Bgm currentBgm = Bgm.NONE;
    private double bgmGain = 0.6;
    private double sfxGain = 0.8;
    private Path dir;
    private boolean available = true;
    private long duckUntil;

    public SoundManager() {
        try {
            dir = Files.createTempDirectory("neontyper-sfx");
            files.add(dir);
            for (Sfx s : Sfx.values()) {
                clips.put(s, load(s.name().toLowerCase(), synth(s)));
            }
            bgms.put(Bgm.FEVER, load("bgm_fever", synthFeverLoop()));
            bgms.put(Bgm.MENU, load("bgm_menu", synthMenuLoop()));
            bgms.put(Bgm.PLAY, load("bgm_play", synthPlayLoop()));
            for (AudioClip c : bgms.values()) c.setCycleCount(AudioClip.INDEFINITE);
            keyPack(KeySound.NEON);
        } catch (Throwable t) {
            available = false;
            System.err.println("[SoundManager] 効果音を初期化できませんでした（無音で続行）: " + t);
        }
    }

    // ---------------------------------------------------------------
    // 再生
    // ---------------------------------------------------------------

    /** 効果音を鳴らす */
    public void play(Sfx sfx) {
        play(sfx, 0.8);
    }

    public void play(Sfx sfx, double volume) {
        if (!available) return;
        AudioClip c = clips.get(sfx);
        if (c == null) return;
        if (sfxGain <= 0) return;
        boolean loud = sfx == Sfx.KYUIN || sfx == Sfx.PREMIUM;
        if (loud) {
            c.play(sfxGain);
            duck(sfx == Sfx.PREMIUM ? 1.6 : 0.8);
        } else {
            c.play(ducked(volume) * sfxGain);
        }
    }

    /** 鳴っている効果音を止める（煽りの途中で結果が出たときなど） */
    public void stop(Sfx sfx) {
        if (!available) return;
        AudioClip c = clips.get(sfx);
        if (c != null) c.stop();
    }

    /** 全部の音を止める（暗転・フリーズ演出用） */
    public void stopAll() {
        if (!available) return;
        for (AudioClip c : clips.values()) c.stop();
        for (AudioClip[] pack : keyPacks.values()) for (AudioClip c : pack) c.stop();
        for (AudioClip c : bgms.values()) c.stop();
        currentBgm = Bgm.NONE;
    }

    /**
     * 音量を設定する（0〜10）。BGM は鳴らし直して反映する。
     */
    public void setVolumes(int bgm, int sfx) {
        bgmGain = Math.max(0, Math.min(10, bgm)) / 10.0;
        sfxGain = Math.max(0, Math.min(10, sfx)) / 10.0;
        Bgm b = currentBgm;
        currentBgm = Bgm.NONE;
        if (available) for (AudioClip c : bgms.values()) c.stop();
        playBgm(b);
    }

    /** BGM を切り替える（同じものなら何もしない） */
    public void playBgm(Bgm b) {
        if (!available || b == currentBgm) return;
        AudioClip old = bgms.get(currentBgm);
        if (old != null) old.stop();
        currentBgm = b;
        AudioClip c = bgms.get(b);
        if (c != null && bgmGain > 0) c.play(bgmBase(b) * bgmGain);
    }

    public Bgm getBgm() { return currentBgm; }

    private static double bgmBase(Bgm b) {
        return switch (b) {
            case MENU -> 0.5;
            case PLAY -> 0.45;
            case FEVER -> 0.6;
            default -> 0;
        };
    }

    /**
     * 打鍵音。1打ごとに音階を上がっていく（長い単語では上り下りを繰り返す）。
     * @param step       単語の中で何打目か（0から）
     * @param comboLevel コンボ段階。3以上でキラキラを重ねる
     */
    public void playKey(KeySound pack, int step, int comboLevel) {
        if (!available) return;
        if (sfxGain <= 0) return;
        AudioClip[] notes = keyPack(pack);
        notes[noteIndex(step)].play(ducked(0.6) * sfxGain);
        if (comboLevel >= 3) clips.get(Sfx.SPARKLE).play(ducked(0.25 + 0.05 * comboLevel) * sfxGain);
    }

    /** 0,1,…,13,12,…,1,0,1,… と上り下りする */
    static int noteIndex(int step) {
        int period = (NOTES - 1) * 2;
        int k = Math.floorMod(step, period);
        return k < NOTES ? k : period - k;
    }

    /** FEVER 中の BGM に切り替える */
    public void startFeverLoop() {
        playBgm(Bgm.FEVER);
    }

    /** FEVER が終わったら通常のプレイ BGM に戻す */
    public void stopFeverLoop() {
        if (currentBgm == Bgm.FEVER) playBgm(Bgm.PLAY);
    }

    /**
     * 自分たちで録った声を鳴らす。作業フォルダの sounds/名前.wav → 同梱の /sounds/名前.wav の順に探す。
     * @return 鳴らせたら true（ファイルがなければ false）
     */
    public boolean playVoice(String name) {
        if (!available) return false;
        AudioClip v = voices.computeIfAbsent(name, n -> {
            try {
                Path external = Path.of("sounds", n + ".wav");
                if (Files.isRegularFile(external)) return new AudioClip(external.toUri().toString());
                URL res = SoundManager.class.getResource("/sounds/" + n + ".wav");
                if (res != null) return new AudioClip(res.toExternalForm());
            } catch (RuntimeException e) {
                System.err.println("[SoundManager] 音声を読めません: " + n + " " + e);
            }
            return null;
        });
        if (v == null) return false;
        v.play(sfxGain);
        return true;
    }

    /** 一定時間、他の音を小さくする */
    public void duck(double seconds) {
        duckUntil = Math.max(duckUntil, System.nanoTime() + (long) (seconds * 1e9));
    }

    private double ducked(double volume) {
        return System.nanoTime() < duckUntil ? volume * DUCK_VOLUME : volume;
    }

    /** 一時ファイルを削除する */
    public void dispose() {
        stopAll();
        for (int i = files.size() - 1; i >= 0; i--) {
            try {
                Files.deleteIfExists(files.get(i));
            } catch (IOException ignored) {
                // 使用中なら次回OSが掃除する
            }
        }
    }

    private AudioClip[] keyPack(KeySound pack) {
        return keyPacks.computeIfAbsent(pack, p -> {
            AudioClip[] arr = new AudioClip[NOTES];
            try {
                for (int i = 0; i < NOTES; i++) {
                    arr[i] = load("key_" + p.name().toLowerCase() + i, synthKey(p, i));
                }
            } catch (IOException e) {
                throw new IllegalStateException(e);
            }
            return arr;
        });
    }

    private AudioClip load(String name, double[] samples) throws IOException {
        Path f = dir.resolve(name + ".wav");
        Files.write(f, toWav(samples));
        files.add(f);
        return new AudioClip(f.toUri().toString());
    }

    /**
     * すべての効果音を WAV ファイルに書き出す（音を作り込むときの試聴用）。
     * 打鍵音は各セットで8音ぶんを1つのファイルに並べる。
     */
    public static void exportAll(Path outDir) throws IOException {
        Files.createDirectories(outDir);
        for (Sfx s : Sfx.values()) {
            Files.write(outDir.resolve(s.name().toLowerCase() + ".wav"), toWav(synth(s)));
        }
        Files.write(outDir.resolve("fever_loop.wav"), toWav(synthFeverLoop()));
        Files.write(outDir.resolve("bgm_menu.wav"), toWav(synthMenuLoop()));
        Files.write(outDir.resolve("bgm_play.wav"), toWav(synthPlayLoop()));
        for (KeySound k : KeySound.values()) {
            double[] run = buffer(0.11 * 10 + 0.4);
            for (int i = 0; i < 10; i++) {
                double[] n = synthKey(k, noteIndex(i));
                mix(run, n, i * 0.11, 1);
            }
            Files.write(outDir.resolve("keys_" + k.name().toLowerCase() + ".wav"), toWav(run));
        }
    }

    // ---------------------------------------------------------------
    // 音のレシピ
    // ---------------------------------------------------------------

    /** ペンタトニックの i 番目の周波数 */
    private static double note(double base, int i) {
        return base * Math.pow(2, PENTATONIC[i] / 12.0);
    }

    private static double[] synthKey(KeySound pack, int i) {
        return switch (pack) {
            case NEON -> {
                double f = note(523.25, i) * 2;          // C6 から
                double[] b = buffer(0.11);
                tone(b, 0, 0.012, 1, 1, Wave.NOISE, 0.35, 0);            // カチッ
                tone(b, 0, 0.09, f, f * 0.985, Wave.SINE, 0.5, 0.001);   // ピッ
                tone(b, 0, 0.04, f / 2, f / 2, Wave.SQUARE, 0.07, 0.001);
                yield b;
            }
            case CHIME -> {
                double f = note(523.25, i);
                double[] b = buffer(0.45);
                bell(b, 0, 0.45, f * 2, 0.24);
                tone(b, 0, 0.006, 1, 1, Wave.NOISE, 0.12, 0);
                yield b;
            }
            case BIT8 -> {
                double f = note(523.25, i);
                double[] b = buffer(0.1);
                tone(b, 0, 0.012, f * 2, f * 2, Wave.SQUARE, 0.26, 0);   // 頭だけ1オクターブ上（ファミコンっぽさ）
                tone(b, 0.012, 0.08, f, f, Wave.SQUARE, 0.32, 0);
                yield b;
            }
            case CRYSTAL -> {
                double f = note(523.25, i) * 2;
                double[] b = buffer(0.35);
                fm(b, 0, 0.35, f, 3.5, 2.5, 0.35);
                tone(b, 0, 0.25, f * 2, f * 2, Wave.SINE, 0.08, 0.002);
                yield b;
            }
            case PACHI -> {
                double f = note(523.25, i) * 3;          // 高く硬い金属音
                double[] b = buffer(0.09);
                tone(b, 0, 0.006, 1, 1, Wave.NOISE, 0.5, 0);             // チャッ
                double[] ratio = {1, 2.41, 3.98};
                double[] amp = {0.42, 0.22, 0.11};
                for (int k = 0; k < ratio.length; k++) {
                    tone(b, 0, 0.07 / (k + 1), f * ratio[k], f * ratio[k], Wave.SINE, amp[k], 0.0005);
                }
                yield b;
            }
        };
    }

    private static double[] synth(Sfx s) {
        return switch (s) {
            case WORD -> {
                double[] b = buffer(0.5);
                double[] notes = {1046.5, 1318.5, 1568, 2093};   // ドミソド（打鍵音の音階と同じ調）
                for (int i = 0; i < notes.length; i++) {
                    tone(b, i * 0.04, 0.22, notes[i], notes[i], Wave.SQUARE, 0.08, 0.002);
                    tone(b, i * 0.04, 0.26, notes[i], notes[i], Wave.SINE, 0.24, 0.002);
                }
                tone(b, 0.16, 0.25, 4186, 4186, Wave.SINE, 0.06, 0.002);
                yield b;
            }
            case COMBO -> {
                double[] b = buffer(1.0);
                tone(b, 0, 0.4, 250, 1600, Wave.SAW, 0.14, 0.01);       // ギュイーン
                tone(b, 0, 0.45, 1, 1, Wave.SOFT_NOISE, 0.35, 0.25);    // シュワッ
                double[] chord = {1046.5, 1318.5, 1568, 2093};
                for (double n : chord) {
                    tone(b, 0.35, 0.6, n, n, Wave.SQUARE, 0.05, 0.003);
                    tone(b, 0.35, 0.65, n, n, Wave.SINE, 0.14, 0.003);
                }
                yield b;
            }
            case MISS -> {
                // 罰の音は短く小さく。大きすぎるとリズムが崩れて「次も打ちたい」気持ちが下がる
                double[] b = buffer(0.14);
                tone(b, 0, 0.12, 190, 110, Wave.SQUARE, 0.16, 0.002);
                tone(b, 0, 0.12, 201, 116, Wave.SAW, 0.13, 0.002);
                tone(b, 0, 0.03, 1, 1, Wave.NOISE, 0.15, 0);
                yield b;
            }
            case TICK -> {
                double[] b = buffer(0.08);
                tone(b, 0, 0.06, 1000, 1000, Wave.SINE, 0.5, 0.001);
                tone(b, 0, 0.03, 2000, 2000, Wave.SQUARE, 0.06, 0.001);
                yield b;
            }
            case COUNT -> {
                double[] b = buffer(0.22);
                tone(b, 0, 0.2, 660, 660, Wave.SQUARE, 0.15, 0.003);
                tone(b, 0, 0.2, 660, 660, Wave.SINE, 0.3, 0.003);
                yield b;
            }
            case GO -> {
                double[] b = buffer(0.55);
                tone(b, 0, 0.5, 1320, 1320, Wave.SQUARE, 0.14, 0.003);
                tone(b, 0, 0.5, 660, 660, Wave.SAW, 0.16, 0.003);
                tone(b, 0, 0.3, 1, 1, Wave.SOFT_NOISE, 0.3, 0.01);
                yield b;
            }
            case SLAM -> {
                double[] b = buffer(0.9);
                tone(b, 0, 0.85, 140, 32, Wave.SINE, 1.0, 0.002);       // ドーン
                tone(b, 0, 0.3, 1, 1, Wave.SOFT_NOISE, 0.6, 0);
                tone(b, 0, 0.12, 90, 40, Wave.SQUARE, 0.25, 0.001);
                yield b;
            }
            case SELECT -> {
                double[] b = buffer(0.06);
                tone(b, 0, 0.05, 900, 1300, Wave.TRIANGLE, 0.35, 0.001);
                yield b;
            }
            case CONFIRM -> {
                double[] b = buffer(0.25);
                tone(b, 0, 0.08, 660, 660, Wave.SQUARE, 0.15, 0.002);
                tone(b, 0.07, 0.16, 990, 990, Wave.SQUARE, 0.15, 0.002);
                tone(b, 0.07, 0.16, 1980, 1980, Wave.SINE, 0.1, 0.002);
                yield b;
            }
            case COUNTUP -> {
                double[] b = buffer(0.03);
                tone(b, 0, 0.025, 1800, 1800, Wave.SINE, 0.25, 0.0005);
                yield b;
            }
            case RECORD -> {
                double[] b = buffer(1.3);
                double[] arp = {1046.5, 1318.5, 1568, 2093};
                for (int i = 0; i < arp.length; i++) {
                    tone(b, i * 0.08, 0.2, arp[i], arp[i], Wave.SQUARE, 0.1, 0.002);
                    tone(b, i * 0.08, 0.2, arp[i], arp[i], Wave.SINE, 0.22, 0.002);
                }
                for (double n : arp) {
                    tone(b, 0.32, 0.9, n, n, Wave.SQUARE, 0.05, 0.003);
                    tone(b, 0.32, 0.95, n, n, Wave.SINE, 0.13, 0.003);
                }
                yield b;
            }
            case KYUIN -> kyuin(1.55);
            case POKO -> {
                // 「ポコッ」：短く跳ねる音 ＋ 小さな「ピン」
                double[] b = buffer(0.16);
                tone(b, 0, 0.05, 480, 1150, Wave.SINE, 0.6, 0.001);
                tone(b, 0, 0.04, 480, 1150, Wave.TRIANGLE, 0.2, 0.001);
                tone(b, 0.04, 0.11, 2349, 2349, Wave.SINE, 0.22, 0.001);
                yield b;
            }
            case RISER -> {
                // 煽り：音程も音量も揺れの速さも、だんだん上がっていく
                double dur = 1.4;
                double[] b = buffer(dur);
                double phase = 0, phase2 = 0, lp = 0;
                Random rnd = new Random(5);
                for (int i = 0; i < b.length; i++) {
                    double t = i / (double) b.length;
                    double f = 180 * Math.pow(1800 / 180.0, t * t);
                    phase += f / RATE;
                    phase2 += f * 1.008 / RATE;
                    double trem = 0.6 + 0.4 * Math.sin(2 * Math.PI * (6 * t + 9 * t * t) * dur);
                    double saw = (2 * (phase % 1) - 1) * 0.5 + (2 * (phase2 % 1) - 1) * 0.5;
                    lp += ((rnd.nextDouble() * 2 - 1) - lp) * (0.05 + 0.4 * t);
                    double env = Math.pow(t, 1.6);
                    b[i] = (saw * 0.36 * trem + lp * 0.5) * env;
                }
                yield b;
            }
            case FAIL -> {
                double[] b = buffer(0.3);
                tone(b, 0, 0.28, 900, 300, Wave.SINE, 0.22, 0.004);
                tone(b, 0, 0.12, 1, 1, Wave.SOFT_NOISE, 0.1, 0.01);
                yield b;
            }
            case GAKON -> {
                // 「ガ」金属の打撃 → 「コン」重い着地 → 低いうなり
                double[] b = buffer(1.0);
                tone(b, 0, 0.02, 1, 1, Wave.NOISE, 0.7, 0);
                double[] ratio = {1, 2.32, 3.87, 5.13};
                for (int k = 0; k < ratio.length; k++) {
                    tone(b, 0, 0.3 / (1 + k * 0.6), 360 * ratio[k], 350 * ratio[k], Wave.SINE, 0.32 / (k + 1), 0.001);
                }
                tone(b, 0.11, 0.35, 170, 60, Wave.SINE, 0.9, 0.001);
                tone(b, 0.11, 0.06, 1, 1, Wave.NOISE, 0.4, 0);
                tone(b, 0.11, 0.85, 62, 38, Wave.SINE, 0.7, 0.01);
                yield b;
            }
            case FANFARE -> {
                double[] b = buffer(1.5);
                double[] run = {523.25, 659.25, 783.99, 1046.5};
                for (int i = 0; i < run.length; i++) brass(b, i * 0.085, 0.14, run[i], 0.16);
                double[] chord = {523.25, 659.25, 783.99, 1046.5, 1318.5};
                for (double n : chord) brass(b, 0.34, 1.1, n, 0.11);
                tone(b, 0.34, 0.6, 1, 1, Wave.SOFT_NOISE, 0.25, 0.005);  // シンバル
                tone(b, 0.34, 0.5, 130, 45, Wave.SINE, 0.6, 0.002);       // ドン
                echo(b, 0.16, 0.25, 2);
                yield b;
            }
            case PREMIUM -> {
                // 虹のボーナス：KYUIN を重ねた特大の和音。暗転明けに鳴らす
                double[] b = buffer(2.6);
                mix(b, kyuin(0.9), 0, 1);
                double[] chord = {261.63, 392, 523.25, 659.25, 783.99, 1046.5, 1568, 2093};
                for (double n : chord) brass(b, 0.12, 2.2, n, 0.075);
                tone(b, 0, 1.2, 1, 1, Wave.SOFT_NOISE, 0.4, 0.002);
                tone(b, 0, 1.4, 90, 30, Wave.SINE, 1.0, 0.002);
                echo(b, 0.21, 0.3, 3);
                yield b;
            }
            case CUTIN -> {
                // 「シュッ（風）」→「シャキーン（金属）」
                double[] b = buffer(0.7);
                tone(b, 0, 0.18, 1, 1, Wave.SOFT_NOISE, 0.4, 0.12);
                bell(b, 0.12, 0.55, 3136, 0.25);
                tone(b, 0.12, 0.4, 6272, 6000, Wave.SINE, 0.06, 0.001);
                echo(b, 0.09, 0.3, 2);
                yield b;
            }
            case FEVER_END -> {
                double[] b = buffer(0.7);
                double[] run = {1568, 1318.5, 1046.5, 783.99};
                for (int i = 0; i < run.length; i++) {
                    tone(b, i * 0.1, 0.25, run[i], run[i], Wave.SINE, 0.22, 0.003);
                    tone(b, i * 0.1, 0.2, run[i], run[i], Wave.SQUARE, 0.05, 0.003);
                }
                yield b;
            }
            case LEVELUP -> {
                double[] b = buffer(1.1);
                double[] run = {1046.5, 1318.5, 1568, 2093, 2637};
                for (int i = 0; i < run.length; i++) {
                    bell(b, i * 0.07, 0.6, run[i], 0.22);
                }
                for (double n : new double[]{1046.5, 1568, 2093}) brass(b, 0.36, 0.7, n, 0.08);
                yield b;
            }
            case SPARKLE -> {
                double[] b = buffer(0.08);
                tone(b, 0, 0.07, 5274, 5274, Wave.SINE, 0.16, 0.001);
                tone(b, 0.015, 0.06, 7040, 7040, Wave.SINE, 0.09, 0.001);
                yield b;
            }
        };
    }

    /**
     * ボーナス音「キュイン」。
     * 一気に駆け上がる「キュ」（約60ms）→ 細かく震えながら鳴り続ける「イン」→ やまびこ（エコー3回）。
     * 少しずらした2つの波を重ねて、太く明るい音にしている。
     */
    private static double[] kyuin(double vol) {
        double[] b = buffer(1.05);
        double rise = 0.06, hold = 0.42;
        sweepHold(b, 0, rise, hold, 1400, 2900, Wave.SQUARE, 0.28 * vol, 10, 0.012);
        sweepHold(b, 0, rise, hold, 1410, 2920, Wave.SAW, 0.22 * vol, 10.5, 0.012);
        sweepHold(b, 0, rise, hold, 700, 1450, Wave.SINE, 0.3 * vol, 10, 0.012);
        tone(b, rise, 0.25, 5800, 5800, Wave.SINE, 0.06 * vol, 0.002);
        tone(b, 0, 0.025, 1, 1, Wave.NOISE, 0.25 * vol, 0);
        echo(b, 0.12, 0.45, 3);
        return b;
    }

    /** FEVER の BGM（140BPM・2小節のループ）。キック・手拍子・ハイハット・ベース・アルペジオ */
    private static double[] synthFeverLoop() {
        double beat = 60.0 / 140;
        double[] b = buffer(beat * 8);
        double[][] chords = {
                {261.63, 329.63, 392.00},   // C
                {261.63, 329.63, 392.00},
                {349.23, 440.00, 523.25},   // F
                {392.00, 493.88, 587.33}};  // G
        for (int bt = 0; bt < 8; bt++) {
            double t0 = bt * beat;
            tone(b, t0, 0.22, 150, 42, Wave.SINE, 0.75, 0.001);                       // キック
            if (bt % 2 == 1) tone(b, t0, 0.1, 1, 1, Wave.NOISE, 0.22, 0.001);          // 手拍子
            tone(b, t0 + beat / 2, 0.035, 1, 1, Wave.NOISE, 0.08, 0);                  // ハイハット
            double[] ch = chords[bt / 2];
            double root = ch[0] / 2;
            tone(b, t0, beat * 0.45, root, root, Wave.SQUARE, 0.1, 0.004);             // ベース
            tone(b, t0 + beat / 2, beat * 0.45, root * 2, root * 2, Wave.SQUARE, 0.07, 0.004);
            for (int k = 0; k < 4; k++) {                                              // 16分のアルペジオ
                double n = ch[k % 3] * (k == 3 ? 4 : 2);
                tone(b, t0 + k * beat / 4, beat / 4 * 0.9, n, n, Wave.SQUARE, 0.035, 0.002);
                tone(b, t0 + k * beat / 4, beat / 4 * 0.9, n, n, Wave.SINE, 0.07, 0.002);
            }
        }
        return b;
    }

    /** メニューの BGM（100BPM・4小節）。やわらかいパッドと、ゆったりしたアルペジオ */
    private static double[] synthMenuLoop() {
        double beat = 60.0 / 100;
        double[] b = buffer(beat * 16);
        double[][] chords = {
                {220.00, 261.63, 329.63},   // Am
                {174.61, 220.00, 261.63},   // F
                {261.63, 329.63, 392.00},   // C
                {196.00, 246.94, 293.66}};  // G
        for (int bar = 0; bar < 4; bar++) {
            double t0 = bar * beat * 4;
            double[] ch = chords[bar];
            for (double n : ch) pad(b, t0, beat * 4, n, 0.05);
            tone(b, t0, beat * 3.8, ch[0] / 2, ch[0] / 2, Wave.TRIANGLE, 0.16, 0.05);   // ベース
            for (int k = 0; k < 8; k++) {                                                 // 8分のアルペジオ
                double n = ch[k % 3] * (k >= 4 ? 4 : 2);
                tone(b, t0 + k * beat / 2, beat * 0.45, n, n, Wave.SINE, 0.07, 0.004);
            }
            for (int q = 0; q < 4; q++) {
                double tq = t0 + q * beat;
                if (q % 2 == 0) tone(b, tq, 0.18, 120, 45, Wave.SINE, 0.35, 0.002);       // やわらかいキック
                tone(b, tq + beat / 2, 0.03, 1, 1, Wave.NOISE, 0.03, 0);                  // ハイハット
            }
        }
        return b;
    }

    /** プレイ中の BGM（128BPM・4小節）。4つ打ちのキックと16分のベースで走る感じ */
    private static double[] synthPlayLoop() {
        double beat = 60.0 / 128;
        double[] b = buffer(beat * 16);
        double[][] chords = {
                {220.00, 261.63, 329.63},   // Am
                {174.61, 220.00, 261.63},   // F
                {261.63, 329.63, 392.00},   // C
                {196.00, 246.94, 293.66}};  // G
        for (int bt = 0; bt < 16; bt++) {
            double t0 = bt * beat;
            double[] ch = chords[bt / 4];
            tone(b, t0, 0.2, 140, 42, Wave.SINE, 0.6, 0.001);                          // キック
            if (bt % 2 == 1) tone(b, t0, 0.09, 1, 1, Wave.NOISE, 0.12, 0.001);          // 手拍子
            tone(b, t0 + beat / 2, 0.03, 1, 1, Wave.NOISE, 0.05, 0);                    // ハイハット
            for (int k = 0; k < 4; k++) {                                               // 16分のベース
                double n = ch[0] / 2 * (k == 2 ? 2 : 1);
                tone(b, t0 + k * beat / 4, beat / 4 * 0.8, n, n, Wave.SQUARE, 0.06, 0.003);
            }
            if (bt % 2 == 0) {
                double n = ch[(bt / 2) % 3] * 4;                                        // 上で鳴るリード
                tone(b, t0, beat * 0.9, n, n, Wave.SINE, 0.05, 0.01);
            }
        }
        return b;
    }

    /** ゆっくり立ち上がるやわらかい和音（パッド） */
    private static void pad(double[] buf, double start, double dur, double f, double vol) {
        int s0 = (int) (start * RATE);
        int n = (int) (dur * RATE);
        double p1 = 0, p2 = 0, lp = 0;
        for (int i = 0; i < n && s0 + i < buf.length; i++) {
            double t = i / (double) n;
            p1 += f / RATE;
            p2 += f * 1.004 / RATE;
            double raw = (2 * (p1 % 1) - 1) + (2 * (p2 % 1) - 1);
            lp += (raw - lp) * 0.06;
            double env = Math.min(1, t * 6) * Math.min(1, (1 - t) * 6);
            buf[s0 + i] += lp * vol * env;
        }
    }

    // ---------------------------------------------------------------
    // シンセサイザー部分
    // ---------------------------------------------------------------

    private enum Wave { SINE, SQUARE, SAW, TRIANGLE, NOISE, SOFT_NOISE }

    private static final Random NOISE = new Random(42);

    private static double[] buffer(double seconds) {
        return new double[(int) (seconds * RATE)];
    }

    private static double osc(Wave w, double phase) {
        return switch (w) {
            case SINE -> Math.sin(2 * Math.PI * phase);
            case SQUARE -> phase < 0.5 ? 1 : -1;
            case SAW -> 2 * phase - 1;
            case TRIANGLE -> 1 - 4 * Math.abs(phase - 0.5);
            default -> NOISE.nextDouble() * 2 - 1;
        };
    }

    /**
     * 波形を buf に足し込む。
     * @param f0/f1  開始・終了の周波数（指数的に変化）
     * @param attack 立ち上がり秒数（0なら即最大）
     */
    private static void tone(double[] buf, double start, double dur, double f0, double f1,
                             Wave wave, double vol, double attack) {
        int s0 = (int) (start * RATE);
        int n = (int) (dur * RATE);
        int attackSamples = (int) (attack * RATE);
        double phase = 0;
        double lowpass = 0;
        for (int i = 0; i < n && s0 + i < buf.length; i++) {
            double t = (double) i / n;
            double f = f0 * Math.pow(f1 / f0, t);
            phase += f / RATE;
            phase -= Math.floor(phase);
            double v = wave == Wave.SOFT_NOISE
                    ? (lowpass += ((NOISE.nextDouble() * 2 - 1) - lowpass) * 0.12)
                    : osc(wave, phase);
            double env = (i < attackSamples) ? (double) i / attackSamples : Math.pow(1 - t, 2.2);
            buf[s0 + i] += v * vol * env;
        }
    }

    /** 一気に上がって（rise秒）、震えながら伸びる（hold秒）音。キュイン音の芯 */
    private static void sweepHold(double[] buf, double start, double rise, double hold, double f0, double f1,
                                  Wave wave, double vol, double vibRate, double vibDepth) {
        int s0 = (int) (start * RATE);
        int nr = (int) (rise * RATE);
        int n = (int) ((rise + hold) * RATE);
        double phase = 0;
        for (int i = 0; i < n && s0 + i < buf.length; i++) {
            double f;
            double env;
            if (i < nr) {
                double t = i / (double) nr;
                f = f0 * Math.pow(f1 / f0, Math.sqrt(t));
                env = Math.min(1, i / (RATE * 0.004));
            } else {
                double t = (i - nr) / (double) (n - nr);
                double sec = (i - nr) / (double) RATE;
                f = f1 * (1 + vibDepth * Math.sin(2 * Math.PI * vibRate * sec));
                env = Math.pow(1 - t, 0.9);
            }
            phase += f / RATE;
            phase -= Math.floor(phase);
            buf[s0 + i] += osc(wave, phase) * vol * env;
        }
    }

    /** 金属・ベルの音（整数倍でない倍音を重ねる。高い倍音ほど早く消える） */
    private static void bell(double[] buf, double start, double dur, double f, double vol) {
        double[] ratio = {1, 2.76, 5.40, 8.93};
        double[] amp = {1, 0.45, 0.22, 0.1};
        for (int k = 0; k < ratio.length; k++) {
            tone(buf, start, dur / (1 + k * 0.8), f * ratio[k], f * ratio[k], Wave.SINE, vol * amp[k], 0.0008);
        }
    }

    /** FM合成（ガラスのようなキラッとした音）。変調の深さは時間とともに浅くなる */
    private static void fm(double[] buf, double start, double dur, double fc, double ratio, double index, double vol) {
        int s0 = (int) (start * RATE);
        int n = (int) (dur * RATE);
        for (int i = 0; i < n && s0 + i < buf.length; i++) {
            double t = i / (double) n;
            double sec = i / (double) RATE;
            double mod = index * Math.pow(1 - t, 3) * Math.sin(2 * Math.PI * fc * ratio * sec);
            double v = Math.sin(2 * Math.PI * fc * sec + mod);
            double env = Math.min(1, i / (RATE * 0.002)) * Math.pow(1 - t, 2.5);
            buf[s0 + i] += v * vol * env;
        }
    }

    /** 金管楽器っぽい音（ノコギリ波を2つずらして重ね、ゆっくり立ち上げる） */
    private static void brass(double[] buf, double start, double dur, double f, double vol) {
        int s0 = (int) (start * RATE);
        int n = (int) (dur * RATE);
        double p1 = 0, p2 = 0, lp = 0;
        for (int i = 0; i < n && s0 + i < buf.length; i++) {
            double t = i / (double) n;
            double sec = i / (double) RATE;
            double vib = 1 + 0.004 * Math.sin(2 * Math.PI * 5.5 * sec) * Math.min(1, sec * 4);
            p1 += f * vib / RATE;
            p2 += f * 1.006 * vib / RATE;
            double raw = (2 * (p1 % 1) - 1) + (2 * (p2 % 1) - 1);
            lp += (raw - lp) * 0.35;                       // 角を少し丸める
            double env = Math.min(1, sec / 0.02) * Math.pow(1 - t, 1.2);
            buf[s0 + i] += lp * 0.5 * vol * env;
        }
    }

    /** やまびこ（遅れた音を小さくして足す） */
    private static void echo(double[] buf, double delay, double gain, int taps) {
        double[] dry = buf.clone();
        int d = (int) (delay * RATE);
        for (int k = 1; k <= taps; k++) {
            double g = Math.pow(gain, k);
            int off = d * k;
            for (int i = 0; i + off < buf.length; i++) buf[i + off] += dry[i] * g;
        }
    }

    private static void mix(double[] dst, double[] src, double start, double gain) {
        int s0 = (int) (start * RATE);
        for (int i = 0; i < src.length && s0 + i < dst.length; i++) dst[s0 + i] += src[i] * gain;
    }

    /** double配列 → 16bit モノラル WAV */
    private static byte[] toWav(double[] samples) {
        int n = samples.length;
        ByteBuffer bb = ByteBuffer.allocate(44 + n * 2).order(ByteOrder.LITTLE_ENDIAN);
        bb.put("RIFF".getBytes(StandardCharsets.US_ASCII)).putInt(36 + n * 2);
        bb.put("WAVE".getBytes(StandardCharsets.US_ASCII));
        bb.put("fmt ".getBytes(StandardCharsets.US_ASCII)).putInt(16);
        bb.putShort((short) 1).putShort((short) 1);   // PCM, モノラル
        bb.putInt(RATE).putInt(RATE * 2);
        bb.putShort((short) 2).putShort((short) 16);
        bb.put("data".getBytes(StandardCharsets.US_ASCII)).putInt(n * 2);
        int fade = Math.min(n, RATE / 200); // 末尾5msでフェードアウト（プチッ防止）
        for (int i = 0; i < n; i++) {
            double v = Math.tanh(samples[i] * 1.2); // ソフトクリップ
            if (i > n - fade) v *= (double) (n - i) / fade;
            bb.putShort((short) (v * 32767 * 0.9));
        }
        return bb.array();
    }
}
