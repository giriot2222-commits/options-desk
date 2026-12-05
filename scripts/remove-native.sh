#!/usr/bin/env bash
A=android/app/src/main; J=$A/java/com/optionsdesk/app; B=android/.native-backup
[ -f "$B/AndroidManifest.xml" ] && cp "$B/AndroidManifest.xml" "$A/AndroidManifest.xml"
[ -f "$B/MainActivity.java" ] && cp "$B/MainActivity.java" "$J/MainActivity.java"
rm -f "$J/KeepAliveService.java" "$J/KeepAlivePlugin.java"
echo "background service removed"
