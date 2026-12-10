package com.neontyper.ui;

import com.neontyper.App;
import com.neontyper.core.Settings;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.Node;
import javafx.scene.input.KeyEvent;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.Region;
import javafx.scene.layout.VBox;
import javafx.scene.paint.Color;
import javafx.scene.shape.Rectangle;
import javafx.scene.text.Text;

import java.util.ArrayList;
import java.util.List;

/**
 * 設定画面。↑↓で項目を選び、←→（または Enter）で値を変える。値はすぐ保存・反映される。
 */
public class SettingsScene extends BaseScreen {

    private enum Item { BGM, SFX, FLASH, FULLSCREEN, LANGUAGE, HOWTO, CREDITS, BACK }

    private static final double ROW_W = 760;

    private final Settings settings;
    private final Item[] items = Item.values();
    private final List<HBox> rows = new ArrayList<>();
    private final List<HBox> values = new ArrayList<>();
    private final Text help = new Text();
    private int index;

    public SettingsScene(App app) {
        this(app, 0);
    }

    public SettingsScene(App app, int startIndex) {
        super(app, Color.web("#3a4cff"), "SETTINGS", T.t("↑↓ 選択   ←→ 変更", "↑↓ SELECT   ←→ CHANGE"),
                T.t("ESC = もどる", "ESC = BACK"));
        this.settings = app.settings();
        this.index = startIndex;
        layer.getChildren().add(header("SETTINGS", T.t("設定", "SETTINGS"), null));

        VBox list = new VBox(8);
        for (Item it : items) {
            Text name = new Text(name(it));
            name.setFont(T.en() ? NeonStyle.display(20) : NeonStyle.jp(19));
            HBox value = new HBox(8);
            value.setAlignment(Pos.CENTER_RIGHT);
            Region sp = new Region();
            HBox.setHgrow(sp, Priority.ALWAYS);
            HBox row = new HBox(name, sp, value);
            row.setAlignment(Pos.CENTER_LEFT);
            row.setPadding(new Insets(10, 22, 10, 22));
            row.setPrefWidth(ROW_W);
            row.setMaxWidth(ROW_W);
            final int idx = rows.size();
            row.setOnMouseClicked(e -> { index = idx; change(1); refresh(); });
            rows.add(row);
            values.add(value);
            list.getChildren().add(row);
        }
        list.setLayoutX(96);
        list.setLayoutY(190);
        layer.getChildren().add(list);

        help.setFont(NeonStyle.jpLight(15));
        help.setFill(NeonStyle.withAlpha(NeonStyle.TEXT, 0.75));
        help.setWrappingWidth(300);
        VBox helpBox = new VBox(8, NeonStyle.label("INFO", NeonStyle.CYAN), help);
        helpBox.setLayoutX(900);
        helpBox.setLayoutY(200);
        layer.getChildren().add(helpBox);
        refresh();
    }

    private static String name(Item it) {
        return switch (it) {
            case BGM -> T.t("BGM の音量", "MUSIC VOLUME");
            case SFX -> T.t("効果音の音量", "SFX VOLUME");
            case FLASH -> T.t("点滅を減らす", "REDUCE FLASHES");
            case FULLSCREEN -> T.t("全画面", "FULLSCREEN");
            case LANGUAGE -> T.t("言語 / LANGUAGE", "LANGUAGE / 言語");
            case HOWTO -> T.t("遊び方を見る", "HOW TO PLAY");
            case CREDITS -> T.t("クレジット", "CREDITS");
            case BACK -> T.t("もどる", "BACK");
        };
    }

    private static String helpText(Item it) {
        return switch (it) {
            case BGM -> T.t("メニューとプレイ中の音楽の大きさ。0 で消える。", "Volume of menu and gameplay music. 0 = off.");
            case SFX -> T.t("打鍵音・ボーナス音などの大きさ。0 で消える。", "Volume of key sounds and effects. 0 = off.");
            case FLASH -> T.t("画面全体のフラッシュ・揺れ・背景の脈打ちを弱くし、画面の縁のランプを点滅させないようにする。光の刺激が苦手な人はオンに。",
                    "Softens full-screen flashes, screen shake and background pulses, and stops the edge lamp from blinking. Recommended if you are sensitive to flashing light.");
            case FULLSCREEN -> T.t("F11 キーでも切り替えられる。", "You can also press F11.");
            case LANGUAGE -> T.t("画面の表示言語。単語リストは変わらない。", "Language of menus and messages. Word lists are not affected.");
            case HOWTO -> T.t("ルール・ボーナスの色の意味・FEVER の説明。", "Rules, bonus colors and FEVER.");
            case CREDITS -> T.t("フォント・単語データなどのライセンス表記。", "Fonts, word data and license notices.");
            case BACK -> T.t("タイトルにもどる。", "Back to the title screen.");
        };
    }

