#Requires -Version 5.1
<#
.SYNOPSIS
  Builds Nightshift and creates the shareable release files in dist\:
  a portable zip, an NSIS installer (if makensis is available), and SHA256SUMS.txt.
.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File packaging\release.ps1
.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File packaging\release.ps1 -SkipBuild -SkipInstaller
#>
param([switch]$SkipBuild, [switch]$SkipInstaller, [switch]$RequireInstaller)
$ErrorActionPreference = 'Stop'

$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

# Use the project-local toolchain when present (see dev.cmd); otherwise use cargo on PATH (CI).
if (Test-Path "$Root\.tools\cargo\bin\cargo.exe") {
  $env:RUSTUP_HOME = "$Root\.tools\rustup"
  $env:CARGO_HOME = "$Root\.tools\cargo"
  $env:PATH = "$env:CARGO_HOME\bin;$Root\.tools\mingw64\bin;$env:PATH"
}

$manifest = Get-Content "$Root\Cargo.toml" -Raw
if ($manifest -notmatch '(?m)^version\s*=\s*"([^"]+)"') { throw "Cannot read version from Cargo.toml" }
$Version = $Matches[1]
Write-Host "Nightshift $Version"

if (-not $SkipBuild) {
  & cargo build --release --locked
  if ($LASTEXITCODE -ne 0) { throw "cargo build failed ($LASTEXITCODE)" }
}
$Exe = "$Root\target\release\nightshift.exe"
if (-not (Test-Path $Exe)) { throw "Built executable not found: $Exe" }

$Dist = "$Root\dist"
$Stage = "$Dist\portable"
if (Test-Path $Stage) { Remove-Item -Recurse -Force $Stage }
New-Item -ItemType Directory -Force $Stage, "$Stage\connector" | Out-Null

Copy-Item $Exe "$Stage\Nightshift.exe"
Copy-Item "$Root\packaging\icon.ico" $Stage
Copy-Item "$Root\README.md" $Stage
Copy-Item "$Root\LICENSE" $Stage
Copy-Item "$Root\connector\index.ts" "$Stage\connector"

# Include the license text of the actual locked dependency versions.
$metadata = & cargo metadata --locked --format-version 1 --filter-platform x86_64-pc-windows-msvc
if ($LASTEXITCODE) { throw 'Cannot resolve third-party notices' }
$notices = foreach ($pkg in (($metadata | ConvertFrom-Json).packages | Sort-Object name)) {
  if (-not $pkg.source) { continue }
  $dir = Split-Path -Parent $pkg.manifest_path
  $licenses = @(Get-ChildItem -LiteralPath $dir -File | Where-Object { $_.Name -in @('LICENSE-MIT','License.md','LICENSE-UNICODE','NOTICE') })
  if (-not $licenses -or $pkg.license -notmatch 'MIT') { throw "Review license for $($pkg.name)" }
  "## $($pkg.name) $($pkg.version) ($($pkg.license))"
  foreach ($license in $licenses) { Get-Content -LiteralPath $license.FullName -Raw -Encoding UTF8 }
}
$notices | Set-Content -Encoding UTF8 "$Stage\THIRD-PARTY.txt"

$Portable = "$Dist\Nightshift-$Version-windows-x64-portable.zip"
if (Test-Path $Portable) { Remove-Item -Force $Portable }
Compress-Archive -Path "$Stage\*" -DestinationPath $Portable
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [IO.Compression.ZipFile]::OpenRead($Portable)
try {
  $entry = $zip.GetEntry("Nightshift.exe")
  if (-not $entry) { throw "Missing portable executable" }
  $stream = $entry.Open()
  try {
    if ((Get-FileHash -InputStream $stream).Hash -ne (Get-FileHash $Exe).Hash) {
      throw "Portable executable differs from release build"
    }
  } finally { $stream.Dispose() }
} finally { $zip.Dispose() }
Write-Host "Portable: $Portable"

$Installer = $null
if (-not $SkipInstaller) {
  $makensisPath = $null
  $cmd = Get-Command makensis -ErrorAction SilentlyContinue
  if ($cmd) { $makensisPath = $cmd.Source }
  if (-not $makensisPath) {
    foreach ($candidate in @("$env:ProgramFiles\NSIS\makensis.exe", "${env:ProgramFiles(x86)}\NSIS\makensis.exe")) {
      if ($candidate -and (Test-Path $candidate)) { $makensisPath = $candidate; break }
    }
  }
  if ($makensisPath) {
    # Fetch pinned dependencies on a clean checkout using Nightshift's built-in verifier.
    # Use Start-Process -Wait because Nightshift.exe is a Windows GUI-subsystem binary.
    $voiceProc = Start-Process -FilePath $Exe -ArgumentList "--install-voice", "--voice-dir", "`"$Root`"" -Wait -NoNewWindow -PassThru
    if ($voiceProc.ExitCode -ne 0) { throw "nightshift --install-voice failed ($($voiceProc.ExitCode))" }
    & $makensisPath "/DVERSION=$Version" "$Root\packaging\Nightshift.nsi"
    if ($LASTEXITCODE -ne 0) { throw "makensis failed ($LASTEXITCODE)" }
    $Installer = "$Dist\Nightshift-Setup-$Version.exe"
    if (-not (Test-Path $Installer)) { throw "Missing NSIS installer" }
    Write-Host "Installer: $Installer"
  } elseif ($RequireInstaller) {
    throw "makensis not found and -RequireInstaller was specified."
  } else {
    Write-Warning "makensis not found - skipping installer. Install NSIS (https://nsis.sourceforge.io) to build it."
  }
}

$files = @($Portable) + @($Installer | Where-Object { $_ })
$lines = foreach ($f in $files) {
  $hash = (Get-FileHash $f -Algorithm SHA256).Hash.ToLowerInvariant()
  "$hash  $(Split-Path -Leaf $f)"
}
$lines | Set-Content -Encoding ascii "$Dist\SHA256SUMS.txt"
Write-Host "Release executable SHA-256: $((Get-FileHash $Exe).Hash)"
Write-Host "Checksums: $Dist\SHA256SUMS.txt"
