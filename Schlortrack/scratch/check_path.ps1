Add-Type -AssemblyName System.Runtime.WindowsRuntime
$fullPath = [System.IO.Path]::GetFullPath("sample_documents\bonafide_original.jpeg")
Write-Output "Path: $fullPath Exists: $(Test-Path $fullPath)"

$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.ContainsGenericParameters })[0]
try {
    $asyncOp = [Windows.Storage.StorageFile]::GetFileFromPathAsync($fullPath)
    $m = $asTaskGeneric.MakeGenericMethod([Windows.Storage.StorageFile])
    $task = $m.Invoke($null, @($asyncOp))
    $task.Wait()
    Write-Output "File loaded successfully: $($task.Result.Name)"
} catch {
    Write-Output "Error: $($_.Exception.ToString())"
    if ($_.Exception.InnerException) {
        Write-Output "Inner: $($_.Exception.InnerException.ToString())"
    }
}
