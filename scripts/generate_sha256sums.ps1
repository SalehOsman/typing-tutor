<#
.SYNOPSIS
    Generates GNU sha256sum-compatible SHA256SUMS.txt with LF line endings
    for all release artifact files in the specified directory.
#>
param(
    [Parameter(Mandatory = $true)]
    [string]$Directory
)

$ErrorActionPreference = 'Stop'

if (-not (Test-Path -LiteralPath $Directory -PathType Container)) {
    throw "Directory not found: $Directory"
}

$resolvedDir = (Resolve-Path -LiteralPath $Directory).Path
$files = Get-ChildItem -LiteralPath $resolvedDir -File |
    Where-Object { $_.Name -ne 'SHA256SUMS.txt' } |
    Sort-Object Name

if (-not $files) {
    throw "No release artifact files found in: $resolvedDir"
}

$lines = foreach ($file in $files) {
    $hash = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
    "$hash  $($file.Name)"
}

$outPath = Join-Path $resolvedDir 'SHA256SUMS.txt'
$content = ($lines -join "`n") + "`n"
[System.IO.File]::WriteAllText($outPath, $content, [System.Text.Encoding]::ASCII)
Write-Host "Generated $outPath ($($files.Count) entries):"
$lines | ForEach-Object { Write-Host "  $_" }
