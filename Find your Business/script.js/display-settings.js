const displaySettings = {
    theme: localStorage.getItem("furbTheme") || "light",
    font: localStorage.getItem("furbFont") || "modern"
};

function applyDisplaySettings() {
    document.documentElement.dataset.theme = displaySettings.theme;
    document.documentElement.dataset.font = displaySettings.font;

    const themeSelect = document.getElementById("theme-setting");
    const fontSelect = document.getElementById("font-setting");
    if (themeSelect) themeSelect.value = displaySettings.theme;
    if (fontSelect) fontSelect.value = displaySettings.font;
}

applyDisplaySettings();

document.getElementById("theme-setting")?.addEventListener("change", event => {
    displaySettings.theme = event.target.value;
    localStorage.setItem("furbTheme", displaySettings.theme);
    applyDisplaySettings();
});

document.getElementById("font-setting")?.addEventListener("change", event => {
    displaySettings.font = event.target.value;
    localStorage.setItem("furbFont", displaySettings.font);
    applyDisplaySettings();
});

document.addEventListener("click", event => {
    document.querySelectorAll(".display-settings[open]").forEach(menu => {
        if (!menu.contains(event.target)) menu.open = false;
    });
});
