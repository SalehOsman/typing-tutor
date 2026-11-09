# Generate Typing Tutor Keyboard Icon
# Produces:
# - assets/icon/keyboard-icon.svg (editable vector source)
# - assets/ui/app.png (256x256 PNG)
# - assets/ui/app.ico (multi-resolution ICO: 16, 20, 24, 32, 48, 64, 256)

Add-Type -AssemblyName System.Drawing

$repoRoot = Split-Path -Parent $PSScriptRoot
if (-not $repoRoot) { $repoRoot = (Get-Location).Path }

$assetsUi = Join-Path $repoRoot "assets\ui"
$assetsIcon = Join-Path $repoRoot "assets\icon"

if (-not (Test-Path $assetsIcon)) {
    New-Item -ItemType Directory -Path $assetsIcon -Force | Out-Null
}

$svgPath = Join-Path $assetsIcon "keyboard-icon.svg"
$pngPath = Join-Path $assetsUi "app.png"
$icoPath = Join-Path $assetsUi "app.ico"

# 1. Generate clean Fluent Keyboard SVG (Source of Truth)
$svgContent = @'
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0c2d69" />
      <stop offset="100%" stop-color="#0078d4" />
    </linearGradient>
    <linearGradient id="chassisGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#1e293b" />
      <stop offset="100%" stop-color="#0f172a" />
    </linearGradient>
    <filter id="shadow" x="-10%" y="-10%" width="120%" height="120%">
      <feDropShadow dx="0" dy="4" stdDeviation="6" flood-opacity="0.3" />
    </filter>
  </defs>

  <!-- Squircle Base -->
  <rect x="12" y="12" width="232" height="232" rx="52" fill="url(#bgGrad)" filter="url(#shadow)" stroke="rgba(255,255,255,0.3)" stroke-width="3" />

  <!-- Keyboard Chassis -->
  <rect x="36" y="52" width="184" height="152" rx="20" fill="url(#chassisGrad)" stroke="#38bdf8" stroke-width="2.5" />

  <!-- Function / Number Row (Row 1) -->
  <g fill="#334155">
    <rect x="48" y="66" width="20" height="18" rx="4" />
    <rect x="73" y="66" width="20" height="18" rx="4" />
    <rect x="98" y="66" width="20" height="18" rx="4" />
    <rect x="123" y="66" width="20" height="18" rx="4" />
    <rect x="148" y="66" width="20" height="18" rx="4" />
    <rect x="173" y="66" width="35" height="18" rx="4" fill="#475569" />
  </g>

  <!-- Top Letter Row (Row 2) -->
  <g fill="#334155">
    <rect x="48" y="90" width="28" height="20" rx="4" fill="#475569" />
    <rect x="81" y="90" width="20" height="20" rx="4" />
    <rect x="106" y="90" width="20" height="20" rx="4" />
    <rect x="131" y="90" width="20" height="20" rx="4" />
    <rect x="156" y="90" width="20" height="20" rx="4" />
    <rect x="181" y="90" width="27" height="20" rx="4" />
  </g>

  <!-- Home Row (Row 3 - Primary Accent) -->
  <g>
    <rect x="48" y="116" width="32" height="20" rx="4" fill="#475569" />
    <rect x="85" y="116" width="20" height="20" rx="4" fill="#0284c7" />
    <rect x="110" y="116" width="20" height="20" rx="4" fill="#38bdf8" />
    <rect x="135" y="116" width="20" height="20" rx="4" fill="#38bdf8" />
    <rect x="160" y="116" width="20" height="20" rx="4" fill="#0284c7" />
    <rect x="185" y="116" width="23" height="20" rx="4" fill="#475569" />
  </g>

  <!-- Bottom Row (Row 4) -->
  <g fill="#334155">
    <rect x="48" y="142" width="38" height="20" rx="4" fill="#475569" />
    <rect x="91" y="142" width="20" height="20" rx="4" />
    <rect x="116" y="142" width="20" height="20" rx="4" />
    <rect x="141" y="142" width="20" height="20" rx="4" />
    <rect x="166" y="142" width="42" height="20" rx="4" fill="#475569" />
  </g>

  <!-- Spacebar Row (Row 5) -->
  <g>
    <rect x="48" y="168" width="24" height="20" rx="4" fill="#475569" />
    <rect x="77" y="168" width="22" height="20" rx="4" fill="#475569" />
    <rect x="104" y="168" width="80" height="20" rx="5" fill="#f59e0b" />
    <rect x="189" y="168" width="19" height="20" rx="4" fill="#475569" />
  </g>
