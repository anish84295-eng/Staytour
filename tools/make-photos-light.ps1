# Staytour: makes the 6 demo photos lighter (longest side 1800px). Shape is NOT changed.
# Always starts from the originals in C:\dev\Staytour-originals, so it is safe to run again.
Add-Type -AssemblyName System.Drawing

$dir = 'C:\dev\Staytour\frontend\public\images'
$bak = 'C:\dev\Staytour-originals'
$max = 1800

if (-not (Test-Path $bak)) { New-Item -ItemType Directory -Path $bak | Out-Null }
$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$ep = New-Object System.Drawing.Imaging.EncoderParameters 1
$ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]85)

foreach ($n in 1..6) {
  $name = "stay-$n.jpg"
  $live = Join-Path $dir $name
  $orig = Join-Path $bak $name
  if (-not (Test-Path $orig)) { Copy-Item $live $orig }

  $src = [System.Drawing.Image]::FromFile($orig)
  $scale = [math]::Min(1.0, $max / [math]::Max($src.Width, $src.Height))
  $nw = [int][math]::Round($src.Width * $scale)
  $nh = [int][math]::Round($src.Height * $scale)

  $bmp = New-Object System.Drawing.Bitmap $nw, $nh
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $dest = New-Object System.Drawing.Rectangle 0, 0, $nw, $nh
  $g.DrawImage($src, $dest, 0, 0, $src.Width, $src.Height, [System.Drawing.GraphicsUnit]::Pixel)
  $g.Dispose(); $src.Dispose()

  $tmp = Join-Path $dir ($name + '.tmp')
  $bmp.Save($tmp, $codec, $ep)
  $bmp.Dispose()
  Move-Item $tmp $live -Force
  Write-Host "$name done ($nw x $nh)"
}
Write-Host 'All done. Refresh the site with Ctrl+F5.'
