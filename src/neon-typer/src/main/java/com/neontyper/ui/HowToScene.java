package com.neontyper.ui;

import com.neontyper.App;
import com.neontyper.core.Tier;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.Node;
import javafx.scene.input.KeyEvent;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Region;
import javafx.scene.layout.StackPane;
import javafx.scene.layout.VBox;
import javafx.scene.paint.Color;
import javafx.scene.shape.Circle;
import javafx.scene.text.Text;

import java.util.ArrayList;
import java.util.List;

/**
 * 遊び方（チュートリアル）。4ページ。←→ でページ移動、Enter で次へ、Esc でとばす。
 * 初めて遊ぶときは、タイトルから難易度選択へ進む前に自動で表示される。
 */
public class HowToScene extends BaseScreen {

    private final Runnable then;
    private final List<Node> pages = new ArrayList<>();
    private final List<Circle> dots = new ArrayList<>();
    private final StackPane pageBox = new StackPane();
    private int page;
    private boolean done;

    public HowToScene(App app, Runnable then) {
        super(app, Color.web("#1f6bff"), "HOW TO PLAY", T.t("←→ ページ   ENTER 次へ", "←→ PAGE   ENTER NEXT"),
                T.t("ESC = とばす", "ESC = SKIP"));
        this.then = then;
        layer.getChildren().add(header("HOW TO PLAY", T.t("遊び方", "HOW TO PLAY"), null));

        pages.add(page(T.t("1. 打つ", "1. TYPE"),
                T.t("画面に出たローマ字を、そのまま打つ。shi / si、tsu / tu など、いつもの打ち方でOK。\n"
                                + "間違えるとコンボが切れる。続けるほど倍率が上がる（10コンボで ×2、25で ×3、50で ×5）。",
                        "Type the letters shown on screen. For Japanese, common romaji spellings all work (shi / si, tsu / tu...).\n"
                                + "A miss breaks your combo. Longer combos raise the multiplier (10 = ×2, 25 = ×3, 50 = ×5)."),
                sampleWord()));
        pages.add(page(T.t("2. ボーナス単語", "2. BONUS WORDS"),
                T.t("単語の枠の色は「ボーナスの出やすさ」。色は 白 → 青 → 緑 → 赤 → 金 → 虹 の順に高い。\n"
                                + "次に出る単語（NEXT）の色が途中で上がることもある。金と虹は必ずボーナス。",
                        "A word's color shows its chance of being a BONUS, rising from white → blue → green → red → gold → rainbow.\n"
                                + "Colors in the NEXT queue can rise while you type. Gold and rainbow are guaranteed bonuses."),
                tierRow()));
        pages.add(page(T.t("3. FEVER", "3. FEVER"),
                T.t("ボーナス単語を打ち切ると FEVER。10秒間スコアが ×2 になり、ボーナスも出やすくなる。\n"
                                + "FEVER 中にまたボーナスが出ると延長。演出が出ても手は止めなくていい。そのまま打ち続けよう。",
                        "Clear a bonus word to start FEVER: score ×2 for 10 seconds and bonuses come more often.\n"
                                + "Another bonus during FEVER extends it. Bonus effects never block input, so just keep typing."),
                feverChips()));
        pages.add(page(T.t("4. コツ", "4. TIPS"),
                T.t("・IME（日本語入力）は「半角英数」にしてプレイする\n"
                                + "・Esc で一時停止。別のウィンドウに切り替えても自動で止まる\n"
                                + "・ルールは 60秒 / ENDLESS / 苦手キー練習 の3つ。記録画面で苦手なキーがわかる\n"
                                + "・光の点滅が苦手なら、設定の「点滅を減らす」をオンに",
                        "• Turn your IME off (half-width alphanumeric) before playing\n"
                                + "• Press Esc to pause. The game also pauses when the window loses focus\n"
                                + "• Three rules: 60 SEC / ENDLESS / WEAK KEYS. The RECORDS screen shows your weak keys\n"
                                + "• If flashing bothers you, turn on REDUCE FLASHES in SETTINGS"),
                null));

        pageBox.setLayoutX(96);
        pageBox.setLayoutY(190);
        pageBox.setPrefSize(NeonStyle.WIDTH - 192, 400);
        pageBox.setAlignment(Pos.TOP_LEFT);
        layer.getChildren().add(pageBox);

        HBox dotRow = new HBox(10);
        for (int i = 0; i < pages.size(); i++) {
            Circle c = new Circle(5);
            dots.add(c);
            dotRow.getChildren().add(c);
        }
        dotRow.setLayoutX(96);
        dotRow.setLayoutY(620);
        layer.getChildren().add(dotRow);
        show(0);
        app.settings().setTutorialSeen(true);
    }

    private static Node page(String title, String body, Node visual) {
        Text t = new Text(title);
        t.setFont(T.en() ? NeonStyle.displayItalic(34) : NeonStyle.jp(30));
        t.setFill(Color.WHITE);
        t.setEffect(NeonStyle.glow(NeonStyle.CYAN, 10));
        Text b = new Text(body);
        b.setFont(NeonStyle.jpLight(18));
        b.setFill(NeonStyle.withAlpha(NeonStyle.TEXT, 0.85));
        b.setLineSpacing(10);
        b.setWrappingWidth(NeonStyle.WIDTH - 200);
        VBox v = new VBox(22, t, b);
        if (visual != null) v.getChildren().add(visual);
        return v;
    }

