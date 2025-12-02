/**
 * Courage Terminal - System Core
 * Handles Audio Synthesis, CRT Injection, and Preference Sync.
 */

const CLASS_NAME = 'courage-terminal-active';
let audioCtx = null;
let humOscillator = null;
let gainNode = null;

// FIX: Cache settings locally to prevent async storage errors/lag on keydown
let cachedSettings = null;

// --- AUDIO SYNTHESIS (Web Audio API) ---
// We generate sounds with code to avoid external file dependencies.

function initAudio() {
    if (audioCtx) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioContext();
}

function playKeySound() {
    if (!audioCtx) initAudio();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    // Randomize pitch slightly for "imperfect" keyboard switch
    const frequency = 800 + Math.random() * 200; 
    
    osc.type = 'square'; // Clicky sound
    osc.frequency.setValueAtTime(frequency, audioCtx.currentTime);
    
    gain.gain.setValueAtTime(0.05, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.1);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start();
    osc.stop(audioCtx.currentTime + 0.1);
}

function toggleHum(enabled) {
    if (!enabled) {
        if (humOscillator) {
            humOscillator.stop();
            humOscillator.disconnect();
            humOscillator = null;
        }
        return;
    }

    if (!audioCtx) initAudio();
    if (humOscillator) return; // Already running

    // Create a low frequency drone
    humOscillator = audioCtx.createOscillator();
    const humGain = audioCtx.createGain();
    
    humOscillator.type = 'sawtooth';
    humOscillator.frequency.setValueAtTime(45, audioCtx.currentTime); // 45Hz electrical hum

    humGain.gain.setValueAtTime(0.005, audioCtx.currentTime); // Very quiet

    humOscillator.connect(humGain);
    humGain.connect(audioCtx.destination);
    humOscillator.start();
}

// --- VISUAL DOM INJECTION ---

function injectCRT() {
    if (document.getElementById('courage-scanlines')) return;

    const scanlines = document.createElement('div');
    scanlines.id = 'courage-scanlines';
    document.body.appendChild(scanlines);

    const vignette = document.createElement('div');
    vignette.id = 'courage-vignette';
    document.body.appendChild(vignette);
}

function removeCRT() {
    const s = document.getElementById('courage-scanlines');
    const v = document.getElementById('courage-vignette');
    if(s) s.remove();
    if(v) v.remove();
}

// --- STATE MANAGEMENT ---

function applyTheme(settings) {
    cachedSettings = settings; // Update the cache immediately
    const body = document.body;

    if (settings.enabled) {
        body.classList.add(CLASS_NAME);
        injectCRT();
        
        // Update CSS Variables
        const root = document.documentElement;
        root.style.setProperty('--term-color', settings.color);
        root.style.setProperty('--term-glow', 
            `0 0 ${settings.glow}px ${settings.color}, 0 0 2px ${settings.color}`);
        root.style.setProperty('--scan-opacity', settings.scanlines ? '0.15' : '0');
        
        // Toggle Flicker Animation
        if (settings.flicker) {
            body.style.animation = "none"; // Reset to restart
            setTimeout(() => body.style.animation = "crt-flicker 0.15s infinite", 10);
        } else {
            body.style.animation = "none";
        }

        // Audio State
        toggleHum(settings.hum);

    } else {
        body.classList.remove(CLASS_NAME);
        removeCRT();
        toggleHum(false);
        body.style.animation = "none";
    }
}

// --- EVENT LISTENERS ---

// 1. Listen for settings from Popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "updateTheme") {
        applyTheme(request.settings);
    }
});

// 2. Listen for Typing
document.addEventListener('keydown', (e) => {
    // Check if theme is active by checking class
    if (document.body.classList.contains(CLASS_NAME)) {
        // FIX: Read from local variable instead of calling storage on every keypress
        if (cachedSettings && cachedSettings.typingSound) {
             // Don't play on modifier keys
             if (e.key.length === 1 || e.key === "Enter" || e.key === "Backspace") {
                 playKeySound();
             }
        }
    }
});

// 3. Initial Load
chrome.storage.sync.get(['settings'], (result) => {
    const defaultSettings = {
        enabled: true,
        color: '#39ff14',
        glow: 10,
        scanlines: true,
        flicker: true,
        typingSound: true,
        hum: false // Hum off by default as it can be annoying
    };
    
    const settings = result.settings || defaultSettings;
    cachedSettings = settings; // Initialize cache on load
    applyTheme(settings);
});