    private void refresh() {
        for (int i = 0; i < items.length; i++) {
            boolean sel = i == index;
            Color c = NeonStyle.CYAN;
            rows.get(i).setStyle(String.format("-fx-background-color: %s; -fx-border-color: %s; -fx-border-width: %s;",
                    sel ? NeonStyle.rgba(c, 0.16) : "rgba(10,8,28,0.55)",
                    sel ? NeonStyle.rgba(c, 1) : "rgba(255,255,255,0.10)", sel ? "1.5" : "1"));
            rows.get(i).setEffect(sel ? NeonStyle.glow(c, 14) : null);
            ((Text) rows.get(i).getChildren().get(0)).setFill(sel ? Color.WHITE : NeonStyle.withAlpha(NeonStyle.TEXT, 0.7));
            values.get(i).getChildren().setAll(valueNode(items[i], sel));
        }
        help.setText(helpText(items[index]));
    }

    private Node[] valueNode(Item it, boolean sel) {
        return switch (it) {
            case BGM -> volume(settings.getBgmVolume(), sel);
            case SFX -> volume(settings.getSfxVolume(), sel);
            case FLASH -> new Node[]{toggle(settings.isReduceFlashes(), sel)};
            case FULLSCREEN -> new Node[]{toggle(app.stage().isFullScreen(), sel)};
            case LANGUAGE -> new Node[]{valueText(T.en() ? "◀ ENGLISH ▶" : "◀ 日本語 ▶", sel)};
            case HOWTO, CREDITS -> new Node[]{valueText("ENTER", sel)};
            case BACK -> new Node[]{valueText("ESC", sel)};
        };
    }

    private static Node[] volume(int v, boolean sel) {
        HBox bars = new HBox(3);
        bars.setAlignment(Pos.CENTER);
        for (int i = 0; i < Settings.VOLUME_MAX; i++) {
            Rectangle r = new Rectangle(14, 16, i < v ? (sel ? NeonStyle.CYAN : NeonStyle.withAlpha(NeonStyle.CYAN, 0.6)) : NeonStyle.LINE);
            bars.getChildren().add(r);
        }
        Text n = valueText(String.valueOf(v), sel);
        n.setWrappingWidth(36);
        n.setTextAlignment(javafx.scene.text.TextAlignment.RIGHT);
        return new Node[]{bars, n};
    }

    private static Text toggle(boolean on, boolean sel) {
        Text t = valueText(on ? "ON" : "OFF", sel);
        t.setFill(on ? NeonStyle.core(NeonStyle.GREEN) : NeonStyle.withAlpha(NeonStyle.TEXT, 0.5));
        return t;
    }

    private static Text valueText(String s, boolean sel) {
        Text t = new Text(s);
        t.setFont(NeonStyle.display(18));
        t.setFill(sel ? Color.WHITE : NeonStyle.withAlpha(NeonStyle.TEXT, 0.6));
        return t;
    }

    /** 選んでいる項目の値を変える（dir は -1 か +1） */
    private void change(int dir) {
        Item it = items[index];
        switch (it) {
            case BGM -> { settings.setBgmVolume(settings.getBgmVolume() + dir); app.applySettings(); }
            case SFX -> {
                settings.setSfxVolume(settings.getSfxVolume() + dir);
                app.applySettings();
                sound.play(SoundManager.Sfx.WORD);   // 新しい音量で試しに鳴らす
            }
            case FLASH -> { settings.setReduceFlashes(!settings.isReduceFlashes()); app.applySettings(); }
            case FULLSCREEN -> app.setFullscreen(!app.stage().isFullScreen());
            case LANGUAGE -> {
                settings.setLang(settings.getLang() == Settings.Lang.JA ? Settings.Lang.EN : Settings.Lang.JA);
                app.applySettings();
                rebuild();
                return;
            }
            case HOWTO -> { app.showHowTo(() -> app.showSettings()); return; }
            case CREDITS -> { app.showCredits(); return; }
            case BACK -> { app.showTitle(); return; }
        }
        if (it != Item.SFX) sound.play(SoundManager.Sfx.SELECT);
    }

    /** 言語を変えたら画面を作り直す（同じ項目を選んだまま） */
    private void rebuild() {
        int keep = index;
        app.showSettingsAt(keep);
    }

    @Override
    public void onKeyPressed(KeyEvent e) {
        switch (e.getCode()) {
            case UP, W -> { index = (index + items.length - 1) % items.length; sound.play(SoundManager.Sfx.SELECT); }
            case DOWN, S, TAB -> { index = (index + 1) % items.length; sound.play(SoundManager.Sfx.SELECT); }
            case LEFT, A -> change(-1);
            case RIGHT, D, ENTER, SPACE -> change(1);
            case ESCAPE -> { sound.play(SoundManager.Sfx.CONFIRM); app.showTitle(); return; }
            default -> { return; }
        }
        e.consume();
        if (app.currentScreen() == this) refresh();
    }
}
