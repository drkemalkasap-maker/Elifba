(() => {
  const APP_VERSION = 'v1.0.4';
  const THEME_KEY = 'app_theme';
  let deferredPrompt = null;

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
    const icon = theme === 'dark' ? '☀️' : '🌙';
    document.getElementById('themeToggle').textContent = icon;
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    applyTheme(current === 'dark' ? 'light' : 'dark');
  }

  function initTabs() {
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
      });
    });
  }

  function initPWA() {
    if ('serviceWorker' in navigator) {
      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing) return;
        refreshing = true;
        window.location.reload();
      });

      navigator.serviceWorker
        .register('./sw.js')
        .then((reg) => reg.update().catch(() => {}))
        .catch(() => {});
    }

    const installBtn = document.getElementById('installBtn');
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      installBtn.classList.remove('hidden');
    });

    installBtn.addEventListener('click', async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      deferredPrompt = null;
      installBtn.classList.add('hidden');
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    const versionHeader = document.getElementById('appVersionHeader');
    const versionBadge = document.getElementById('appVersionBadge');
    if (versionHeader) versionHeader.textContent = APP_VERSION;
    if (versionBadge) versionBadge.textContent = APP_VERSION;

    const savedTheme = localStorage.getItem(THEME_KEY) || 'light';
    applyTheme(savedTheme);

    document.getElementById('themeToggle').addEventListener('click', toggleTheme);
    document.getElementById('settingsThemeBtn').addEventListener('click', toggleTheme);
    document.getElementById('resetProgressBtn').addEventListener('click', () => {
      ElifBaModule.resetProgress();
    });

    initTabs();
    initPWA();
    ElifBaModule.init();
    KuranModule.init();
  });
})();
