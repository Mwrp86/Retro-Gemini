document.addEventListener('DOMContentLoaded', () => {
    // Elements
    const els = {
        enabled: document.getElementById('enabled'),
        glow: document.getElementById('glow'),
        scanlines: document.getElementById('scanlines'),
        flicker: document.getElementById('flicker'),
        typingSound: document.getElementById('typingSound'),
        hum: document.getElementById('hum'),
        status: document.getElementById('status'),
        colorBtns: document.querySelectorAll('.color-btn')
    };

    let currentColor = '#39ff14';

    // Defaults
    const defaultSettings = {
        enabled: true,
        color: '#39ff14',
        glow: 10,
        scanlines: true,
        flicker: true,
        typingSound: true,
        hum: false
    };

    // Load saved settings
    chrome.storage.sync.get(['settings'], (result) => {
        const settings = result.settings || defaultSettings;
        
        // Apply to UI
        els.enabled.checked = settings.enabled;
        els.glow.value = settings.glow;
        els.scanlines.checked = settings.scanlines;
        els.flicker.checked = settings.flicker;
        els.typingSound.checked = settings.typingSound;
        els.hum.checked = settings.hum;
        
        currentColor = settings.color;
        updateColorUI(currentColor);
    });

    // Color Picker Logic
    els.colorBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            currentColor = e.target.getAttribute('data-color');
            updateColorUI(currentColor);
            saveAndBroadcast();
        });
    });

    function updateColorUI(color) {
        els.colorBtns.forEach(b => b.classList.remove('active'));
        const activeBtn = Array.from(els.colorBtns).find(b => b.getAttribute('data-color') === color);
        if (activeBtn) activeBtn.classList.add('active');
        
        // Dynamic UI update
        document.body.style.color = color;
        document.body.style.borderColor = color;
        document.querySelector('h2').style.borderBottomColor = color;
    }

    // Event Listeners for all inputs
    ['enabled', 'glow', 'scanlines', 'flicker', 'typingSound', 'hum'].forEach(key => {
        els[key].addEventListener('change', saveAndBroadcast);
        if(key === 'glow') els[key].addEventListener('input', saveAndBroadcast);
    });

    function saveAndBroadcast() {
        const settings = {
            enabled: els.enabled.checked,
            color: currentColor,
            glow: els.glow.value,
            scanlines: els.scanlines.checked,
            flicker: els.flicker.checked,
            typingSound: els.typingSound.checked,
            hum: els.hum.checked
        };

        chrome.storage.sync.set({ settings: settings }, () => {
            els.status.innerText = "SYSTEM UPDATED";
            setTimeout(() => els.status.innerText = "WAITING FOR INPUT...", 1000);
        });

        // Message active tab
        chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
            if (tabs[0] && tabs[0].url.includes("gemini.google.com")) {
                chrome.tabs.sendMessage(tabs[0].id, {
                    action: "updateTheme",
                    settings: settings
                });
            }
        });
    }
});