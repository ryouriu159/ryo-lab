package com.neontyper.core;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * ローマ字入力の判定クラス。複数の打ち方を許容する。
 *   例) し: shi / si / ci    つ: tsu / tu    ん: n / nn / xn
 *       きゃ: kya / kixya    っ: 次の子音を重ねる(kka) / xtu / ltu
 *
 * 仕組み：
 *   読み(ひらがな)の現在位置 pos から「打ち方の候補」を作り、
 *   入力中の文字列 buffer がどれかの候補の先頭と一致するかで判定する。
 *   「n」のように、より長い候補(nn)もあり得る場合は確定を保留し、
 *   次の文字を見てから決める。
 */
public class RomajiJudge implements TypingJudge {

    /** かな → ローマ字候補（先頭が画面に表示する標準の打ち方） */
    private static final Map<String, String[]> TABLE = new HashMap<>();

    /** 打ち方の候補：ローマ字と、それで何文字分のかなを消費するか */
    private record Candidate(String romaji, int kanaLength) {}

    private final Word word;
    private final String kana;
    private int pos = 0;
    private final StringBuilder buffer = new StringBuilder(); // 確定前の入力
    private final StringBuilder typed = new StringBuilder();  // 正しく打った全文字

    public RomajiJudge(Word word) {
        this.word = word;
        this.kana = toHiragana(word.reading());
    }

    @Override
    public Result input(char raw) {
        if (isComplete()) return Result.COMPLETE;
        char c = Character.toLowerCase(raw);

        List<Candidate> candidates = candidates(pos);
        String next = buffer.toString() + c;
        List<Candidate> matched = startingWith(candidates, next);
        if (!matched.isEmpty()) {
            accept(c, matched);
            return isComplete() ? Result.COMPLETE : Result.CORRECT;
        }

        // 保留中の入力（例：「かんか」の n）を確定させれば、次の文字として正しいか？
        Candidate pending = exact(candidates, buffer.toString());
        if (pending != null) {
            List<Candidate> after = startingWith(candidates(pos + pending.kanaLength()), String.valueOf(c));
            if (!after.isEmpty()) {
                commit(pending);
                accept(c, after);
                return isComplete() ? Result.COMPLETE : Result.CORRECT;
            }
        }
        return Result.MISS;
    }

    /** 正しい1文字を受け入れ、確定できるなら確定する */
    private void accept(char c, List<Candidate> matched) {
        buffer.append(c);
        typed.append(c);
        String s = buffer.toString();
        Candidate done = exact(matched, s);
        boolean longerExists = matched.stream().anyMatch(m -> m.romaji().length() > s.length());
        if (done != null && !longerExists) {
            commit(done);
        }
    }

    private void commit(Candidate c) {
        pos += c.kanaLength();
        buffer.setLength(0);
    }

    @Override
    public String typed() {
        return typed.toString();
    }

    @Override
    public String remaining() {
        StringBuilder sb = new StringBuilder();
        int p = pos;
        String buf = buffer.toString();
        if (p < kana.length()) {
            // 今打っている途中の候補の残り
            List<Candidate> cur = startingWith(candidates(p), buf);
            Candidate c = cur.isEmpty() ? candidates(p).get(0) : cur.get(0);
            sb.append(c.romaji().substring(Math.min(buf.length(), c.romaji().length())));
            p += c.kanaLength();
        }
        // それ以降は標準の打ち方で表示
        while (p < kana.length()) {
            Candidate d = candidates(p).get(0);
            sb.append(d.romaji());
            p += d.kanaLength();
        }
        return sb.toString();
    }

    @Override public int readingProgress() { return pos; }
    @Override public Word word() { return word; }
    @Override public boolean isComplete() { return pos >= kana.length(); }

    // ---------------------------------------------------------------
    // 候補の生成
    // ---------------------------------------------------------------

