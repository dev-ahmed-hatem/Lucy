// Install actions for Lucy.
//
// Called from main.js via the `installer:run` IPC handler. Streams progress
// back through `onProgress(phase, percent, message)`. Errors bubble up as
// thrown Error — main.js wraps them into an `{ok:false, error}` response.
//
// Steps:
//   1. extract     unzip lucy-payload.zip into targetDir
//   2. shortcuts   create Start Menu (always) + Desktop (optional)
//   3. path        prepend %INSTDIR%\resources\bin to user PATH (optional)
//   4. uninstaller drop lucy-uninstall.cmd into the install dir
//   5. registry    write HKCU\...\Uninstall\Lucy so Windows Apps shows us
//
// All registry / PATH / shortcut operations are done via PowerShell
// child_process calls — no native modules, no external NSIS plugins.

const AdmZip = require('adm-zip');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const fs = require('node:fs');
const fsp = require('node:fs').promises;
const path = require('node:path');
const os = require('node:os');

const execFileP = promisify(execFile);

// ─── Public entry point ────────────────────────────────────────────────────

async function run({ payloadPath, targetDir, createDesktop, addToPath, version, onProgress }) {
  await fsp.mkdir(targetDir, { recursive: true });

  // 1. Extract
  onProgress('extract', 0, 'Extracting files…');
  await extractZip(payloadPath, targetDir, (pct) => onProgress('extract', pct, `Extracting files… ${pct}%`));

  // 2. Shortcuts
  onProgress('shortcuts', 0, 'Creating shortcuts…');
  const iconPath = path.join(targetDir, 'resources', 'icon.ico');
  const lucyExe = path.join(targetDir, 'Lucy.exe');
  await createStartMenuShortcut(lucyExe, iconPath);
  if (createDesktop) {
    await createDesktopShortcut(lucyExe, iconPath);
  }

  // 3. PATH
  if (addToPath) {
    onProgress('path', 0, 'Updating PATH…');
    await prependUserPath(path.join(targetDir, 'resources', 'bin'));
  }

  // 4. Drop the uninstaller into the install dir
  onProgress('uninstaller', 0, 'Writing uninstaller…');
  await writeUninstaller(targetDir);

  // 5. Register with Windows Apps & Features
  onProgress('register', 0, 'Registering with Windows…');
  const estimatedSizeKb = await dirSizeKb(targetDir);
  await registerUninstaller({ targetDir, version, iconPath, estimatedSizeKb });

  onProgress('done', 100, 'Done.');
}

module.exports = { run };

// ─── extract ───────────────────────────────────────────────────────────────

async function extractZip(zipPath, destDir, onPct) {
  const zip = new AdmZip(zipPath);
  const entries = zip.getEntries();
  const total = entries.length || 1;
  let done = 0;

  // adm-zip's bulk `extractAllTo` is fastest but gives no progress. We loop
  // entries so the user sees a moving bar — slightly slower, much better UX.
  for (const entry of entries) {
    const outPath = path.join(destDir, entry.entryName);
    if (entry.isDirectory) {
      await fsp.mkdir(outPath, { recursive: true });
    } else {
      await fsp.mkdir(path.dirname(outPath), { recursive: true });
      await fsp.writeFile(outPath, entry.getData());
    }
    done += 1;
    // Throttle progress updates — every 25 files or at the end
    if (done % 25 === 0 || done === total) {
      onPct(Math.round((done / total) * 100));
    }
  }
}

// ─── shortcuts (PowerShell + WScript.Shell COM) ────────────────────────────

function powershell(script) {
  return execFileP('powershell.exe', [
    '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
    '-Command', script,
  ], { windowsHide: true });
}

