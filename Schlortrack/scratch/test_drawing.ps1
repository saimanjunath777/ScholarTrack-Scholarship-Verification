Add-Type -AssemblyName System.Drawing
$img1 = [System.Drawing.Bitmap]::FromFile("$PSScriptRoot\..\sample_documents\bonafide_original.jpeg")
$img2 = [System.Drawing.Bitmap]::FromFile("$PSScriptRoot\..\sample_documents\bonafide_edited.jpeg")
Write-Output "Img1: $($img1.Width) x $($img1.Height) PixelFormat: $($img1.PixelFormat)"
Write-Output "Img2: $($img2.Width) x $($img2.Height) PixelFormat: $($img2.PixelFormat)"
$img1.Dispose()
$img2.Dispose()
