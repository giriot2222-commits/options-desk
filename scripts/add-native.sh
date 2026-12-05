#!/usr/bin/env bash
# Adds the optional "keep running in the background" Android foreground service.
# If anything fails, the original Android files are restored so the normal APK still builds.
set -e
A=android/app/src/main; J=$A/java/com/optionsdesk/app; B=android/.native-backup
mkdir -p "$B"
cp "$A/AndroidManifest.xml" "$B/AndroidManifest.xml"
cp "$J/MainActivity.java" "$B/MainActivity.java"
trap 'bash scripts/remove-native.sh' ERR
cp resources/native/java/*.java "$J/"
python3 scripts/patch_manifest.py "$A/AndroidManifest.xml"
echo "background service added"