</svg>
'@

[System.IO.File]::WriteAllText($svgPath, $svgContent, [System.Text.Encoding]::UTF8)

# 2. Helper to draw bitmap at any scale
function Render-KeyboardIcon([int]$targetSize) {
    $bmp = New-Object System.Drawing.Bitmap($targetSize, $targetSize)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)

    $scale = $targetSize / 256.0

    # Squircle Background
    $rX = 12 * $scale
    $rY = 12 * $scale
    $rW = 232 * $scale
    $rH = 232 * $scale
    $radius = [Math]::Max(2, (48 * $scale))
    $d = $radius * 2

    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $path.AddArc($rX, $rY, $d, $d, 180, 90)
    $path.AddArc($rX + $rW - $d, $rY, $d, $d, 270, 90)
    $path.AddArc($rX + $rW - $d, $rY + $rH - $d, $d, $d, 0, 90)
    $path.AddArc($rX, $rY + $rH - $d, $d, $d, 90, 90)
    $path.CloseFigure()

    $rectF = New-Object System.Drawing.RectangleF($rX, $rY, $rW, $rH)
    $bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rectF, [System.Drawing.Color]::FromArgb(255, 12, 45, 105), [System.Drawing.Color]::FromArgb(255, 0, 120, 212), 45.0)
    $g.FillPath($bgBrush, $path)

    if ($targetSize -ge 24) {
        $pen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(100, 255, 255, 255), [Math]::Max(1.0, 3.0 * $scale))
        $g.DrawPath($pen, $path)
        $pen.Dispose()
    }

    # Keyboard chassis
    $cX = 36 * $scale
    $cY = 52 * $scale
    $cW = 184 * $scale
    $cH = 152 * $scale
    $cRadius = [Math]::Max(2, (18 * $scale))
    $cd = $cRadius * 2

    $kbdPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $kbdPath.AddArc($cX, $cY, $cd, $cd, 180, 90)
    $kbdPath.AddArc($cX + $cW - $cd, $cY, $cd, $cd, 270, 90)
    $kbdPath.AddArc($cX + $cW - $cd, $cY + $cH - $cd, $cd, $cd, 0, 90)
    $kbdPath.AddArc($cX, $cY + $cH - $cd, $cd, $cd, 90, 90)
    $kbdPath.CloseFigure()

    $kbdBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(245, 15, 23, 42))
    $g.FillPath($kbdBrush, $kbdPath)

    if ($targetSize -ge 20) {
        $kbdPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(200, 56, 189, 248), [Math]::Max(1.0, 2.5 * $scale))
        $g.DrawPath($kbdPen, $kbdPath)
        $kbdPen.Dispose()
    }

    # Keys
    $keyNormal = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(250, 51, 65, 85))
    $keyMod = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(250, 71, 85, 105))
    $keyHomeAccent = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 56, 189, 248))
    $keyHomeBase = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 2, 132, 199))
    $keySpace = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 245, 158, 11))

    function Fill-KbdKey($kx, $ky, $kw, $kh, $brush) {
        $rx = $kx * $scale
        $ry = $ky * $scale
        $rw = [Math]::Max(1.0, $kw * $scale)
        $rh = [Math]::Max(1.0, $kh * $scale)
        $g.FillRectangle($brush, [float]$rx, [float]$ry, [float]$rw, [float]$rh)
    }

    # Row 1 (66)
    Fill-KbdKey 48 66 20 18 $keyNormal
    Fill-KbdKey 73 66 20 18 $keyNormal
    Fill-KbdKey 98 66 20 18 $keyNormal
    Fill-KbdKey 123 66 20 18 $keyNormal
    Fill-KbdKey 148 66 20 18 $keyNormal
    Fill-KbdKey 173 66 35 18 $keyMod

    # Row 2 (90)
    Fill-KbdKey 48 90 28 20 $keyMod
    Fill-KbdKey 81 90 20 20 $keyNormal
    Fill-KbdKey 106 90 20 20 $keyNormal
    Fill-KbdKey 131 90 20 20 $keyNormal
    Fill-KbdKey 156 90 20 20 $keyNormal
    Fill-KbdKey 181 90 27 20 $keyNormal

    # Row 3 Home Row (116)
    Fill-KbdKey 48 116 32 20 $keyMod
    Fill-KbdKey 85 116 20 20 $keyHomeBase
    Fill-KbdKey 110 116 20 20 $keyHomeAccent
    Fill-KbdKey 135 116 20 20 $keyHomeAccent
    Fill-KbdKey 160 116 20 20 $keyHomeBase
    Fill-KbdKey 185 116 23 20 $keyMod

    # Row 4 (142)
    Fill-KbdKey 48 142 38 20 $keyMod
    Fill-KbdKey 91 142 20 20 $keyNormal
    Fill-KbdKey 116 142 20 20 $keyNormal
    Fill-KbdKey 141 142 20 20 $keyNormal
    Fill-KbdKey 166 142 42 20 $keyMod

    # Row 5 Space (168)
    Fill-KbdKey 48 168 24 20 $keyMod
    Fill-KbdKey 77 168 22 20 $keyMod
    Fill-KbdKey 104 168 80 20 $keySpace
    Fill-KbdKey 189 168 19 20 $keyMod

    $g.Dispose()
    return $bmp
}

