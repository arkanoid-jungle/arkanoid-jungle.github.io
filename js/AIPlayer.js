/**
 * AI Player for Arkanoid - Automatic testing and gameplay
 * Features ball prediction, paddle control, and strategic decision making
 */
class AIPlayer {
    constructor(game) {
        this.game = game;
        this.paddle = game.paddle;
        this.enabled = false;
        this.debugMode = false;

        // AI Configuration
        this.config = {
            reactionTime: 50, // ms between AI decisions
            predictionDistance: 300, // pixels ahead to predict
            safetyMargin: 5, // pixels from paddle edge
            presentPriority: 0.8, // priority for collecting presents (0-1)
            aggressiveMode: false, // target specific bricks vs defensive play
            maxSpeed: 8, // maximum paddle movement speed
            accuracyThreshold: 0.95 // prediction accuracy threshold
        };

        // State tracking
        this.lastUpdate = 0;
        this.targetPosition = null;
        this.currentStrategy = 'defensive';
        this.stats = {
            ballsSaved: 0,
            presentsCollected: 0,
            bricksDestroyed: 0,
            perfectHits: 0,
            totalDecisions: 0,
            accuracy: 0
        };

        // Ball prediction cache
        this.predictionCache = new Map();
        this.predictionHistory = [];
    }

    /**
     * Enable/disable AI player
     */
    toggle(enabled = null) {
        this.enabled = enabled !== null ? enabled : !this.enabled;
        if (this.enabled) {
            console.log('🤖 AI Player ENABLED');
            this.startMonitoring();
        } else {
            console.log('👤 AI Player DISABLED - Manual control');
            this.stopMonitoring();
        }
        return this.enabled;
    }

    /**
     * Start AI monitoring loop
     */
    startMonitoring() {
        if (this.monitoringInterval) {
            clearInterval(this.monitoringInterval);
        }

        this.monitoringInterval = setInterval(() => {
            if (this.enabled && !this.game.paused && !this.game.gameOver) {
                this.update();
            }
        }, this.config.reactionTime);
    }

    /**
     * Stop AI monitoring
     */
    stopMonitoring() {
        if (this.monitoringInterval) {
            clearInterval(this.monitoringInterval);
            this.monitoringInterval = null;
        }
    }

    /**
     * Main AI update loop
     */
    update() {
        if (!this.enabled || this.game.paused || this.game.gameOver) return;

        this.stats.totalDecisions++;
        const currentTime = performance.now();

        // Get all balls and determine strategy
        const balls = this.game.balls;
        const presents = this.game.presentSystem ? this.game.presentSystem.presents : [];

        if (balls.length === 0) return;

        // Determine current strategy
        this.determineStrategy(balls, presents);

        // Calculate optimal paddle position
        const optimalPosition = this.calculateOptimalPosition(balls, presents);

        // Move paddle towards optimal position
        this.movePaddle(optimalPosition);

        // Update statistics
        this.updateStats(balls, presents);

        this.lastUpdate = currentTime;
    }

    /**
     * Determine current gameplay strategy
     */
    determineStrategy(balls, presents) {
        const hasDangerousBalls = balls.some(ball =>
            ball.y > this.game.canvas.height * 0.7 && ball.vy > 0
        );

        const hasValuablePresents = presents.some(present =>
            present.y > this.game.canvas.height * 0.5 &&
            this.getPresentPriority(present.type) > 0.7
        );

        if (hasDangerousBalls) {
            this.currentStrategy = 'defensive';
        } else if (hasValuablePresents && this.config.presentPriority > 0.5) {
            this.currentStrategy = 'present_collection';
        } else if (this.config.aggressiveMode && balls.length === 1) {
            this.currentStrategy = 'aggressive';
        } else {
            this.currentStrategy = 'balanced';
        }
    }

