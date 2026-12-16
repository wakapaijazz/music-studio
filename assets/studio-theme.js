const STUDIO_THEME_STORAGE_KEY = 'wakapai-studio-theme';
const STUDIO_THEMES = ['dark', 'light', 'navy', 'forest'];

function readStudioTheme() {
    try {
        const saved = localStorage.getItem(STUDIO_THEME_STORAGE_KEY);
        return STUDIO_THEMES.includes(saved) ? saved : 'dark';
    } catch (_) {
        return 'dark';
    }
}

function syncStudioThemeControl() {
    const control = document.getElementById('studio-theme');
    if (control) control.value = document.documentElement.dataset.theme || 'dark';
}

function setStudioTheme(theme) {
    const selected = STUDIO_THEMES.includes(theme) ? theme : 'dark';
    document.documentElement.dataset.theme = selected;
    try { localStorage.setItem(STUDIO_THEME_STORAGE_KEY, selected); } catch (_) { /* Settings may be unavailable in private browsing. */ }
    syncStudioThemeControl();
}

// Apply before the body renders to avoid flashing the default theme on reload.
if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.dataset.theme = readStudioTheme();
}
