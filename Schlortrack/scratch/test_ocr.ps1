Add-Type -AssemblyName System.Drawing

# Check Windows.Media.Ocr
try {
    $null = [Windows.Globalization.Language, Windows.Globalization, ContentType = WindowsRuntime]
    $null = [Windows.Media.Ocr.OcrEngine, Windows.Media.Ocr, ContentType = WindowsRuntime]
    $lang = [Windows.Globalization.Language]::new("en-US")
    $isSupported = [Windows.Media.Ocr.OcrEngine]::IsLanguageSupported($lang)
    Write-Output "Windows OCR en-US Supported: $isSupported"
    $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($lang)
    if ($engine) {
        Write-Output "Windows OCR Engine Created Successfully! MaxImageDimension: $($engine.MaxImageDimension)"
    } else {
        Write-Output "Windows OCR Engine creation returned null"
    }
} catch {
    Write-Output "Windows OCR Error: $_"
}