    /**
     * Calculate optimal paddle position
     */
    calculateOptimalPosition(balls, presents) {
        let targetX = this.paddle.x + this.paddle.width / 2;
        let highestPriority = -Infinity;

        // Check ball interception positions
        balls.forEach(ball => {
            const intersection = this.predictBallPaddleIntersection(ball);
            if (intersection) {
                const priority = this.getBallPriority(ball);
                if (priority > highestPriority) {
                    highestPriority = priority;
                    targetX = intersection.x;
                }
            }
        });

        // Check present collection opportunities
        if (this.currentStrategy === 'present_collection' || this.currentStrategy === 'balanced') {
            presents.forEach(present => {
                const intersection = this.predictPresentPaddleIntersection(present);
                if (intersection) {
                    const priority = this.getPresentPriority(present.type) * this.config.presentPriority;
                    if (priority > highestPriority) {
                        highestPriority = priority;
                        targetX = intersection.x;
                    }
                }
            });
        }

        // Apply safety margin and bounds checking
        const paddleHalfWidth = this.paddle.width / 2;
        targetX = Math.max(paddleHalfWidth + this.config.safetyMargin,
                          Math.min(this.game.canvas.width - paddleHalfWidth - this.config.safetyMargin,
                                  targetX));

        return targetX;
    }

    /**
     * Predict where ball will intersect with paddle level
     */
    predictBallPaddleIntersection(ball) {
        const paddleY = this.paddle.y;

        // Check if ball is moving towards paddle
        if (ball.vy <= 0 || ball.y > paddleY) return null;

        // Calculate time to reach paddle level
        const timeToPaddle = (paddleY - ball.y) / ball.vy;
        if (timeToPaddle <= 0) return null;

        // Calculate x position at paddle level
        let predictedX = ball.x + ball.vx * timeToPaddle;

        // Account for wall bounces
        let bounces = 0;
        while (predictedX < 0 || predictedX > this.game.canvas.width) {
            if (predictedX < 0) {
                predictedX = -predictedX;
                bounces++;
            } else if (predictedX > this.game.canvas.width) {
                predictedX = 2 * this.game.canvas.width - predictedX;
                bounces++;
            }

            // Limit bounce calculations to prevent infinite loops
            if (bounces > 10) return null;
        }

        // Add prediction accuracy based on distance
        const distance = Math.sqrt(Math.pow(predictedX - ball.x, 2) + Math.pow(paddleY - ball.y, 2));
        const accuracy = Math.max(0.5, 1 - (distance / this.config.predictionDistance));

        return {
            x: predictedX,
            accuracy: accuracy,
            time: timeToPaddle,
            distance: distance
        };
    }

    /**
     * Predict where present will intersect with paddle level
     */
    predictPresentPaddleIntersection(present) {
        const paddleY = this.paddle.y;

        // Calculate time to reach paddle level
        const timeToPaddle = (paddleY - present.y) / present.speed;
        if (timeToPaddle <= 0) return null;

        // Presents fall straight down
        const predictedX = present.x;

        return {
            x: predictedX,
            accuracy: 0.9, // Presents are easier to predict
            time: timeToPaddle,
            distance: paddleY - present.y
        };
    }

    /**
     * Get priority value for a ball
     */
    getBallPriority(ball) {
        let priority = 1.0;

        // Higher priority for faster balls
        const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
        priority += speed / 10;

        // Higher priority for balls closer to paddle
        const distanceToPaddle = this.paddle.y - ball.y;
        priority += (this.game.canvas.height - distanceToPaddle) / this.game.canvas.height;

        // Adjust based on current strategy
        switch (this.currentStrategy) {
            case 'defensive':
                priority *= 2.0;
                break;
            case 'aggressive':
                priority *= 0.8;
                break;
            case 'present_collection':
                priority *= 0.6;
                break;
        }

        return priority;
    }

    /**
     * Get priority value for a present type
     */
    getPresentPriority(presentType) {
        const priorities = {
            'MULTI_BALL': 0.9,
            'EXPAND_PADDLE': 0.85,
            'SLOW_BALL': 0.8,
            'SHIELD': 0.95,
            'ENERGY_BOOST': 0.7,
            'ENERGY_FREE': 0.75,
            'POWER_SHOT': 0.6,
            'BONUS_POINTS': 0.4
        };

        return priorities[presentType] || 0.5;
    }

