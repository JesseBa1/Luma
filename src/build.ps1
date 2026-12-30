param([string]$Sdk=(Join-Path ([System.IO.Path]::GetTempPath()) 'LumaSDK\1.0.3351.48'),[string]$TestDir="")
$ErrorActionPreference='Stop'
$base=Split-Path $PSScriptRoot
$out=$base
$pub=Join-Path $PSScriptRoot 'publisher.xml'
if($TestDir -and (Test-Path "$TestDir\fixture.xml")){$pub=Join-Path $TestDir 'fixture.xml'}
$flags=@("/resource:$pub,Luma.publisher")
if ($TestDir){
    $out=$TestDir
    New-Item -ItemType Directory -Force -Path $out | Out-Null
    $flags+= '/define:QA'
}
if (!(Test-Path "$Sdk\lib\net462\Microsoft.Web.WebView2.Core.dll")){
    $zip="$Sdk.zip"
    New-Item -ItemType Directory -Force $Sdk | Out-Null
    Invoke-WebRequest 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.3351.48/microsoft.web.webview2.1.0.3351.48.nupkg' -OutFile $zip
    if((Get-FileHash $zip).Hash -ne 'AD98E9D951361E62B6EDC137273EC1787242C5C28539C1A101F98A1E07D060F9'){throw 'SDK hash mismatch'}
    Expand-Archive -LiteralPath $zip -DestinationPath $Sdk -Force
}
foreach($name in 'Core','WinForms'){
    Copy-Item "$Sdk\lib\net462\Microsoft.Web.WebView2.$name.dll" $out -Force
    $flags+="/reference:$out\Microsoft.Web.WebView2.$name.dll"
}
Copy-Item "$Sdk\runtimes\win-x64\native\WebView2Loader.dll" $out -Force
foreach ($name in 'LICENSE','NOTICE'){Copy-Item "$Sdk\$name.txt" "$out\WebView2-$name.txt" -Force}
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /reference:System.Management.dll /reference:System.Net.Http.dll /reference:System.Web.Extensions.dll /optimize+ /codepage:65001 "/out:$out\Luma.exe" "/win32icon:$PSScriptRoot\luma.ico" @flags "$PSScriptRoot\Luma.cs" "$PSScriptRoot\Desktop.cs" "$PSScriptRoot\DisplayTarget.cs" "$PSScriptRoot\Playback.cs" "$PSScriptRoot\Update.cs" "$PSScriptRoot\HotUpdate.cs"
if($LASTEXITCODE){throw 'build failed'}
