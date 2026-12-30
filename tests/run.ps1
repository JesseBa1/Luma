param([ValidateSet('scenes','interface','displays','water','ground','editions','hot','smoke')][string]$Suite='interface')
$ErrorActionPreference='Stop'
$project=Split-Path $PSScriptRoot
$out=Join-Path ([IO.Path]::GetTempPath()) ("Luma-"+$Suite+"-"+[Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $out | Out-Null
Write-Output "Test directory $out"
Copy-Item -LiteralPath "$project\src" -Destination $out -Recurse
if($Suite -eq 'hot'){& "$project\tools\hot.ps1" -Version 7.5.2 -OutDir $out -Fixture}
if($Suite -eq 'smoke'){
  & "$out\src\build.ps1"
}else{
  if(Get-Command node -ErrorAction SilentlyContinue){
    node --check "$PSScriptRoot\$Suite.js"
    if($LASTEXITCODE){throw 'Test script syntax check failed'}
  }
  & "$project\src\build.ps1" -TestDir $out
  Copy-Item -LiteralPath "$PSScriptRoot\$Suite.js" -Destination "$out\test.js"
  if($Suite -eq 'displays'){
    # Simulate an upgrade from a version that let the user keep icons visible.
    New-Item -ItemType Directory -Path "$out\test-profile" -Force | Out-Null
    Set-Content -LiteralPath "$out\test-profile\show-desktop-icons" -Value '1'
  }
}
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /platform:x64 /codepage:65001 "/out:$out\Sandbox.exe" "$PSScriptRoot\Sandbox.cs"
if($LASTEXITCODE){throw 'Sandbox build failed'}
$p=Start-Process -FilePath "$out\Sandbox.exe" -WorkingDirectory $out -ArgumentList $Suite -WindowStyle Hidden -Wait -PassThru
if($p.ExitCode){throw "Isolated test failed with status $($p.ExitCode)"}
if($Suite -eq 'smoke'){
  if(Test-Path "$out\data\Luma.log"){throw "Inspect $out\data\Luma.log"}
}else{
  $log=Get-Content -LiteralPath "$out\test-profile\Luma.log" -Raw -Encoding UTF8
  if($log -match 'editor issue|editor error:' -or $log -notmatch 'editor (all verified|review all complete)'){throw "Inspect $out\test-profile\Luma.log"}
  if($Suite -eq 'scenes'){
    Push-Location $out
    try{
      python "$PSScriptRoot\verify.py"
      if($LASTEXITCODE){throw 'Video verification failed'}
    }finally{Pop-Location}
  }
}
Write-Output "Passed $Suite"
