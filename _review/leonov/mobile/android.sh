#!/bin/bash
set -euo pipefail
P=_review/leonov/mobile
mkdir -p /tmp/webview/{classes,dex}
(
cd /tmp/webview
TOOLS=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -n1)
JAR=$(ls -d "$ANDROID_HOME"/platforms/android-*/android.jar | grep -E 'android-[0-9]+/android.jar' | sort -V | tail -n1)
echo "INFO: $TOOLS $JAR"
cat > AndroidManifest.xml <<'END'
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="org.leonovstudy.test">
 <uses-sdk android:minSdkVersion="28" android:targetSdkVersion="34"/>
 <uses-permission android:name="android.permission.INTERNET"/>
 <application android:usesCleartextTraffic="true" android:theme="@android:style/Theme.Material.Light.NoActionBar">
  <activity android:name=".Main" android:exported="true"/>
 </application>
</manifest>
END
cat > Main.java <<'END'
package org.leonovstudy.test;
import android.webkit.WebView;
public class Main extends android.app.Activity {
 public void onCreate(android.os.Bundle state) {
  super.onCreate(state);
  WebView.setWebContentsDebuggingEnabled(true);
  WebView view = new WebView(this);
  view.getSettings().setJavaScriptEnabled(true);
  view.getSettings().setDomStorageEnabled(true);
  view.getSettings().setUseWideViewPort(true);
  view.setWebViewClient(new android.webkit.WebViewClient());
  setContentView(view);
  String url=getIntent().getDataString();
  if(url!=null && url.matches("http://localhost:8010/(phone|bench)[.]html")) view.loadUrl(url);
 }
}
END
javac -source 8 -target 8 -classpath "$JAR" -d classes Main.java
"$TOOLS/d8" --min-api 28 --lib "$JAR" --output dex classes/org/leonovstudy/test/Main.class
"$TOOLS/aapt" package -f -M AndroidManifest.xml -I "$JAR" -F out.apk
zip -q -j out.apk dex/classes.dex
keytool -genkeypair -keystore experiment.jks -alias temp -keyalg RSA -keysize 2048 -storepass android -keypass android -validity 1 -dname 'CN=Emulator'
"$TOOLS/apksigner" sign --ks experiment.jks --ks-pass pass:android out.apk
adb install -r out.apk
adb shell dumpsys webviewupdate | head -n 8
)
node "$P/run.cjs" android "$@"
