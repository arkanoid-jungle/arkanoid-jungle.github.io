// Default fallback configuration
const DEFAULT_PRESENT_TYPES = {
    MULTI_BALL: {
        emoji: '🎱',
        color: '#2196F3',
        effect: 'spawnBalls',
        rarity: 0.15,
        description: 'Spawns 2 additional balls',
        duration: 0,
        level: 4,
        bonusConfig: {
            ballsToSpawn: 2,
            spawnAngles: [45, -45],
            ballColors: ['#FF69B4', '#87CEEB'],
            inheritMainBallSpeed: true,
            attachToPaddleIfUnlaunched: true,
            attachmentPositions: [0.25, 0.75]
        }
    },
    EXPAND_PADDLE: {
        emoji: '📏',
        color: '#4CAF50',
        effect: 'expandPaddle',
        rarity: 0.20,
        description: 'Increases paddle width by 40%',
        duration: 20000,
        level: 1,
        bonusConfig: {
            expansionFactor: 1.4,
            maxExpansions: 2,
            maxPaddleWidth: 240,
            durationRefreshEnabled: true,
            refreshNotification: 'Paddle Extended! Timer Reset!'
        }
    },
    SLOW_BALL: {
        emoji: '🐌',
        color: '#9C27B0',
        effect: 'slowBall',
        rarity: 0.15,
        description: 'Reduces ball velocity by 30%',
        duration: 15000,
        level: 8,
        bonusConfig: {
            speedReductionFactor: 0.7,
            preserveOriginalVelocity: true,
            velocityTrackingEnabled: true,
            durationRefreshEnabled: true,
            refreshNotification: 'Slow Ball Refreshed! Timer Reset!',
            visualEffectParticles: true,
            particleCount: 6,
            particleOrbitRadius: 20
        }
    },
    POWER_SHOT: {
        emoji: '⚡',
        color: '#FF9800',
        effect: 'powerShot',
        rarity: 0.10,
        description: 'Ball destroys bricks without bouncing',
        duration: 0,
        level: 5,
        bonusConfig: {
            instantBrickDestruction: true,
            effectPerBall: true,
            resetOnCollision: true,
            visualEffect: 'lightning'
        }
    },
    SHIELD: {
        emoji: '🛡️',
        color: '#00BCD4',
        effect: 'addShield',
        rarity: 0.20,
        description: 'Prevents ball loss for 1 collision',
        duration: 10000,
        level: 3,
        bonusConfig: {
            preventBallLoss: true,
            resetOnCollision: true,
            durationRefreshEnabled: true,
            refreshNotification: 'Shield Refreshed! Timer Reset!',
            collisionNotification: 'Shield Protected!',
            visualEffect: 'barrier',
            barrierHeight: 10,
            shimmerParticles: true,
            particleCount: 8
        }
    },
    BONUS_POINTS: {
        emoji: '💎',
        color: '#F44336',
        effect: 'addPoints',
        rarity: 0.20,
        description: 'Instant 500 points',
        duration: 0,
        level: 6,
        bonusConfig: {
            pointsAwarded: 500,
            scoreMultiplier: 1.0,
            visualEffect: 'sparkle'
        }
    },
    ENERGY_BOOST: {
        emoji: '🔵',
        color: '#03A9F4',
        effect: 'energyBoost',
        rarity: 0.15,
        description: 'Instantly restores 50% of max energy',
        duration: 20000,
        level: 2,
        bonusConfig: {
            energyRestoreType: 'percentage',
            energyRestoreAmount: 0.5,
            consumptionReductionFactor: 0.6,
            durationBasedEffect: true,
            visualEffect: 'energyWave'
        }
    },
    ENERGY_FREE: {
        emoji: '🔋',
        color: '#8BC34A',
        effect: 'energyFree',
        rarity: 0.10,
        description: 'No energy consumption for movement',
        duration: 15000,
        level: 7,
        bonusConfig: {
            zeroEnergyConsumption: true,
            consumptionReductionFactor: 0.0,
            durationBasedEffect: true,
            visualEffect: 'greenAura'
        }
    }
};

// Present types loaded from configuration - start with defaults
export let PRESENT_TYPES = { ...DEFAULT_PRESENT_TYPES };

// Load bonuses configuration
let loadingPromise = null;
let configLoaded = false;

