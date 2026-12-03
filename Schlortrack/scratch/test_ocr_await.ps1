Add-Type -AssemblyName System.Runtime.WindowsRuntime
[Windows.Globalization.Language, Windows.Globalization, ContentType = WindowsRuntime] | Out-Null
[Windows.Media.Ocr.OcrEngine, Windows.Media.Ocr, ContentType = WindowsRuntime] | Out-Null
[Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics.Imaging, ContentType = WindowsRuntime] | Out-Null
[Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime] | Out-Null
[Windows.Storage.FileAccessMode, Windows.Storage, ContentType = WindowsRuntime] | Out-Null

$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.ContainsGenericParameters })[0]
$asTaskNonGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and -not $_.ContainsGenericParameters })[0]

function Await($asyncOp, $type) {
    if ($type) {
        $m = $asTaskGeneric.MakeGenericMethod($type)
        $t = $m.Invoke($null, @($asyncOp))
        $t.Wait(-1) | Out-Null
        return $t.Result
    } else {
        $t = $asTaskNonGeneric.Invoke($null, @($asyncOp))
        $t.Wait(-1) | Out-Null
    }
}

function Run-Ocr($imagePath) {
    $fullPath = [System.IO.Path]::GetFullPath($imagePath)
    Write-Output "=== Running OCR on $fullPath ==="
    
    $file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($fullPath)) ([Windows.Storage.StorageFile])
    $stream = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
    $decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
    $bitmap = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
    
    $lang = [Windows.Globalization.Language]::new("en-US")
    $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($lang)
    
    $ocrResult = Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
    
    Write-Output "--- Full Extracted Text ---"
    Write-Output $ocrResult.Text
    Write-Output ""
    Write-Output "--- Lines Count: $($ocrResult.Lines.Count) ---"
    $linesData = @()
    foreach ($line in $ocrResult.Lines) {
        $lineText = ($line.Words | ForEach-Object { $_.Text }) -join " "
        $wordsData = @()
        foreach ($w in $line.Words) {
            $wordsData += @{
                text = $w.Text
                x = $w.BoundingRect.X
                y = $w.BoundingRect.Y
                width = $w.BoundingRect.Width
                height = $w.BoundingRect.Height
            }
        }
        $linesData += @{
            text = $lineText
            words = $wordsData
        }
        Write-Output "Line: $lineText"
    }
    return $linesData
}

Run-Ocr "sample_documents\bonafide_original.jpeg" | Out-Null
Write-Output "`n======================================================`n"
Run-Ocr "sample_documents\bonafide_edited.jpeg" | Out-Null
