package com.neontyper.core;

/**
 * 出題する1単語。
 * display: 画面に大きく出す文字（漢字など）
 * reading: 実際に打つ元になる読み（日本語はひらがな、英語は単語そのもの）
 */
public record Word(String display, String reading) {
}
