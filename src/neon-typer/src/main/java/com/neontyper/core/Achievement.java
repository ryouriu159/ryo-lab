package com.neontyper.core;

import java.util.function.Predicate;

/**
 * 実績。条件を満たしたプレイのあとに解放される（PlayStats.record が判定する）。
 * 名前と説明は日本語・英語の両方を持つ。
 */
public enum Achievement {
    FIRST_PLAY("はじめの一歩", "First Steps", "1回プレイする", "Play once",
            c -> c.plays() >= 1),
    FIRST_BONUS("BONUS!!", "BONUS!!", "ボーナス単語を打ち切る", "Clear a bonus word",
            c -> c.r().jackpots() >= 1),
    SUPER_BONUS("虹を見た", "Over the Rainbow", "SUPER BONUS を出す", "Get a SUPER BONUS",
            c -> c.r().superBonuses() >= 1),
    FEVER_CHAIN("止まらない", "Unstoppable", "FEVER を2回延長する", "Extend FEVER twice in a row",
            c -> c.r().maxChain() >= 3),
    COMBO_50("50コンボ", "50 Combo", "50コンボを達成", "Reach a 50 combo",
            c -> c.r().maxCombo() >= 50),
    COMBO_100("100コンボ", "100 Combo", "100コンボを達成", "Reach a 100 combo",
            c -> c.r().maxCombo() >= 100),
    RANK_A("実力者", "Skilled", "A ランクを取る", "Get rank A",
            c -> c.r().rank().equals("A") || c.r().rank().equals("S")),
    RANK_S("伝説", "Legend", "S ランクを取る", "Get rank S",
            c -> c.r().rank().equals("S")),
    FLAWLESS("ノーミス", "Flawless", "100打以上をミスなしで終える", "Finish with 100+ keys and no misses",
            c -> c.r().missKeys() == 0 && c.r().correctKeys() >= 100),
    WPM_60("60 WPM", "60 WPM", "WPM 60 以上", "Reach 60 WPM",
            c -> c.r().wpm() >= 60),
    WPM_90("90 WPM", "90 WPM", "WPM 90 以上", "Reach 90 WPM",
            c -> c.r().wpm() >= 90),
    ENDLESS_120("耐久", "Endurance", "ENDLESS で2分以上続ける", "Survive 2 minutes in ENDLESS",
            c -> c.r().rule() == Rule.ENDLESS && c.r().elapsedSeconds() >= 120),
    PLAYS_10("常連", "Regular", "10回プレイする", "Play 10 times",
            c -> c.plays() >= 10),
    PLAYS_50("やり込み", "Dedicated", "50回プレイする", "Play 50 times",
            c -> c.plays() >= 50),
    KEYS_10000("1万打", "10,000 Keys", "合計1万打", "Type 10,000 keys in total",
            c -> c.totalKeys() >= 10_000),
    LEVEL_10("LV 10", "Level 10", "プレイヤーレベル10", "Reach player level 10",
            c -> c.level() >= 10);

    /** 判定に使う情報 */
    public record Context(GameResult r, int plays, long totalKeys, int level) {}

    private final String titleJa;
    private final String titleEn;
    private final String descJa;
    private final String descEn;
    private final Predicate<Context> condition;

    Achievement(String titleJa, String titleEn, String descJa, String descEn, Predicate<Context> condition) {
        this.titleJa = titleJa;
        this.titleEn = titleEn;
        this.descJa = descJa;
        this.descEn = descEn;
        this.condition = condition;
    }

    public String title(Settings.Lang lang) { return lang == Settings.Lang.EN ? titleEn : titleJa; }

    public String description(Settings.Lang lang) { return lang == Settings.Lang.EN ? descEn : descJa; }

    public boolean test(Context c) { return condition.test(c); }
}
