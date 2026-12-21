param([string]$DataFolder, [string]$NodePath, [switch]$ConnectOnly, [switch]$VerifyOnly, [switch]$ReplaceKey, [switch]$ConfigureWebhook)
$ErrorActionPreference='Stop'
if (-not $DataFolder) {
    $base=[IO.Directory]::GetParent($PSScriptRoot)
    if ($base.Name -eq 'outputs') { $DataFolder=Join-Path $base.Parent.FullName 'work\DoneFirstPrivate' }
    else { $DataFolder=Join-Path $base.FullName 'DoneFirstPrivate' }
}
if (-not $NodePath) { $NodePath=(Get-Command node.exe -ErrorAction SilentlyContinue).Source }
if (-not $NodePath) { throw 'Install Node.js 24, then reopen the launcher.' }
if (-not (Test-Path -LiteralPath $NodePath -PathType Leaf)) { throw 'Install Node.js 24 before starting.' }
Add-Type -AssemblyName System.Security
$credential=Join-Path $DataFolder 'stripe-test.protected'
$dataKey=Join-Path $DataFolder 'families.protected'
$signingKey=Join-Path $DataFolder 'webhook-test.protected'
function Protect-LocalTestValue([string]$Text) {
    [Security.Cryptography.ProtectedData]::Protect([Text.Encoding]::UTF8.GetBytes($Text),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)
}
function Read-LocalTestValue([string]$Path) {
    [Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($Path),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser))
}
function Test-SandboxConnection([string]$Key) {
    if($Key -cnotmatch '^[sr]k_test_[A-Za-z0-9]{12,}$'){return $false}
    try {
        $result=Invoke-RestMethod -Uri 'https://api.stripe.com/v1/checkout/sessions?limit=1' -Headers @{Authorization=('Bearer '+$Key)} -MaximumRedirection 0 -TimeoutSec 12 -Method Get
        return ($result.object -eq 'list' -and ($result.data.Count -eq 0 -or $result.data[0].livemode -eq $false))
    } catch { return $false }
}
if($VerifyOnly){
    if((Test-Path -LiteralPath $credential) -and (Test-SandboxConnection (Read-LocalTestValue $credential))){Write-Output 'Stripe sandbox verified.';exit 0}
    Write-Output 'Stripe sandbox not verified.';exit 1
}
if($ReplaceKey -or -not (Test-Path -LiteralPath $credential)){
    Add-Type -AssemblyName System.Windows.Forms
    Add-Type -AssemblyName System.Drawing
    [Windows.Forms.Application]::EnableVisualStyles()
    $window=New-Object Windows.Forms.Form
    $window.Text='DoneFirst | Stripe sandbox setup'
    $window.StartPosition='CenterScreen'
    $window.ClientSize=New-Object Drawing.Size(550,338)
    $window.FormBorderStyle='FixedDialog'
    $window.MaximizeBox=$false
    $window.Font=New-Object Drawing.Font('Segoe UI',10)
    function Add-SetupControl($Type,$Text,$Left,$Top,$Width,$Height){
        $item=New-Object ('Windows.Forms.'+$Type)
        $item.Text=$Text
        $item.SetBounds($Left,$Top,$Width,$Height)
        $window.Controls.Add($item)
        return $item
    }
    $heading=Add-SetupControl 'Label' 'Connect DoneFirst to a Stripe sandbox' 22 16 505 38
    $heading.Font=New-Object Drawing.Font('Segoe UI',15,[Drawing.FontStyle]::Bold)
    $about=Add-SetupControl 'Label' 'Use a restricted test key from your DoneFirst sandbox. DoneFirst checks the key directly with Stripe, then saves it encrypted for this Windows user. No actual payments are made.' 24 61 500 69
    $label=Add-SetupControl 'Label' 'Stripe test key (sk_test_ or rk_test_)' 24 136 495 25
    $box=Add-SetupControl 'TextBox' '' 25 165 500 30
    $box.UseSystemPasswordChar=$true
    $box.MaxLength=300
    $status=Add-SetupControl 'Label' 'Never enter a live key, password, card number or bank details.' 24 205 505 65
    $status.ForeColor=[Drawing.Color]::DarkSlateGray
    $verify=Add-SetupControl 'Button' 'Verify and connect' 322 274 200 42
    $cancel=Add-SetupControl 'Button' 'Cancel' 199 274 110 42
    $cancel.DialogResult=[Windows.Forms.DialogResult]::Cancel
    $window.AcceptButton=$verify
    $window.CancelButton=$cancel
    $verify.Add_Click({
        $verify.Enabled=$false
        $status.Text='Checking sandbox access with Stripe...'
        $window.Refresh()
        try {
            if(-not (Test-SandboxConnection $box.Text.Trim())){
                $status.Text='Could not verify sandbox access. Check the test key, the Checkout Sessions read permission, and your connection.'
                return
            }
            [IO.Directory]::CreateDirectory($DataFolder) | Out-Null
            [IO.File]::WriteAllBytes($credential,(Protect-LocalTestValue $box.Text.Trim()))
            $window.DialogResult=[Windows.Forms.DialogResult]::OK
            $window.Close()
        }catch{$status.Text='The local encrypted settings could not be saved.'}
        finally{$box.Clear();$verify.Enabled=$true}
    })
    $result=$window.ShowDialog()
    $window.Dispose()
    if($result -ne [Windows.Forms.DialogResult]::OK){Write-Output 'Setup canceled.';exit 2}
    Write-Output 'Stripe sandbox verified and saved for the current Windows user.'
}
if($ConfigureWebhook){
    $entry=Read-Host 'Stripe sandbox listener signing secret (masked)' -AsSecureString
    try {
        $value=[Net.NetworkCredential]::new('', $entry).Password.Trim()
        if($value -cnotmatch '^whsec_[A-Za-z0-9_]{12,}$'){throw 'Use a Stripe webhook signing secret.'}
        [IO.File]::WriteAllBytes($signingKey,(Protect-LocalTestValue $value))
    } finally { $value=$null; $entry.Dispose() }
}
if($ConnectOnly){exit 0}
if(-not (Test-Path -LiteralPath $dataKey)){
    $random=New-Object byte[] 32
    $rng=[Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($random)
    $rng.Dispose()
    [IO.File]::WriteAllBytes($dataKey,(Protect-LocalTestValue ([BitConverter]::ToString($random).Replace('-',''))))
}
$env:DAYKEY_DB=Join-Path $DataFolder 'sandbox.sqlite'
$env:ORIGIN='http://127.0.0.1:4351'
$env:PORT='4351'
$env:STRIPE_TEST_SECRET=Read-LocalTestValue $credential
$env:DONEFIRST_DATA_KEY=Read-LocalTestValue $dataKey
try {
    if(-not (Test-SandboxConnection $env:STRIPE_TEST_SECRET)){throw 'Stripe sandbox unavailable. Check the network or run Start Stripe Sandbox.cmd --replace to change the saved key.'}
    if(Test-Path -LiteralPath $signingKey){$env:STRIPE_WEBHOOK_SECRET=Read-LocalTestValue $signingKey}
    if(-not $env:STRIPE_WEBHOOK_SECRET){
        Write-Output 'Local checkout testing only. Set up signed webhooks with --webhook for renewals and delayed payments.'
    }
    & $NodePath (Join-Path $PSScriptRoot 'server.js')
} finally {
    $env:STRIPE_WEBHOOK_SECRET=$null
    $env:STRIPE_TEST_SECRET=$null
    $env:DONEFIRST_DATA_KEY=$null
}
