package com.neontyper.ui;

import com.neontyper.App;
import javafx.geometry.Pos;
import javafx.scene.input.KeyCode;
import javafx.scene.input.KeyEvent;
import javafx.scene.layout.VBox;
import javafx.scene.paint.Color;
import javafx.scene.text.Text;
import javafx.scene.text.TextAlignment;

/**
 * 起動時に出す「光の点滅についての注意」。
 * 強い光や点滅で発作を起こす人がいるため、ゲームでは起動時に表示するのが一般的。
 * 何かキーを押すか、8秒たつとタイトルへ進む。
 */
public class WarningScene extends BaseScreen {

    private static final double AUTO_SECONDS = 8;
    private boolean done;

    public WarningScene(App app) {
        super(app, Color.web("#2a2f55"), "", "", T.t("何かキーを押して進む", "PRESS ANY KEY"));
        background.setGridAlpha(0.2);
        background.setSpeed(0.15);

        Text mark = NeonStyle.neonText("!", NeonStyle.displayItalic(80), NeonStyle.GOLD, 20);
        Text title = new Text(T.t("光の点滅についてのご注意", "PHOTOSENSITIVITY WARNING"));
        title.setFont(T.en() ? NeonStyle.displayItalic(40) : NeonStyle.jp(34));
        title.setFill(Color.WHITE);
        Text body = new Text(T.t(
                "ごくまれに、強い光の刺激や点滅を見ることで、筋肉のけいれんや\n"
                        + "意識の喪失などを起こす人がいます。こうした経験がある方は、\n"
                        + "プレイする前に必ず医師に相談してください。\n"
                        + "プレイ中にめまい・吐き気・けいれんなどを感じたら、すぐにやめてください。",
                "A very small percentage of people may experience seizures when exposed to\n"
                        + "flashing lights or patterns. If you have a history of epilepsy or seizures,\n"
                        + "consult a doctor before playing. Stop playing immediately if you feel\n"
                        + "dizzy, nauseous, or experience any involuntary movements."));
        body.setFont(NeonStyle.jpLight(18));
        body.setFill(NeonStyle.withAlpha(NeonStyle.TEXT, 0.85));
        body.setTextAlignment(TextAlignment.CENTER);
        body.setLineSpacing(8);
        Text tip = new Text(T.t(
                "SETTINGS の「点滅を減らす」をオンにすると、フラッシュや揺れを弱くできます。",
                "Turn on \"REDUCE FLASHES\" in SETTINGS to soften flashes and screen shake."));
        tip.setFont(NeonStyle.jp(16));
        tip.setFill(NeonStyle.core(NeonStyle.GOLD));
        Text press = NeonStyle.label(T.t("PRESS ANY KEY", "PRESS ANY KEY"), NeonStyle.CYAN);

        VBox box = new VBox(22, mark, title, body, tip, press);
        box.setAlignment(Pos.CENTER);
        box.setPrefSize(NeonStyle.WIDTH, NeonStyle.HEIGHT);
        layer.getChildren().add(box);
    }

    @Override
    protected void tick(double dt) {
        if (clock > AUTO_SECONDS) next();
    }

    private void next() {
        if (done) return;
        done = true;
        app.showTitle();
    }

    @Override
    public void onKeyPressed(KeyEvent e) {
        if (e.getCode() == KeyCode.F11) return;
        next();
    }

    @Override
    public SoundManager.Bgm bgm() { return SoundManager.Bgm.NONE; }
}