# 2b. High-contrast simplified variant for small icon sizes (16, 20, 24 px)
# Uses fewer, larger keys and a light keyboard silhouette on the vibrant blue tile
function Render-KeyboardIconSmall([int]$targetSize) {
    $bmp = New-Object System.Drawing.Bitmap($targetSize, $targetSize)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)

    # 1. Squircle background (Blue tile)
    $pad = [Math]::Max(1.0, [float]($targetSize * 0.0625))
    $sqW = [float]($targetSize - (2 * $pad))
    $sqRadius = [Math]::Max(2.0, [float]($targetSize * 0.20))
    $sqD = $sqRadius * 2

    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $path.AddArc([float]$pad, [float]$pad, [float]$sqD, [float]$sqD, 180, 90)
    $path.AddArc([float]($pad + $sqW - $sqD), [float]$pad, [float]$sqD, [float]$sqD, 270, 90)
    $path.AddArc([float]($pad + $sqW - $sqD), [float]($pad + $sqW - $sqD), [float]$sqD, [float]$sqD, 0, 90)
    $path.AddArc([float]$pad, [float]($pad + $sqW - $sqD), [float]$sqD, [float]$sqD, 90, 90)
    $path.CloseFigure()

    $rectF = New-Object System.Drawing.RectangleF([float]$pad, [float]$pad, [float]$sqW, [float]$sqW)
    $bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
        $rectF,
        [System.Drawing.Color]::FromArgb(255, 12, 45, 105),
        [System.Drawing.Color]::FromArgb(255, 0, 120, 212),
        45.0
    )
    $g.FillPath($bgBrush, $path)

    # 2. Light keyboard silhouette chassis
    $cX = [float]($targetSize * 0.125)
    $cY = [float]($targetSize * 0.20)
    $cW = [float]($targetSize * 0.75)
    $cH = [float]($targetSize * 0.60)
    $cRad = [Math]::Max(1.5, [float]($targetSize * 0.10))
    $cDia = $cRad * 2

    $kbdPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $kbdPath.AddArc($cX, $cY, $cDia, $cDia, 180, 90)
    $kbdPath.AddArc([float]($cX + $cW - $cDia), $cY, $cDia, $cDia, 270, 90)
    $kbdPath.AddArc([float]($cX + $cW - $cDia), [float]($cY + $cH - $cDia), $cDia, $cDia, 0, 90)
    $kbdPath.AddArc($cX, [float]($cY + $cH - $cDia), $cDia, $cDia, 90, 90)
    $kbdPath.CloseFigure()

    # White / high-contrast light chassis
    $kbdBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 248, 250, 252))
    $g.FillPath($kbdBrush, $kbdPath)

    # Subtle 0.75px chassis contour
    $kbdBorder = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(220, 226, 232, 240), 0.75)
    $g.DrawPath($kbdBorder, $kbdPath)
    $kbdBorder.Dispose()

    # 3. High-contrast keys (3 rows, fewer & larger)
    $brushDark = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 15, 23, 42))   # Dark slate
    $brushAccent = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 2, 132, 199)) # Blue accent
    $brushSpace = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 245, 158, 11)) # Amber accent

    $innerX = [float]($cX + ($targetSize * 0.07))
    $innerY = [float]($cY + ($targetSize * 0.08))
    $innerW = [float]($cW - ($targetSize * 0.14))
    $rowH = [float]($cH * 0.22)
    $gapY = [float]($cH * 0.08)

    # Row 1: 3 keys (Dark slate)
    $r1Y = $innerY
    $gapX = [float]($targetSize * 0.05)
    $k1W = [float](($innerW - (2 * $gapX)) / 3.0)
    for ($i = 0; $i -lt 3; $i++) {
        $kx = [float]($innerX + ($i * ($k1W + $gapX)))
        $g.FillRectangle($brushDark, [float]$kx, [float]$r1Y, [float]$k1W, [float]$rowH)
    }

    # Row 2: 3 keys (Accent blue - home row)
    $r2Y = [float]($r1Y + $rowH + $gapY)
    for ($i = 0; $i -lt 3; $i++) {
        $kx = [float]($innerX + ($i * ($k1W + $gapX)))
        $b = if ($i -eq 1) { $brushDark } else { $brushAccent }
        $g.FillRectangle($b, [float]$kx, [float]$r2Y, [float]$k1W, [float]$rowH)
    }

    # Row 3: Spacebar row (Mod key + Spacebar + Mod key)
    $r3Y = [float]($r2Y + $rowH + $gapY)
    $modW = [float]($innerW * 0.20)
    $spcW = [float]($innerW * 0.50)
    $spcX = [float]($innerX + $modW + $gapX)
    $mod2X = [float]($spcX + $spcW + $gapX)

    $g.FillRectangle($brushDark, [float]$innerX, [float]$r3Y, [float]$modW, [float]$rowH)
    $g.FillRectangle($brushSpace, [float]$spcX, [float]$r3Y, [float]$spcW, [float]$rowH)
    $g.FillRectangle($brushDark, [float]$mod2X, [float]$r3Y, [float]$modW, [float]$rowH)

    $brushDark.Dispose()
    $brushAccent.Dispose()
    $brushSpace.Dispose()
    $kbdBrush.Dispose()
    $bgBrush.Dispose()
    $path.Dispose()
    $kbdPath.Dispose()
    $g.Dispose()

    return $bmp
}