    private static Node sampleWord() {
        Text jp = new Text("寿司");
        jp.setFont(NeonStyle.jp(44));
        jp.setFill(Color.WHITE);
        Text done = new Text("sus");
        done.setFont(NeonStyle.mono(34));
        done.setFill(NeonStyle.core(NeonStyle.CYAN));
        Text next = new Text("h");
        next.setFont(NeonStyle.mono(34));
        next.setFill(Color.WHITE);
        next.setUnderline(true);
        Text rest = new Text("i");
        rest.setFont(NeonStyle.mono(34));
        rest.setFill(NeonStyle.withAlpha(NeonStyle.TEXT, 0.35));
        HBox line = new HBox(0, done, next, rest);
        VBox card = new VBox(4, jp, line);
        card.setPadding(new Insets(16, 26, 16, 26));
        card.setStyle("-fx-background-color: rgba(20,16,44,0.72); -fx-border-color: " + NeonStyle.rgba(NeonStyle.CYAN, 0.8) + ";");
        card.setMaxWidth(Region.USE_PREF_SIZE);
        return card;
    }

    private Node tierRow() {
        HBox row = new HBox(12);
        String[] chance = {T.t("ボーナスなし", "no bonus"), T.t("まれ", "rare"), T.t("ときどき", "sometimes"),
                T.t("約7割", "about 70%"), T.t("確定", "guaranteed"), T.t("確定＋特大", "guaranteed + huge")};
        for (Tier t : Tier.values()) {
            Color c = NeonStyle.tierColor(t, t.ordinal() * 0.4);
            Text stars = new Text(t == Tier.WHITE ? "—" : "★".repeat(t.rank()));
            stars.setFont(NeonStyle.jp(13));
            stars.setFill(NeonStyle.core(c));
            Text cap = new Text(t == Tier.WHITE ? "NORMAL" : t.caption());
            cap.setFont(NeonStyle.display(15));
            cap.setFill(Color.WHITE);
            Text ch = new Text(chance[t.ordinal()]);
            ch.setFont(NeonStyle.jpLight(13));
            ch.setFill(NeonStyle.withAlpha(NeonStyle.TEXT, 0.7));
            VBox chip = new VBox(4, stars, cap, ch);
            chip.setAlignment(Pos.CENTER);
            chip.setPrefSize(168, 92);
            chip.setStyle(String.format("-fx-background-color: %s; -fx-border-color: %s; -fx-border-width: 2;"
                            + " -fx-background-radius: 14; -fx-border-radius: 14;",
                    NeonStyle.rgba(c, t == Tier.WHITE ? 0.04 : 0.16), NeonStyle.rgba(c, t == Tier.WHITE ? 0.3 : 1)));
            row.getChildren().add(chip);
        }
        return row;
    }

    private static Node feverChips() {
        HBox row = new HBox(14);
        String[][] items = {
                {"BONUS!!", T.t("キュイン＋光", "chime + flash")},
                {"FEVER!!", T.t("10秒 スコア×2", "10 sec, score ×2")},
                {"FEVER EXTEND!!", T.t("FEVER 中のボーナスで延長", "extend with another bonus")},
                {"SUPER BONUS!!", T.t("虹の単語。背景が虹色になる", "rainbow word, sky turns rainbow")}};
        for (String[] it : items) {
            Text a = new Text(it[0]);
            a.setFont(NeonStyle.displayItalic(22));
            a.setFill(NeonStyle.core(NeonStyle.GOLD));
            a.setEffect(NeonStyle.glow(NeonStyle.GOLD, 10));
            Text b = new Text(it[1]);
            b.setFont(NeonStyle.jpLight(14));
            b.setFill(NeonStyle.withAlpha(NeonStyle.TEXT, 0.75));
            VBox v = new VBox(4, a, b);
            v.setPadding(new Insets(12, 18, 12, 18));
            v.setStyle("-fx-background-color: rgba(20,16,44,0.72); -fx-border-color: rgba(255,196,0,0.6);");
            row.getChildren().add(v);
        }
        return row;
    }

    private void show(int i) {
        page = Math.max(0, Math.min(pages.size() - 1, i));
        pageBox.getChildren().setAll(pages.get(page));
        for (int k = 0; k < dots.size(); k++) {
            dots.get(k).setFill(k == page ? NeonStyle.CYAN : NeonStyle.LINE);
        }
    }

    private void finish() {
        if (done) return;
        done = true;
        sound.play(SoundManager.Sfx.CONFIRM);
        then.run();
    }

    @Override
    public void onKeyPressed(KeyEvent e) {
        switch (e.getCode()) {
            case LEFT, A -> { if (page > 0) { show(page - 1); sound.play(SoundManager.Sfx.SELECT); } }
            case RIGHT, D -> { if (page < pages.size() - 1) { show(page + 1); sound.play(SoundManager.Sfx.SELECT); } }
            case ENTER, SPACE -> {
                if (page < pages.size() - 1) { show(page + 1); sound.play(SoundManager.Sfx.SELECT); }
                else finish();
            }
            case ESCAPE -> finish();
            default -> { }
        }
    }
}
