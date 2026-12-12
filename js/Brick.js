import { drawBrickFace, drawChip, drawSocket } from './brick-art.js';
import { reducedMotion } from './paint-kit.js';
import { drawGlowShadow } from './glow-cache.js';

export class Brick {
    constructor(x, y, width, height, type = 'standard', row = 0, currentLevel = 1, brickConfig = null) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.type = type;
        this.row = row;
        this.currentLevel = currentLevel;
        this.destroyed = false;
        this.damaged = false;

        // Store brick config for use in initialization
        this.brickConfig = brickConfig;

        // Apply config-based durability bonus
        if (brickConfig && brickConfig.durabilityBonusChance && Math.random() < brickConfig.durabilityBonusChance) {
            this.durabilityBonus = Math.random() < 0.5 ? 1 : 2; // 50% chance for +1, 50% chance for +2
        } else {
            this.durabilityBonus = 0;
        }

        // Initialize brick properties based on type
        this.initializeType();

        // Visual effects
        this.crackLevel = 0;
        this.pulsePhase = Math.random() * Math.PI * 2;
        this.particles = [];
        this.regenerateTimer = 0;
        this.canRegenerate = true; // Will be determined by percentage when destroyed
    }

    initializeType() {
        // Jungle-style color palette
        const jungleColors = [
            '#2D5016', // Dark Forest Green
            '#3A5F0B', // Jungle Green
            '#4A7C59', // Moss Green
            '#6B8E23', // Olive Drab
            '#556B2F', // Dark Olive Green
            '#8FBC8F', // Dark Sea Green
            '#228B22', // Forest Green
            '#006400', // Dark Green
            '#355E3B', // Rich Green
            '#4F7942', // Fern Green
            '#8A9A5B', // Sage Green
            '#6B8E23', // Army Green
            '#556B2F', // Flat Green
            '#3CB371', // Medium Sea Green
            '#2E8B57', // Sea Green
            '#90EE90' // Light Green
        ];

        const brickTypes = {
            standard: {
                durability: 1,
                points: 50,
                baseColor: this.getRandomJungleColor(jungleColors),
                special: false
            },
            metal: {
                durability: 2,
                points: 100,
                baseColor: '#8B7355', // Bronze/Bark color
                special: false
            },
            gold: {
                durability: 3,
                points: 200,
                baseColor: '#DAA520', // Goldenrod (jungle treasure)
                special: false
            },
            glass: { durability: 1, points: 75, baseColor: '#93e9ff', glass: true },
            hardened: { durability: 2, points: 150, baseColor: '#64cfed', glass: true },
            mist: { durability: 1, points: 125, baseColor: '#dabdff', glass: true, veiled: true },
            hardenedMist: { durability: 2, points: 175, baseColor: '#dabdff', glass: true, veiled: true },
            gate: { durability: 1, points: 0, baseColor: '#26393c' },
            switch: { durability: 1, points: 150, baseColor: '#ffcb52' },
            explosive: {
                durability: 1,
                points: 150,
                baseColor: '#CD5C5C', // Indian Red (volcanic)
                special: true,
                explosionRadius: 80
            },
            regenerating: {
                durability: 2,
                points: 125,
                baseColor: '#228B22', // Forest Green (life)
                special: true,
                regenerateTime: this.getRegenerationTime()
            },
            diamond: {
                durability: 4,
                points: 500,
                baseColor: '#E0FFFF', // Light Cyan (jungle water)
                special: true,
                sparkle: true
            }
        };

        const config = brickTypes[this.type] || brickTypes.standard;
        Object.assign(this, config);

        // Apply durability bonus from config (if any)
        this.durability += this.durabilityBonus;

        // Enforce max durability from config
        if (this.brickConfig && this.brickConfig.maxDurability) {
            this.durability = Math.min(this.durability, this.brickConfig.maxDurability);
        }

        // Make bonus bricks more noticeable
        if (this.special) {
            this.points += 50 * this.currentLevel; // Bonus points increase with level
        }

        // Set initial health
        this.maxDurability = this.durability;
        this.currentDurability = this.durability;

        // Darken color for bonus durability
        if (this.durabilityBonus > 0) {
            this.baseColor = this.darkenColor(this.baseColor, this.durabilityBonus * 20);
        }
    }

    getRegenerationTime() {
        // Get regeneration time from config, multiply by 3 to slow down, fallback to 30 seconds
        const configTime = this.brickConfig?.regenerationTime || 10000;
        return configTime * 3;
    }

    getRandomJungleColor(colors) {
        return colors[Math.floor(Math.random() * colors.length)];
    }

    darkenColor(color, amount) {
        const usePound = color[0] === '#';
        const col = usePound ? color.slice(1) : color;
        const num = parseInt(col, 16);
        let r = (num >> 16) - amount;
        let g = ((num >> 8) & 0x00FF) - amount;
        let b = (num & 0x0000FF) - amount;
        r = r > 255 ? 255 : r < 0 ? 0 : r;
        g = g > 255 ? 255 : g < 0 ? 0 : g;
        b = b > 255 ? 255 : b < 0 ? 0 : b;

        return (usePound ? '#' : '') + (r << 16 | g << 8 | b).toString(16).padStart(6, '0');
    }

    getJungleColor(tier) {
        const jungleColors = [
            '#228B22', // Forest Green
            '#32CD32', // Lime Green
            '#90EE90', // Light Green
            '#006400', // Dark Green
            '#9ACD32', // Yellow Green
            '#556B2F', // Dark Olive Green
            '#6B8E23', // Olive Drab
            '#8FBC8F'  // Dark Sea Green
        ];
        return jungleColors[Math.floor(tier) % jungleColors.length];
    }

    hit() {
        if (this.destroyed || this.type === 'gate') return false;

        this.currentDurability--;
        this.damaged = true;

        // Create hit particles
        this.createHitParticles();

        if (this.currentDurability <= 0) {
            this.destroy();
            return true;
        }

        // Update visual state based on remaining durability
        this.crackLevel = Math.floor((1 - this.currentDurability / this.maxDurability) * 3);
        return false;
    }

    destroy() {
        this.destroyed = true;
        this.createDestructionParticles();

        // Special effects for different brick types
        if (this.type === 'explosive') {
            return { explosive: true, x: this.x + this.width / 2, y: this.y + this.height / 2, radius: this.explosionRadius };
        }
        return null;
    }

    createHitParticles() {
        const particleCount = 8;
        for (let i = 0; i < particleCount; i++) {
            const angle = (Math.PI * 2 * i) / particleCount;
            const speed = Math.random() * 2 + 1;

            this.particles.push({
                x: this.x + this.width / 2,
                y: this.y + this.height / 2,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                size: Math.random() * 3 + 1,
                life: 1,
                color: this.baseColor
            });
        }
    }

    createDestructionParticles() {
        const particleCount = 20;
        for (let i = 0; i < particleCount; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = Math.random() * 4 + 2;

            this.particles.push({
                x: this.x + Math.random() * this.width,
                y: this.y + Math.random() * this.height,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                size: Math.random() * 5 + 2,
                life: 1,
                color: this.baseColor,
                gravity: 0.2
            });
        }
    }

    updateParticles(deltaTime) {
        this.particles = this.particles.filter(particle => {
            particle.x += particle.vx;
            particle.y += particle.vy;

            if (particle.gravity) {
                particle.vy += particle.gravity;
            }

            particle.life -= 0.02;
            particle.size *= 0.98;

            return particle.life > 0;
        });
    }

    update(deltaTime) {
        // Update pulse animation for special bricks
        if (this.special) {
            this.pulsePhase += 0.05;
        }

        // Update regeneration timer
        if (this.type === 'regenerating' && this.destroyed && this.canRegenerate) {
            this.regenerateTimer += deltaTime;
            if (this.regenerateTimer >= this.regenerateTime) {
                this.regenerate();
            }
        }

        // Update particles
        this.updateParticles(deltaTime);
    }

    regenerate() {
        this.destroyed = false;
        this.currentDurability = this.maxDurability;
        this.crackLevel = 0;
        this.damaged = false;
        this.regenerateTimer = 0;
        this.createRegenerationEffect();
    }

    createRegenerationEffect() {
        // Create swirling particles for regeneration
        for (let i = 0; i < 15; i++) {
            const angle = (Math.PI * 2 * i) / 15;
            const radius = 30;

            this.particles.push({
                x: this.x + this.width / 2 + Math.cos(angle) * radius,
                y: this.y + this.height / 2 + Math.sin(angle) * radius,
                vx: -Math.cos(angle) * 2,
                vy: -Math.sin(angle) * 2,
                size: 4,
                life: 1,
                color: '#32CD32',
                swirl: true
            });
        }
    }

    draw(ctx) {
        if (this.destroyed && this.type !== 'regenerating') return;
        if (this.particles.length && !reducedMotion()) this.drawChips(ctx);
        if (this.destroyed) return;

        if (!drawBrickFace(ctx, this)) this.draw3DBrick(ctx, 1);
        if (this.special) this.drawSpecialEffects(ctx);
        // Counts and damage go last, above the glows.
        if (this.maxDurability > 1 && !this.glass && this.type !== 'gate' && this.type !== 'switch') {
            drawChip(ctx, this);
            drawSocket(ctx, this);
        }
    }

    /** Up to four small fading chips from the existing hit particles. */
    drawChips(ctx) {
        const alpha = ctx.globalAlpha;
        const count = Math.min(4, this.particles.length);
        for (let i = 0; i < count; i++) {
            const p = this.particles[i];
            const s = Math.max(1.5, p.size * 0.8);
            ctx.globalAlpha = alpha * Math.max(0, Math.min(1, p.life));
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
        }
        ctx.globalAlpha = alpha;
    }

    draw3DBrick(ctx, opacity) {
        // Draw shadow
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        ctx.fillRect(this.x + 4, this.y + 4, this.width, this.height);

        // Draw main brick face with gradient for 3D effect
        const faceGradient = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.height);

        if (this.type === 'gold') {
            faceGradient.addColorStop(0, this.adjustColorBrightness(this.baseColor, 40, opacity));
            faceGradient.addColorStop(0.5, this.baseColor);
            faceGradient.addColorStop(1, this.adjustColorBrightness(this.baseColor, -30, opacity));
        } else if (this.type === 'metal') {
            faceGradient.addColorStop(0, this.adjustColorBrightness(this.baseColor, 60, opacity));
            faceGradient.addColorStop(0.3, this.baseColor);
            faceGradient.addColorStop(0.7, this.adjustColorBrightness(this.baseColor, -20, opacity));
            faceGradient.addColorStop(1, this.adjustColorBrightness(this.baseColor, -40, opacity));
        } else if (this.type === 'diamond') {
            faceGradient.addColorStop(0, this.adjustColorBrightness(this.baseColor, 50, opacity));
            faceGradient.addColorStop(0.5, this.baseColor);
            faceGradient.addColorStop(1, this.adjustColorBrightness(this.baseColor, -30, opacity));
        } else {
            faceGradient.addColorStop(0, this.adjustColorBrightness(this.baseColor, 30, opacity));
            faceGradient.addColorStop(0.5, this.baseColor);
            faceGradient.addColorStop(1, this.adjustColorBrightness(this.baseColor, -25, opacity));
        }

        ctx.fillStyle = faceGradient;
        ctx.fillRect(this.x, this.y, this.width, this.height);

        // Draw top edge for 3D effect
        const topGradient = ctx.createLinearGradient(this.x, this.y, this.x, this.y + 8);
        topGradient.addColorStop(0, this.adjustColorBrightness(this.baseColor, 70, opacity));
        topGradient.addColorStop(1, this.adjustColorBrightness(this.baseColor, 20, opacity));

        ctx.fillStyle = topGradient;
        ctx.fillRect(this.x, this.y, this.width, 8);

        // Draw left edge for 3D effect
        const leftGradient = ctx.createLinearGradient(this.x, this.y, this.x + 8, this.y);
        leftGradient.addColorStop(0, this.adjustColorBrightness(this.baseColor, 50, opacity));
        leftGradient.addColorStop(1, this.adjustColorBrightness(this.baseColor, 10, opacity));

        ctx.fillStyle = leftGradient;
        ctx.fillRect(this.x, this.y, 8, this.height);

        // Draw bottom edge for depth
        ctx.fillStyle = this.adjustColorBrightness(this.baseColor, -40, opacity);
        ctx.fillRect(this.x, this.y + this.height - 4, this.width, 4);

        // Draw right edge for depth
        ctx.fillStyle = this.adjustColorBrightness(this.baseColor, -30, opacity);
        ctx.fillRect(this.x + this.width - 4, this.y, 4, this.height);

        // Draw border
        ctx.strokeStyle = this.adjustColorBrightness(this.baseColor, -50, opacity);
        ctx.lineWidth = 1;
        ctx.strokeRect(this.x, this.y, this.width, this.height);

        ctx.restore();
    }

    adjustColorBrightness(color, amount, opacity = 1) {
        const usePound = color[0] === '#';
        const col = usePound ? color.slice(1) : color;
        const num = parseInt(col, 16);
        let r = (num >> 16) + amount;
        let g = ((num >> 8) & 0x00FF) + amount;
        let b = (num & 0x0000FF) + amount;
        r = r > 255 ? 255 : r < 0 ? 0 : r;
        g = g > 255 ? 255 : g < 0 ? 0 : g;
        b = b > 255 ? 255 : b < 0 ? 0 : b;

        const result = (usePound ? '#' : '') + (r << 16 | g << 8 | b).toString(16).padStart(6, '0');
        return opacity < 1 ? result + Math.floor(opacity * 255).toString(16).padStart(2, '0') : result;
    }

    drawJunglePattern(ctx, opacity) {
        ctx.save();
        ctx.globalAlpha = opacity * 0.3;

        // Draw tribal/leaf patterns
        ctx.strokeStyle = this.adjustBrightness(this.baseColor, -30, 1);
        ctx.lineWidth = 1;

        // Simple leaf pattern
        const centerX = this.x + this.width / 2;
        const centerY = this.y + this.height / 2;

        // Draw leaf veins
        ctx.beginPath();
        ctx.moveTo(centerX, this.y + 5);
        ctx.lineTo(centerX, this.y + this.height - 5);
        ctx.moveTo(this.x + 5, centerY);
        ctx.lineTo(this.x + this.width - 5, centerY);
        ctx.stroke();

        // Draw decorative tribal marks
        const markSize = 4;
        ctx.fillStyle = this.adjustBrightness(this.baseColor, -40, opacity);

        // Corner decorations
        [
            [this.x + markSize, this.y + markSize],
            [this.x + this.width - markSize, this.y + markSize],
            [this.x + markSize, this.y + this.height - markSize],
            [this.x + this.width - markSize, this.y + this.height - markSize]
        ].forEach(([x, y]) => {
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x - markSize/2, y);
            ctx.lineTo(x, y - markSize/2);
            ctx.closePath();
            ctx.fill();
        });

        ctx.restore();
    }

    // Glows use cached shadows (glow-cache.js); live shadowBlur here cost about 160 blurs per frame on level 50.
    // Restrained rims only: no fills over the counters, no white sparkles competing with the pearl.
    drawSpecialEffects(ctx) {
        const still = reducedMotion();
        ctx.save();
        if (this.type === 'explosive') {
            const pulse = still ? 0.75 : Math.sin(this.pulsePhase * 1.5) * 0.25 + 0.65;
            ctx.strokeStyle = '#FF7958';
            ctx.lineWidth = 2;
            ctx.globalAlpha = pulse;
            drawGlowShadow(ctx, { kind: 'stroke', width: this.width + 2, height: this.height + 2, lineWidth: 2, glow: '#FF5A2E' },
                this.x - 1, this.y - 1, 10 * pulse, 10);
            ctx.strokeRect(this.x - 1, this.y - 1, this.width + 2, this.height + 2);
        } else if (this.type === 'diamond' && this.sparkle) {
            const shine = still ? 0.6 : Math.sin(this.pulsePhase * 2) * 0.25 + 0.6;
            ctx.strokeStyle = '#81DEFF';
            ctx.lineWidth = 1.5;
            ctx.globalAlpha = shine * 0.8;
            drawGlowShadow(ctx, { kind: 'stroke', width: this.width + 2, height: this.height + 2, lineWidth: 1.5, glow: '#81DEFF' },
                this.x - 1, this.y - 1, 8 * shine, 8);
            ctx.strokeRect(this.x - 1, this.y - 1, this.width + 2, this.height + 2);
        }
        if (this.durabilityBonus > 0) {
            const glow = still ? 0.4 : Math.sin(this.pulsePhase * 0.8) * 0.15 + 0.4;
            ctx.strokeStyle = '#FFD270';
            ctx.lineWidth = 1;
            ctx.globalAlpha = glow;
            drawGlowShadow(ctx, { kind: 'stroke', width: this.width, height: this.height, lineWidth: 1, glow: '#FFD270' },
                this.x, this.y, 6 * glow, 6);
            ctx.strokeRect(this.x, this.y, this.width, this.height);
        }
        ctx.restore();
    }

    adjustBrightness(color, amount, opacity = 1) {
        const usePound = color[0] === '#';
        const col = usePound ? color.slice(1) : color;
        const num = parseInt(col, 16);
        let r = (num >> 16) + amount;
        let g = ((num >> 8) & 0x00FF) + amount;
        let b = (num & 0x0000FF) + amount;
        r = r > 255 ? 255 : r < 0 ? 0 : r;
        g = g > 255 ? 255 : g < 0 ? 0 : g;
        b = b > 255 ? 255 : b < 0 ? 0 : b;

        const result = (usePound ? '#' : '') + (r << 16 | g << 8 | b).toString(16).padStart(6, '0');
        return opacity < 1 ? result + Math.floor(opacity * 255).toString(16).padStart(2, '0') : result;
    }

    getBorderColor(opacity) {
        if (this.type === 'gold') {
            return `rgba(184, 134, 11, ${opacity})`;
        } else if (this.type === 'metal') {
            return `rgba(169, 169, 169, ${opacity})`;
        } else if (this.type === 'diamond') {
            return `rgba(100, 149, 237, ${opacity})`;
        } else {
            return this.adjustBrightness(this.baseColor, -50, opacity);
        }
    }

    getPoints() {
        return this.points;
    }

    getType() {
        return this.type;
    }

    isSpecial() {
        return this.special;
    }
}