export async function loadBonusesConfig() {
    // Return existing promise if already loading
    if (loadingPromise) {
        return loadingPromise;
    }

    // Return immediately if already loaded
    if (configLoaded) {
        return Promise.resolve(PRESENT_TYPES);
    }

    loadingPromise = (async () => {
        try {
            const response = await fetch('config/bonuses-config.json');
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const config = await response.json();

            // Filter out metadata fields and only keep valid present configurations
            const filteredConfig = {};
            Object.entries(config).forEach(([key, value]) => {
                // Skip metadata fields (starting with _)
                if (!key.startsWith('_') && typeof value === 'object' && value !== null && value.emoji && value.effect) {
                    filteredConfig[key] = value;
                }
            });

            // Update PRESENT_TYPES with filtered configuration
            PRESENT_TYPES = { ...filteredConfig };

            // Make globally accessible
            window.PRESENT_TYPES = PRESENT_TYPES;

            configLoaded = true;
            console.log('Bonuses configuration loaded successfully');

            return PRESENT_TYPES;
        } catch (error) {
            console.warn('Failed to load bonuses config, using defaults:', error);
            // Keep using default configuration
            configLoaded = true;
            return PRESENT_TYPES;
        }
    })();

    return loadingPromise;
}

// Initialize configuration immediately
loadBonusesConfig();

export class Present {
    constructor(x, y, type, game = null) {
        // Validate input parameters
        if (typeof x !== 'number' || typeof y !== 'number') {
            throw new Error(`Present constructor requires numeric x, y coordinates. Received: x=${typeof x}, y=${typeof y}`);
        }

        if (typeof type !== 'string' || !type.trim()) {
            console.error(`Invalid present type provided: ${type} (${typeof type}). Using fallback.`);
            type = 'BONUS_POINTS'; // Safe fallback
        }

        this.x = x;
        this.y = y;
        this.type = type;

        // Validate configuration object exists and is properly structured
        let config = PRESENT_TYPES[type];

        if (!config || typeof config !== 'object') {
            console.error(`Missing or invalid configuration for present type: ${type}. Using fallback configuration.`, config);
            config = null; // Force fallback
        }

        // Check if config has required properties
        if (config && (!config.emoji || !config.effect)) {
            console.warn(`Present configuration for type '${type}' is missing required properties. Using fallback.`, config);
            config = null; // Force fallback
        }

        // Ensure configuration exists with complete fallbacks
        this.config = config || {
            emoji: '❓',
            color: '#FFFFFF',
            effect: 'addPoints',
            rarity: 0.1,
            description: 'Unknown bonus',
            duration: 0,
            level: 1,
            bonusConfig: {}
        };

        // Validate and sanitize all required properties
        this.config.emoji = typeof this.config.emoji === 'string' && this.config.emoji ? this.config.emoji : '❓';
        this.config.color = typeof this.config.color === 'string' && this.config.color ? this.config.color : '#FFFFFF';
        this.config.effect = typeof this.config.effect === 'string' && this.config.effect ? this.config.effect : 'addPoints';
        this.config.description = typeof this.config.description === 'string' && this.config.description ? this.config.description : 'Unknown bonus';
        this.config.rarity = typeof this.config.rarity === 'number' && this.config.rarity >= 0 ? this.config.rarity : 0.1;
        this.config.duration = typeof this.config.duration === 'number' && this.config.duration >= 0 ? this.config.duration : 0;
        this.config.level = typeof this.config.level === 'number' && this.config.level > 0 ? this.config.level : 1;
        this.config.bonusConfig = typeof this.config.bonusConfig === 'object' && this.config.bonusConfig !== null ? this.config.bonusConfig : {};

        // Enhanced debug logging to diagnose configuration issues
        if (!this.config.emoji || this.config.emoji === '❓') {
            console.warn(`Present emoji missing for type: ${type}`, this.config);
        }

        // Physics properties - fall speed follows base level pace, independent of temporary effects
        const currentBallSpeed = game?.levelManager?.levelConfig?.gameBalance?.ballSpeed || game?.config?.ball?.baseSpeed || 3.5;
        this.velocity = currentBallSpeed * 0.70;
        this.rotation = 0;
        this.rotationSpeed = 0.05;
        this.width = 30;
        this.height = 30;
        this.caught = false;
        this.destroyed = false;

        // Visual effects
        this.particles = [];
        this.glowIntensity = 0;
        this.pulsePhase = Math.random() * Math.PI * 2;

        // Trail effect
        this.trail = [];
        this.maxTrailLength = 8;
    }