# 3. Save 256x256 PNG
$bmp256 = Render-KeyboardIcon 256
$bmp256.Save($pngPath, [System.Drawing.Imaging.ImageFormat]::Png)
$bmp256.Dispose()

# 4. Generate Multi-Size ICO (16, 20, 24, 32, 48, 64, 256)
$sizes = @(16, 20, 24, 32, 48, 64, 256)
$pngImages = @()

foreach ($sz in $sizes) {
    $b = if ($sz -le 24) { Render-KeyboardIconSmall $sz } else { Render-KeyboardIcon $sz }
    $ms = New-Object System.IO.MemoryStream
    $b.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $pngImages += ,@($sz, $ms.ToArray())
    $b.Dispose()
    $ms.Dispose()
}

$fs = [System.IO.File]::Create($icoPath)
$bw = New-Object System.IO.BinaryWriter($fs)

# ICONDIR header
$bw.Write([uint16]0)                # Reserved
$bw.Write([uint16]1)                # Type = 1 (Icon)
$bw.Write([uint16]$pngImages.Count) # Image count

$headerSize = 6 + ($pngImages.Count * 16)
$currentOffset = $headerSize

# Directory entries
foreach ($img in $pngImages) {
    $sz = $img[0]
    $data = $img[1]
    $bWidth = if ($sz -ge 256) { [byte]0 } else { [byte]$sz }
    $bHeight = if ($sz -ge 256) { [byte]0 } else { [byte]$sz }

    $bw.Write($bWidth)
    $bw.Write($bHeight)
    $bw.Write([byte]0)              # Color count
    $bw.Write([byte]0)              # Reserved
    $bw.Write([uint16]1)            # Color planes
    $bw.Write([uint16]32)           # Bits per pixel
    $bw.Write([uint32]$data.Length) # Image size in bytes
    $bw.Write([uint32]$currentOffset) # Offset

    $currentOffset += $data.Length
}

# Image raw bytes
foreach ($img in $pngImages) {
    $data = $img[1]
    $bw.Write($data)
}

$bw.Flush()
$bw.Close()
$fs.Close()

Write-Host "Successfully generated:"
Write-Host "  SVG: $svgPath"
Write-Host "  PNG: $pngPath"
Write-Host "  ICO: $icoPath (Sizes: $($sizes -join ', '))"
