<#
.SYNOPSIS
    Verifies PE32/PE32+ static-CRT linkage for a Windows MSVC binary by checking
    that kernel32.dll is imported and zero dynamic VC++/WebView2 runtime DLLs
    (vcruntime140*, msvcp140*, concrt140*, vccorlib140*, webview2loader.dll) are present.
#>
param(
    [Parameter(Mandatory = $true)]
    [string]$Path
)

$ErrorActionPreference = 'Stop'

if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) {
    throw "Executable not found: $Path"
}

$bytes = [System.IO.File]::ReadAllBytes((Resolve-Path -LiteralPath $Path).Path)
if ($bytes.Length -lt 0x40 -or $bytes[0] -ne 0x4D -or $bytes[1] -ne 0x5A) {
    throw "Not a valid MZ executable: $Path"
}

$peOff = [uint64][BitConverter]::ToUInt32($bytes, 0x3C)
if (($peOff + 24) -gt $bytes.Length -or
    $bytes[$peOff] -ne 0x50 -or $bytes[$peOff + 1] -ne 0x45 -or
    $bytes[$peOff + 2] -ne 0 -or $bytes[$peOff + 3] -ne 0) {
    throw "Invalid PE signature in: $Path"
}

$numSections = [int][BitConverter]::ToUInt16($bytes, [int]($peOff + 6))
$optSize = [int][BitConverter]::ToUInt16($bytes, [int]($peOff + 20))
$optOff = [int]($peOff + 24)
if ($optSize -lt 2 -or ($optOff + $optSize) -gt $bytes.Length) {
    throw "Truncated or undersized PE optional header in: $Path"
}

$magic = [BitConverter]::ToUInt16($bytes, $optOff)
if ($magic -eq 0x20B -and $optSize -ge 128) {
    $numRvasOff = $optOff + 108
    $importDdOff = $optOff + 120
} elseif ($magic -eq 0x10B -and $optSize -ge 112) {
    $numRvasOff = $optOff + 92
    $importDdOff = $optOff + 104
} else {
    throw ("Unsupported PE optional header (magic=0x{0:x}, optSize={1}) in: {2}" -f $magic, $optSize, $Path)
}

$numRvas = [BitConverter]::ToUInt32($bytes, $numRvasOff)
if ($numRvas -lt 2) {
    throw "PE binary has fewer than 2 data directories (missing Import Directory): $Path"
}

$impRva = [uint64][BitConverter]::ToUInt32($bytes, $importDdOff)
$impSize = [uint64][BitConverter]::ToUInt32($bytes, $importDdOff + 4)
if ($impRva -eq 0 -or $impSize -eq 0) {
    throw "PE binary has empty Import Directory (missing kernel32.dll): $Path"
}

$secOff = $optOff + $optSize
if (($secOff + ($numSections * 40)) -gt $bytes.Length) {
    throw "Truncated PE section table in: $Path"
}

$sections = New-Object System.Collections.Generic.List[object]
for ($i = 0; $i -lt $numSections; $i++) {
    $s = $secOff + ($i * 40)
    $sections.Add([PSCustomObject]@{
        VirtualAddress   = [uint64][BitConverter]::ToUInt32($bytes, $s + 12)
        SizeOfRawData    = [uint64][BitConverter]::ToUInt32($bytes, $s + 16)
        PointerToRawData = [uint64][BitConverter]::ToUInt32($bytes, $s + 20)
    })
}

function Resolve-RvaToFileOffset {
    param([uint64]$Rva)
    foreach ($sec in $sections) {
        if ($Rva -ge $sec.VirtualAddress -and ($Rva - $sec.VirtualAddress) -lt $sec.SizeOfRawData) {
            $fileOff = $sec.PointerToRawData + ($Rva - $sec.VirtualAddress)
            if ($fileOff -lt $bytes.Length) {
                return [int]$fileOff
            }
        }
    }
    return $null
}

$impOff = Resolve-RvaToFileOffset -Rva $impRva
if ($null -eq $impOff) {
    throw ("Import directory RVA 0x{0:x} has no file mapping in: {1}" -f $impRva, $Path)
}
$impEnd = [int][Math]::Min([uint64]$bytes.Length, ([uint64]$impOff + $impSize))

$imports = New-Object System.Collections.Generic.List[string]
$descOff = $impOff
while (($descOff + 20) -le $impEnd) {
    $nameRva = [uint64][BitConverter]::ToUInt32($bytes, $descOff + 12)
    if ($nameRva -eq 0) {
        break
    }
    $nameOff = Resolve-RvaToFileOffset -Rva $nameRva
    if ($null -eq $nameOff) {
        throw ("Import DLL name RVA 0x{0:x} unmapped in: {1}" -f $nameRva, $Path)
    }
    $nulPos = [Array]::IndexOf($bytes, [byte]0, $nameOff)
    if ($nulPos -lt 0) {
        throw "Unterminated import DLL name in: $Path"
    }
    $dllName = [System.Text.Encoding]::ASCII.GetString($bytes, $nameOff, $nulPos - $nameOff).ToLowerInvariant()
    $imports.Add($dllName)
    $descOff += 20
}

if (-not ($imports -contains 'kernel32.dll')) {
    throw "Expected kernel32.dll in PE imports of $Path; found: $($imports -join ', ')"
}

$forbidden = $imports | Where-Object {
    $_ -match '^(?:vcruntime140|msvcp140|concrt140|vccorlib140)|^webview2loader\.dll$'
}
if ($forbidden) {
    throw "Forbidden dynamic VC++/WebView2 runtime DLL imports found in ${Path}: $($forbidden -join ', ')"
}

Write-Host "PE Import Verification PASSED for $Path ($($imports.Count) DLLs, kernel32.dll present, 0 forbidden VC++/WebView2 DLLs):"
$imports | ForEach-Object { Write-Host "  - $_" }
