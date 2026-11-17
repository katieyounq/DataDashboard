param([string]$DataFile)

$ErrorActionPreference = 'Stop'
$projectPath = Split-Path -Parent $PSScriptRoot
$apiProcess = $null
$viteProcess = $null

function Get-FreePort {
    $listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, 0)
    $listener.Start()
    try { return $listener.LocalEndpoint.Port }
    finally { $listener.Stop() }
}

function Start-NodeProcess([string]$NodePath, [string]$Arguments) {
    $info = New-Object System.Diagnostics.ProcessStartInfo
    $info.FileName = $NodePath
    $info.Arguments = $Arguments
    $info.WorkingDirectory = $projectPath
    $info.UseShellExecute = $false
    return [System.Diagnostics.Process]::Start($info)
}

try {
    Set-Location -LiteralPath $projectPath
    $node = Get-Command node.exe -ErrorAction SilentlyContinue
    if (!$node) { throw 'Node.js was not found on PATH. Install Node.js for the direct launcher, or use Start Dashboard (Conda).cmd with Node.js installed in dashboard-env.' }
    if (!(Test-Path -LiteralPath "$projectPath\node_modules\vite\bin\vite.js")) {
        throw 'Dependencies are missing. Run npm install --include=dev in the project folder first.'
    }

    if (!$DataFile) {
        Add-Type -AssemblyName System.Windows.Forms
        $picker = New-Object System.Windows.Forms.OpenFileDialog
        $picker.Title = 'Choose dashboard data file'
        $picker.Filter = 'Data files (*.csv;*.tsv;*.txt)|*.csv;*.tsv;*.txt|All files (*.*)|*.*'
        try {
            if ($picker.ShowDialog() -ne [System.Windows.Forms.DialogResult]::OK) { exit 0 }
            $DataFile = $picker.FileName
        }
        finally { $picker.Dispose() }
    }

    if (!(Test-Path -LiteralPath $DataFile -PathType Leaf)) { throw "File not found: $DataFile" }
    $env:CSV_PATH = (Resolve-Path -LiteralPath $DataFile).Path
    $apiPort = Get-FreePort
    do { $webPort = Get-FreePort } while ($webPort -eq $apiPort)
    $env:DASHBOARD_API_PORT = [string]$apiPort

    Write-Host "Data file: $env:CSV_PATH"
    $apiProcess = Start-NodeProcess $node.Source 'server.cjs'
    $ready = $false
    for ($attempt = 0; $attempt -lt 40; $attempt++) {
        if ($apiProcess.HasExited) { throw 'The data server exited. See the error above.' }
        try {
            $status = Invoke-RestMethod "http://127.0.0.1:$apiPort/api/status" -TimeoutSec 1
            if ($status.path -ne $env:CSV_PATH) { throw 'Unexpected data server.' }
            $ready = $true
            break
        }
        catch { Start-Sleep -Milliseconds 250 }
    }
    if (!$ready) { throw 'The data server did not become ready.' }

    $viteProcess = Start-NodeProcess $node.Source "node_modules/vite/bin/vite.js --host 127.0.0.1 --port $webPort --strictPort --open"
    Write-Host 'Keep this window open while using the dashboard.'
    Write-Host 'Press Q to stop both servers and close the launcher.'
    while (!$viteProcess.HasExited -and !$apiProcess.HasExited) {
        if ([Console]::KeyAvailable -and [Console]::ReadKey($true).Key -eq 'Q') { break }
        Start-Sleep -Milliseconds 250
    }
    if ($viteProcess.HasExited -and $viteProcess.ExitCode -ne 0) { throw 'The dashboard server exited with an error.' }
    if ($apiProcess.HasExited) { throw 'The data server exited unexpectedly.' }
}
catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
}
finally {
    foreach ($child in @($viteProcess, $apiProcess)) {
        if ($null -ne $child) {
            if (!$child.HasExited) { $child.Kill(); $child.WaitForExit() }
            $child.Dispose()
        }
    }
}
