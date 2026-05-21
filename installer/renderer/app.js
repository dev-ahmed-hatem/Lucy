// Lucy installer — 5-screen state machine. Vanilla JS, no framework.
// The installer.* bridge in preload.js routes IPC to main.

const $ = (id) => document.getElementById(id);

// ─── Screen management ─────────────────────────────────────────────────────

const SCREENS = ['welcome', 'location', 'installing', 'done', 'error'];

function show(name) {
  for (const s of SCREENS) {
    const el = document.querySelector(`[data-screen="${s}"]`);
    if (el) el.classList.toggle('active', s === name);
  }
}

// ─── State ─────────────────────────────────────────────────────────────────

let installDir = '';
let lastInstallSummary = null;  // remembers what targetDir was used for "Launch Lucy"

// ─── Boot ──────────────────────────────────────────────────────────────────

async function boot() {
  const version = await window.installer.version();
  $('welcome-version').textContent = `Version ${version}`;

  installDir = await window.installer.defaultDir();
  $('install-dir').value = installDir;
  await refreshFreeDisk();
}
boot();

// ─── Welcome ───────────────────────────────────────────────────────────────

$('btn-to-location').addEventListener('click', () => show('location'));

// ─── Location ──────────────────────────────────────────────────────────────

$('btn-browse').addEventListener('click', async () => {
  const picked = await window.installer.pickFolder({
    title: 'Choose install location',
    defaultPath: $('install-dir').value || installDir,
  });
  if (picked) {
    $('install-dir').value = picked;
    await refreshFreeDisk();
  }
});

$('install-dir').addEventListener('change', refreshFreeDisk);
$('install-dir').addEventListener('blur',   refreshFreeDisk);

async function refreshFreeDisk() {
  const dir = $('install-dir').value.trim() || installDir;
  const free = await window.installer.freeDisk(dir);
  if (typeof free === 'number') {
    $('disk-info').textContent = `${free} GB free on this volume`;
  } else {
    $('disk-info').textContent = '';
  }
}

$('btn-back-to-welcome').addEventListener('click', () => show('welcome'));

$('btn-install').addEventListener('click', async () => {
  const targetDir = $('install-dir').value.trim();
  if (!targetDir) {
    flashInputError($('install-dir'));
    return;
  }
  await runInstall({
    targetDir,
    createDesktop: $('chk-desktop').checked,
    addToPath:     $('chk-path').checked,
  });
});

function flashInputError(input) {
  const original = input.style.borderColor;
  input.style.borderColor = 'rgba(244, 63, 94, 0.6)';
  setTimeout(() => { input.style.borderColor = original; }, 800);
}

// ─── Installing ────────────────────────────────────────────────────────────

const PHASE_LABEL = {
  extract:     'Extracting Lucy…',
  shortcuts:   'Creating shortcuts…',
  path:        'Updating PATH…',
  uninstaller: 'Writing uninstaller…',
  register:    'Registering with Windows…',
  done:        'Done.',
};

// Each phase contributes a slice of the total bar. Tuned so the user sees
// continuous movement even though some phases (registry, shortcuts) take ms.
const PHASE_WEIGHT = {
  extract:     0.85,
  shortcuts:   0.05,
  path:        0.02,
  uninstaller: 0.02,
  register:    0.06,
};

let unsubscribeProgress = null;

async function runInstall(opts) {
  show('installing');
  $('progress-fill').style.width = '0%';
  $('progress-pct').textContent = '0%';
  $('progress-status').textContent = 'Starting…';

  let phaseOrder = ['extract', 'shortcuts'];
  if (opts.addToPath) phaseOrder.push('path');
  phaseOrder.push('uninstaller', 'register');

  // Track how much of the global bar each completed phase has already filled
  let completedWeight = 0;
  const completedPhases = new Set();

  if (unsubscribeProgress) unsubscribeProgress();
  unsubscribeProgress = window.installer.onProgress(({ phase, percent, message }) => {
    if (phase === 'done') {
      $('progress-fill').style.width = '100%';
      $('progress-pct').textContent = '100%';
      $('progress-status').textContent = 'Done.';
      return;
    }
    if (PHASE_LABEL[phase]) {
      $('progress-status').textContent = message || PHASE_LABEL[phase];
    }
    if (PHASE_WEIGHT[phase] !== undefined) {
      const before = completedWeight;
      const within = (percent / 100) * PHASE_WEIGHT[phase];
      const total = Math.min(0.999, before + within);
      $('progress-fill').style.width = `${(total * 100).toFixed(1)}%`;
      $('progress-pct').textContent = `${Math.round(total * 100)}%`;

      // Mark phase as completed when it hits 100, advance the floor
      if (percent >= 100 && !completedPhases.has(phase)) {
        completedPhases.add(phase);
        completedWeight = Math.min(1, completedWeight + PHASE_WEIGHT[phase]);
      }
    }
  });

  const result = await window.installer.run({
    targetDir: opts.targetDir,
    createDesktop: opts.createDesktop,
    addToPath: opts.addToPath,
  });

  if (unsubscribeProgress) { unsubscribeProgress(); unsubscribeProgress = null; }

  if (result.ok) {
    lastInstallSummary = opts;
    show('done');
  } else {
    $('error-body').textContent = result.error || 'Unknown error.';
    show('error');
  }
}

// ─── Done ──────────────────────────────────────────────────────────────────

$('btn-finish').addEventListener('click', async () => {
  if ($('chk-launch').checked && lastInstallSummary) {
    await window.installer.launchApp(lastInstallSummary.targetDir);
  }
  await window.installer.quit();
});

// ─── Error ─────────────────────────────────────────────────────────────────

$('btn-retry').addEventListener('click', () => {
  if (lastInstallSummary) {
    runInstall(lastInstallSummary);
  } else {
    show('location');
  }
});
$('btn-back-to-location-from-error').addEventListener('click', () => show('location'));

// ─── Close button ──────────────────────────────────────────────────────────

$('btn-close').addEventListener('click', () => window.installer.window.close());
