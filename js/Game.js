import { campaignHref } from './route.js';
import { bendTrajectory } from './campaign-specials.js';
import { createClock, STEP_MS } from './simulation-clock.js';
import { Paddle } from './Paddle.js';
import { Ball } from './Ball.js';
import { Score } from './Score.js';
import { Lives } from './Lives.js';
import { PresentSystem } from './PresentSystem.js';
import { LevelManager } from './LevelManager.js';
import { VisualEffects } from './VisualEffects.js';
import { EnergySystem } from './EnergySystem.js';
import { EnergyBar } from './EnergyBar.js';
import { EnergyAnimation } from './EnergyAnimation.js';
import { SettingsManager } from './SettingsManager.js';
import { AudioManager } from './AudioManager.js';
import { ActiveBonusUI } from './ActiveBonusUI.js';
import { configManager } from './ConfigManager.js';
import { AIPlayer } from './AIPlayer.js';
import { AutoTester } from './AutoTester.js';
import { drawPlayfield } from './playfield-render.js';
import { campaignBounds } from './campaign-geometry.js';
import { drawScreen } from './screens.js';
import { launchBall, returnBall, bounceOffBrick, hitsBrick, hitsPaddle, isBallLost, moveBall, paddleHitOffset } from './ball-physics.js';

export class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.canvas.width = 900;
        this.canvas.height = 900;

        // Set canvas size based on background image when it loads
        this.backImg = new Image();
        this.backImg.src = 'images/back.jpg';
        this.frontImg = new Image();
        this.frontImg.src = 'images/front.jpg';
        this.gameOverImg = new Image();
        this.gameOverImg.src = 'images/game_over_monkeys.jpeg';

        this.gameState = 'start';
        this.keys = {};
        this.mouseX = null;
        this.mouseMovementAmount = 0;
        this.debugMode = false; // Debug mode toggle

        // Input mode system
        this.inputMode = 'mouse'; // 'mouse', 'keyboard', 'ai'

        // Demo mode properties
        this.demoMode = false;
        this.demoInterval = null;
        this.demoLevelDuration = 20000; // 20 seconds per level

        // Settings manager (will be injected from main.js)
        this.settingsManager = null;
        this.configManager = configManager;

        // Developer mode (?debug=1, route.js): AI, demo, tests and debug hotkeys. Off for public play.
        this.developerMode = false;

        // Debug configuration
        this.debugConfig = {
            enabled: false,
            startLevel: 1,
            availableLevels: []
        };

        // Core game objects (use relative positioning) - will be initialized after config loads
        const paddleY = this.canvas.height * 0.93; // 93% from top (lower position)
        const paddleX = this.canvas.width * 0.39; // 39% from left
        const paddleWidth = this.canvas.width * 0.13; // 13% of canvas width
        const ballX = this.canvas.width * 0.44; // 44% from left (center of paddle)
        const ballY = this.canvas.height * 0.85; // 85% from top (just above paddle)
        const ballRadius = this.canvas.width * 0.011; // 1.1% of canvas width

        // Store initial positions for later creation after config loads
        this.initialPositions = {
            paddleX,
            paddleY,
            paddleWidth,
            ballX,
            ballY,
            ballRadius
        };

        // These will be initialized in init() after config is loaded
        this.paddle = null;
        this.balls = [];
        this.ballLaunched = false;
        this.shakeEffect = 0;

        // Enhanced game systems (will be initialized asynchronously)
        this.visualEffects = new VisualEffects(this.canvas);
        this.presentSystem = new PresentSystem(this);
        this.levelManager = new LevelManager(this);
        this.audioManager = new AudioManager();
        this.activeBonusUI = new ActiveBonusUI(this.canvas, this.presentSystem);

        // Energy system (will load config asynchronously)
        this.energySystem = new EnergySystem(this);
        this.energyBar = new EnergyBar(20, 60, 150, 20);
        this.energyAnimation = new EnergyAnimation();
        this.energySystemInitialized = false;

        // AI Player system
        this.aiPlayer = new AIPlayer(this);

        // Auto testing system
        this.autoTester = new AutoTester(this);

        // Game state and scoring
        this.score = new Score(0, this.canvas.width / 2, 30, this.canvas.width, this.canvas.height);
        this.lives = new Lives(3, this.canvas.width, this.canvas.height);
        this.simulationTime = 0;

        this.ready = this.init();
    }

    async init() {
        // Initialize configuration manager first
        await Promise.all([this.configManager.initialize(), this.energySystem.ready, this.presentSystem.ready]);

        // Load energy config
        try {
            const response = await fetch('config/energy-config.json');
            this.config = await response.json();
        } catch (error) {
            console.warn('Could not load energy-config.json, using defaults:', error);
            this.config = {};
        }

        // Initialize game objects that depend on configuration
        this.paddle = new Paddle(
            this.initialPositions.paddleX,
            this.initialPositions.paddleY,
            this.initialPositions.paddleWidth,
            18,
            this.config
        );
        this.balls = [new Ball(
            this.initialPositions.ballX,
            this.initialPositions.ballY,
            this.initialPositions.ballRadius,
            '#0095DD',
            0
        )];

        console.log('Game initialized with configuration system');
    }


    getRandomColor() {
        const colors = ['#FF0000', '#00FF00', '#0000FF', '#FFFF00', '#FF00FF'];
        return colors[Math.floor(Math.random() * colors.length)];
    }

    addEventListeners() {
        if (this.inputBound) return;
        this.inputBound = true;
        document.addEventListener('mousemove', (e) => {
            const rect = this.canvas.getBoundingClientRect();
            this.mouseX = (e.clientX - rect.left) * this.canvas.width / rect.width;
            this.inputMode = 'mouse';
        });

        document.addEventListener('click', () => this.tryServe());
    }

    tryServe() {
        if (this.gameState !== 'playing' || !this.levelManager.levelInitialized ||
            this.levelManager.levelState !== 'playing' || this.ballLaunched || !this.balls.length) return false;
        this.dockBalls();
        this.ballLaunched = true;
        const speed = this.levelManager.ballSpeed;
        this.balls.forEach((ball, index) => {
            const angle = index === 0 ? 0 : (index % 2 ? -1 : 1) * Math.PI / 4;
            launchBall(ball, speed, angle);
        });
        return true;
    }

    start() {
        if (this.gameState === 'start') {
            this.gameState = 'playing';
            this.ballLaunched = false;
            this.addEventListeners();

            // Apply settings before starting game
            if (this.settingsManager) {
                this.settingsManager.applySettings(this);
            }

            // Start random music
            if (this.audioManager) {
                this.audioManager.playRandomMusic();
            }

            // Reset and initialize game systems
            this.visualEffects.reset();
            this.presentSystem.reset();
            this.levelManager.reset();
        }
    }

    setDeveloperMode(on) {
        this.developerMode = !!on;
    }

    // Set debug configuration (called from main.js). Debug level jumps need developer mode as well.
    setDebugConfig(debugConfig) {
        this.debugConfig = { ...debugConfig, enabled: !!debugConfig.enabled && this.developerMode };
        debugConfig = this.debugConfig;
        if (debugConfig.enabled) {
            console.log(`Debug mode enabled - Press 1-${debugConfig.availableLevels.length} to start at specific level`);
        }
    }

    // Start debug level
    startDebugLevel(level) {
        console.log(`Starting debug level: ${level}`);

        // Reset game state
        this.gameState = 'playing';
        this.ballLaunched = false;
        this.score.score = 0;
        this.lives.lives = 3;

        // Reset and initialize game systems
        this.resetBall();
        this.visualEffects.reset();
        this.presentSystem.reset();
        this.energySystem.reset();
        this.energyAnimation.reset();
        this.activeBonusUI.reset();

        // Start at specific level
        this.levelManager.startAtLevel(level);

        // Apply settings
        if (this.settingsManager) {
            this.settingsManager.applySettings(this);
        }

        // Start random music
        if (this.audioManager) {
            this.audioManager.playRandomMusic();
        }

        // Add event listeners
        this.addEventListeners();
    }

    // Set settings manager (called from main.js)
    setSettingsManager(settingsManager) {
        this.settingsManager = settingsManager;
        // Apply initial settings
        this.settingsManager.applySettings(this);
    }

    handleKeyDown(event) {
        this.keys[event.key] = true;

        // Handle debug mode level selection (keys 1-9 and 0 for level 10)
        if (this.debugConfig.enabled && this.gameState === 'start') {
            const key = event.key;
            if (key >= '1' && key <= '9') {
                const level = parseInt(key);
                if (this.debugConfig.availableLevels.includes(level)) {
                    this.startDebugLevel(level);
                    event.preventDefault();
                    return;
                }
            } else if (key === '0') {
                if (this.debugConfig.availableLevels.includes(10)) {
                    this.startDebugLevel(10);
                    event.preventDefault();
                    return;
                }
            }
        }

        if (event.key.toLowerCase() === 'g' && this.gameState === 'start') {
            location.assign(campaignHref({ guide: '' }));
            return;
        }

        if (event.key === 'Enter' && !event.repeat) this.tryServe();

        if (event.key === ' ') {
            if (event.repeat) return;
            if (this.gameState === 'start') {
                this.start();
            } else if (this.gameState === 'gameOver') {
                this.restart();
            } else {
                this.tryServe();
            }
            event.preventDefault();
        }

        if (event.key === 'Escape') {
            if (this.gameState === 'playing') {
                this.gameState = 'start';
                this.restart();
            } else if (this.gameState === 'start') {
                this.gameState = 'settings';
                if (this.settingsManager) {
                    this.settingsManager.reset();
                }
            }
        }

        // Handle settings menu access from start screen
        if (event.key === 's' && this.gameState === 'start') {
            this.gameState = 'settings';
            if (this.settingsManager) {
                this.settingsManager.reset();
            }
        }

        // Developer hotkeys: never in public play.
        if (!this.developerMode) return;

        // Toggle debug mode with '`' (backtick) key
        if (event.key === '`') {
            this.debugMode = !this.debugMode;
            if (this.debugMode) {
                console.log('Debug mode enabled - Press ` to toggle');
                this.energySystem.resetDebugInfo();
            }
        }

        // AI Player controls
        if (event.key === 'a' || event.key === 'A') {
            this.aiPlayer.toggle();
            event.preventDefault();
        }

        // AI debug mode toggle
        if (event.key === 'i' || event.key === 'I') {
            this.aiPlayer.toggleDebug();
            event.preventDefault();
        }

        // Auto-testing controls
        if (event.key === 't' || event.key === 'T') {
            if (!this.autoTester.enabled) {
                console.log('🧪 Starting automated testing...');
                this.autoTester.startTesting();
            } else {
                console.log('🧪 Stopping automated testing...');
                this.autoTester.stopTesting();
            }
            event.preventDefault();
        }

        // Demo mode controls
        if (event.key === 'd' || event.key === 'D') {
            if (!this.demoMode) {
                this.startDemoMode();
            } else {
                this.stopDemoMode();
            }
            event.preventDefault();
        }

        // Export test results
        if (event.key === 'e' || event.key === 'E') {
            if (this.autoTester.testResults.length > 0) {
                this.autoTester.exportResults();
            } else {
                console.log('🧪 No test results to export. Run tests first with T key.');
            }
            event.preventDefault();
        }

        // AI configuration shortcuts
        if (event.key >= '1' && event.key <= '5') {
            const aiMode = parseInt(event.key);
            switch(aiMode) {
                case 1:
                    this.aiPlayer.setConfig({ aggressiveMode: false, presentPriority: 0.3 });
                    console.log('🤖 AI Mode: Defensive');
                    break;
                case 2:
                    this.aiPlayer.setConfig({ aggressiveMode: false, presentPriority: 0.8 });
                    console.log('🤖 AI Mode: Present Collector');
                    break;
                case 3:
                    this.aiPlayer.setConfig({ aggressiveMode: true, presentPriority: 0.5 });
                    console.log('🤖 AI Mode: Aggressive');
                    break;
                case 4:
                    this.aiPlayer.setConfig({ aggressiveMode: false, presentPriority: 0.9, maxSpeed: 12 });
                    console.log('🤖 AI Mode: Speed Mode');
                    break;
                case 5:
                    this.aiPlayer.setConfig({ aggressiveMode: false, presentPriority: 0.5, maxSpeed: 4 });
                    console.log('🤖 AI Mode: Cautious');
                    break;
            }
            event.preventDefault();
        }
    }

    handleKeyUp(event) {
        this.keys[event.key] = false;
    }

    processMouseInput() {
        if (this.mouseX === null) return;
        const targetX = this.mouseX - this.paddle.width / 2;
        const distanceToTarget = targetX - this.paddle.x;

        // Calculate valid movement range (considering walls)
        const wallThickness = this.canvas.width * 0.011;
        const minValidX = wallThickness;
        const maxValidX = this.canvas.width - wallThickness - this.paddle.width;

        // Check if paddle is currently against a wall
        const paddleAtLeftWall = this.paddle.x <= minValidX;
        const paddleAtRightWall = this.paddle.x >= maxValidX;

        // Check if mouse is trying to push paddle into wall
        const mousePushingLeft = paddleAtLeftWall && targetX < this.paddle.x;
        const mousePushingRight = paddleAtRightWall && targetX > this.paddle.x;

        // Apply mouse force unless trying to push paddle into wall
        if (!mousePushingLeft && !mousePushingRight) {
            const mouseForce = distanceToTarget * 0.15; // Gentle attraction to mouse
            this.paddle.velocity += mouseForce;
            this.mouseMovementAmount = Math.abs(distanceToTarget);
        } else {
            this.mouseMovementAmount = 0;
        }
    }

    handleWallCollisions() {
        const wallState = {
            isHittingWall: false,
            mouseInputBlocked: false,
            hitLeftWall: false,
            hitRightWall: false,
            paddleVelocityBeforeCollision: this.paddle.velocity
        };

        const wallThickness = this.canvas.width * 0.011; // 1.1% of canvas width (was 10px at 900px)
        const minValidX = wallThickness;
        const maxValidX = this.canvas.width - wallThickness - this.paddle.width;

        // Check left wall collision
        if (this.paddle.x < minValidX) {
            this.paddle.x = minValidX;
            this.paddle.velocity = 0;
            wallState.isHittingWall = true;
            wallState.hitLeftWall = true;

            // Check if mouse is trying to push further left
            if (this.mouseX > 0 && this.mouseX < this.paddle.x + this.paddle.width / 2) {
                wallState.mouseInputBlocked = true;
            }
        }

        // Check right wall collision
        if (this.paddle.x + this.paddle.width > this.canvas.width - wallThickness) {
            this.paddle.x = maxValidX;
            this.paddle.velocity = 0;
            wallState.isHittingWall = true;
            wallState.hitRightWall = true;

            // Check if mouse is trying to push further right
            if (this.mouseX > 0 && this.mouseX > this.paddle.x + this.paddle.width / 2) {
                wallState.mouseInputBlocked = true;
            }
        }

        // Ensure paddle velocity is zero when hitting wall (failsafe)
        if (wallState.isHittingWall) {
            this.paddle.velocity = 0;
        }

        return wallState;
    }

    handleResize() {
        // Handle canvas resize if needed
    }

    // The AI records outcomes after the whole tick, including ticks that end the game or the level.
    update(deltaTime = STEP_MS) {
        try {
            this.updateState(deltaTime);
        } finally {
            if (this.aiPlayer?.enabled) this.aiPlayer.observe();
        }
    }

    updateState(deltaTime) {
        if (this.gameState !== 'playing') {
            return;
        }

        // Don't update game systems if level is not properly initialized yet
        if (!this.levelManager.levelInitialized) {
            return;
        }

        this.simulationTime += deltaTime;

        // Freeze play during the clear animation. Never spawn the next grid around a live ball.
        this.levelManager.update(deltaTime);
        if (this.levelManager.levelState !== 'playing') {
            if (this.ballLaunched) {
                this.ballLaunched = false;
                for (const ball of this.balls) ball.dx = ball.dy = 0;
                this.dockBalls();
            }
            return;
        }

        // Update present system
        this.presentSystem.update(deltaTime, this.paddle, this.balls, this.canvas);

        // Update visual effects
        this.visualEffects.update(deltaTime);

        // Move paddle with keyboard
        const leftPressed = this.keys['ArrowLeft'];
        const rightPressed = this.keys['ArrowRight'];

        if (leftPressed || rightPressed) {
            this.inputMode = 'keyboard';
            this.mouseMovementAmount = 0;
        }
        if (this.aiPlayer.enabled) {
            this.mouseMovementAmount = 0;
            this.inputMode = 'ai';
        } else if (this.inputMode === 'ai') {
            this.inputMode = 'keyboard';
        }

        // Process input based on current mode
        if (this.inputMode === 'ai') {
            this.aiPlayer.update();
        } else {
            this.paddle.applyEnergyEffects(this.energySystem);

            if (this.inputMode === 'keyboard') {
                this.paddle.update(leftPressed, rightPressed, this.energySystem, this.canvas.width);
            } else if (this.inputMode === 'mouse') {
                this.paddle.update(false, false, this.energySystem, this.canvas.width);
                this.processMouseInput();
            }
        }

        // Comprehensive wall collision detection and response
        const wallCollisionState = this.handleWallCollisions();

        // Update energy system with comprehensive wall state
        this.energySystem.update(
            deltaTime,
            this.paddle.velocity,
            this.mouseMovementAmount || 0,
            wallCollisionState.isHittingWall,
            wallCollisionState.mouseInputBlocked
        );
        this.energyBar.update(deltaTime, this.energySystem);
        this.energyAnimation.update(deltaTime, this.paddle, this.energySystem);

        // Update energy system with current level
        if (this.levelManager.currentLevel !== this.energySystem.currentLevel) {
            this.energySystem.setLevel(this.levelManager.currentLevel);
        }

        // Update balls
        if (this.ballLaunched) {
            this.updateBalls();
        } else {
            this.dockBalls();
        }

        // Check lose condition
        if (this.balls.length === 0) {
            if (!this.presentSystem.checkShieldCollision()) {
                this.lives.loseLife();
                this.visualEffects.addScreenShake(15, 300);

                if (this.lives.lives > 0) {
                    this.resetBall();
                } else {
                    this.gameState = 'gameOver';
                    this.visualEffects.createLevelTransitionEffect('game_over');
                }
            }
        } else {
            // Don't remove unlaunched balls - they have dx=0, dy=0 which is normal
            // Dead balls are handled by the updateBalls() method
        }
    }

    updateBalls() {
        const ballsToRemove = [];

        this.balls.forEach((ball, index) => {
            const lifeLost = this.updateBall(ball);

            if (lifeLost) {
                ballsToRemove.push(index);
            }
        });

        // Remove balls that were lost
        ballsToRemove.reverse().forEach(index => {
            this.balls.splice(index, 1);
        });
    }

    updateBall(ball) {
        bendTrajectory(ball, this.levelManager.specials?.field);
        const wallHits = moveBall(ball, campaignBounds(this.canvas));
        for (let hit = 0; hit < wallHits; hit++) this.audioManager?.playPercussionHit();

        // Shield collision (before bottom wall)
        const bottomShieldMargin = this.canvas.height * 0.022; // 20px at 900px = 2.2%
        if (this.presentSystem.activeEffects.shield.active && ball.y + ball.radius >= this.canvas.height - bottomShieldMargin) {
            ball.dy = -Math.abs(ball.dy); // Bounce ball upward
            ball.y = this.canvas.height - bottomShieldMargin - ball.radius;
            this.presentSystem.checkShieldCollision(); // Consume shield
            this.visualEffects.createShieldEffect(ball.x, ball.y);
            return false;
        }

        // Paddle collision
        if (hitsPaddle(ball, this.paddle)) {
            this.handlePaddleCollision(ball);
        }

        // Brick collision
        const hitBrick = this.checkBrickCollision(ball);
        if (hitBrick) {
            this.handleBrickCollision(ball, hitBrick);
        }

        return isBallLost(ball, this.canvas);
    }

    handlePaddleCollision(ball) {
        const hitPos = paddleHitOffset(ball, this.paddle);

        returnBall(ball, hitPos);

        // Play sound effect
        if (this.audioManager) {
            this.audioManager.playSound(400, 80);
        }

        // Remove power shot after paddle hit
        if (ball.powerShot) {
            ball.powerShot = false;
        }
    }

    checkBrickCollision(ball) {
        const bricks = this.levelManager.bricks;

        for (let c = 0; c < bricks.length; c++) {
            for (let r = 0; r < bricks[c].length; r++) {
                const brick = bricks[c][r];
                if (hitsBrick(ball, brick)) return brick;
            }
        }
        return null;
    }

    handleBrickCollision(ball, brick) {
        if (brick.type === 'gate') {
            bounceOffBrick(ball, brick);
            this.audioManager?.playSound(185, 60);
            return;
        }
        // Handle power shot effect
        if (ball.powerShot) {
            ball.powerShot = false;
            this.levelManager.onBrickDestroyed(brick);
            this.visualEffects.createPowerShotEffect(
                brick.x + brick.width / 2,
                brick.y + brick.height / 2
            );
            return;
        }

        const pierce = brick.glass && brick.currentDurability === 1;
        if ((pierce || bounceOffBrick(ball, brick)) && brick.hit()) {
            this.levelManager.onBrickDestroyed(brick);
            if (this.audioManager) {
                this.audioManager.playSound(800, 50);
                this.audioManager.playPercussionHit();
            }
        }
    }

    dockBalls() {
        this.balls.forEach((ball, index) => {
            const fraction = index === 0 ? 0.5 : index % 2 ? 0.25 : 0.75;
            ball.x = this.paddle.x + this.paddle.width * fraction;
            ball.y = this.paddle.y - ball.radius - this.canvas.height * 0.006;
        });
    }

    resetBall() {
        this.balls = [new Ball(
            this.initialPositions.ballX,
            this.initialPositions.ballY,
            this.initialPositions.ballRadius,
            '#0095DD',
            0
        )];
        this.ballLaunched = false;
    }

    // Playing frames belong to the playfield renderer; every other state is a shell scene.
    render() {
        if (this.gameState === 'playing') drawPlayfield(this, this.ctx);
        else drawScreen(this, this.ctx);
    }

    /** Same path as the S key on the start screen. */
    openSettings() {
        if (this.gameState !== 'start') return;
        this.gameState = 'settings';
        if (this.settingsManager) this.settingsManager.reset();
    }

    drawDebugInfo() {
        // Only show debug info if debug mode is enabled (press 'D' to toggle)
        if (!this.debugMode) return;

        const debugInfo = this.energySystem.getDebugInfo();
        const x = 20;
        let y = 100;
        const lineHeight = 15;
        const fontSize = 11;

        this.ctx.save();
        this.ctx.font = `${fontSize}px monospace`;
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        this.ctx.fillRect(x - 5, y - 15, 250, 195);

        this.ctx.fillStyle = '#00FF00';
        this.ctx.textAlign = 'left';

        this.ctx.fillText('=== ENERGY DEBUG ===', x, y);
        y += lineHeight * 1.5;

        this.ctx.fillStyle = '#FFFFFF';
        this.ctx.fillText(`Energy: ${debugInfo.currentEnergy.toFixed(1)}% (${debugInfo.energyState})`, x, y);
        y += lineHeight;

        this.ctx.fillText(`Moving: ${debugInfo.isMoving ? 'YES' : 'NO'}`, x, y);
        y += lineHeight;

        this.ctx.fillText(`Wall Hits: ${debugInfo.wallHitCount}`, x, y);
        y += lineHeight;

        this.ctx.fillText(`Mouse Blocks: ${debugInfo.mouseBlockCount}`, x, y);
        y += lineHeight;

        this.ctx.fillText(`Total Consumed: ${debugInfo.totalEnergyConsumed.toFixed(2)}`, x, y);
        y += lineHeight;

        this.ctx.fillText(`Total Recovered: ${debugInfo.totalEnergyRecovered.toFixed(2)}`, x, y);
        y += lineHeight;

        this.ctx.fillText(`Paddle Velocity: ${this.paddle.velocity.toFixed(2)}`, x, y);
        y += lineHeight;

        const activeBallSpeeds = this.balls.map(ball => Math.sqrt(ball.dx * ball.dx + ball.dy * ball.dy));
        const maxBallSpeed = activeBallSpeeds.length > 0 ? Math.max(...activeBallSpeeds) : 0;
        this.ctx.fillText(`Ball Speed: ${maxBallSpeed.toFixed(2)} (${this.balls.length} balls)`, x, y);
        y += lineHeight;

        this.ctx.fillText(`Mouse Movement: ${this.mouseMovementAmount.toFixed(2)}`, x, y);
        y += lineHeight;

        // Wall collision indicators
        const wallState = this.handleWallCollisions();
        this.ctx.fillStyle = wallState.isHittingWall ? '#FF0000' : '#00FF00';
        this.ctx.fillText(`Hitting Wall: ${wallState.isHittingWall ? 'YES' : 'NO'}`, x, y);
        y += lineHeight;

        this.ctx.fillStyle = wallState.mouseInputBlocked ? '#FFA500' : '#00FF00';
        this.ctx.fillText(`Mouse Blocked: ${wallState.mouseInputBlocked ? 'YES' : 'NO'}`, x, y);
        y += lineHeight;

        // Energy system protection status
        const protectionStatus = this.energySystem.getWallCollisionProtectionStatus();
        this.ctx.fillStyle = protectionStatus.isProtected ? '#00FFFF' : '#FF00FF';
        this.ctx.fillText(`Energy Protection: ${protectionStatus.isProtected ? 'ACTIVE' : 'INACTIVE'}`, x, y);

        this.ctx.restore();
    }

    restart() {
        this.simulationTime = 0;
        this.gameState = 'start';
        this.ballLaunched = false;
        this.shakeEffect = 0;
        this.paddle.x = this.initialPositions.paddleX;
        this.paddle.width = this.initialPositions.paddleWidth;
        this.paddle.velocity = 0;
        this.mouseX = null;
        this.mouseMovementAmount = 0;
        this.score.score = 0;
        this.lives.lives = 3;

        // Stop music and percussion
        if (this.audioManager) {
            this.audioManager.stopMusic();
            this.audioManager.stopPercussion();
        }

        // Reset all game systems
        this.resetBall();
        this.visualEffects.reset();
        this.presentSystem.reset();
        this.levelManager.reset();
        this.energySystem.reset();
        this.energyAnimation.reset();
        this.activeBonusUI.reset();
        this.aiPlayer.resetStats();
    }

    startDemoMode() {
        console.log('🎬 Demo Mode STARTED - Random levels, 20s each');
        this.demoMode = true;

        // Enable AI
        this.aiPlayer.toggle(true);

        // Start demo loop
        this.runDemoLevel();
    }

    runDemoLevel() {
        if (!this.demoMode) return;

        // Pick random level (1-10)
        const randomLevel = Math.floor(Math.random() * 10) + 1;
        console.log(`🎬 Demo: Starting Level ${randomLevel} for 20 seconds`);

        // Reset and start level
        this.gameState = 'playing';
        this.ballLaunched = false;
        this.score.score = 0;
        this.lives.lives = 3;

        this.resetBall();
        this.visualEffects.reset();
        this.presentSystem.reset();
        this.energySystem.reset();
        this.energyAnimation.reset();
        this.activeBonusUI.reset();

        this.levelManager.startAtLevel(randomLevel);

        // Apply settings
        if (this.settingsManager) {
            this.settingsManager.applySettings(this);
        }

        // Start music
        if (this.audioManager) {
            this.audioManager.playRandomMusic();
        }

        // Add event listeners if not already added
        this.addEventListeners();

        // Schedule next level after 20 seconds
        this.demoInterval = setTimeout(() => {
            this.runDemoLevel();
        }, this.demoLevelDuration);
    }

    stopDemoMode() {
        console.log('🎬 Demo Mode STOPPED');
        this.demoMode = false;

        if (this.demoInterval) {
            clearTimeout(this.demoInterval);
            this.demoInterval = null;
        }

        // Disable AI
        this.aiPlayer.toggle(false);

        // Return to start screen
        this.restart();
    }

    startGameLoop() {
        const advance = createClock(dt => this.update(dt));
        document.addEventListener('visibilitychange', () => advance(0, false));
        const gameLoop = (now = performance.now()) => {
            advance(now, !document.hidden && this.gameState === 'playing' && this.levelManager.levelInitialized);
            this.render();
            requestAnimationFrame(gameLoop);
        };

        gameLoop();
    }
}
