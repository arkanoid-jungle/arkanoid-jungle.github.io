export class SettingsManager {
    constructor() {
        this.settings = {
            energyBarEnabled: true,
            energyAnimationEnabled: true,
            soundEnabled: true,
            musicEnabled: true,
            musicVolume: 60,
            particlesEnabled: true
        };

        this.menuState = 'main'; // 'main', 'energy', 'back'
        this.selectedOption = 0;
        this.menuOptions = {
            main: ['Energy', 'Sound', 'Gift guide', 'Back'],
            energy: ['Energy Bar: ON', 'Energy Animation: ON', 'Back'],
            sound: ['Sound Effects: ON', 'Music: ON', 'Music Volume: 60%', 'Back'],
            bonuses: ['Back']
        };

        this.loadSettings();
        this.updateMenuText();
    }

    loadSettings() {
        try {
            const savedSettings = localStorage.getItem('arkanoidSettings');
            if (savedSettings) {
                this.settings = { ...this.settings, ...JSON.parse(savedSettings) };
            }
        } catch (error) {
            console.warn('Failed to load settings from localStorage:', error);
        }
    }

    saveSettings() {
        try {
            localStorage.setItem('arkanoidSettings', JSON.stringify(this.settings));
        } catch (error) {
            console.warn('Failed to save settings to localStorage:', error);
        }
    }

    handleKeyDown(key, game) {
        if (game.gameState !== 'settings') return;

        switch (key) {
            case 'ArrowUp':
                this.selectedOption = (this.selectedOption - 1 + this.getCurrentMenuOptions().length) % this.getCurrentMenuOptions().length;
                break;
            case 'ArrowDown':
                this.selectedOption = (this.selectedOption + 1) % this.getCurrentMenuOptions().length;
                break;
            case ' ':
            case 'Enter':
                this.selectOption(game);
                break;
            case 'Escape':
                this.menuState = 'main';
                this.selectedOption = 0;
                game.gameState = 'start';
                break;
        }
    }

    getCurrentMenuOptions() {
        return this.menuOptions[this.menuState] || this.menuOptions.main;
    }

    selectOption(game) {
        const options = this.getCurrentMenuOptions();
        const selectedOptionText = options[this.selectedOption];

        if (this.menuState === 'main') {
            switch (this.selectedOption) {
                case 0: // Energy Settings
                    this.menuState = 'energy';
                    this.selectedOption = 0;
                    break;
                case 1: // Sound Settings
                    this.menuState = 'sound';
                    this.selectedOption = 0;
                    break;
                case 2: // Bonuses Guide
                    this.menuState = 'bonuses';
                    this.selectedOption = 0;
                    break;
                case 3: // Back
                    game.gameState = 'start';
                    this.selectedOption = 0;
                    break;
            }
        } else if (this.menuState === 'energy') {
            switch (this.selectedOption) {
                case 0: // Energy Bar toggle
                    this.settings.energyBarEnabled = !this.settings.energyBarEnabled;
                    this.updateMenuText();
                    this.saveSettings();
                    break;
                case 1: // Energy Animation toggle
                    this.settings.energyAnimationEnabled = !this.settings.energyAnimationEnabled;
                    this.updateMenuText();
                    this.saveSettings();
                    break;
                case 2: // Back
                    this.menuState = 'main';
                    this.selectedOption = 0;
                    break;
            }
        } else if (this.menuState === 'sound') {
            switch (this.selectedOption) {
                case 0: // Sound Effects toggle
                    this.settings.soundEnabled = !this.settings.soundEnabled;
                    this.updateMenuText();
                    this.saveSettings();
                    break;
                case 1: // Music toggle
                    this.settings.musicEnabled = !this.settings.musicEnabled;
                    this.updateMenuText();
                    this.saveSettings();
                    break;
                case 2: // Music Volume
                    this.settings.musicVolume = (this.settings.musicVolume + 10) % 110;
                    if (this.settings.musicVolume === 0) this.settings.musicVolume = 10;
                    this.updateMenuText();
                    this.saveSettings();
                    break;
                case 3: // Back
                    this.menuState = 'main';
                    this.selectedOption = 0;
                    break;
            }
        } else if (this.menuState === 'bonuses') {
            switch (this.selectedOption) {
                case 0: // Back
                    this.menuState = 'main';
                    this.selectedOption = 0;
                    break;
            }
        }
    }

    updateMenuText() {
        this.menuOptions.energy[0] = `Energy Bar: ${this.settings.energyBarEnabled ? 'ON' : 'OFF'}`;
        this.menuOptions.energy[1] = `Energy Animation: ${this.settings.energyAnimationEnabled ? 'ON' : 'OFF'}`;
        this.menuOptions.sound[0] = `Sound Effects: ${this.settings.soundEnabled ? 'ON' : 'OFF'}`;
        this.menuOptions.sound[1] = `Music: ${this.settings.musicEnabled ? 'ON' : 'OFF'}`;
        this.menuOptions.sound[2] = `Music Volume: ${this.settings.musicVolume}%`;
    }

    applySettings(game) {
        if (game.energyBar) {
            game.energyBar.setEnabled(this.settings.energyBarEnabled);
        }
        if (game.energyAnimation) {
            game.energyAnimation.setEnabled(this.settings.energyAnimationEnabled);
        }
        if (game.audioManager) {
            game.audioManager.setMusicEnabled(this.settings.musicEnabled);
            game.audioManager.setSoundEnabled(this.settings.soundEnabled);
            game.audioManager.setVolume(this.settings.musicVolume);
        }
        if (game.visualEffects) {
            // Placeholder for particle settings
        }
    }

    reset() {
        this.menuState = 'main';
        this.selectedOption = 0;
        this.updateMenuText();
    }
}