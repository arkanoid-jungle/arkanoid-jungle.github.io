
// Import all game modules
import { Game } from './Game.js';
import { SettingsManager } from './SettingsManager.js';
import { mountShell } from './screens.js';
import { PRESENT_TYPES } from './Present.js';
import  './utils.js';

import { developerMode, localDevelopment } from './route.js';

// Public play never touches local files or services. Developer mode on a loopback host (?debug=1, see
// route.js) may load the optional .env.js debug config and the local MCP logger.
let DEBUG_MODE = false;
let DEBUG_START_LEVEL = 1;
let DEBUG_LEVELS = [];

if (localDevelopment()) {
    loadLocalLogger();
    try {
        const debugConfig = await import('../.env.js');
        DEBUG_MODE = debugConfig.DEBUG_MODE;
        DEBUG_START_LEVEL = debugConfig.DEBUG_START_LEVEL;
        DEBUG_LEVELS = debugConfig.DEBUG_LEVELS;
        console.log('Debug mode:', DEBUG_MODE ? 'ENABLED' : 'DISABLED');
    } catch (error) {
        console.log('No debug configuration found, using defaults');
    }
}

function loadLocalLogger() {
    window.MCP_LOGGING_ENABLED = true;
    window.MCP_LOGGING_APP_NAME = 'arkanoid';
    window.MCP_LOGGING_BACKEND_URL = 'http://localhost:22345';
    const script = document.createElement('script');
    script.src = window.MCP_LOGGING_BACKEND_URL + '/mcp-logger.js';
    script.onerror = () => {
        // Server is down, set stub for logger
        console.log('MCP Logger server offline, set stub for logger');
        window.logger = { log: (...args) => console.debug(...args) };
    };
    document.head.appendChild(script);
}

// Initialize and start game
async function startGame() {
    // Initialize the game instance
    const game = new Game();
    await game.ready;

    const query = new URLSearchParams(location.search);
    if (query.has('guide')) {
        const { showGuide } = await import('./field-guide.js');
        return showGuide(game);
    }

    // Developer hotkeys and controls exist only in developer mode.
    game.setDeveloperMode(developerMode());
    game.setDebugConfig({
        enabled: DEBUG_MODE,
        startLevel: DEBUG_START_LEVEL,
        availableLevels: DEBUG_LEVELS
    });

    // Initialize settings manager
    const settingsManager = new SettingsManager();

    // Connect settings manager to game
    game.setSettingsManager(settingsManager);

    // A click that starts or leaves a run is one activation: it must not also reach the serve listener.
    game.canvas.addEventListener('click', (event) => {
        if (game.gameState === 'start') game.start();
        else if (game.gameState === 'gameOver') game.restart();
        else return;
        event.stopPropagation();
    });

    const level = Number(query.get('level'));
    const practiceLevel = Number.isInteger(level) && level >= 1 && level <= game.levelManager.maxLevel ? level : null;

    // Semantic HTML layer over the canvas scenery: menu, settings and end-state controls.
    const shell = mountShell({
        game,
        settings: settingsManager,
        root: document.getElementById('shell'),
        live: document.getElementById('shell-status'),
        presentTypes: () => PRESENT_TYPES,
        practiceStart: practiceLevel,
        developer: game.developerMode
    });

    // Set up event listeners for keyboard input
    const settingsKeys = new Set(['ArrowUp', 'ArrowDown', ' ', 'Enter', 'Escape']);
    document.addEventListener('keydown', (event) => {
        // Enter/Space on a focused shell button activate that button once, natively.
        if (shell.ownsKey(event)) return;
        if (shell.handleSettingsKey(event)) return;
        // Debug level hotkeys start practice runs; the game's own handler still performs the jump.
        if (game.gameState === 'start' && game.debugConfig.enabled && /^[0-9]$/.test(event.key) &&
            game.debugConfig.availableLevels.includes(event.key === '0' ? 10 : Number(event.key))) {
            shell.markPractice();
        }
        if (game.gameState === 'settings') {
            if (!settingsKeys.has(event.key)) return;
            event.preventDefault();
            settingsManager.handleKeyDown(event.key, game);
            return;
        }
        game.handleKeyDown(event);
    });

    document.addEventListener('keyup', (event) => {
        game.handleKeyUp(event);
    });

    // Handle window resize events
    window.addEventListener('resize', () => {
        game.handleResize();
    });

    if (practiceLevel) {
        shell.markPractice();
        game.startDebugLevel(practiceLevel);
    }

    // Start the game loop
    game.startGameLoop();
}

// Start the game
startGame();
