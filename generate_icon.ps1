Add-Type -AssemblyName System.Drawing

$size = 256
$bmp = New-Object System.Drawing.Bitmap($size, $size)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic

$g.Clear([System.Drawing.Color]::Transparent)

# Rounded squircle background
$rect = New-Object System.Drawing.Rectangle(12, 12, 232, 232)
$brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, [System.Drawing.Color]::FromArgb(255, 12, 45, 105), [System.Drawing.Color]::FromArgb(255, 0, 120, 212), 45.0)

$path = New-Object System.Drawing.Drawing2D.GraphicsPath
$radius = 48
$d = $radius * 2
$path.AddArc(12, 12, $d, $d, 180, 90)
$path.AddArc(12 + 232 - $d, 12, $d, $d, 270, 90)
$path.AddArc(12 + 232 - $d, 12 + 232 - $d, $d, $d, 0, 90)
$path.AddArc(12, 12 + 232 - $d, $d, $d, 90, 90)
$path.CloseFigure()

$g.FillPath($brush, $path)

# Subtle highlight border
$pen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(100, 255, 255, 255), 3)
$g.DrawPath($pen, $path)

# Keyboard chassis
$kbdPath = New-Object System.Drawing.Drawing2D.GraphicsPath
$kr = 16
$kd = $kr * 2
$kbdPath.AddArc(36, 100, $kd, $kd, 180, 90)
$kbdPath.AddArc(36 + 184 - $kd, 100, $kd, $kd, 270, 90)
$kbdPath.AddArc(36 + 184 - $kd, 100 + 110 - $kd, $kd, $kd, 0, 90)
$kbdPath.AddArc(36, 100 + 110 - $kd, $kd, $kd, 90, 90)
$kbdPath.CloseFigure()

$kbdBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(235, 16, 24, 40))
$g.FillPath($kbdBrush, $kbdPath)
$kbdPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(140, 0, 160, 255), 2)
$g.DrawPath($kbdPen, $kbdPath)

# Draw keyboard keys
$keyBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(250, 40, 52, 75))
$homeRowBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 0, 140, 240))
$spaceBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 241, 196, 15))

# Row 1 keys
for ($i = 0; $i -lt 7; $i++) {
    $x = 48 + ($i * 23)
    $g.FillRectangle($keyBrush, $x, 112, 18, 14)
}

# Row 2 (Home row with glowing accent)
for ($i = 0; $i -lt 7; $i++) {
    $x = 48 + ($i * 23)
    $b = if ($i -eq 2 -or $i -eq 3 -or $i -eq 4) { $homeRowBrush } else { $keyBrush }
    $g.FillRectangle($b, $x, 134, 18, 14)
}

# Row 3
for ($i = 0; $i -lt 7; $i++) {
    $x = 48 + ($i * 23)
    $g.FillRectangle($keyBrush, $x, 156, 18, 14)
}

# Spacebar
$g.FillRectangle($spaceBrush, 76, 178, 104, 14)

# Arabic Letter 'ط' in top
$font = New-Object System.Drawing.Font('Arial', 38, [System.Drawing.FontStyle]::Bold)
$textBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 255, 255))
$format = New-Object System.Drawing.StringFormat
$format.Alignment = [System.Drawing.StringAlignment]::Center
$format.LineAlignment = [System.Drawing.StringAlignment]::Center
$g.DrawString([char]0x0637, $font, $textBrush, 128, 62, $format)

# Save PNG
$ms = New-Object System.IO.MemoryStream
$bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
$pngBytes = $ms.ToArray()
[System.IO.File]::WriteAllBytes('F:\arabictyping\assets\ui\app.png', $pngBytes)

# Create 256x256 modern ICO
$fs = [System.IO.File]::Create('F:\arabictyping\assets\ui\app.ico')
$bw = New-Object System.IO.BinaryWriter($fs)

# ICONDIR
$bw.Write([uint16]0)    # Reserved
$bw.Write([uint16]1)    # Type 1 = Icon
$bw.Write([uint16]1)    # 1 Image

# ICONDIRENTRY
$bw.Write([byte]0)      # Width (0 = 256)
$bw.Write([byte]0)      # Height (0 = 256)
$bw.Write([byte]0)      # ColorCount
$bw.Write([byte]0)      # Reserved
$bw.Write([uint16]1)    # Planes
$bw.Write([uint16]32)   # BitCount
$bw.Write([uint32]$pngBytes.Length) # BytesInRes
$bw.Write([uint32]22)   # ImageOffset = 6 + 16 = 22

# Write PNG Bytes
$bw.Write($pngBytes)
$bw.Close()
$fs.Close()

Write-Output "ICON_GENERATED_SUCCESSFULLY"
