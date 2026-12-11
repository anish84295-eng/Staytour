# Staytour: makes the 6 demo photos wide (3:2) and light (1600px).
# Originals are kept safe in C:\dev\Staytour-originals (run again any time).
# To move the crop up or down for one photo, change its number below:
# 0 = take the top part, 0.5 = middle, 1 = bottom part.
Add-Type -AssemblyName System.Drawing

$dir = 'C:\dev\Staytour\frontend\public\images'
$bak = 'C:\dev\Staytour-originals'
$anchors = @{
  'stay-1.jpg' = 0.5
  'stay-2.jpg' = 0.5
  'stay-3.jpg' = 0.5
  'stay-4.jpg' = 0.5
  'stay-5.jpg' = 0.5
  'stay-6.jpg' = 0.5
}

if (-not (Test-Path $bak)) { New-Item -ItemType Directory -Path $bak | Out-Null }
$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$ep = New-Object System.Drawing.Imaging.EncoderParameters 1
$ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]85)

foreach ($name in ($anchors.Keys | Sort-Object)) {
  $live = Join-Path $dir $name
  $orig = Join-Path $bak $name
  if (-not (Test-Path $orig)) { Copy-Item $live $orig }

  $src = [System.Drawing.Image]::FromFile($orig)
  $w = $src.Width; $h = $src.Height
  $cw = $w; $ch = [int][math]::Floor($w / 1.5)
  if ($ch -gt $h) { $ch = $h; $cw = [int][math]::Floor($h * 1.5) }
  $x = [int][math]::Floor(($w - $cw) / 2)
  $y = [int][math]::Floor(($h - $ch) * $anchors[$name])

  $bmp = New-Object System.Drawing.Bitmap 1600, 1067
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $dest = New-Object System.Drawing.Rectangle 0, 0, 1600, 1067
  $g.DrawImage($src, $dest, $x, $y, $cw, $ch, [System.Drawing.GraphicsUnit]::Pixel)
  $g.Dispose(); $src.Dispose()

  $tmp = Join-Path $dir ($name + '.tmp')
  $bmp.Save($tmp, $codec, $ep)
  $bmp.Dispose()
  Move-Item $tmp $live -Force
  Write-Host "$name done"
}
Write-Host 'All done. Refresh the site with Ctrl+F5.'
