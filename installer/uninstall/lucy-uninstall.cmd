@echo off
:: Lucy uninstaller — PowerShell-driven, minimal-deps.
:: Copied into the install directory at install-time. The Windows
:: "Add/Remove Programs" entry's UninstallString points here.

powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command ^
  "& {" ^
  "Add-Type -AssemblyName PresentationFramework | Out-Null;" ^
  "$installDir = (Split-Path -Parent $MyInvocation.MyCommand.Path);" ^
  "if (-not $installDir) { $installDir = Split-Path -Parent '%~f0' };" ^
  "$confirm = [System.Windows.MessageBox]::Show('Uninstall Lucy?' + [Environment]::NewLine + [Environment]::NewLine + 'Lucy''s settings and chat history will be kept. To wipe those too, manually delete %APPDATA%\Lucy after this finishes.', 'Lucy Uninstall', 'YesNo', 'Question');" ^
  "if ($confirm -ne 'Yes') { exit 0 };" ^
  "Get-Process -Name 'Lucy','lucy-backend','lucy' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue;" ^
  "Start-Sleep -Milliseconds 600;" ^
  "$binDir = Join-Path $installDir 'resources\bin';" ^
  "$path = [Environment]::GetEnvironmentVariable('PATH', 'User');" ^
  "if ($path) {" ^
  "  $parts = $path.Split(';') | Where-Object { $_ -and $_ -ne $binDir };" ^
  "  [Environment]::SetEnvironmentVariable('PATH', ($parts -join ';'), 'User');" ^
  "};" ^
  "Remove-Item -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Lucy' -Recurse -ErrorAction SilentlyContinue;" ^
  "$appdata = $env:APPDATA;" ^
  "$startMenu = Join-Path $appdata 'Microsoft\Windows\Start Menu\Programs\Lucy.lnk';" ^
  "$desktop  = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Lucy.lnk';" ^
  "Remove-Item $startMenu -ErrorAction SilentlyContinue;" ^
  "Remove-Item $desktop  -ErrorAction SilentlyContinue;" ^
  "Start-Process -FilePath 'cmd.exe' -ArgumentList @('/c','timeout /t 1 > NUL & rmdir /s /q \"' + $installDir + '\"') -WindowStyle Hidden;" ^
  "[System.Windows.MessageBox]::Show('Lucy has been uninstalled.', 'Lucy Uninstall', 'OK', 'Information') | Out-Null" ^
  "}"