    /** 位置 p から打てる候補を列挙する */
    private List<Candidate> candidates(int p) {
        List<Candidate> list = new ArrayList<>();
        if (p >= kana.length()) return list;
        char ch = kana.charAt(p);

        // ん：次が母音・や行・な行でなければ n 1回でOK
        if (ch == 'ん') {
            if (singleNAllowed(p + 1)) list.add(new Candidate("n", 1));
            list.add(new Candidate("nn", 1));
            list.add(new Candidate("xn", 1));
            return list;
        }

        // っ：次の子音を重ねる or 単独で打つ
        if (ch == 'っ') {
            for (Candidate n : candidates(p + 1)) {
                char first = n.romaji().charAt(0);
                if (isConsonant(first)) {
                    list.add(new Candidate(first + n.romaji(), 1 + n.kanaLength()));
                }
                // 「っち」「っちゃ」は tchi / tcha とも打てる（matcha など）
                if (n.romaji().startsWith("ch")) {
                    list.add(new Candidate("t" + n.romaji(), 1 + n.kanaLength()));
                }
            }
            for (String r : new String[]{"xtu", "ltu", "xtsu", "ltsu"}) {
                list.add(new Candidate(r, 1));
            }
            return list;
        }

        // 2文字のかな（きゃ・しゅ など）を優先
        if (p + 1 < kana.length()) {
            String[] two = TABLE.get(kana.substring(p, p + 2));
            if (two != null) {
                for (String r : two) list.add(new Candidate(r, 2));
            }
        }
        String[] one = TABLE.get(String.valueOf(ch));
        if (one != null) {
            for (String r : one) list.add(new Candidate(r, 1));
        } else {
            // 表にない文字（英数字・記号）はそのまま打つ
            list.add(new Candidate(String.valueOf(Character.toLowerCase(ch)), 1));
        }
        return list;
    }

    private boolean singleNAllowed(int next) {
        if (next >= kana.length()) return false; // 語尾の「ん」は nn
        for (Candidate c : candidates(next)) {
            char f = c.romaji().charAt(0);
            if ("aiueoyn".indexOf(f) >= 0) return false;
        }
        return true;
    }

    private static boolean isConsonant(char c) {
        return c >= 'a' && c <= 'z' && "aiueon".indexOf(c) < 0;
    }

    private static List<Candidate> startingWith(List<Candidate> list, String prefix) {
        List<Candidate> r = new ArrayList<>();
        for (Candidate c : list) {
            if (c.romaji().startsWith(prefix)) r.add(c);
        }
        return r;
    }

    private static Candidate exact(List<Candidate> list, String s) {
        if (s.isEmpty()) return null;
        for (Candidate c : list) {
            if (c.romaji().equals(s)) return c;
        }
        return null;
    }

    /** カタカナをひらがなに変換する（ー はそのまま） */
    public static String toHiragana(String s) {
        StringBuilder sb = new StringBuilder(s.length());
        for (char c : s.toCharArray()) {
            if (c >= 'ァ' && c <= 'ヶ') sb.append((char) (c - 0x60));
            else sb.append(c);
        }
        return sb.toString();
    }

    // ---------------------------------------------------------------
    // ローマ字表
    // ---------------------------------------------------------------

    private static void put(String kana, String... romaji) {
        TABLE.put(kana, romaji);
    }

