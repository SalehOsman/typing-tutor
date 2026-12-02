<#
.SYNOPSIS
    Generates GNU sha256sum-compatible SHA256SUMS.txt with LF line endings
    for all release artifact files in the specified directory using .NET BCL SHA256.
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

$sha256 = [System.Security.Cryptography.SHA256]::Create()
try {
    $lines = foreach ($file in $files) {
        $stream = [System.IO.File]::OpenRead($file.FullName)
        try {
            $hashBytes = $sha256.ComputeHash($stream)
        } finally {
            $stream.Dispose()
        }
        $hash = ([System.BitConverter]::ToString($hashBytes) -replace '-', '').ToLowerInvariant()
        "$hash  $($file.Name)"
    }
} finally {
    $sha256.Dispose()
}

$outPath = Join-Path $resolvedDir 'SHA256SUMS.txt'
$content = ($lines -join "`n") + "`n"
[System.IO.File]::WriteAllText($outPath, $content, [System.Text.Encoding]::ASCII)
Write-Host "Generated $outPath ($($files.Count) entries):"
$lines | ForEach-Object { Write-Host "  $_" }
