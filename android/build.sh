#!/usr/bin/env bash
# 사용법: android/build.sh <debug|release>
# Gradle 없이 SDK 도구(aapt2, javac, d8, zipalign, apksigner)를 직접 호출해 APK를 만든다.
# SKIP_WEB=1을 주면 이미 만든 dist를 그대로 쓴다.
set -euo pipefail

VARIANT="${1:-}"
case "$VARIANT" in
  debug|release) ;;
  *) echo "사용법: $0 <debug|release>" >&2; exit 2 ;;
esac

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(dirname "$HERE")"
OUT="$HERE/build/$VARIANT"
KEYDIR="$HOME/.config/lights-out-ops"

export JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk}"
SDK="${ANDROID_SDK_ROOT:-/opt/homebrew/share/android-commandlinetools}"
BT="$SDK/build-tools/36.1.0"
ANDROID_JAR="$SDK/platforms/android-36/android.jar"
for f in "$BT/aapt2" "$BT/d8" "$BT/zipalign" "$BT/apksigner" "$ANDROID_JAR" "$JAVA_HOME/bin/keytool"; do
  [ -e "$f" ] || { echo "없는 파일: $f" >&2; exit 1; }
done
export PATH="$JAVA_HOME/bin:$PATH"

if [ -z "${SKIP_WEB:-}" ]; then (cd "$ROOT" && npm run build); fi
[ -f "$ROOT/dist/index.html" ] || { echo "dist가 없습니다. 먼저 npm run build를 실행하세요" >&2; exit 1; }

APP_ID="io.github.joshyeom.lightsout"
if [ "$VARIANT" = debug ]; then
  PACKAGE="$APP_ID.debug"; LABEL="소등 (dev)"; DEBUG=true; D8_MODE=--debug
else
  PACKAGE="$APP_ID"; LABEL="소등"; DEBUG=false; D8_MODE=--release
fi

# 서명 키는 프로젝트 밖에 둔다. 없으면 만든다. 비밀번호는 출력하지 않는다.
KEYSTORE="$KEYDIR/$VARIANT.keystore"
PASSFILE="$KEYDIR/$VARIANT.pass"
if [ ! -f "$KEYSTORE" ] || [ ! -f "$PASSFILE" ]; then
  [ ! -f "$KEYSTORE" ] || { echo "키스토어는 있는데 비밀번호 파일이 없습니다: $PASSFILE" >&2; exit 1; }
  (
    umask 077
    mkdir -p "$KEYDIR"
    openssl rand -hex 16 | tr -d '\n' > "$PASSFILE"
    keytool -genkeypair -keystore "$KEYSTORE" -storetype PKCS12 \
      -storepass:file "$PASSFILE" -keypass:file "$PASSFILE" \
      -alias lights-out -keyalg RSA -keysize 2048 -validity 10000 \
      -dname "CN=Lights Out $VARIANT" >/dev/null 2>&1
  )
  echo "새 $VARIANT 키스토어를 만들었습니다: $KEYSTORE"
fi

PKG_DIR=io/github/joshyeom/lightsout
rm -rf "$OUT"
mkdir -p "$OUT/gen/res/values" "$OUT/gen/src/$PKG_DIR" "$OUT/classes" "$OUT/dex" "$OUT/compiled" "$OUT/assets"
cp -R "$ROOT/dist" "$OUT/assets/www"
find "$OUT/assets" -name '.*' -type f -delete

sed -e "s|@PACKAGE@|$PACKAGE|g" "$HERE/AndroidManifest.xml.in" > "$OUT/gen/AndroidManifest.xml"
cat > "$OUT/gen/res/values/strings.xml" <<EOF
<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">$LABEL</string>
</resources>
EOF
cat > "$OUT/gen/src/$PKG_DIR/Config.java" <<EOF
package io.github.joshyeom.lightsout;

final class Config {
    static final boolean DEBUG = $DEBUG;
    private Config() {}
}
EOF

# 리소스 컴파일과 링크
"$BT/aapt2" compile --dir "$HERE/res" -o "$OUT/compiled/res.zip"
"$BT/aapt2" compile --dir "$OUT/gen/res" -o "$OUT/compiled/strings.zip"
"$BT/aapt2" link -o "$OUT/base.apk" -I "$ANDROID_JAR" \
  --manifest "$OUT/gen/AndroidManifest.xml" -A "$OUT/assets" -0 ogg -0 woff2 \
  --min-sdk-version 30 --target-sdk-version 36 \
  "$OUT/compiled/res.zip" "$OUT/compiled/strings.zip"

# 자바 컴파일과 dex 변환
javac --release 17 -Xlint:-options -cp "$ANDROID_JAR" -d "$OUT/classes" \
  "$HERE/src/$PKG_DIR"/*.java "$OUT/gen/src/$PKG_DIR/Config.java"
find "$OUT/classes" -name '*.class' -print0 | xargs -0 "$BT/d8" $D8_MODE --lib "$ANDROID_JAR" --min-api 30 --output "$OUT/dex"

# APK 조립, 정렬, 서명
cp "$OUT/base.apk" "$OUT/unaligned.apk"
(cd "$OUT/dex" && zip -q "$OUT/unaligned.apk" classes.dex)
"$BT/zipalign" -f -p 4 "$OUT/unaligned.apk" "$OUT/aligned.apk"
FINAL="$HERE/build/lights-out-$VARIANT.apk"
rm -f "$FINAL"
"$BT/apksigner" sign --ks "$KEYSTORE" --ks-pass "file:$PASSFILE" --out "$FINAL" "$OUT/aligned.apk"
"$BT/apksigner" verify "$FINAL"
rm -rf "$OUT/assets" "$OUT/unaligned.apk" "$OUT/aligned.apk" "$OUT/base.apk"
echo "완료: $FINAL ($(du -h "$FINAL" | cut -f1))"
