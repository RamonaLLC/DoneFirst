param([switch]$CheckOnly)
$ErrorActionPreference='Stop'
$root=Split-Path (Split-Path $PSScriptRoot)
$adb=Join-Path $root 'work/google-android-sdk/platform-tools/adb.exe'
$apk=Join-Path $root 'outputs/DoneFirst-Android-Beta.apk'
$private=Join-Path $root 'work/usb-private'
$portForwarded=$false
if(!(Test-Path "$private/device.protected")){throw 'Run this launcher in the original DoneFirst workspace on the test PC.'}
if(!$CheckOnly){
 $usb=(& $adb -d get-state 2>$null)
 if($LASTEXITCODE -ne 0 -or $usb -ne 'device'){throw 'Connect one dedicated Android phone by USB. Enable USB debugging and approve this computer on the phone. Then reopen this launcher.'}
 $sdk=(& $adb -d shell getprop ro.build.version.sdk)
 if($LASTEXITCODE -ne 0 -or [int]$sdk -lt 29){throw 'Android 10 or later is required.'}
 $answer=Read-Host 'Install or update DoneFirst USB on the connected test phone? Type Y to install, or press Enter to use an existing installation'
 if($answer -eq 'Y'){
  & $adb -d install -r $apk
  if($LASTEXITCODE -ne 0){throw 'Android could not install the beta. Check the prompt on the phone.'}
 }
 $present=(& $adb -d shell pm path family.daykey.usbbeta)
 if(!$present){throw 'DoneFirst USB is not installed. Restart the launcher and type Y to install.'}
 $routes=(& $adb -d reverse --list)
 if(!($routes -match '\btcp:4322 tcp:4322\s*$')){
  & $adb -d reverse --no-rebind tcp:4322 tcp:4322
  if($LASTEXITCODE -ne 0){throw 'Could not establish the private USB connection. Reconnect the cable and retry.'}
  $portForwarded=$true
 }
}
try{
 $encrypted=Get-Content -LiteralPath "$private/device.protected"|ConvertTo-SecureString
 $env:DF_USB_TEST=[System.Net.NetworkCredential]::new('',$encrypted).Password
 if($CheckOnly){ & node.exe "$PSScriptRoot/usb-beta.js" --check }
 else{ & node.exe "$PSScriptRoot/usb-beta.js" }
 if($LASTEXITCODE -ne 0){throw 'The USB session stopped. Check that ports 4321 and 4322 are free.'}
}finally{
 $env:DF_USB_TEST=$null
 if($portForwarded){ & $adb -d reverse --remove tcp:4322 }
}