    /**
     * Move paddle towards target position
     */
    movePaddle(targetX) {
        const paddleCenter = this.paddle.x + this.paddle.width / 2;
        const distance = targetX - paddleCenter;

        // Calculate movement speed
        let moveSpeed = Math.min(Math.abs(distance), this.config.maxSpeed);

        // Apply movement
        if (Math.abs(distance) > 1) {
            const direction = distance > 0 ? 1 : -1;

            if (this.paddle.velocity !== undefined) {
                this.paddle.velocity = direction * moveSpeed;
            }

            this.paddle.x += direction * moveSpeed;

            // Keep paddle in bounds
            this.paddle.x = Math.max(0, Math.min(this.game.canvas.width - this.paddle.width, this.paddle.x));
        }
    }

    /**
     * Update AI statistics
     */
    updateStats(balls, presents) {
        // Track balls saved (close calls)
        balls.forEach(ball => {
            if (ball.y > this.paddle.y - 50 && ball.vy > 0) {
                const intersection = this.predictBallPaddleIntersection(ball);
                if (intersection && Math.abs(intersection.x - (this.paddle.x + this.paddle.width / 2)) < this.paddle.width / 2) {
                    this.stats.ballsSaved++;
                }
            }
        });

        // Track presents collected
        presents.forEach(present => {
            if (present.y > this.paddle.y - 10 && present.y < this.paddle.y + this.paddle.height) {
                if (present.x > this.paddle.x && present.x < this.paddle.x + this.paddle.width) {
                    this.stats.presentsCollected++;
                }
            }
        });

        // Calculate accuracy
        if (this.stats.totalDecisions > 0) {
            this.stats.accuracy = (this.stats.ballsSaved + this.stats.presentsCollected) / this.stats.totalDecisions;
        }
    }

    /**
     * Get AI performance report
     */
    getPerformanceReport() {
        return {
            enabled: this.enabled,
            strategy: this.currentStrategy,
            stats: { ...this.stats },
            config: { ...this.config },
            uptime: this.monitoringInterval ? Date.now() - this.startTime : 0
        };
    }

    /**
     * Reset AI statistics
     */
    resetStats() {
        this.stats = {
            ballsSaved: 0,
            presentsCollected: 0,
            bricksDestroyed: 0,
            perfectHits: 0,
            totalDecisions: 0,
            accuracy: 0
        };
        this.startTime = Date.now();
    }

    /**
     * Set AI configuration
     */
    setConfig(newConfig) {
        Object.assign(this.config, newConfig);
        console.log('🤖 AI Config updated:', this.config);
    }

    /**
     * Toggle debug mode for visual indicators
     */
    toggleDebug() {
        this.debugMode = !this.debugMode;
        console.log('🤖 AI Debug Mode:', this.debugMode ? 'ON' : 'OFF');
        return this.debugMode;
    }

    /**
     * Draw debug visualizations
     */
    drawDebug(ctx) {
        if (!this.debugMode || !this.enabled) return;

        // Draw prediction lines
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 0, 0.5)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);

        this.game.balls.forEach(ball => {
            const intersection = this.predictBallPaddleIntersection(ball);
            if (intersection) {
                ctx.beginPath();
                ctx.moveTo(ball.x, ball.y);
                ctx.lineTo(intersection.x, this.paddle.y);
                ctx.stroke();

                // Draw intersection point
                ctx.fillStyle = 'yellow';
                ctx.beginPath();
                ctx.arc(intersection.x, this.paddle.y, 5, 0, Math.PI * 2);
                ctx.fill();
            }
        });

        // Draw target position
        if (this.targetPosition !== null) {
            ctx.strokeStyle = 'rgba(0, 255, 0, 0.8)';
            ctx.beginPath();
            ctx.moveTo(this.targetPosition, this.paddle.y - 10);
            ctx.lineTo(this.targetPosition, this.paddle.y + this.paddle.height + 10);
            ctx.stroke();
        }

        // Draw AI status
        ctx.fillStyle = 'white';
        ctx.font = '14px Arial';
        ctx.fillText(`AI: ${this.currentStrategy}`, 10, 30);
        ctx.fillText(`Accuracy: ${(this.stats.accuracy * 100).toFixed(1)}%`, 10, 50);
        ctx.fillText(`Balls Saved: ${this.stats.ballsSaved}`, 10, 70);

        ctx.restore();
    }

    /**
     * Destroy AI player
     */
    destroy() {
        this.stopMonitoring();
        this.enabled = false;
        this.predictionCache.clear();
        this.predictionHistory = [];
    }
}