    update(deltaTime, canvas) {
        if (this.caught || this.destroyed) return;

        // Update position
        this.y += this.velocity;
        this.rotation += this.rotationSpeed;

        // Update trail
        this.trail.push({ x: this.x, y: this.y, opacity: 1 });
        if (this.trail.length > this.maxTrailLength) {
            this.trail.shift();
        }

        // Fade trail
        this.trail.forEach((point, index) => {
            point.opacity = (index + 1) / this.maxTrailLength * 0.5;
        });

        // Update visual effects
        this.pulsePhase += 0.1;
        this.glowIntensity = Math.sin(this.pulsePhase) * 0.3 + 0.7;

        // Update particles
        this.updateParticles();

        // Check if present is out of bounds
        if (this.y > canvas.height + this.height) {
            this.destroyed = true;
        }
    }

    updateParticles() {
        // Create new particles occasionally
        if (Math.random() < 0.3) {
            this.particles.push({
                x: this.x + Math.random() * this.width - this.width / 2,
                y: this.y + this.height / 2,
                vx: (Math.random() - 0.5) * 2,
                vy: Math.random() * -1 - 0.5,
                size: Math.random() * 3 + 1,
                life: 1,
                color: this.config.color || '#FFFFFF'
            });
        }

        // Update existing particles
        this.particles = this.particles.filter(particle => {
            particle.x += particle.vx;
            particle.y += particle.vy;
            particle.vy += 0.1; // gravity
            particle.life -= 0.02;
            particle.size *= 0.98;

            return particle.life > 0;
        });
    }

    checkCollision(paddle) {
        if (this.caught || this.destroyed) return false;

        const presentBottom = this.y + this.height;
        const presentRight = this.x + this.width;
        const paddleBottom = paddle.y + paddle.height;
        const paddleRight = paddle.x + paddle.width;

        // AABB collision detection
        if (this.x < paddleRight &&
            presentRight > paddle.x &&
            this.y < paddleBottom &&
            presentBottom > paddle.y) {

            this.caught = true;
            this.createCatchEffect();
            return true;
        }

        return false;
    }

    createCatchEffect() {
        // Create explosion of particles when caught
        for (let i = 0; i < 20; i++) {
            const angle = (Math.PI * 2 * i) / 20;
            const speed = Math.random() * 3 + 2;

            this.particles.push({
                x: this.x + this.width / 2,
                y: this.y + this.height / 2,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                size: Math.random() * 4 + 2,
                life: 1,
                color: this.config.color || '#FFFFFF'
            });
        }
    }

