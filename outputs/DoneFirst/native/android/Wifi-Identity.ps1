# Windows-only local identity for this private build. No system trust settings are changed.
function Get-DoneFirstWifiIdentity([string]$PrivateFolder,[switch]$Create){
 $store=Join-Path $PrivateFolder 'root.pfx'
 $protection=Join-Path $PrivateFolder 'password.protected'
 if(!(Test-Path -LiteralPath $store)){
   if(!$Create -or (Test-Path -LiteralPath $protection)){throw 'This APK needs the original private Wi-Fi identity on the build PC.'}
   New-Item -Path $PrivateFolder -ItemType Directory -Force|Out-Null
   $password=[Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
   $rsa=[Security.Cryptography.RSA]::Create(3072)
   $request=[Security.Cryptography.X509Certificates.CertificateRequest]::new('CN=DoneFirst Local Android Beta',$rsa,[Security.Cryptography.HashAlgorithmName]::SHA256,[Security.Cryptography.RSASignaturePadding]::Pkcs1)
   $request.CertificateExtensions.Add([Security.Cryptography.X509Certificates.X509BasicConstraintsExtension]::new($true,$true,0,$true))
   $request.CertificateExtensions.Add([Security.Cryptography.X509Certificates.X509KeyUsageExtension]::new([Security.Cryptography.X509Certificates.X509KeyUsageFlags]::KeyCertSign,$true))
   $request.CertificateExtensions.Add([Security.Cryptography.X509Certificates.X509SubjectKeyIdentifierExtension]::new($request.PublicKey,$false))
   $root=$request.CreateSelfSigned([DateTimeOffset]::UtcNow.AddMinutes(-10),[DateTimeOffset]::UtcNow.AddYears(3))
   [IO.File]::WriteAllBytes($store,$root.Export([Security.Cryptography.X509Certificates.X509ContentType]::Pfx,$password))
   ConvertTo-SecureString $password -AsPlainText -Force | ConvertFrom-SecureString | Set-Content -LiteralPath $protection
   $root.Dispose();$rsa.Dispose()
 }
 $secure=Get-Content -LiteralPath $protection|ConvertTo-SecureString
 $password=[Net.NetworkCredential]::new('',$secure).Password
 $root=[Security.Cryptography.X509Certificates.X509Certificate2]::new($store,$password,[Security.Cryptography.X509Certificates.X509KeyStorageFlags]::EphemeralKeySet)
 return @{Root=$root;Password=$password}
}
function New-DoneFirstMobileTls([hashtable]$Identity,[string]$LocalAddress){
 $rsa=[Security.Cryptography.RSA]::Create(2048)
 $request=[Security.Cryptography.X509Certificates.CertificateRequest]::new("CN=$LocalAddress",$rsa,[Security.Cryptography.HashAlgorithmName]::SHA256,[Security.Cryptography.RSASignaturePadding]::Pkcs1)
 $names=[Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder]::new()
 $names.AddIpAddress([Net.IPAddress]::Parse($LocalAddress))
 $request.CertificateExtensions.Add($names.Build())
 $request.CertificateExtensions.Add([Security.Cryptography.X509Certificates.X509BasicConstraintsExtension]::new($false,$false,0,$true))
 $usage=[Security.Cryptography.OidCollection]::new()
 [void]$usage.Add([Security.Cryptography.Oid]::new('1.3.6.1.5.5.7.3.1'))
 $request.CertificateExtensions.Add([Security.Cryptography.X509Certificates.X509EnhancedKeyUsageExtension]::new($usage,$false))
 $start=[DateTimeOffset]::UtcNow.AddMinutes(-5)
 $leaf=$request.Create($Identity.Root,$start,[DateTimeOffset]::UtcNow.AddDays(7),[Security.Cryptography.RandomNumberGenerator]::GetBytes(16))
 $cert=[Security.Cryptography.X509Certificates.RSACertificateExtensions]::CopyWithPrivateKey($leaf,$rsa)
 try{return [Convert]::ToBase64String($cert.Export([Security.Cryptography.X509Certificates.X509ContentType]::Pfx,$Identity.Password))}
 finally{$cert.Dispose();$leaf.Dispose();$rsa.Dispose()}
}
