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

# Use a temporary short drive letter (L:) so Windows ninja.exe stays well under the 260-char MAX_PATH limit
$drive = "L:"
if (Test-Path "$drive\") {
  subst $drive /d | Out-Null
}
subst $drive $repoRoot

try {
  if (-not (Test-Path "$drive\android")) {
    Push-Location "$drive\"
    npx expo prebuild --platform android --clean --no-install
    Pop-Location
  }

  $escapedSdk = $sdk -replace '\\','/'
  Set-Content -Path "$drive\android\local.properties" -Value "sdk.dir=$escapedSdk"

  # Clear any stale .cxx build metadata with long paths
  if (Test-Path "$drive\android\app\.cxx") {
    Remove-Item -Recurse -Force "$drive\android\app\.cxx"
  }

  Push-Location "$drive\android"
  .\gradlew.bat assembleRelease
  $exitCode = $LASTEXITCODE
  Pop-Location

  if ($exitCode -ne 0) {
    exit $exitCode
  }

  New-Item -ItemType Directory -Force -Path "$repoRoot\dist" | Out-Null
  Copy-Item -Force "$drive\android\app\build\outputs\apk\release\app-release.apk" "$repoRoot\dist\bauhaus-launcher.apk"
  Get-Item "$repoRoot\dist\bauhaus-launcher.apk" | Select-Object FullName, Length
} finally {
  if (Test-Path "$drive\") {
    subst $drive /d | Out-Null
  }
}
