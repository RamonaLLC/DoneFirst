# Run from the project workspace. Private connection files stay outside the distributed source.
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
$jdk=Resolve-Path 'work/jdk-17.0.21.1+2/bin'
$tools=Resolve-Path 'work/android-16'
$lib=Resolve-Path 'work/android-36/android.jar'
$src=Resolve-Path 'outputs/DoneFirst/native/android/app/src/main'
$build=Join-Path (Resolve-Path 'work') 'usb-build'
$private=Join-Path (Resolve-Path 'work') 'usb-private'
New-Item -ItemType Directory -Force -Path $private,"$build/res","$build/res/raw","$build/classes","$build/dex","$build/generated" | Out-Null
Copy-Item "$src/res/*" -Destination "$build/res" -Recurse -Force
if (!(Test-Path -LiteralPath "$private/device.protected")){
  if(Test-Path -LiteralPath "$private/device.p12"){throw 'Restore the existing private certificate password.'}
  $key=[Convert]::ToHexString([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
  ConvertTo-SecureString -String $key -AsPlainText -Force | ConvertFrom-SecureString | Set-Content -LiteralPath "$private/device.protected"
}
$encrypted=Get-Content "$private/device.protected" | ConvertTo-SecureString
$env:DF_USB_TEST=[System.Net.NetworkCredential]::new('',$encrypted).Password
try{
 if (!(Test-Path -LiteralPath "$private/device.p12")){
   & "$jdk/keytool.exe" -genkeypair -keystore "$private/device.p12" -storetype PKCS12 -alias usb -storepass:env DF_USB_TEST -keyalg RSA -keysize 3072 -validity 365 -dname "CN=DoneFirst USB Test" -ext "SAN=IP:127.0.0.1" -ext "EKU=serverAuth"
 }
 & "$jdk/keytool.exe" -exportcert -keystore "$private/device.p12" -storepass:env DF_USB_TEST -alias usb -rfc -file "$build/res/raw/usb_test.pem"
 if (!(Test-Path -LiteralPath "$private/signing.p12")){
   & "$jdk/keytool.exe" -genkeypair -keystore "$private/signing.p12" -storetype PKCS12 -alias android -storepass:env DF_USB_TEST -keyalg RSA -keysize 3072 -validity 3650 -dname "CN=DoneFirst Android Test"
 }
}finally{$env:DF_USB_TEST=$null}
Set-Content -LiteralPath "$build/res/xml/usb_security.xml" -Encoding utf8 -Value '<network-security-config><base-config cleartextTrafficPermitted="false"><trust-anchors><certificates src="@raw/usb_test"/></trust-anchors></base-config></network-security-config>'
Set-Content -LiteralPath "$build/res/values/config.xml" -Encoding utf8 -Value '<resources><string name="origin" translatable="false">https://127.0.0.1:4322</string></resources>'
$manifest=Get-Content -Raw -LiteralPath "$src/AndroidManifest.xml"
$manifest=$manifest.Replace('<manifest ','<manifest package="family.daykey.usbbeta" android:versionCode="5" android:versionName="0.5-usb" ').Replace('  <uses-permission android:name="android.permission.INTERNET"/>','  <uses-sdk android:minSdkVersion="29" android:targetSdkVersion="36"/><uses-permission android:name="android.permission.INTERNET"/>')
$manifest=$manifest.Replace('android:name=".','android:name="family.daykey.app.').Replace('android:label="DoneFirst"','android:label="DoneFirst USB" android:networkSecurityConfig="@xml/usb_security"')
Set-Content -LiteralPath "$build/AndroidManifest.xml" -Value $manifest -Encoding utf8
& "$tools/aapt2.exe" compile --dir "$build/res" -o "$build/resources.zip"
& "$tools/aapt2.exe" link -o "$build/unsigned.apk" -I $lib --manifest "$build/AndroidManifest.xml" --java "$build/generated" --custom-package family.daykey.app "$build/resources.zip"
$files=Get-ChildItem "$src/java","$build/generated" -Filter '*.java' -Recurse -File | Select-Object -ExpandProperty FullName
& "$jdk/javac.exe" --release 17 -encoding UTF-8 -classpath $lib -d "$build/classes" $files
& "$jdk/jar.exe" cf "$build/classes.jar" -C "$build/classes" .
& "$jdk/java.exe" -cp "$tools/lib/d8.jar" com.android.tools.r8.D8 --lib $lib --min-api 29 --output "$build/dex" "$build/classes.jar"
& "$jdk/jar.exe" uf "$build/unsigned.apk" -C "$build/dex" classes.dex
& "$tools/zipalign.exe" -f 4 "$build/unsigned.apk" "$build/aligned.apk"
$env:DF_USB_TEST=[System.Net.NetworkCredential]::new('',$encrypted).Password
try{
 & "$jdk/java.exe" -jar "$tools/lib/apksigner.jar" sign --ks "$private/signing.p12" --ks-pass env:DF_USB_TEST --v4-signing-enabled false --out "outputs/DoneFirst-Android-Beta.apk" "$build/aligned.apk"
}finally{$env:DF_USB_TEST=$null}
Write-Host 'Packaged DoneFirst-Android-Beta.apk'
