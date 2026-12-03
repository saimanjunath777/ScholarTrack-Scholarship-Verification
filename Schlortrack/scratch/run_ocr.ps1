Add-Type -AssemblyName System.Drawing
[Windows.Globalization.Language, Windows.Globalization, ContentType = WindowsRuntime] | Out-Null
[Windows.Media.Ocr.OcrEngine, Windows.Media.Ocr, ContentType = WindowsRuntime] | Out-Null
[Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics.Imaging, ContentType = WindowsRuntime] | Out-Null
[Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime] | Out-Null
[Windows.Storage.Streams.IRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime] | Out-Null

function Run-Ocr($imagePath) {
    $fullPath = [System.IO.Path]::GetFullPath($imagePath)
    Write-Output "=== Running OCR on $fullPath ==="
    
    $fileTask = [Windows.Storage.StorageFile]::GetFileFromPathAsync($fullPath)
    $file = $fileTask.GetAwaiter().GetResult()
    
    $streamTask = $file.OpenAsync([Windows.Storage.FileAccessMode]::Read)
    $stream = $streamTask.GetAwaiter().GetResult()
    
    $decoderTask = [Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)
    $decoder = $decoderTask.GetAwaiter().GetResult()
    
    $bitmapTask = $decoder.GetSoftwareBitmapAsync()
    $bitmap = $bitmapTask.GetAwaiter().GetResult()
    
    $lang = [Windows.Globalization.Language]::new("en-US")
    $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($lang)
    
    $ocrTask = $engine.RecognizeAsync($bitmap)
    $result = $ocrTask.GetAwaiter().GetResult()
    
    Write-Output "--- Full Extracted Text ---"
    Write-Output $result.Text
    Write-Output ""
    Write-Output "--- Lines Count: $($result.Lines.Count) ---"
    foreach ($line in $result.Lines) {
        $words = ($line.Words | ForEach-Object { $_.Text }) -join " "
        Write-Output "Line: $words"
    }
}

Run-Ocr "sample_documents\bonafide_original.jpeg"
Write-Output "`n======================================================`n"
Run-Ocr "sample_documents\bonafide_edited.jpeg"
