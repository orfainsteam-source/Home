#!/usr/bin/env bash
# ساخت APK سرایار بدون Gradle، فقط با ابزارهای Android SDK (aapt2، d8، zipalign، apksigner).
# امضا:
#   - اگر SARAYAR_KEYSTORE_B64 و SARAYAR_KS_PASS تنظیم شده باشند (Secrets در GitHub)، با کلید انتشار امضا می‌شود.
#   - وگرنه با کلید آزمایشی dev.jks (فقط برای تست؛ برای انتشار در بازار استفاده نکنید).
set -euo pipefail
cd "$(dirname "$0")"
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
BT="$SDK/build-tools/$(ls "$SDK/build-tools" | sort -V | tail -1)"
PLAT="$(ls "$SDK/platforms" | grep -E '^android-[0-9]+$' | sort -V | tail -1)"
JAR="$SDK/platforms/$PLAT/android.jar"
VCODE="${VERSION_CODE:-1}"
VNAME="${VERSION_NAME:-2.0.$VCODE}"
OUT="${OUT_APK:-build/sarayar.apk}"
echo "build-tools: $BT  platform: $PLAT  version: $VNAME ($VCODE)"

rm -rf build && mkdir -p build/gen/ir/sarayar/app build/classes build/dex build/assets
cp -r ../www build/assets/www
cat > build/gen/ir/sarayar/app/BuildInfo.java <<JAVA
package ir.sarayar.app;
final class BuildInfo { static final String VERSION = "$VNAME"; }
JAVA

"$BT/aapt2" compile --dir res -o build/res.zip
"$BT/aapt2" link -o build/base.apk -I "$JAR" --manifest AndroidManifest.xml \
  --min-sdk-version 24 --target-sdk-version 35 --version-code "$VCODE" --version-name "$VNAME" \
  -A build/assets --java build/gen build/res.zip
javac -source 8 -target 8 -bootclasspath "$JAR" -classpath "$JAR" -encoding UTF-8 -nowarn -d build/classes \
  $(find src build/gen -name '*.java')
"$BT/d8" --release --lib "$JAR" --min-api 24 --output build/dex $(find build/classes -name '*.class')
cp build/base.apk build/unsigned.apk
(cd build/dex && zip -q -j ../unsigned.apk classes.dex)
"$BT/zipalign" -p -f 4 build/unsigned.apk build/aligned.apk

if [ -n "${SARAYAR_KEYSTORE_B64:-}" ] && [ -n "${SARAYAR_KS_PASS:-}" ]; then
  echo "$SARAYAR_KEYSTORE_B64" | base64 -d > build/release.jks
  KS=build/release.jks; PASS="$SARAYAR_KS_PASS"; ALIAS="${SARAYAR_KEY_ALIAS:-sarayar}"
  echo "signing with RELEASE key"
else
  KS=dev.jks; PASS=sarayar-dev; ALIAS=dev
  echo "signing with DEV key (test builds only)"
fi
mkdir -p "$(dirname "$OUT")"
"$BT/apksigner" sign --ks "$KS" --ks-pass "pass:$PASS" --key-pass "pass:$PASS" --ks-key-alias "$ALIAS" --out "$OUT" build/aligned.apk
rm -f build/release.jks
"$BT/apksigner" verify --print-certs "$OUT" | head -3
ls -la "$OUT"