async function createShortcut({ target, location, icon, description }) {
  // Use WScript.Shell to create a .lnk — standard Windows-from-PowerShell pattern.
  const targetEsc = target.replace(/'/g, "''");
  const locationEsc = location.replace(/'/g, "''");
  const iconEsc = icon.replace(/'/g, "''");
  const descEsc = (description || 'Lucy — local-first AI coding agent').replace(/'/g, "''");
  const workDir = path.dirname(target).replace(/'/g, "''");

  const ps = [
    `$WshShell = New-Object -ComObject WScript.Shell`,
    `$s = $WshShell.CreateShortcut('${locationEsc}')`,
    `$s.TargetPath = '${targetEsc}'`,
    `$s.WorkingDirectory = '${workDir}'`,
    `$s.IconLocation = '${iconEsc}'`,
    `$s.Description = '${descEsc}'`,
    `$s.Save()`,
  ].join('; ');

  await powershell(ps);
}

async function createStartMenuShortcut(target, icon) {
  const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  const dir = path.join(appData, 'Microsoft', 'Windows', 'Start Menu', 'Programs');
  await fsp.mkdir(dir, { recursive: true });
  await createShortcut({ target, location: path.join(dir, 'Lucy.lnk'), icon });
}

async function createDesktopShortcut(target, icon) {
  const desktop = path.join(os.homedir(), 'Desktop');
  await createShortcut({ target, location: path.join(desktop, 'Lucy.lnk'), icon });
}

// ─── user PATH ─────────────────────────────────────────────────────────────

async function prependUserPath(dir) {
  // Prepend so `lucy.exe` wins over any same-named binary lurking elsewhere.
  // Read current user PATH, dedupe, prepend our entry, write back.
  // PowerShell's [Environment]::SetEnvironmentVariable broadcasts WM_SETTINGCHANGE
  // automatically, which is what we want.
  const dirEsc = dir.replace(/'/g, "''");
  const ps = [
    `$p = [Environment]::GetEnvironmentVariable('PATH', 'User')`,
    `if (-not $p) { $p = '' }`,
    `$parts = $p.Split(';') | Where-Object { $_ -and $_ -ne '${dirEsc}' }`,
    `$new = (@('${dirEsc}') + $parts) -join ';'`,
    `[Environment]::SetEnvironmentVariable('PATH', $new, 'User')`,
  ].join('; ');
  await powershell(ps);
}

// ─── uninstaller drop ──────────────────────────────────────────────────────

async function writeUninstaller(targetDir) {
  const cmdPath = path.join(targetDir, 'lucy-uninstall.cmd');
  const src = path.join(__dirname, 'uninstall', 'lucy-uninstall.cmd');
  await fsp.copyFile(src, cmdPath);
}

// ─── registry: Windows Apps & Features ─────────────────────────────────────

async function registerUninstaller({ targetDir, version, iconPath, estimatedSizeKb }) {
  const uninstall = `"${path.join(targetDir, 'lucy-uninstall.cmd')}"`;
  const installDate = new Date().toISOString().slice(0, 10).replace(/-/g, '');  // YYYYMMDD

  const lines = [
    `New-Item -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Lucy' -Force | Out-Null`,
    `Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Lucy' -Name 'DisplayName' -Value 'Lucy'`,
    `Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Lucy' -Name 'DisplayVersion' -Value '${version}'`,
    `Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Lucy' -Name 'Publisher' -Value 'Dev Ahmed Helal'`,
    `Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Lucy' -Name 'DisplayIcon' -Value '${iconPath.replace(/'/g, "''")}'`,
    `Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Lucy' -Name 'InstallLocation' -Value '${targetDir.replace(/'/g, "''")}'`,
    `Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Lucy' -Name 'UninstallString' -Value '${uninstall.replace(/'/g, "''")}'`,
    `Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Lucy' -Name 'InstallDate' -Value '${installDate}'`,
    `Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Lucy' -Name 'EstimatedSize' -Value ${estimatedSizeKb} -Type DWord`,
    `Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Lucy' -Name 'NoModify' -Value 1 -Type DWord`,
    `Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Lucy' -Name 'NoRepair' -Value 1 -Type DWord`,
  ];
  await powershell(lines.join('; '));
}

// ─── helpers ───────────────────────────────────────────────────────────────

async function dirSizeKb(dir) {
  let total = 0;
  async function walk(p) {
    const entries = await fsp.readdir(p, { withFileTypes: true });
    for (const e of entries) {
      const full = path.join(p, e.name);
      if (e.isDirectory()) {
        await walk(full);
      } else if (e.isFile()) {
        const st = await fsp.stat(full);
        total += st.size;
      }
    }
  }
  try { await walk(dir); } catch { /* tolerate gaps mid-install */ }
  return Math.max(1, Math.round(total / 1024));
}
