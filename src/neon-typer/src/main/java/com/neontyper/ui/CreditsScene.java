package com.neontyper.ui;

import com.neontyper.App;
import javafx.scene.input.KeyEvent;
import javafx.scene.layout.VBox;
import javafx.scene.paint.Color;
import javafx.scene.text.Text;

/**
 * クレジット（使っている素材・ライブラリのライセンス表記）。
 * CC BY-SA や OFL では、作者名とライセンスを利用者に見える形で示す必要がある。
 */
public class CreditsScene extends BaseScreen {

    public CreditsScene(App app) {
        super(app, Color.web("#3a2a6b"), "CREDITS", "NEON//TYPER v" + App.VERSION, T.t("ESC = もどる", "ESC = BACK"));
        layer.getChildren().add(header("CREDITS", T.t("クレジット", "CREDITS"), null));

        VBox list = new VBox(16,
                entry(T.t("フォント", "FONTS"),
                        "Chakra Petch — Cadson Demak / SIL Open Font License 1.1",
                        "Share Tech Mono — Carrois Apostrophe / SIL Open Font License 1.1"),
                entry(T.t("単語データ（日本語）", "WORD DATA (JAPANESE)"),
                        "JMdict — © Electronic Dictionary Research and Development Group / CC BY-SA 4.0",
                        "https://www.edrdg.org/edrdg/licence.html"),
                entry(T.t("単語データ（英語）・使用頻度", "WORD DATA (ENGLISH) / FREQUENCY"),
                        "wordfreq — Robyn Speer / CC BY-SA 4.0",
                        T.t("単語リスト（words/*.txt）は CC BY-SA 4.0 で配布しています。",
                                "The word lists (words/*.txt) are distributed under CC BY-SA 4.0.")),
                entry(T.t("ライブラリ", "LIBRARIES"),
                        "OpenJFX (JavaFX) — GPL v2 with Classpath Exception",
                        "OpenJDK runtime — GPL v2 with Classpath Exception"),
                entry(T.t("効果音・BGM", "SOUND & MUSIC"),
                        T.t("すべてプログラムで合成（外部素材なし）", "All synthesized in code (no external audio assets)"), null));
        list.setLayoutX(96);
        list.setLayoutY(170);
        layer.getChildren().add(list);
    }

    private static VBox entry(String head, String line1, String line2) {
        Text h = NeonStyle.label(head, NeonStyle.CYAN);
        Text a = new Text(line1);
        a.setFont(NeonStyle.jp(17));
        a.setFill(Color.WHITE);
        VBox box = new VBox(4, h, a);
        if (line2 != null) {
            Text b = new Text(line2);
            b.setFont(NeonStyle.jpLight(14));
            b.setFill(NeonStyle.withAlpha(NeonStyle.TEXT, 0.65));
            box.getChildren().add(b);
        }
        return box;
    }

    @Override
    public void onKeyPressed(KeyEvent e) {
        switch (e.getCode()) {
            case ESCAPE, ENTER, BACK_SPACE -> {
                sound.play(SoundManager.Sfx.CONFIRM);
                app.showSettingsAt(6);
            }
            default -> { }
        }
    }
}
