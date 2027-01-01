param(
  [string]$Version,
  [string]$OutDir=(Join-Path (Split-Path $PSScriptRoot) 'dist'),
  [switch]$Init,
  [switch]$Fixture
)
# Only the publisher needs the signing key. Clients ship with its public half.
$ErrorActionPreference='Stop'
$repo=Split-Path $PSScriptRoot
$utf8=[Text.UTF8Encoding]::new($false)
$public=Join-Path $repo 'src\publisher.xml'
$dir=Join-Path $env:LOCALAPPDATA 'LumaPublisher'
$keyPath=Join-Path $dir 'hot-v1.dpapi'
$rsa=[Security.Cryptography.RSACryptoServiceProvider]::new(3072)
$rsa.PersistKeyInCsp=$false
try {
 if ($Init) {
   if ($Fixture -or (Test-Path $public) -or (Test-Path $keyPath)){throw 'Signing identity already exists or invalid mode'}
   New-Item -ItemType Directory -Force $dir|Out-Null
   $key=[Security.Cryptography.ProtectedData]::Protect($rsa.ExportCspBlob($true),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)
   [IO.File]::WriteAllBytes($keyPath,$key)
   [IO.File]::WriteAllText($public,$rsa.ToXmlString($false),$utf8)
   return
 }
 if ($Version -notmatch '^[1-9][0-9]*\.[0-9]+\.[0-9]+$' -or [Version]$Version -le [Version]'7.5.3'){throw 'Expected a newer three-part version'}
 New-Item -ItemType Directory -Force -Path $OutDir|Out-Null
 if ($Fixture) {
   # Ephemeral test identity, trusted only in the corresponding QA executable.
   [IO.File]::WriteAllText((Join-Path $OutDir 'fixture.xml'),$rsa.ToXmlString($false),$utf8)
 } else {
   $key=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($keyPath),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)
   $rsa.ImportCspBlob($key)
   if ($rsa.ToXmlString($false) -cne [IO.File]::ReadAllText($public).Trim()){throw 'Wrong signing identity'}
 }
 $payload=Join-Path $OutDir ('candidate-'+[guid]::NewGuid().ToString('N')+'.json')
 try {
   node "$PSScriptRoot\hot-payload.cjs" $Version $payload
   if($LASTEXITCODE){throw 'Payload generation failed'}
   $content=[IO.File]::ReadAllText($payload)
   if($Fixture){
     $test=$content|ConvertFrom-Json
     $test.css+="`n:root{--qa-hot:72}"
     for($i=0;$i -lt $test.shaders.Count;$i++){$test.shaders[$i]+="`n// isolated QA update"}
     $content=ConvertTo-Json -InputObject $test -Depth 12 -Compress
   }
   foreach ($kind in $(if($Fixture){'valid','invalid'}else{'valid'})) {
     $body=$content
     if($kind -eq 'invalid'){
       $broken=$content|ConvertFrom-Json
       $broken.shaders[3]+="`nthis is invalid GLSL"
       $body=ConvertTo-Json -InputObject $broken -Depth 12 -Compress
     }
     $bytes=$utf8.GetBytes($body)
     $sig=$rsa.SignData($bytes,[Security.Cryptography.CryptoConfig]::MapNameToOID('SHA256'))
     $envelope='LUMA1'+[char]10+[Convert]::ToBase64String($sig)+[char]10+[Convert]::ToBase64String($bytes)
     if($envelope.Length -gt 1048576){throw 'Hot update exceeds limit'}
     $name=if($Fixture){"$kind.lumahot"}else{"Luma-Hot-7.5.3-v$Version.lumahot"}
     $dest=Join-Path $OutDir $name
     [IO.File]::WriteAllText($dest,$envelope,$utf8)
     Write-Output $dest
   }
 }finally{if(Test-Path -LiteralPath $payload){Remove-Item -LiteralPath $payload}}
}finally{$rsa.Dispose()}
