#!/usr/bin/env bash
# Local Android build using the user-level toolchain at /tmp/opencode/toolchain
# (JDK 17 + Gradle 8.9 + Android platform 35 / build-tools 34 — no root, no apt).
#
# Network note: dl.google.com is 404 through this proxy; an init script routes
# Maven to the reachable Aliyun mirror. SDK binaries came from the Tencent mirror.
set -e

TC=/tmp/opencode/toolchain
export JAVA_HOME="$TC/jdk"
export ANDROID_HOME="$TC/android-sdk"
export PATH="$JAVA_HOME/bin:$PATH"
cd "$(dirname "$0")/../native-android"

CMD="${1:-assembleDebug}"
for target in $CMD; do
  "$TC/gradle/bin/gradle" ":app:$target" \
    --no-daemon \
    --init-script "$TC/mirror.gradle" \
    --stacktrace
done
