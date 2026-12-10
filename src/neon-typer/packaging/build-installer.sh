#!/bin/sh
# ==========================================================================
#  NEON//TYPER の macOS / Linux 用パッケージを作る
#   必要なもの: JDK 17 以上（jpackage が入っている）
#   macOS … .dmg を作る（配るなら Apple の署名・公証が必要。README 参照）
#   Linux … インストール不要のフォルダ版（app-image）を作る
#  できたものは target/installer に入る。
# ==========================================================================
set -e
cd "$(dirname "$0")/.."
NAME=NEON-TYPER
VERSION=1.1.0

echo "[1/3] build..."
sh ./mvnw -B -q -DskipTests package

echo "[2/3] collect files..."
rm -rf target/dist target/installer
mkdir -p target/dist/libs
cp target/neon-typer-$VERSION.jar target/dist/
cp target/libs/*.jar target/dist/libs/

echo "[3/3] jpackage..."
case "$(uname)" in
  Darwin) TYPE=dmg;       ICON=packaging/icon.icns ;;
  *)      TYPE=app-image; ICON=packaging/icon.png ;;
esac
jpackage --type $TYPE --name $NAME --app-version $VERSION --vendor "NEON//TYPER Team" \
  --description "Neon typing game" --input target/dist --main-jar neon-typer-$VERSION.jar \
  --main-class com.neontyper.Launcher --icon $ICON --java-options -Dfile.encoding=UTF-8 \
  --add-modules java.base,java.desktop,java.logging,java.xml,java.naming,jdk.unsupported,java.net.http,jdk.crypto.ec \
  --jlink-options "--strip-debug --no-header-files --no-man-pages --strip-native-commands" \
  --dest target/installer
echo "できました: target/installer"
