#!/bin/sh
# NEON//TYPER を起動する（macOS / Linux用）
# 初回は Maven と JavaFX の自動ダウンロードがあるので少し時間がかかる
cd "$(dirname "$0")" || exit 1
echo "NEON//TYPER を起動しています..."
sh ./mvnw -q javafx:run