    static {
        put("あ", "a"); put("い", "i", "yi"); put("う", "u", "wu", "whu"); put("え", "e"); put("お", "o");
        put("か", "ka", "ca"); put("き", "ki"); put("く", "ku", "cu", "qu"); put("け", "ke"); put("こ", "ko", "co");
        put("さ", "sa"); put("し", "shi", "si", "ci"); put("す", "su"); put("せ", "se", "ce"); put("そ", "so");
        put("た", "ta"); put("ち", "chi", "ti"); put("つ", "tsu", "tu"); put("て", "te"); put("と", "to");
        put("な", "na"); put("に", "ni"); put("ぬ", "nu"); put("ね", "ne"); put("の", "no");
        put("は", "ha"); put("ひ", "hi"); put("ふ", "fu", "hu"); put("へ", "he"); put("ほ", "ho");
        put("ま", "ma"); put("み", "mi"); put("む", "mu"); put("め", "me"); put("も", "mo");
        put("や", "ya"); put("ゆ", "yu"); put("よ", "yo");
        put("ら", "ra"); put("り", "ri"); put("る", "ru"); put("れ", "re"); put("ろ", "ro");
        put("わ", "wa"); put("を", "wo");
        put("が", "ga"); put("ぎ", "gi"); put("ぐ", "gu"); put("げ", "ge"); put("ご", "go");
        put("ざ", "za"); put("じ", "ji", "zi"); put("ず", "zu"); put("ぜ", "ze"); put("ぞ", "zo");
        put("だ", "da"); put("ぢ", "di"); put("づ", "du"); put("で", "de"); put("ど", "do");
        put("ば", "ba"); put("び", "bi"); put("ぶ", "bu"); put("べ", "be"); put("ぼ", "bo");
        put("ぱ", "pa"); put("ぴ", "pi"); put("ぷ", "pu"); put("ぺ", "pe"); put("ぽ", "po");
        put("ゔ", "vu");
        put("ぁ", "xa", "la"); put("ぃ", "xi", "li"); put("ぅ", "xu", "lu"); put("ぇ", "xe", "le"); put("ぉ", "xo", "lo");
        put("ゃ", "xya", "lya"); put("ゅ", "xyu", "lyu"); put("ょ", "xyo", "lyo"); put("ゎ", "xwa", "lwa");
        put("ゕ", "xka", "lka"); put("ゖ", "xke", "lke");
        put("ー", "-"); put("、", ","); put("。", "."); put("！", "!"); put("？", "?");

        put("きゃ", "kya"); put("きぃ", "kyi"); put("きゅ", "kyu"); put("きぇ", "kye"); put("きょ", "kyo");
        put("しゃ", "sha", "sya"); put("しゅ", "shu", "syu"); put("しぇ", "she", "sye"); put("しょ", "sho", "syo");
        put("ちゃ", "cha", "tya", "cya"); put("ちゅ", "chu", "tyu", "cyu"); put("ちぇ", "che", "tye", "cye");
        put("ちょ", "cho", "tyo", "cyo");
        put("にゃ", "nya"); put("にゅ", "nyu"); put("にょ", "nyo");
        put("ひゃ", "hya"); put("ひゅ", "hyu"); put("ひょ", "hyo");
        put("みゃ", "mya"); put("みゅ", "myu"); put("みょ", "myo");
        put("りゃ", "rya"); put("りゅ", "ryu"); put("りょ", "ryo");
        put("ぎゃ", "gya"); put("ぎゅ", "gyu"); put("ぎょ", "gyo");
        put("じゃ", "ja", "jya", "zya"); put("じゅ", "ju", "jyu", "zyu"); put("じぇ", "je", "jye", "zye");
        put("じょ", "jo", "jyo", "zyo");
        put("ぢゃ", "dya"); put("ぢゅ", "dyu"); put("ぢょ", "dyo");
        put("びゃ", "bya"); put("びゅ", "byu"); put("びょ", "byo");
        put("ぴゃ", "pya"); put("ぴゅ", "pyu"); put("ぴょ", "pyo");
        put("ふぁ", "fa"); put("ふぃ", "fi"); put("ふぇ", "fe"); put("ふぉ", "fo"); put("ふゅ", "fyu");
        put("てぃ", "thi"); put("でぃ", "dhi"); put("でゅ", "dhu"); put("とぅ", "twu"); put("どぅ", "dwu");
        put("うぃ", "wi"); put("うぇ", "we"); put("うぉ", "who");
        put("ゔぁ", "va"); put("ゔぃ", "vi"); put("ゔぇ", "ve"); put("ゔぉ", "vo");
        put("つぁ", "tsa"); put("つぃ", "tsi"); put("つぇ", "tse"); put("つぉ", "tso");
        put("くぁ", "kwa", "qa"); put("くぃ", "qi", "kwi"); put("くぇ", "qe", "kwe"); put("くぉ", "qo", "kwo");
        put("ぐぁ", "gwa"); put("すぃ", "swi"); put("ずぃ", "zwi");
        put("でぇ", "dhe"); put("てぇ", "the"); put("ふゃ", "fya"); put("ふょ", "fyo");
    }
}
