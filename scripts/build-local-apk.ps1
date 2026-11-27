param(
  [switch]$Universal
)

$ErrorActionPreference = "Stop"

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$jdk = if ($env:JAVA_HOME) { $env:JAVA_HOME } else { (Get-ChildItem "C:\Program Files\Eclipse Adoptium\jdk-17*" -ErrorAction SilentlyContinue | Select-Object -First 1).FullName }
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { "$env:LOCALAPPDATA\Android\Sdk" }

if (-not $jdk -or -not (Test-Path $jdk)) {
  throw "JDK 17 not found. Set JAVA_HOME or install EclipseAdoptium.Temurin.17.JDK."
}
if (-not (Test-Path $sdk)) {
  throw "Android SDK not found at $sdk. Set ANDROID_HOME."
}

$env:JAVA_HOME = $jdk
$env:ANDROID_HOME = $sdk
$env:Path = "$jdk\bin;$sdk\cmdline-tools\latest\bin;$sdk\platform-tools;$env:Path"

if (-not (Test-Path "$repoRoot\android")) {
  Push-Location $repoRoot
  npx expo prebuild --platform android --clean --no-install
  Pop-Location
}

$escapedSdk = $sdk -replace '\\','/'
Set-Content -Path "$repoRoot\android\local.properties" -Value "sdk.dir=$escapedSdk"

Push-Location "$repoRoot\android"
$gradleArgs = @("assembleRelease")
if (-not $Universal) {
  $gradleArgs += "-PreactNativeArchitectures=arm64-v8a"
}
& .\gradlew.bat @gradleArgs
$exitCode = $LASTEXITCODE
Pop-Location

if ($exitCode -ne 0) {
  exit $exitCode
}

New-Item -ItemType Directory -Force -Path "$repoRoot\dist" | Out-Null
Copy-Item -Force "$repoRoot\android\app\build\outputs\apk\release\app-release.apk" "$repoRoot\dist\bauhaus-launcher.apk"
Get-Item "$repoRoot\dist\bauhaus-launcher.apk" | Select-Object FullName, Length