    draw(ctx) {
        if (this.destroyed) return;

        // Calculate center coordinates and radius first
        const centerX = this.x + this.width / 2;
        const centerY = this.y + this.height / 2;
        const radius = this.width / 2;

        // Draw enhanced trail with glow
        this.trail.forEach((point, index) => {
            ctx.save();
            const trailOpacity = point.opacity * 0.8;
            const trailSize = (this.width / 3) * (index / this.trail.length);

            // Draw trail glow
            ctx.globalAlpha = trailOpacity * 0.3;
            ctx.shadowColor = this.config.color || '#FFFFFF';
            ctx.shadowBlur = 10;
            ctx.fillStyle = this.config.color || '#FFFFFF';
            ctx.beginPath();
            ctx.arc(point.x + this.width / 2, point.y + this.height / 2,
                   trailSize + 2, 0, Math.PI * 2);
            ctx.fill();

            // Draw trail core
            ctx.globalAlpha = trailOpacity;
            ctx.shadowBlur = 0;
            ctx.beginPath();
            ctx.arc(point.x + this.width / 2, point.y + this.height / 2,
                   trailSize, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });

        // Draw enhanced particles with glow
        this.particles.forEach(particle => {
            ctx.save();
            ctx.globalAlpha = particle.life;

            // Draw particle glow
            ctx.shadowColor = particle.color;
            ctx.shadowBlur = particle.size * 2;
            ctx.fillStyle = particle.color;
            ctx.beginPath();
            ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
            ctx.fill();

            // Draw particle core
            ctx.shadowBlur = 0;
            ctx.globalAlpha = particle.life * 1.2;
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(particle.x, particle.y, particle.size * 0.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });

        // Save context for glow effect
        ctx.save();

        // Draw enhanced glow effect
        if (!this.caught) {
            ctx.shadowColor = this.config.color || '#FFFFFF';
            ctx.shadowBlur = 25 * this.glowIntensity;
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = 0;

            // Add outer glow ring
            ctx.save();
            ctx.globalAlpha = this.glowIntensity * 0.3;
            ctx.strokeStyle = this.config.color || '#FFFFFF';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(centerX, centerY, radius + 5, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        // Draw main circle background with gradient
        // Create gradient for 3D effect
        const gradient = ctx.createRadialGradient(
            centerX - radius/3, centerY - radius/3, 0,
            centerX, centerY, radius
        );

        // Use lighter and darker versions of the color
        const baseColor = this.config.color || '#FFFFFF'; // Fallback to white if color is undefined
        gradient.addColorStop(0, this.lightenColor(baseColor, 40));
        gradient.addColorStop(0.7, baseColor);
        gradient.addColorStop(1, this.darkenColor(baseColor, 20));

        ctx.fillStyle = gradient;
        ctx.globalAlpha = this.caught ? 0.6 : 1;
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
        ctx.fill();

        // Draw border with better contrast
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Add inner border for depth
        ctx.strokeStyle = this.darkenColor(baseColor, 30);
        ctx.lineWidth = 1;
        ctx.stroke();

        // Add rotating sparkle effect
        if (!this.caught && Math.random() < 0.02) {
            ctx.save();
            ctx.globalAlpha = 0.6;
            ctx.translate(centerX, centerY);
            ctx.rotate(this.pulsePhase * 2);

            // Draw sparkle
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.moveTo(0, -radius - 3);
            ctx.lineTo(-2, -radius - 8);
            ctx.lineTo(2, -radius - 8);
            ctx.closePath();
            ctx.fill();

            ctx.restore();
        }

        // Restore context (removes shadow)
        ctx.restore();

        // Draw emoji/icon with better rendering
        ctx.save();
        ctx.translate(centerX, centerY);
        ctx.rotate(this.rotation);

        // Draw enhanced emoji with better visibility
        ctx.font = 'bold 24px Apple Color Emoji, Segoe UI Emoji, Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Get emoji with fallback to prevent undefined display
        const emoji = this.config.emoji || '❓';

        // Draw enhanced shadow outline
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        for (let i = 1; i <= 2; i++) {
            ctx.fillText(emoji, i, i);
        }

        // Draw emoji with bright white color
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(emoji, 0, 0);

        // Add emoji highlight
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.fillText(emoji, -1, -1);

        ctx.restore();
    }

    // Helper method to lighten colors
    lightenColor(color, percent) {
        // Add validation for color parameter
        if (!color || typeof color !== 'string') {
            console.warn('Invalid color provided to lightenColor:', color);
            return '#FFFFFF'; // Return white as fallback
        }

        // Ensure color has # prefix for hex colors
        if (!color.startsWith('#')) {
            color = '#' + color;
        }

        const num = parseInt(color.replace("#", ""), 16);
        const amt = Math.round(2.55 * percent);
        const R = (num >> 16) + amt;
        const G = (num >> 8 & 0x00FF) + amt;
        const B = (num & 0x0000FF) + amt;
        return "#" + (0x1000000 + (R < 255 ? R < 1 ? 0 : R : 255) * 0x10000 +
            (G < 255 ? G < 1 ? 0 : G : 255) * 0x100 +
            (B < 255 ? B < 1 ? 0 : B : 255))
            .toString(16).slice(1);
    }

    // Helper method to darken colors
    darkenColor(color, percent) {
        // Add validation for color parameter
        if (!color || typeof color !== 'string') {
            console.warn('Invalid color provided to darkenColor:', color);
            return '#000000'; // Return black as fallback
        }

        // Ensure color has # prefix for hex colors
        if (!color.startsWith('#')) {
            color = '#' + color;
        }

        const num = parseInt(color.replace("#", ""), 16);
        const amt = Math.round(2.55 * percent);
        const R = (num >> 16) - amt;
        const G = (num >> 8 & 0x00FF) - amt;
        const B = (num & 0x0000FF) - amt;
        return "#" + (0x1000000 + (R < 255 ? R < 1 ? 0 : R : 255) * 0x10000 +
            (G < 255 ? G < 1 ? 0 : G : 255) * 0x100 +
            (B < 255 ? B < 1 ? 0 : B : 255))
            .toString(16).slice(1);
    }

    getEffect() {
        return this.config.effect;
    }

    getDescription() {
        return this.config.description;
    }
}
