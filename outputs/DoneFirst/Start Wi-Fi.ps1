$ErrorActionPreference='Stop'
. "$PSScriptRoot/native/android/Wifi-Identity.ps1"
$folder=Join-Path (Split-Path (Split-Path $PSScriptRoot)) 'work/wifi-private'
$networks=@(Get-NetConnectionProfile -ErrorAction SilentlyContinue|Where-Object {$_.NetworkCategory -eq 'Private' -and $_.IPv4Connectivity -ne 'Disconnected'}|ForEach-Object {
 $connection=$_
 Get-NetIPAddress -AddressFamily IPv4 -InterfaceIndex $connection.InterfaceIndex -AddressState Preferred -ErrorAction SilentlyContinue|Where-Object {$_.IPAddress -match '^(10\.|172\.(1[6-9]|2[0-9]|3[01])\.|192\.168\.)'}|ForEach-Object {
   [pscustomobject]@{Name=$connection.InterfaceAlias;IP=$_.IPAddress}
 }
})
if(!$networks.Count){throw 'No private home network is available. Use a trusted private network or use the offline preview.'}
Write-Host 'DoneFirst Wi-Fi for Android'
Write-Host 'Choose the private home network shared with your Android. Only use this on a network you trust.'
for($i=0;$i -lt $networks.Count;$i++){ Write-Host "$($i+1). $($networks[$i].Name)  $($networks[$i].IP)" }
$selection=Read-Host 'Enter its number to start the private family service or press Enter to cancel'
if(!$selection){return}
if($selection -notmatch '^[1-9]\d?$' -or [int]$selection -gt $networks.Count){throw 'Choose a number from the list.'}
$addr=$networks[([int]$selection-1)].IP
$identity=Get-DoneFirstWifiIdentity -PrivateFolder $folder
try{
 $env:DF_WIFI_TLS=New-DoneFirstMobileTls -Identity $identity -LocalAddress $addr
 $env:DF_WIFI_SECRET=$identity.Password
 $env:DF_WIFI_HOST=$addr
 & node.exe "$PSScriptRoot/wifi-beta.js"
}finally{
 $env:DF_WIFI_TLS=$null;$env:DF_WIFI_SECRET=$null;$env:DF_WIFI_HOST=$null
 $identity.Root.Dispose()
}
