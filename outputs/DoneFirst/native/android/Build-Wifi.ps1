# Run from the project workspace. Private connection files stay outside the distributed source.
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
$jdk=Resolve-Path 'work/jdk-17.0.21.1+2/bin'
$tools=Resolve-Path 'work/android-16'
$lib=Resolve-Path 'work/android-36/android.jar'
$src=Resolve-Path 'outputs/DoneFirst/native/android/app/src/main'
$build=Join-Path (Resolve-Path 'work') 'wifi-build'
$private=Join-Path (Resolve-Path 'work') 'wifi-private'
New-Item -ItemType Directory -Force -Path $private,"$build/res","$build/res/raw","$build/classes","$build/dex","$build/generated" | Out-Null
Copy-Item "$src/res/*" -Destination "$build/res" -Recurse -Force
. "$PSScriptRoot/Wifi-Identity.ps1"
$identity=Get-DoneFirstWifiIdentity -PrivateFolder $private -Create
[IO.File]::WriteAllText("$build/res/raw/wifi_ca.pem",$identity.Root.ExportCertificatePem())
$identity.Root.Dispose()
New-Item -ItemType Directory -Force -Path "$build/assets" | Out-Null
Copy-Item -LiteralPath 'outputs/DoneFirst/index.html' -Destination "$build/assets/index.html" -Force
$env:DF_WIFI_SIGN=$identity.Password
try{
 if (!(Test-Path -LiteralPath "$private/signing.p12")){
   & "$jdk/keytool.exe" -genkeypair -keystore "$private/signing.p12" -storetype PKCS12 -alias android -storepass:env DF_WIFI_SIGN -keyalg RSA -keysize 3072 -validity 3650 -dname "CN=DoneFirst Android Private Beta"
 }
}finally{$env:DF_WIFI_SIGN=$null}
Set-Content -LiteralPath "$build/res/xml/wifi_security.xml" -Encoding utf8 -Value '<network-security-config><base-config cleartextTrafficPermitted="false"><trust-anchors><certificates src="@raw/wifi_ca"/></trust-anchors></base-config></network-security-config>'
$manifest=Get-Content -Raw -LiteralPath "$src/AndroidManifest.xml"
$manifest=$manifest.Replace('<manifest ','<manifest package="family.daykey.wifi" android:versionCode="9" android:versionName="0.9-wifi" ').Replace('  <uses-permission android:name="android.permission.INTERNET"/>','  <uses-sdk android:minSdkVersion="29" android:targetSdkVersion="36"/><uses-permission android:name="android.permission.INTERNET"/>')
$manifest=$manifest.Replace('android:name=".','android:name="family.daykey.app.').Replace('android:label="DoneFirst"','android:label="DoneFirst Wi-Fi" android:networkSecurityConfig="@xml/wifi_security"')
$manifest=$manifest.Replace('<activity android:name="family.daykey.app.MainActivity" android:exported="true"', '<activity android:name="family.daykey.app.MainActivity" android:exported="false" android:windowSoftInputMode="adjustResize"/><activity android:name="family.daykey.app.WifiEntry" android:exported="true"')
Set-Content -LiteralPath "$build/AndroidManifest.xml" -Value $manifest -Encoding utf8
& "$tools/aapt2.exe" compile --dir "$build/res" -o "$build/resources.zip"
& "$tools/aapt2.exe" link -o "$build/unsigned.apk" -I $lib --manifest "$build/AndroidManifest.xml" --java "$build/generated" --custom-package family.daykey.app -A "$build/assets" "$build/resources.zip"
$files=Get-ChildItem "$src/java","$build/generated" -Filter '*.java' -Recurse -File | Select-Object -ExpandProperty FullName
& "$jdk/javac.exe" --release 17 -encoding UTF-8 -classpath $lib -d "$build/classes" $files
& "$jdk/jar.exe" cf "$build/classes.jar" -C "$build/classes" .
& "$jdk/java.exe" -cp "$tools/lib/d8.jar" com.android.tools.r8.D8 --lib $lib --min-api 29 --output "$build/dex" "$build/classes.jar"
& "$jdk/jar.exe" uf "$build/unsigned.apk" -C "$build/dex" classes.dex
& "$tools/zipalign.exe" -f 4 "$build/unsigned.apk" "$build/aligned.apk"
$env:DF_WIFI_SIGN=$identity.Password
try{
 & "$jdk/java.exe" -jar "$tools/lib/apksigner.jar" sign --ks "$private/signing.p12" --ks-pass env:DF_WIFI_SIGN --v4-signing-enabled false --out "outputs/DoneFirst-Android-WiFi.apk" "$build/aligned.apk"
}finally{$env:DF_WIFI_SIGN=$null}

Write-Host 'Packaged DoneFirst-Android-WiFi.apk'
