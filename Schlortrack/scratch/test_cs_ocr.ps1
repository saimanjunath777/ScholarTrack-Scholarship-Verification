$csOcrCode = @"
using System;
using System.IO;
using System.Threading.Tasks;
using Windows.Storage;
using Windows.Graphics.Imaging;
using Windows.Media.Ocr;
using Windows.Globalization;

public class OcrResultDto {
    public string FullText { get; set; }
    public int LineCount { get; set; }
    public string[] Lines { get; set; }
    public bool Success { get; set; }
    public string ErrorMessage { get; set; }
}

public class WinOcrHelper {
    public static OcrResultDto RecognizeImage(string filePath) {
        var dto = new OcrResultDto();
        try {
            string fullPath = Path.GetFullPath(filePath);
            var file = StorageFile.GetFileFromPathAsync(fullPath).AsTask().GetAwaiter().GetResult();
            using (var stream = file.OpenAsync(FileAccessMode.Read).AsTask().GetAwaiter().GetResult()) {
                var decoder = BitmapDecoder.CreateAsync(stream).AsTask().GetAwaiter().GetResult();
                var softwareBitmap = decoder.GetSoftwareBitmapAsync().AsTask().GetAwaiter().GetResult();

                var lang = new Language("en-US");
                var engine = OcrEngine.TryCreateFromLanguage(lang);
                if (engine == null) {
                    dto.Success = false;
                    dto.ErrorMessage = "OcrEngine could not be initialized for en-US";
                    return dto;
                }

                var ocrResult = engine.RecognizeAsync(softwareBitmap).AsTask().GetAwaiter().GetResult();
                dto.FullText = ocrResult.Text;
                dto.LineCount = ocrResult.Lines.Count;
                dto.Lines = new string[ocrResult.Lines.Count];
                for (int i = 0; i < ocrResult.Lines.Count; i++) {
                    dto.Lines[i] = ocrResult.Lines[i].Text;
                }
                dto.Success = true;
            }
        } catch (Exception ex) {
            dto.Success = false;
            dto.ErrorMessage = ex.ToString();
        }
        return dto;
    }
}
"@

$refs = @(
    "System.Drawing.dll",
    "System.Runtime.WindowsRuntime.dll",
    "C:\Windows\System32\WinMetadata\Windows.Foundation.winmd",
    "C:\Windows\System32\WinMetadata\Windows.Storage.winmd",
    "C:\Windows\System32\WinMetadata\Windows.Graphics.winmd",
    "C:\Windows\System32\WinMetadata\Windows.Media.winmd",
    "C:\Windows\System32\WinMetadata\Windows.Globalization.winmd"
)

Add-Type -TypeDefinition $csOcrCode -ReferencedAssemblies $refs
Write-Output "WinOcrHelper compiled successfully!"

$r1 = [WinOcrHelper]::RecognizeImage("$PSScriptRoot\..\sample_documents\bonafide_original.jpeg")
Write-Output "Original OCR Success: $($r1.Success) Lines: $($r1.LineCount)"
if ($r1.Success) {
    Write-Output "=== Original Text ==="
    Write-Output $r1.FullText
} else {
    Write-Output "Error: $($r1.ErrorMessage)"
}

Write-Output "`n======================================================`n"

$r2 = [WinOcrHelper]::RecognizeImage("$PSScriptRoot\..\sample_documents\bonafide_edited.jpeg")
Write-Output "Edited OCR Success: $($r2.Success) Lines: $($r2.LineCount)"
if ($r2.Success) {
    Write-Output "=== Edited Text ==="
    Write-Output $r2.FullText
} else {
    Write-Output "Error: $($r2.ErrorMessage)"
}
