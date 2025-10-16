/**
 * AI Player for Arkanoid - Automatic testing and gameplay
 * Features ball prediction, paddle control, and strategic decision making
 */
export class AIPlayer {
    constructor(game) {
        this.game = game;
        this.paddle = game.paddle;
        this.enabled = false;
        this.debugMode = false;

        // AI Configuration
        this.config = {
            predictionDistance: 300, // pixels ahead to predict
            safetyMargin: 5, // pixels from paddle edge
            presentPriority: 0.6, // priority for collecting presents (0-1)
            aggressiveMode: true, // target specific bricks vs defensive play (changed to true)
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

        // Target position smoothing to prevent jitter
        this.smoothedTargetX = null;
        this.targetSmoothingFactor = 0.3; // 0 = no smoothing, 1 = instant
    }

    /**
     * Enable/disable AI player
     */
    toggle(enabled = null) {
        this.enabled = enabled !== null ? enabled : !this.enabled;
        console.log(this.enabled ? 'AI Player ENABLED' : 'AI Player DISABLED - Manual control');
        return this.enabled;
    }

    /**
     * Main AI update loop
     */
    update() {
        if (!this.enabled || this.game.gameState !== 'playing') return;

        this.stats.totalDecisions++;
        const currentTime = performance.now();

        // Get all balls and determine strategy with defensive checks
        const balls = this.game.balls || [];
        const presents = this.game.presentSystem?.presents || [];

        if (balls.length === 0) return;

        // Check if ball is far away - use prediction mode instead of idle
        const closestBallDistance = this.getClosestBallDistance(balls);
        const IDLE_DISTANCE_THRESHOLD = 200; // pixels

        if (closestBallDistance > IDLE_DISTANCE_THRESHOLD) {
            // Ball is far away - predict where it will land and pre-position
            const predictedLanding = this.predictBallLanding(balls);

            if (predictedLanding) {
                // Move slowly toward predicted landing position (energy-efficient)
                this.movePaddle(predictedLanding, true); // Pass true for "slow mode"
            } else {
                // No prediction available - move to center for defensive positioning
                const centerX = this.game.canvas.width / 2;
                this.movePaddle(centerX, true);
            }

            return; // Skip normal targeting logic
        }

        // Determine current strategy
        this.determineStrategy(balls, presents);

        // Calculate optimal paddle position
        const optimalPosition = this.calculateOptimalPosition(balls, presents);

        // Store target for debug visualization
        this.targetPosition = optimalPosition;

        // Move paddle towards optimal position
        this.movePaddle(optimalPosition);

        // Update statistics
        this.updateStats(balls, presents);

        this.lastUpdate = currentTime;
    }

    /**
     * Get distance to closest ball (helper for prediction state detection)
     */
    getClosestBallDistance(balls) {
        if (!balls || balls.length === 0) return Infinity;

        let closestDistance = Infinity;
        balls.forEach(ball => {
            if (!ball) return;
            const distance = this.paddle.y - ball.y;
            if (distance > 0 && distance < closestDistance) {
                closestDistance = distance;
            }
        });

        return closestDistance;
    }

    /**
     * Predict where the ball will eventually land based on current trajectory
     * Simulates ball physics including wall bounces and brick collisions
     */
    predictBallLanding(balls) {
        if (!balls || balls.length === 0) return null;

        // Use the ball moving downward with highest speed (most immediate threat)
        let targetBall = null;
        let highestDownwardSpeed = 0;

        balls.forEach(ball => {
            if (!ball) return;
            if (ball.dy > highestDownwardSpeed) {
                highestDownwardSpeed = ball.dy;
                targetBall = ball;
            }
        });

        if (!targetBall) {
            // No ball moving downward, find the one most likely to come down soon
            targetBall = balls[0];
        }

        // Simulate ball trajectory
        return this.simulateBallTrajectory(targetBall);
    }

    /**
     * Simulate ball trajectory to predict landing position
     * Accounts for wall bounces and approximate brick collisions
     */
    simulateBallTrajectory(ball) {
        const MAX_SIMULATION_STEPS = 1000; // Prevent infinite loops
        const SIMULATION_TIME_STEP = 1; // Simulate 1 frame at a time

        // Clone ball state for simulation
        let simX = ball.x;
        let simY = ball.y;
        let simDx = ball.dx;
        let simDy = ball.dy;

        const paddleY = this.paddle.y;
        const wallThickness = this.game.canvas.width * 0.011;
        const canvasWidth = this.game.canvas.width;

        // Simulate forward in time
        for (let step = 0; step < MAX_SIMULATION_STEPS; step++) {
            // Update position
            simX += simDx * SIMULATION_TIME_STEP;
            simY += simDy * SIMULATION_TIME_STEP;

            // Check wall bounces (left/right)
            if (simX <= wallThickness || simX >= canvasWidth - wallThickness) {
                simDx = -simDx;
                simX = simX <= wallThickness ? wallThickness : canvasWidth - wallThickness;
            }

            // Check top wall bounce
            const topWallMargin = this.game.canvas.height * 0.033;
            if (simY <= topWallMargin) {
                simDy = -simDy;
                simY = topWallMargin;
            }

            // Check if ball reached paddle level
            if (simY >= paddleY && simDy > 0) {
                // Ball has reached paddle level, return predicted X position
                return simX;
            }

            // Simple brick collision approximation
            // If ball enters brick area, assume it bounces vertically
            const brickAreaBottom = this.game.canvas.height * 0.5; // Approximate
            if (simY < brickAreaBottom && simDy < 0) {
                // Ball moving upward in brick area - might hit a brick
                // Simple approximation: reverse vertical direction
                const bricks = this.game.levelManager?.bricks;
                if (bricks && this.isBrickInPath(simX, simY, bricks)) {
                    simDy = -simDy; // Bounce back down
                }
            }
        }

        // Simulation didn't converge, return center as fallback
        return this.game.canvas.width / 2;
    }

    /**
     * Check if there's a brick near the simulated ball position
     * Simplified check for trajectory prediction
     */
    isBrickInPath(x, y, bricks) {
        if (!Array.isArray(bricks)) return false;

        const CHECK_RADIUS = 30; // pixels - approximation radius

        for (let column of bricks) {
            if (!Array.isArray(column)) continue;

            for (let brick of column) {
                if (!brick || brick.destroyed) continue;

                // Check if brick is near this position
                if (Math.abs(brick.x + brick.width / 2 - x) < CHECK_RADIUS &&
                    Math.abs(brick.y + brick.height / 2 - y) < CHECK_RADIUS) {
                    return true;
                }
            }
        }

        return false;
    }

    /**
     * Determine current gameplay strategy
     */
    determineStrategy(balls, presents) {
        // Defensive checks: ensure arrays exist
        if (!Array.isArray(balls)) {
            console.warn('AIPlayer: balls is not an array, defaulting to defensive strategy');
            this.currentStrategy = 'defensive';
            return;
        }
        if (!Array.isArray(presents)) {
            console.warn('AIPlayer: presents is not an array, using empty array');
            presents = [];
        }

        const hasDangerousBalls = balls.some(ball =>
            ball && ball.y > this.game.canvas.height * 0.7 && ball.dy > 0
        );

        const hasValuablePresents = presents.some(present =>
            present && present.y > this.game.canvas.height * 0.5 &&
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
        let targetBrick = null;
        let ballToTarget = null;

        // Defensive checks
        const safeBalls = Array.isArray(balls) ? balls : [];
        const safePresents = Array.isArray(presents) ? presents : [];

        // Check ball interception positions
        safeBalls.forEach(ball => {
            if (!ball) return;
            const intersection = this.predictBallPaddleIntersection(ball);
            if (intersection) {
                const priority = this.getBallPriority(ball);
                if (priority > highestPriority) {
                    highestPriority = priority;
                    targetX = intersection.x;
                    ballToTarget = ball;

                    // Select target brick for this ball
                    targetBrick = this.selectTargetBrick(ball);
                }
            }
        });

        // Check present collection opportunities
        if (this.currentStrategy === 'present_collection' || this.currentStrategy === 'balanced') {
            safePresents.forEach(present => {
                if (!present) return;
                const intersection = this.predictPresentPaddleIntersection(present);
                if (intersection) {
                    const priority = this.getPresentPriority(present.type) * this.config.presentPriority;
                    if (priority > highestPriority) {
                        highestPriority = priority;
                        targetX = intersection.x;
                        targetBrick = null; // Don't target bricks when collecting presents
                        ballToTarget = null;
                    }
                }
            });
        }

        // If we have a target brick and ball, calculate paddle position to hit it
        if (targetBrick && ballToTarget && this.config.aggressiveMode) {
            targetX = this.calculatePaddlePositionToHitBrick(ballToTarget, targetBrick, targetX);
        }

        // Apply safety margin and bounds checking
        const paddleHalfWidth = this.paddle.width / 2;
        targetX = Math.max(paddleHalfWidth + this.config.safetyMargin,
                          Math.min(this.game.canvas.width - paddleHalfWidth - this.config.safetyMargin,
                                  targetX));

        // Store target brick for debug visualization
        this.targetBrick = targetBrick;

        // FIX 2: Apply exponential smoothing to stabilize target position
        // This prevents jitter from small variations in target calculation
        if (this.smoothedTargetX === null) {
            this.smoothedTargetX = targetX;
        } else {
            // Exponential moving average - smooths out jitter
            this.smoothedTargetX = this.smoothedTargetX * (1 - this.targetSmoothingFactor) +
                                  targetX * this.targetSmoothingFactor;
        }

        return this.smoothedTargetX;
    }

    /**
     * Predict where ball will intersect with paddle level
     */
    predictBallPaddleIntersection(ball) {
        const paddleY = this.paddle.y;

        // Check if ball is moving towards paddle
        if (ball.dy <= 0 || ball.y > paddleY) return null;

        // Calculate time to reach paddle level
        const timeToPaddle = (paddleY - ball.y) / ball.dy;
        if (timeToPaddle <= 0) return null;

        // Calculate x position at paddle level
        let predictedX = ball.x + ball.dx * timeToPaddle;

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
        const timeToPaddle = (paddleY - present.y) / present.velocity;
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
        const speed = Math.sqrt(ball.dx * ball.dx + ball.dy * ball.dy);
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
     * Select the best target brick to hit
     * Returns the brick with the highest combined score based on:
     * - Vertical priority (lower bricks first)
     * - Reachability (can we angle the ball to hit it?)
     * - Brick value (special bricks worth more)
     */
    selectTargetBrick(ball) {
        const bricks = this.game.levelManager?.bricks || [];
        if (!Array.isArray(bricks) || bricks.length === 0) return null;

        let bestBrick = null;
        let bestScore = -Infinity;

        // Iterate through all bricks
        bricks.forEach(column => {
            if (!Array.isArray(column)) return;
            column.forEach(brick => {
                if (!brick || brick.destroyed) return;

                // Score this brick based on multiple factors
                const score = this.scoreBrick(brick, ball);

                if (score > bestScore) {
                    bestScore = score;
                    bestBrick = brick;
                }
            });
        });

        return bestBrick;
    }

    /**
     * Score a brick based on targeting priority
     * Higher scores indicate better targets
     */
    scoreBrick(brick, ball) {
        // Calculate brick center
        const brickCenterX = brick.x + brick.width / 2;
        const brickCenterY = brick.y + brick.height / 2;

        // Factor 1: Vertical priority (lower bricks are higher priority)
        const verticalPriority = (this.game.canvas.height - brickCenterY) / this.game.canvas.height;

        // Factor 2: Reachability (can we angle to hit it?)
        const horizontalDistance = Math.abs(brickCenterX - ball.x);
        const verticalDistance = Math.abs(brickCenterY - ball.y);
        const reachability = verticalDistance > 0 ? 1 / (1 + horizontalDistance / verticalDistance) : 0.5;

        // Factor 3: Brick value (special bricks worth more)
        let brickValue = 1.0;
        if (brick.durability > 1) brickValue = 1.5; // Metal/gold bricks
        if (brick.type === 'explosive') brickValue = 2.0; // High value
        if (brick.type === 'diamond') brickValue = 3.0; // Highest value

        // Combine factors with weights
        return verticalPriority * 0.4 + reachability * 0.4 + brickValue * 0.2;
    }

    /**
     * Calculate paddle position needed to hit a specific brick
     * Uses physics to determine where ball should hit paddle to create the right bounce angle
     */
    calculatePaddlePositionToHitBrick(ball, brick, ballIntersectionX) {
        if (!brick) return ballIntersectionX; // Fallback to defensive position

        // Calculate brick center
        const brickCenterX = brick.x + brick.width / 2;
        const brickCenterY = brick.y + brick.height / 2;

        // Calculate desired horizontal direction to hit brick
        const ballToBrickX = brickCenterX - ballIntersectionX;

        // Determine paddle hit position to create that angle
        // Paddle hit position ranges from -1 (left edge) to +1 (right edge)
        // We want to position paddle so ball hits at appropriate spot

        // If brick is to the left, we want ball to hit paddle's right side (to bounce left)
        // If brick is to the right, we want ball to hit paddle's left side (to bounce right)

        const desiredHitPosition = -Math.sign(ballToBrickX) * 0.6; // -0.6 to 0.6 range

        // Calculate paddle center position needed to achieve this hit
        const paddleHalfWidth = this.paddle.width / 2;
        const paddleCenterX = ballIntersectionX - (desiredHitPosition * paddleHalfWidth);

        return paddleCenterX;
    }

    /**
     * Calculate strategic offset to create angled bounces toward bricks
     * This prevents perfect centering which causes vertical bounces
     * @deprecated - Replaced by direct brick targeting system
     */
    calculateStrategicOffset(balls) {
        // Analyze brick field to determine where to aim
        const brickAnalysis = this.analyzeBrickField();

        // Base offset amount depends on strategy
        let baseOffset = 0;
        switch (this.currentStrategy) {
            case 'defensive':
                baseOffset = 8; // Small offset, prioritize safety
                break;
            case 'aggressive':
                baseOffset = 20; // Large offset, aim aggressively at bricks
                break;
            case 'balanced':
                baseOffset = 15; // Moderate offset
                break;
            default:
                baseOffset = 12;
        }

        // Determine offset direction based on brick density
        let offsetDirection = 0;

        if (brickAnalysis.leftDensity > brickAnalysis.rightDensity * 1.3) {
            // More bricks on left, aim left
            offsetDirection = -1;
        } else if (brickAnalysis.rightDensity > brickAnalysis.leftDensity * 1.3) {
            // More bricks on right, aim right
            offsetDirection = 1;
        } else if (brickAnalysis.centerDensity < brickAnalysis.sideDensity * 0.7) {
            // Center is sparse, aim at denser sides
            offsetDirection = Math.random() < 0.5 ? -1 : 1;
        } else {
            // Roughly balanced, add slight offset to avoid perfect centering
            // Alternate direction for variety
            offsetDirection = (Date.now() % 2000 < 1000) ? 1 : -1;
        }

        // Reduce offset if ball is very close to paddle (emergency mode)
        if (balls.length > 0 && balls[0]) {
            const closestBall = balls.reduce((closest, ball) => {
                if (!ball) return closest;
                const dist = this.paddle.y - ball.y;
                return (!closest || dist < (this.paddle.y - closest.y)) ? ball : closest;
            }, null);

            if (closestBall) {
                const distanceToPaddle = this.paddle.y - closestBall.y;
                if (distanceToPaddle < 100) {
                    // Very close - reduce offset for safety
                    baseOffset *= 0.5;
                }
            }
        }

        return baseOffset * offsetDirection;
    }

    /**
     * Analyze brick field to determine targeting strategy
     * Returns brick density information for strategic positioning
     */
    analyzeBrickField() {
        const bricks = this.game.levelManager?.bricks || [];

        if (!Array.isArray(bricks) || bricks.length === 0) {
            return {
                leftDensity: 0,
                centerDensity: 0,
                rightDensity: 0,
                sideDensity: 0,
                totalBricks: 0
            };
        }

        let leftCount = 0;
        let centerCount = 0;
        let rightCount = 0;
        let totalCount = 0;

        const canvasWidth = this.game.canvas.width;
        const leftBoundary = canvasWidth * 0.33;
        const rightBoundary = canvasWidth * 0.67;

        // Count bricks in each zone
        bricks.forEach(column => {
            if (!Array.isArray(column)) return;

            column.forEach(brick => {
                if (!brick || brick.destroyed) return;

                totalCount++;
                const brickCenterX = brick.x + brick.width / 2;

                if (brickCenterX < leftBoundary) {
                    leftCount++;
                } else if (brickCenterX > rightBoundary) {
                    rightCount++;
                } else {
                    centerCount++;
                }
            });
        });

        // Calculate densities (0-1 scale)
        const leftDensity = totalCount > 0 ? leftCount / totalCount : 0;
        const centerDensity = totalCount > 0 ? centerCount / totalCount : 0;
        const rightDensity = totalCount > 0 ? rightCount / totalCount : 0;
        const sideDensity = leftDensity + rightDensity;

        return {
            leftDensity,
            centerDensity,
            rightDensity,
            sideDensity,
            totalBricks: totalCount,
            leftCount,
            centerCount,
            rightCount
        };
    }

    /**
     * Move paddle towards target position
     */
    movePaddle(targetX, slowMode = false) {
        const paddleCenter = this.paddle.x + this.paddle.width / 2;
        const distance = targetX - paddleCenter;

        // Adjust dead zone based on mode
        const DEAD_ZONE = slowMode ? 30 : 15; // Larger dead zone in slow mode
        if (Math.abs(distance) <= DEAD_ZONE) {
            // Already at target - stop moving completely to recover energy
            if (this.paddle.velocity !== undefined) {
                this.paddle.velocity = 0;
            }
            return; // Don't move at all
        }

        // Calculate speed based on mode
        let maxSpeed = slowMode ? 2 : this.config.maxSpeed; // Much slower in slow mode
        let moveSpeed = Math.min(Math.abs(distance), maxSpeed);

        // Proportional control: move slower when close to target (smooth approach)
        // This reduces jitter and energy waste while approaching target
        const slowDownDistance = slowMode ? 100 : 50; // Larger slowdown distance in slow mode
        if (Math.abs(distance) < slowDownDistance) {
            moveSpeed *= Math.abs(distance) / slowDownDistance; // Proportional slowdown
        }

        // Don't move if speed is too small (prevents micro-movements)
        const MIN_MOVE_SPEED = 0.5; // Don't move if speed is less than 0.5 pixels/frame
        if (moveSpeed < MIN_MOVE_SPEED) {
            // Movement too small - just stop
            if (this.paddle.velocity !== undefined) {
                this.paddle.velocity = 0;
            }
            return;
        }

        // Apply movement
        const direction = distance > 0 ? 1 : -1;

        if (this.paddle.velocity !== undefined) {
            this.paddle.velocity = direction * moveSpeed;
        }

        this.paddle.x += direction * moveSpeed;

        // Keep paddle in bounds
        this.paddle.x = Math.max(0, Math.min(this.game.canvas.width - this.paddle.width, this.paddle.x));
    }

    /**
     * Update AI statistics
     */
    updateStats(balls, presents) {
        // Defensive checks
        const safeBalls = Array.isArray(balls) ? balls : [];
        const safePresents = Array.isArray(presents) ? presents : [];

        // Track balls saved (close calls)
        safeBalls.forEach(ball => {
            if (!ball) return;
            if (ball.y > this.paddle.y - 50 && ball.dy > 0) {
                const intersection = this.predictBallPaddleIntersection(ball);
                if (intersection && Math.abs(intersection.x - (this.paddle.x + this.paddle.width / 2)) < this.paddle.width / 2) {
                    this.stats.ballsSaved++;
                }
            }
        });

        // Track presents collected
        safePresents.forEach(present => {
            if (!present) return;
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
            config: { ...this.config }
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

        ctx.save();

        // Draw brick density zones
        const brickAnalysis = this.analyzeBrickField();
        const canvasWidth = this.game.canvas.width;
        const canvasHeight = this.game.canvas.height;
        const leftBoundary = canvasWidth * 0.33;
        const rightBoundary = canvasWidth * 0.67;

        // Draw zone overlays
        ctx.globalAlpha = 0.15;

        // Left zone
        ctx.fillStyle = `rgba(255, 0, 0, ${brickAnalysis.leftDensity})`;
        ctx.fillRect(0, 0, leftBoundary, canvasHeight);

        // Center zone
        ctx.fillStyle = `rgba(0, 255, 0, ${brickAnalysis.centerDensity})`;
        ctx.fillRect(leftBoundary, 0, rightBoundary - leftBoundary, canvasHeight);

        // Right zone
        ctx.fillStyle = `rgba(0, 0, 255, ${brickAnalysis.rightDensity})`;
        ctx.fillRect(rightBoundary, 0, canvasWidth - rightBoundary, canvasHeight);

        ctx.globalAlpha = 1.0;

        // Draw target brick highlight
        if (this.targetBrick && !this.targetBrick.destroyed) {
            ctx.strokeStyle = 'rgba(255, 0, 0, 0.8)';
            ctx.lineWidth = 3;
            ctx.setLineDash([10, 5]);
            ctx.strokeRect(
                this.targetBrick.x - 2,
                this.targetBrick.y - 2,
                this.targetBrick.width + 4,
                this.targetBrick.height + 4
            );

            // Draw line from ball to target brick
            const safeBalls = this.game.balls || [];
            if (safeBalls.length > 0 && safeBalls[0]) {
                ctx.strokeStyle = 'rgba(255, 100, 100, 0.5)';
                ctx.lineWidth = 2;
                ctx.setLineDash([5, 5]);
                ctx.beginPath();
                ctx.moveTo(safeBalls[0].x, safeBalls[0].y);
                ctx.lineTo(
                    this.targetBrick.x + this.targetBrick.width / 2,
                    this.targetBrick.y + this.targetBrick.height / 2
                );
                ctx.stroke();
            }
        }

        // Draw prediction lines
        ctx.strokeStyle = 'rgba(255, 255, 0, 0.5)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);

        const safeBalls = this.game.balls || [];
        safeBalls.forEach(ball => {
            if (!ball) return;
            const intersection = this.predictBallPaddleIntersection(ball);
            if (intersection) {
                ctx.beginPath();
                ctx.moveTo(ball.x, ball.y);
                ctx.lineTo(intersection.x, this.paddle.y);
                ctx.stroke();

                // Draw intersection point (predicted)
                ctx.fillStyle = 'yellow';
                ctx.beginPath();
                ctx.arc(intersection.x, this.paddle.y, 5, 0, Math.PI * 2);
                ctx.fill();
            }
        });

        // Draw predicted landing position (for far-away balls)
        const closestBallDistance = this.getClosestBallDistance(safeBalls);
        if (closestBallDistance > 200 && safeBalls.length > 0) {
            const predictedLanding = this.predictBallLanding(safeBalls);
            if (predictedLanding) {
                ctx.strokeStyle = 'rgba(255, 165, 0, 0.7)'; // Orange
                ctx.lineWidth = 2;
                ctx.setLineDash([15, 10]);
                ctx.beginPath();
                ctx.moveTo(predictedLanding, this.paddle.y - 30);
                ctx.lineTo(predictedLanding, this.paddle.y + this.paddle.height + 30);
                ctx.stroke();

                // Draw label
                ctx.fillStyle = 'orange';
                ctx.font = '12px Arial';
                ctx.textAlign = 'center';
                ctx.fillText('Predicted', predictedLanding, this.paddle.y - 35);
            }
        }

        // Draw target position (with strategic offset applied)
        if (this.targetPosition !== null) {
            ctx.strokeStyle = 'rgba(0, 255, 0, 0.8)';
            ctx.lineWidth = 3;
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.moveTo(this.targetPosition, this.paddle.y - 10);
            ctx.lineTo(this.targetPosition, this.paddle.y + this.paddle.height + 10);
            ctx.stroke();
        }

        // Draw AI status with brick analysis
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(5, 5, 280, 160);

        ctx.fillStyle = 'white';
        ctx.font = '14px Arial';
        ctx.textAlign = 'left';
        ctx.fillText(`AI Strategy: ${this.currentStrategy}`, 10, 25);
        ctx.fillText(`Mode: ${this.config.aggressiveMode ? 'Aggressive' : 'Defensive'}`, 10, 45);
        ctx.fillText(`Balls Saved: ${this.stats.ballsSaved}`, 10, 65);

        // Target brick info
        if (this.targetBrick) {
            ctx.fillStyle = '#FF6666';
            ctx.fillText(`Target: Brick at (${Math.round(this.targetBrick.x)}, ${Math.round(this.targetBrick.y)})`, 10, 85);
        } else {
            ctx.fillStyle = '#999';
            ctx.fillText(`Target: None`, 10, 85);
        }

        // Brick density info
        ctx.fillStyle = '#FFD700';
        ctx.fillText(`Brick Analysis:`, 10, 110);
        ctx.fillStyle = '#FF6666';
        ctx.fillText(`  Left: ${brickAnalysis.leftCount} (${(brickAnalysis.leftDensity * 100).toFixed(0)}%)`, 10, 125);
        ctx.fillStyle = '#66FF66';
        ctx.fillText(`  Center: ${brickAnalysis.centerCount} (${(brickAnalysis.centerDensity * 100).toFixed(0)}%)`, 10, 140);
        ctx.fillStyle = '#6666FF';
        ctx.fillText(`  Right: ${brickAnalysis.rightCount} (${(brickAnalysis.rightDensity * 100).toFixed(0)}%)`, 10, 155);

        ctx.restore();
    }

    /**
     * Destroy AI player
     */
    destroy() {
        this.enabled = false;
        this.predictionCache.clear();
        this.predictionHistory = [];
    }
}