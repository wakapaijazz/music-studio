window.onload = function() {
    syncStudioThemeControl();
    initRhythmGame();
    renderBeatVisualizers();
    setVisualizerMode('shapes');
    renderChord();
    updateEarChallengeAvailability();
    const versionLabel = document.getElementById('app-version');
    if (versionLabel) versionLabel.textContent = EAR_APP_VERSION;
    const earVersionLabel = document.getElementById('ear-version-label');
    if (earVersionLabel) earVersionLabel.textContent = EAR_APP_VERSION;
    const freeEarVersionLabel = document.getElementById('ear-version-label-free');
    if (freeEarVersionLabel) freeEarVersionLabel.textContent = EAR_APP_VERSION;
    const practiceVersionLabel = document.getElementById('ear-version-label-practice');
    if (practiceVersionLabel) practiceVersionLabel.textContent = EAR_APP_VERSION;
    loadEarRankings();
};
