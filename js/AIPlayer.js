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
            presentPriority: 1.8, // Reduced from 2.5 - still important but not overwhelming
            aggressiveMode: true, // target specific bricks vs defensive play
            maxSpeed: 10, // maximum paddle movement speed
            accuracyThreshold: 0.95, // prediction accuracy threshold
            ballPresentPriorityRatio: 0.7 // Increased from 0.5 - balls get more priority for better brick targeting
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

        // Auto-launch ball if not launched
        if (!this.game.ballLaunched && this.game.balls.length > 0) {
            this.game.ballLaunched = true;
            const ballSpeed = this.game.config?.ball?.baseSpeed || 2.5;
            
            this.game.balls.forEach((ball, index) => {
                if (index === 0) {
                    ball.dy = -ballSpeed;
                } else {
                    const angle = (index % 2 === 0 ? 1 : -1) * Math.PI / 4;
                    ball.dx = Math.sin(angle) * ballSpeed;
                    ball.dy = -Math.cos(angle) * ballSpeed;
                }
            });
        }

        this.stats.totalDecisions++;
        const currentTime = performance.now();

        // Get all balls and determine strategy with defensive checks
        const balls = this.game.balls || [];
        const presents = this.game.presentSystem?.activePresents || [];

        // Debug: Log presents detection (temporary)
        if (presents.length > 0 && (!this.lastPresentLog || Date.now() - this.lastPresentLog > 2000)) {
            console.log(`🎁 AI detected ${presents.length} presents:`, presents.map(p => p.type));
            this.lastPresentLog = Date.now();
        }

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

        // Debug present targeting decisions
        if (this.debugMode && presents.length > 0) {
            this.debugPresentDecision(balls, presents, optimalPosition);
        }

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
     * Check if there are any dangerously close balls that should take priority over presents
     */
    hasDangerousBalls(balls) {
        if (!balls || balls.length === 0) return false;

        const DANGEROUS_DISTANCE = 25; // pixels from paddle - EVEN MORE aggressive for present catching
        const DANGEROUS_SPEED = 7.0; // minimum downward speed to be considered dangerous - only extremely fast balls

        return balls.some(ball => {
            if (!ball || ball.dy <= 0) return false; // Only consider balls moving downward

            const distanceToPaddle = this.paddle.y - ball.y;
            const speed = Math.sqrt(ball.dx * ball.dx + ball.dy * ball.dy);

            return distanceToPaddle < DANGEROUS_DISTANCE && speed > DANGEROUS_SPEED;
        });
    }

    /**
     * Check if it's safe to go for a present based on ball positions and trajectories
     */
    isSafeToCollectPresent(present, balls) {
        if (!present || !balls || balls.length === 0) return true; // Always safe if no balls

        // Check if any balls are dangerously close (using much less strict criteria)
        if (this.hasDangerousBalls(balls)) {
            // Even with dangerous balls, still consider going for presents if they're valuable
            const priority = this.getPresentPriority(present.type);
            if (priority < 0.4) return false; // Very low threshold - almost all presents considered valuable
        }

        // Check if we have enough time to reach the present
        const paddleCenterX = this.paddle.x + this.paddle.width / 2;
        const distanceToPresent = Math.abs(paddleCenterX - present.x);
        const timeToReachPresent = distanceToPresent / this.config.maxSpeed;

        // Calculate time until present reaches paddle level - fix velocity unit conversion
        const timeUntilPresentReachesPaddle = (this.paddle.y - present.y) / (present.velocity * 60); // Convert pixels/frame to pixels/second

        // Extremely lenient safety check - be VERY aggressive with present collection
        return timeToReachPresent < timeUntilPresentReachesPaddle * 2.0; // 200% safety margin - ultra aggressive
    }

    /**
     * Predict if any ball will be near a present within a reasonable time window
     * This enables strategic present collection when there's synergy opportunity
     */
    predictBallNearPresent(present, balls) {
        if (!present || !balls || balls.length === 0) return false;

        const PREDICTION_TIME_WINDOW = 2000; // 2 seconds into the future
        const NEAR_DISTANCE = 100; // pixels to consider "near"
        const STEPS = 40; // 50ms per step for 2 seconds
        const TIME_STEP = PREDICTION_TIME_WINDOW / STEPS;

        for (const ball of balls) {
            if (!ball) continue;

            // Use the physics-accurate simulation
            const trajectory = this.simulateBallTrajectoryWithBounces(ball, this.paddle.y);
            if (!trajectory || trajectory.points.length === 0) continue;

            // Check each point in the trajectory
            for (let i = 0; i < trajectory.points.length && i < STEPS; i++) {
                const point = trajectory.points[i];
                const time = (i / STEPS) * PREDICTION_TIME_WINDOW;

                // Calculate present position at this time - convert velocity from pixels/frame to pixels/ms
                const presentY = present.y + (present.velocity * 60) * (time / 1000);

                // Calculate distance between ball and present
                const distance = Math.sqrt(Math.pow(point.x - present.x, 2) + Math.pow(point.y - presentY, 2));

                if (distance < NEAR_DISTANCE) {
                    // Ball will be near present - also check if paddle can reach this area
                    const paddleReachTime = Math.abs(present.x - (this.paddle.x + this.paddle.width / 2)) / this.config.maxSpeed;
                    const timeUntilPresentReachesPaddle = (this.paddle.y - present.y) / (present.velocity * 60);

                    // Only consider it a good opportunity if we can reach the present in time
                    if (paddleReachTime < timeUntilPresentReachesPaddle) {
                        return true;
                    }
                }
            }
        }

        return false;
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
     * Uses the new physics-accurate simulation system
     */
    simulateBallTrajectory(ball) {
        const trajectory = this.simulateBallTrajectoryWithBounces(ball, this.paddle.y);
        if (!trajectory) {
            return this.game.canvas.width / 2; // Fallback
        }

        return trajectory.finalX;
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

        // Check for immediate danger
        const hasDangerousBalls = balls.some(ball =>
            ball && ball.y > this.game.canvas.height * 0.85 && ball.dy > 5.0
        );

        // Check for valuable presents that are safe to collect
        const hasSafeValuablePresents = presents.some(present => {
            if (!present || present.y < this.game.canvas.height * 0.3) return false;
            const priority = this.getPresentPriority(present.type);
            const isSafe = this.isSafeToCollectPresent(present, balls);
            return priority > 0.8 && isSafe;
        });

        // Check if we have good brick targeting opportunities
        const hasGoodBrickTargets = this.hasGoodBrickTargets(balls);

        // Strategy priority: safety > valuable presents > brick targeting > defensive
        if (hasDangerousBalls) {
            this.currentStrategy = 'defensive';
        } else if (hasSafeValuablePresents) {
            this.currentStrategy = 'present_collection';
        } else if (hasGoodBrickTargets && this.config.aggressiveMode) {
            this.currentStrategy = 'aggressive';
        } else {
            this.currentStrategy = 'balanced';
        }
    }

    /**
     * Check if there are good brick targeting opportunities
     */
    hasGoodBrickTargets(balls) {
        if (!balls || balls.length === 0) return false;

        // Find the best targetable brick for any ball
        for (const ball of balls) {
            if (!ball) continue;
            
            const targetBrick = this.selectTargetBrick(ball);
            if (targetBrick) {
                const score = this.scoreBrick(targetBrick, ball);
                if (score > 0.4) { // Threshold for "good" target
                    return true;
                }
            }
        }
        return false;
    }

    /**
     * Calculate optimal paddle position
     */
    calculateOptimalPosition(balls, presents) {
        let targetX = this.paddle.x + this.paddle.width / 2;
        let highestPriority = -Infinity;
        let targetBrick = null;
        let ballToTarget = null;
        let isTargetingBall = false;

        // Defensive checks
        const safeBalls = Array.isArray(balls) ? balls : [];
        const safePresents = Array.isArray(presents) ? presents : [];

        // First, evaluate all ball interception positions
        const ballTargets = [];
        safeBalls.forEach(ball => {
            if (!ball) return;
            const intersection = this.predictBallPaddleIntersection(ball);
            if (intersection) {
                const priority = this.getBallPriority(ball);
                ballTargets.push({
                    targetX: intersection.x,
                    priority: priority * this.config.ballPresentPriorityRatio, // Boost ball priority
                    ball: ball,
                    intersection: intersection
                });
            }
        });

        // Then, evaluate present collection opportunities
        const presentTargets = [];
        // Always consider presents, not just in specific strategies
        safePresents.forEach(present => {
            if (!present) return;
            const intersection = this.predictPresentPaddleIntersection(present);
            if (intersection) {
                const priority = this.getPresentPriority(present.type) * this.config.presentPriority;
                presentTargets.push({
                    targetX: intersection.x,
                    priority: priority,
                    present: present,
                    intersection: intersection
                });
            }
        });

        // Choose highest priority target
        let bestTarget = null;
        let maxPriority = -Infinity;

        // In aggressive mode, boost ball targeting priority for brick destruction
        const aggressiveBoost = this.currentStrategy === 'aggressive' ? 1.5 : 1.0;

        // Check ball targets with potential aggressive boost
        ballTargets.forEach(ballTarget => {
            const adjustedPriority = ballTarget.priority * aggressiveBoost;
            if (adjustedPriority > maxPriority) {
                maxPriority = adjustedPriority;
                bestTarget = ballTarget;
                isTargetingBall = true;
            }
        });

        // Consider presents, but with reduced priority in aggressive mode
        if (presentTargets.length > 0) {
            const presentPenalty = this.currentStrategy === 'aggressive' ? 0.7 : 1.0;
            
            presentTargets.forEach(presentTarget => {
                const isSafeToCollect = this.isSafeToCollectPresent(presentTarget.present, safeBalls);
                const willBallBeNearPresent = this.predictBallNearPresent(presentTarget.present, safeBalls);

                let adjustedPriority = presentTarget.priority * presentPenalty;
                if (willBallBeNearPresent) adjustedPriority *= 2.0;
                if (isSafeToCollect) adjustedPriority *= 1.3;
                if (!isSafeToCollect && this.getPresentPriority(presentTarget.present.type) > 0.8) {
                    adjustedPriority *= 0.6;
                }

                if (adjustedPriority > maxPriority) {
                    maxPriority = adjustedPriority;
                    bestTarget = presentTarget;
                    bestTarget.adjustedPriority = adjustedPriority;
                    bestTarget.isSafeToCollect = isSafeToCollect;
                    isTargetingBall = false;
                }
            });
        }

        // Set target based on best choice
        if (bestTarget) {
            targetX = bestTarget.targetX;

            if (isTargetingBall && bestTarget.ball) {
                ballToTarget = bestTarget.ball;
                targetBrick = this.selectTargetBrick(bestTarget.ball);
                
                // Debug: Log brick targeting
                if (targetBrick && this.debugMode) {
                    console.log(`🎯 AI targeting brick at (${Math.round(targetBrick.x)}, ${Math.round(targetBrick.y)})`);
                }
            }
        }

        // ALWAYS try to hit bricks when we have a good target, regardless of mode
        if (targetBrick && ballToTarget) {
            const brickTargetX = this.calculatePaddlePositionToHitBrick(ballToTarget, targetBrick, targetX);
            
            // Only use brick targeting if it's reasonable (not too far from defensive position)
            const maxOffset = this.paddle.width * 1.5;
            if (Math.abs(brickTargetX - targetX) < maxOffset) {
                targetX = brickTargetX;
                
                if (this.debugMode) {
                    console.log(`🎯 Adjusted paddle position for brick targeting: ${Math.round(targetX)}`);
                }
            }
        }

        // Apply safety margin and bounds checking
        const paddleHalfWidth = this.paddle.width / 2;
        targetX = Math.max(paddleHalfWidth + this.config.safetyMargin,
                          Math.min(this.game.canvas.width - paddleHalfWidth - this.config.safetyMargin,
                                  targetX));

        // Store target brick for debug visualization
        this.targetBrick = targetBrick;

        // Apply exponential smoothing to stabilize target position
        if (this.smoothedTargetX === null) {
            this.smoothedTargetX = targetX;
        } else {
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
        const canvasWidth = this.game.canvas.width;

        // Check if ball is moving towards paddle
        if (ball.dy <= 0 || ball.y > paddleY) return null;

        // Use the same trajectory simulation for both prediction and visualization
        const trajectory = this.simulateBallTrajectoryWithBounces(ball, paddleY);
        if (!trajectory) return null;

        const distance = Math.sqrt(Math.pow(trajectory.finalX - ball.x, 2) + Math.pow(paddleY - ball.y, 2));

        // Reduce accuracy for corner cases (when ball is near walls)
        let cornerPenalty = 0;
        const nearLeftWall = ball.x < 50;
        const nearRightWall = ball.x > canvasWidth - 50;
        const nearTopWall = ball.y < 80;

        if ((nearLeftWall || nearRightWall) && nearTopWall) {
            cornerPenalty = 0.2;
        } else if (nearLeftWall || nearRightWall) {
            cornerPenalty = 0.1;
        }

        const accuracy = Math.max(0.3, 1 - (distance / this.config.predictionDistance) - cornerPenalty);

        return {
            x: trajectory.finalX,
            accuracy: accuracy,
            time: trajectory.totalTime,
            distance: distance,
            cornerCase: cornerPenalty > 0,
            bounces: trajectory.bounces.length,
            trajectory: trajectory // Store full trajectory for visualization
        };
    }

    /**
     * Simulate ball trajectory with bounces using exact Ball.js physics
     * This method provides both final position and full trajectory path for visualization
     */
    simulateBallTrajectoryWithBounces(ball, targetY) {
        if (ball.dy <= 0) return null;

        const MAX_STEPS = 1000;
        const STEP_SIZE = 1; // Same as Ball.js frame step

        // Clone ball state
        let simX = ball.x;
        let simY = ball.y;
        let simDx = ball.dx;
        let simDy = ball.dy;

        const canvasWidth = this.game.canvas.width;
        const canvasHeight = this.game.canvas.height;

        // Trajectory data for visualization
        const points = [{x: simX, y: simY}];
        const bounces = [];
        let totalTime = 0;

        for (let step = 0; step < MAX_STEPS; step++) {
            // Update position (exact same as Ball.js)
            simX += simDx * STEP_SIZE;
            simY += simDy * STEP_SIZE;
            totalTime += STEP_SIZE;

            // Store current point
            points.push({x: simX, y: simY});

            // Wall collision (left/right) - EXACT copy from Ball.js
            if (simX - ball.radius <= 0 || simX + ball.radius >= canvasWidth) {
                simDx = -simDx;
                simX = simX - ball.radius <= 0 ? ball.radius : canvasWidth - ball.radius;

                bounces.push({
                    x: simX,
                    y: simY,
                    type: 'vertical',
                    time: totalTime
                });
            }

            // Wall collision (top) - EXACT copy from Ball.js
            if (simY - ball.radius <= 30) {
                simDy = -simDy;
                simY = 30 + ball.radius;

                bounces.push({
                    x: simX,
                    y: simY,
                    type: 'horizontal',
                    time: totalTime
                });
            }

            // Check if we've reached target Y position
            if (simY >= targetY) {
                return {
                    finalX: simX,
                    finalY: simY,
                    totalTime: totalTime,
                    points: points,
                    bounces: bounces
                };
            }

            // Stop if ball goes off screen
            if (simY > canvasHeight) {
                break;
            }
        }

        return null; // Failed to reach target
    }

    /**
     * Predict where present will intersect with paddle level
     */
    predictPresentPaddleIntersection(present) {
        const paddleY = this.paddle.y;

        // Calculate time to reach paddle level - convert velocity from pixels/frame to pixels/second
        const timeToPaddle = (paddleY - present.y) / (present.velocity * 60);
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
            'MULTI_BALL': 1.8,      // Greatly increased - very valuable
            'EXPAND_PADDLE': 1.6,   // Greatly increased - helps catch more presents
            'SLOW_BALL': 1.5,       // Greatly increased - makes gameplay easier
            'SHIELD': 1.7,          // Greatly increased - safety allows more present hunting
            'ENERGY_BOOST': 1.4,    // Increased - energy is important
            'ENERGY_FREE': 1.9,     // Greatly increased - ultimate present hunting tool
            'POWER_SHOT': 1.2,      // Increased - useful for clearing bricks
            'BONUS_POINTS': 1.0     // Increased to baseline
        };

        return priorities[presentType] || 1.2; // Increased default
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
        const brickCenterX = brick.x + brick.width / 2;
        const brickCenterY = brick.y + brick.height / 2;

        // Simple scoring: prefer lower bricks that are reachable
        const verticalPriority = (this.game.canvas.height - brickCenterY) / this.game.canvas.height;
        
        // Distance factor
        const distance = Math.abs(brickCenterX - ball.x);
        const distanceFactor = 1 - Math.min(distance / this.game.canvas.width, 1);
        
        // Brick value
        let brickValue = 1.0;
        if (brick.durability > 1) brickValue = 1.5;
        if (brick.type === 'explosive') brickValue = 2.0;
        
        return verticalPriority * 0.5 + distanceFactor * 0.3 + brickValue * 0.2;
    }

    /**
     * Calculate how accessible a brick is from current ball position
     */
    calculateBrickAccessibility(brick, ball) {
        const brickCenterX = brick.x + brick.width / 2;
        const brickCenterY = brick.y + brick.height / 2;

        // Calculate required angle to hit brick
        const deltaX = brickCenterX - ball.x;
        const deltaY = brickCenterY - ball.y;
        const requiredAngle = Math.atan2(Math.abs(deltaX), Math.abs(deltaY));

        // Maximum reasonable angle (45 degrees)
        const maxAngle = Math.PI / 4;
        if (requiredAngle > maxAngle) return 0;

        // Check if there are blocking bricks in the path
        const pathClear = this.isPathToBrickClear(ball, brick);
        if (!pathClear) return 0.2; // Heavily penalize blocked paths

        // Distance factor - closer bricks are more accessible
        const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
        const maxDistance = Math.sqrt(this.game.canvas.width * this.game.canvas.width + this.game.canvas.height * this.game.canvas.height);
        const distanceFactor = 1 - (distance / maxDistance);

        // Angle factor - smaller angles are better
        const angleFactor = 1 - (requiredAngle / maxAngle);

        return (distanceFactor * 0.4 + angleFactor * 0.6) * (pathClear ? 1.0 : 0.3);
    }

    /**
     * Calculate strategic value of targeting a specific brick
     */
    calculateStrategicValue(brick) {
        const bricks = this.game.levelManager?.bricks || [];
        let value = 0;

        // Higher value for bottom row bricks
        const brickRow = this.getBrickRow(brick, bricks);
        const totalRows = this.getTotalRows(bricks);
        if (totalRows > 0) {
            value += (brickRow / totalRows) * 0.5; // Bottom rows get higher scores
        }

        // Higher value for isolated bricks (easier to clear areas)
        const neighborCount = this.countNeighboringBricks(brick, bricks);
        value += (4 - Math.min(neighborCount, 4)) / 4 * 0.3; // Fewer neighbors = higher value

        // Higher value for bricks that would open up access to more bricks
        const accessibilityBonus = this.calculateAccessibilityBonus(brick, bricks);
        value += accessibilityBonus * 0.2;

        return Math.min(value, 1.0);
    }

    /**
     * Check if path from ball to brick is clear of other bricks
     */
    isPathToBrickClear(ball, targetBrick) {
        const bricks = this.game.levelManager?.bricks || [];
        const brickCenterX = targetBrick.x + targetBrick.width / 2;
        const brickCenterY = targetBrick.y + targetBrick.height / 2;

        // Simple line-of-sight check
        const steps = 20;
        for (let i = 1; i < steps; i++) {
            const t = i / steps;
            const checkX = ball.x + (brickCenterX - ball.x) * t;
            const checkY = ball.y + (brickCenterY - ball.y) * t;

            // Check if this point intersects with any other brick
            for (const column of bricks) {
                if (!Array.isArray(column)) continue;
                for (const brick of column) {
                    if (!brick || brick.destroyed || brick === targetBrick) continue;
                    
                    if (checkX >= brick.x && checkX <= brick.x + brick.width &&
                        checkY >= brick.y && checkY <= brick.y + brick.height) {
                        return false; // Path blocked
                    }
                }
            }
        }
        return true;
    }

    /**
     * Get the row index of a brick (0 = top row)
     */
    getBrickRow(targetBrick, bricks) {
        const rows = new Set();
        for (const column of bricks) {
            if (!Array.isArray(column)) continue;
            for (const brick of column) {
                if (!brick || brick.destroyed) continue;
                rows.add(Math.floor(brick.y / 30)); // Assuming ~30px brick height
            }
        }
        const sortedRows = Array.from(rows).sort((a, b) => a - b);
        const targetRow = Math.floor(targetBrick.y / 30);
        return sortedRows.indexOf(targetRow);
    }

    /**
     * Get total number of brick rows
     */
    getTotalRows(bricks) {
        const rows = new Set();
        for (const column of bricks) {
            if (!Array.isArray(column)) continue;
            for (const brick of column) {
                if (!brick || brick.destroyed) continue;
                rows.add(Math.floor(brick.y / 30));
            }
        }
        return rows.size;
    }

    /**
     * Count neighboring bricks (for isolation calculation)
     */
    countNeighboringBricks(targetBrick, bricks) {
        let count = 0;
        const margin = 5; // Pixels of margin for neighbor detection

        for (const column of bricks) {
            if (!Array.isArray(column)) continue;
            for (const brick of column) {
                if (!brick || brick.destroyed || brick === targetBrick) continue;

                // Check if bricks are adjacent
                const horizontalOverlap = !(brick.x > targetBrick.x + targetBrick.width + margin || 
                                          targetBrick.x > brick.x + brick.width + margin);
                const verticalOverlap = !(brick.y > targetBrick.y + targetBrick.height + margin || 
                                        targetBrick.y > brick.y + brick.height + margin);

                if (horizontalOverlap && verticalOverlap) {
                    count++;
                }
            }
        }
        return count;
    }

    /**
     * Calculate bonus for bricks that would open access to more bricks
     */
    calculateAccessibilityBonus(targetBrick, bricks) {
        // Count how many bricks would become more accessible if this brick is removed
        let bonus = 0;
        
        for (const column of bricks) {
            if (!Array.isArray(column)) continue;
            for (const brick of column) {
                if (!brick || brick.destroyed || brick === targetBrick) continue;

                // Check if removing targetBrick would make this brick more accessible
                const currentlyBlocked = !this.isPathToBrickClear({x: this.game.canvas.width/2, y: this.game.canvas.height}, brick);
                
                if (currentlyBlocked) {
                    // Temporarily "remove" target brick and check again
                    const wasBlocking = this.wouldBrickBlock(targetBrick, {x: this.game.canvas.width/2, y: this.game.canvas.height}, brick);
                    if (wasBlocking) {
                        bonus += 0.1; // Small bonus for each brick that would become accessible
                    }
                }
            }
        }

        return Math.min(bonus, 0.5); // Cap the bonus
    }

    /**
     * Check if one brick would block the path to another
     */
    wouldBrickBlock(blockingBrick, fromPoint, toBrick) {
        const toBrickCenterX = toBrick.x + toBrick.width / 2;
        const toBrickCenterY = toBrick.y + toBrick.height / 2;

        const steps = 10;
        for (let i = 1; i < steps; i++) {
            const t = i / steps;
            const checkX = fromPoint.x + (toBrickCenterX - fromPoint.x) * t;
            const checkY = fromPoint.y + (toBrickCenterY - fromPoint.y) * t;

            if (checkX >= blockingBrick.x && checkX <= blockingBrick.x + blockingBrick.width &&
                checkY >= blockingBrick.y && checkY <= blockingBrick.y + blockingBrick.height) {
                return true;
            }
        }
        return false;
    }

    /**
     * Calculate paddle position needed to hit a specific brick
     * Uses physics to determine where ball should hit paddle to create the right bounce angle
     */
    calculatePaddlePositionToHitBrick(ball, brick, ballIntersectionX) {
        if (!brick) return ballIntersectionX;

        const brickCenterX = brick.x + brick.width / 2;
        
        // Simple approach: position paddle to create angle toward brick
        const ballToBrickDirection = brickCenterX - ballIntersectionX;
        
        // Move paddle in opposite direction to create the desired bounce
        const offset = Math.sign(ballToBrickDirection) * this.paddle.width * 0.3;
        
        return ballIntersectionX - offset;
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

        // Draw prediction lines with proper wall bounces
        ctx.strokeStyle = 'rgba(255, 255, 0, 0.5)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);

        const safeBalls = this.game.balls || [];
        safeBalls.forEach(ball => {
            if (!ball) return;
            const intersection = this.predictBallPaddleIntersection(ball);
            if (intersection) {
                // Draw trajectory with wall bounces
                this.drawTrajectoryWithBounces(ctx, ball, intersection);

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

        // Draw present targeting lines - enhanced to show all presents being evaluated
        const presents = this.game.presentSystem?.activePresents || [];
        presents.forEach(present => {
            if (!present) return;

            // Calculate intersection and priority
            const intersection = this.predictPresentPaddleIntersection(present);
            const priority = this.getPresentPriority(present.type) * this.config.presentPriority;
            const isSafe = this.isSafeToCollectPresent(present, this.game.balls || []);
            const hasBallNear = this.predictBallNearPresent(present, this.game.balls || []);

            // Check if this present is being targeted (larger targeting radius)
            const isTargeted = Math.abs(present.x - this.targetPosition) < 80; // Increased from 50
            const isPredictive = hasBallNear;

            // Draw line from paddle to present for ALL presents being considered
            if (intersection && priority > 0.3) {
                let lineColor, lineWidth, alpha;

                if (isTargeted) {
                    lineColor = isPredictive ? 'rgba(0, 255, 255, 0.9)' : 'rgba(255, 170, 0, 0.9)'; // Cyan for predictive, orange for targeted
                    lineWidth = 3;
                } else if (isSafe && priority > 0.8) {
                    lineColor = 'rgba(0, 255, 0, 0.6)'; // Green for safe, high priority
                    lineWidth = 2;
                } else {
                    lineColor = 'rgba(255, 255, 0, 0.4)'; // Yellow for being considered
                    lineWidth = 1;
                }

                ctx.strokeStyle = lineColor;
                ctx.lineWidth = lineWidth;
                ctx.setLineDash(isTargeted ? [8, 4] : [4, 8]);
                ctx.beginPath();
                ctx.moveTo(this.paddle.x + this.paddle.width / 2, this.paddle.y);
                ctx.lineTo(present.x, present.y);
                ctx.stroke();

                // Draw present indicator circle
                ctx.fillStyle = lineColor.replace('0.9', '0.3').replace('0.6', '0.2').replace('0.4', '0.1');
                ctx.beginPath();
                ctx.arc(present.x, present.y, isTargeted ? 20 : 15, 0, Math.PI * 2);
                ctx.fill();

                // Draw priority and safety indicators
                ctx.fillStyle = 'white';
                ctx.font = isTargeted ? 'bold 11px Arial' : '9px Arial';
                ctx.textAlign = 'center';

                // Show priority
                const priorityText = priority.toFixed(1);
                ctx.fillText(priorityText, present.x, present.y - 25);

                // Show safety indicator
                if (isSafe) {
                    ctx.fillStyle = '#00FF00';
                    ctx.fillText('✓', present.x + 15, present.y - 25);
                } else {
                    ctx.fillStyle = '#FF6600';
                    ctx.fillText('⚠', present.x + 15, present.y - 25);
                }

                // Show predictive indicator
                if (isPredictive) {
                    ctx.fillStyle = '#00FFFF';
                    ctx.fillText('★', present.x - 15, present.y - 25);
                }
            }
        });

        // Draw AI status with brick analysis
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(5, 5, 280, 190);

        ctx.fillStyle = 'white';
        ctx.font = '14px Arial';
        ctx.textAlign = 'left';
        ctx.fillText(`AI Strategy: ${this.currentStrategy}`, 10, 25);
        ctx.fillText(`Mode: ${this.config.aggressiveMode ? 'Aggressive' : 'Defensive'}`, 10, 45);
        ctx.fillText(`Balls Saved: ${this.stats.ballsSaved}`, 10, 65);

        // Target info (brick or present)
        if (this.targetBrick) {
            ctx.fillStyle = '#FF6666';
            ctx.fillText(`Target: Brick at (${Math.round(this.targetBrick.x)}, ${Math.round(this.targetBrick.y)})`, 10, 85);
        } else {
            // Check if we're targeting a present (predictive or regular)
            const presents = this.game.presentSystem?.activePresents || [];
            const targetedPresent = presents.find(p => p && Math.abs(p.x - this.targetPosition) < 50);

            if (targetedPresent) {
                const isPredictive = this.predictBallNearPresent(targetedPresent, this.game.balls || []);
                const isSafe = this.isSafeToCollectPresent(targetedPresent, this.game.balls || []);
                ctx.fillStyle = isPredictive ? '#00FFFF' : '#FFAA00';
                const priorityText = isPredictive ? 'Present (Predictive!)' : 'Present';
                const safetyText = isSafe ? ' ✓Safe' : ' ⚠Risky';
                ctx.fillText(`Target: ${priorityText}${safetyText}`, 10, 85);
            } else {
                ctx.fillStyle = '#999';
                ctx.fillText(`Target: Ball Defense`, 10, 85);
            }
        }

        // Priority info
        ctx.fillStyle = '#AAFFAA';
        ctx.fillText(`Ball Priority Ratio: ${this.config.ballPresentPriorityRatio}x`, 10, 105);

        // Brick density info
        ctx.fillStyle = '#FFD700';
        ctx.fillText(`Brick Analysis:`, 10, 125);
        ctx.fillStyle = '#FF6666';
        ctx.fillText(`  Left: ${brickAnalysis.leftCount} (${(brickAnalysis.leftDensity * 100).toFixed(0)}%)`, 10, 140);
        ctx.fillStyle = '#66FF66';
        ctx.fillText(`  Center: ${brickAnalysis.centerCount} (${(brickAnalysis.centerDensity * 100).toFixed(0)}%)`, 10, 155);
        ctx.fillStyle = '#6666FF';
        ctx.fillText(`  Right: ${brickAnalysis.rightCount} (${(brickAnalysis.rightDensity * 100).toFixed(0)}%)`, 10, 170);

        ctx.restore();
    }

    /**
     * Draw trajectory with wall bounces for debug visualization
     */
    drawTrajectoryWithBounces(ctx, ball, intersection) {
        if (!intersection.trajectory) {
            // Fallback to simple line if no trajectory data
            ctx.beginPath();
            ctx.moveTo(ball.x, ball.y);
            ctx.lineTo(intersection.x, this.paddle.y);
            ctx.stroke();
            return;
        }

        const trajectory = intersection.trajectory;
        const paddleY = this.paddle.y;

        // Draw trajectory path using stored points
        ctx.beginPath();
        ctx.moveTo(trajectory.points[0].x, trajectory.points[0].y);

        // Draw line segments through all trajectory points
        for (let i = 1; i < trajectory.points.length; i++) {
            const point = trajectory.points[i];

            // Stop drawing if we've reached paddle level
            if (point.y >= paddleY) {
                ctx.lineTo(intersection.x, paddleY);
                break;
            }

            ctx.lineTo(point.x, point.y);
        }

        // Ensure we reach the final intersection point
        ctx.lineTo(intersection.x, paddleY);
        ctx.stroke();

        // Draw bounce points with different colors for clarity
        trajectory.bounces.forEach(bounce => {
            ctx.fillStyle = bounce.type === 'vertical' ? 'rgba(255, 100, 100, 0.8)' : 'rgba(100, 255, 100, 0.8)';
            ctx.beginPath();
            ctx.arc(bounce.x, bounce.y, 4, 0, Math.PI * 2);
            ctx.fill();
        });

        // Draw ball starting position
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, 3, 0, Math.PI * 2);
        ctx.fill();

        // Draw target point
        ctx.fillStyle = intersection.cornerCase ? 'rgba(255, 165, 0, 0.9)' : 'rgba(0, 255, 0, 0.9)';
        ctx.fillRect(intersection.x - 4, paddleY - 4, 8, 8);

        // Optional: Draw predicted bounce information
        if (trajectory.bounces.length > 0) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
            ctx.font = '10px Arial';
            ctx.textAlign = 'left';

            // Show bounce count
            ctx.fillText(`${trajectory.bounces.length} bounce(s)`, ball.x + 10, ball.y - 10);

            // Show first bounce details
            if (trajectory.bounces.length > 0) {
                const firstBounce = trajectory.bounces[0];
                const bounceType = firstBounce.type === 'vertical' ? 'Wall' : 'Top';
                ctx.fillText(`First: ${bounceType}`, ball.x + 10, ball.y + 10);
            }
        }
    }

    /**
     * Debug present targeting decisions - logs detailed analysis
     */
    debugPresentDecision(balls, presents, optimalPosition) {
        // Log every 60 frames (1 second at 60fps) to avoid spam
        if (!this.lastDebugLog || Date.now() - this.lastDebugLog > 1000) {
            console.log(`\n🤖 AI Present Decision Analysis [Strategy: ${this.currentStrategy}]`);
            console.log(`Target Position: ${Math.round(optimalPosition)}`);
            console.log(`Presents Available: ${presents.length}`);

            // Find targeted present
            const targetedPresent = presents.find(p =>
                p && Math.abs(p.x - optimalPosition) < 80
            );

            if (targetedPresent) {
                console.log(`🎯 TARGETING: ${targetedPresent.type} at (${Math.round(targetedPresent.x)}, ${Math.round(targetedPresent.y)})`);

                const priority = this.getPresentPriority(targetedPresent.type) * this.config.presentPriority;
                const isSafe = this.isSafeToCollectPresent(targetedPresent, balls);
                const hasBallNear = this.predictBallNearPresent(targetedPresent, balls);

                console.log(`  Priority: ${priority.toFixed(2)} | Safe: ${isSafe} | Ball Near: ${hasBallNear}`);
            } else {
                console.log(`⚠️ NOT TARGETING ANY PRESENT`);

                // Show why presents aren't being targeted
                presents.forEach((present, index) => {
                    if (!present) return;

                    const intersection = this.predictPresentPaddleIntersection(present);
                    const priority = this.getPresentPriority(present.type) * this.config.presentPriority;
                    const isSafe = this.isSafeToCollectPresent(present, balls);
                    const distance = Math.abs(present.x - optimalPosition);

                    if (!intersection) {
                        console.log(`  Present ${index} (${present.type}): No intersection predicted`);
                    } else if (priority < 0.5) {
                        console.log(`  Present ${index} (${present.type}): Low priority ${priority.toFixed(2)}`);
                    } else if (!isSafe) {
                        console.log(`  Present ${index} (${present.type}): Unsafe`);
                    } else if (distance > 80) {
                        console.log(`  Present ${index} (${present.type}): Too far (${Math.round(distance)}px)`);
                    }
                });
            }

            this.lastDebugLog = Date.now();
        }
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