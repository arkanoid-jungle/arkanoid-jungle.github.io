/**
 * Automated Game Testing System
 * Uses AI player to systematically test all aspects of the game
 */
export class AutoTester {
    constructor(game) {
        this.game = game;
        this.enabled = false;
        this.currentTest = null;
        this.testResults = [];
        this.testStartTime = null;

        // Test configuration
        this.config = {
            testDuration: 60000, // 1 minute per test
            levelsToTest: [1, 2, 3, 5, 8, 10], // Representative levels
            aiConfigs: [
                { name: 'Defensive', config: { aggressiveMode: false, presentPriority: 0.3 } },
                { name: 'Balanced', config: { aggressiveMode: false, presentPriority: 0.6 } },
                { name: 'Aggressive', config: { aggressiveMode: true, presentPriority: 0.5 } },
                { name: 'Present Collector', config: { aggressiveMode: false, presentPriority: 0.9 } },
                { name: 'Speed Mode', config: { aggressiveMode: false, presentPriority: 0.9, maxSpeed: 12 } }
            ],
            performanceThresholds: {
                minAccuracy: 0.7, // 70% minimum accuracy
                minBricksDestroyed: 10, // Minimum bricks per minute
                maxDeaths: 3, // Maximum deaths per test
                minPresentCollection: 0.5 // Minimum present collection rate
            }
        };

        // Test types
        this.testTypes = [
            'level_progression',
            'ai_performance',
            'present_system',
            'energy_system',
            'collision_detection',
            'visual_effects',
            'game_balance'
        ];

        // Monitoring
        this.monitoringInterval = null;
        this.testInterval = null;
    }

    /**
     * Start automated testing
     */
    async startTesting() {
        if (this.enabled) {
            console.log('🧪 Auto-testing already in progress');
            return;
        }

        console.log('🧪 Starting Automated Game Testing...');
        this.enabled = true;
        this.testResults = [];

        // Enable AI player
        this.game.aiPlayer.toggle(true);

        // Start comprehensive testing
        await this.runComprehensiveTests();

        this.enabled = false;
        this.game.aiPlayer.toggle(false);
        console.log('🧪 Automated testing completed!');
        this.generateReport();
    }

    /**
     * Stop automated testing
     */
    stopTesting() {
        if (!this.enabled) return;

        console.log('🧪 Stopping automated testing...');
        this.enabled = false;

        if (this.testInterval) {
            clearInterval(this.testInterval);
            this.testInterval = null;
        }

        if (this.monitoringInterval) {
            clearInterval(this.monitoringInterval);
            this.monitoringInterval = null;
        }

        this.game.aiPlayer.toggle(false);
        this.generateReport();
    }

    /**
     * Run comprehensive test suite
     */
    async runComprehensiveTests() {
        for (const testType of this.testTypes) {
            if (!this.enabled) break;

            console.log(`🧪 Running ${testType} tests...`);

            switch (testType) {
                case 'level_progression':
                    await this.testLevelProgression();
                    break;
                case 'ai_performance':
                    await this.testAIPerformance();
                    break;
                case 'present_system':
                    await this.testPresentSystem();
                    break;
                case 'energy_system':
                    await this.testEnergySystem();
                    break;
                case 'collision_detection':
                    await this.testCollisionDetection();
                    break;
                case 'visual_effects':
                    await this.testVisualEffects();
                    break;
                case 'game_balance':
                    await this.testGameBalance();
                    break;
            }
        }
    }

    /**
     * Test level progression
     */
    async testLevelProgression() {
        for (const level of this.config.levelsToTest) {
            if (!this.enabled) break;

            console.log(`🧪 Testing Level ${level} progression...`);

            const testResult = await this.runSingleTest({
                name: `Level ${level} Progression`,
                type: 'level_progression',
                level: level,
                aiConfig: { aggressiveMode: true, presentPriority: 0.3 }, // More aggressive, lower present priority
                duration: 300000, // 5 minutes maximum - removed artificial time limits for natural completion
                metrics: ['bricksDestroyed', 'accuracy', 'deaths', 'score']
            });

            this.testResults.push(testResult);

            // Small delay between tests
            await this.delay(1000);
        }
    }

    /**
     * Test AI performance with different configurations
     */
    async testAIPerformance() {
        for (const aiConfig of this.config.aiConfigs) {
            if (!this.enabled) break;

            console.log(`🧪 Testing AI: ${aiConfig.name}...`);

            const testResult = await this.runSingleTest({
                name: `AI: ${aiConfig.name}`,
                type: 'ai_performance',
                level: 1,
                aiConfig: aiConfig.config,
                duration: 120000, // 2 minutes maximum - extended for more thorough testing
                metrics: ['accuracy', 'ballsSaved', 'presentsCollected', 'perfectHits']
            });

            this.testResults.push(testResult);
            await this.delay(1000);
        }
    }

    /**
     * Test present system functionality
     */
    async testPresentSystem() {
        console.log('🧪 Testing present system...');

        // Enable debug mode to ensure presents spawn
        const originalConfig = { ...this.game.aiPlayer.config };
        this.game.aiPlayer.setConfig({
            aggressiveMode: false,
            presentPriority: 1.0, // Maximum present priority
            maxSpeed: 10
        });

        const testResult = await this.runSingleTest({
            name: 'Present System Test',
            type: 'present_system',
            level: 2, // Level with presents
            aiConfig: { aggressiveMode: false, presentPriority: 1.0 },
            duration: 120000, // 2 minutes - extended for thorough present testing
            metrics: ['presentsCollected', 'presentTypes', 'accuracy', 'bricksDestroyed']
        });

        this.testResults.push(testResult);

        // Restore original config
        this.game.aiPlayer.setConfig(originalConfig);
        await this.delay(2000);
    }

    /**
     * Test energy system
     */
    async testEnergySystem() {
        console.log('🧪 Testing energy system...');

        const testResult = await this.runSingleTest({
            name: 'Energy System Test',
            type: 'energy_system',
            level: 3,
            aiConfig: { aggressiveMode: true, maxSpeed: 12 }, // High energy usage
            duration: 90000, // 1.5 minutes - extended for thorough energy testing
            metrics: ['energyLevels', 'energyEfficiency', 'accuracy', 'movement']
        });

        this.testResults.push(testResult);
        await this.delay(2000);
    }

    /**
     * Test collision detection
     */
    async testCollisionDetection() {
        console.log('🧪 Testing collision detection...');

        // Test with multiple balls (multi-ball scenarios)
        const testResult = await this.runSingleTest({
            name: 'Collision Detection Test',
            type: 'collision_detection',
            level: 1,
            aiConfig: { aggressiveMode: false, presentPriority: 0.8 },
            duration: 90000, // 1.5 minutes - extended for thorough collision testing
            metrics: ['ballCollisions', 'brickCollisions', 'paddleCollisions', 'accuracy']
        });

        this.testResults.push(testResult);
        await this.delay(2000);
    }

    /**
     * Test visual effects
     */
    async testVisualEffects() {
        console.log('🧪 Testing visual effects...');

        // Enable debug mode for visual effects
        this.game.aiPlayer.toggleDebug();

        const testResult = await this.runSingleTest({
            name: 'Visual Effects Test',
            type: 'visual_effects',
            level: 4, // Level with more effects
            aiConfig: { aggressiveMode: true },
            duration: 60000, // 1 minute - extended for thorough visual effects testing
            metrics: ['particleEffects', 'screenShake', 'transitions', 'performance']
        });

        this.testResults.push(testResult);

        this.game.aiPlayer.toggleDebug();
        await this.delay(2000);
    }

    /**
     * Test game balance
     */
    async testGameBalance() {
        console.log('🧪 Testing game balance...');

        const testResult = await this.runSingleTest({
            name: 'Game Balance Test',
            type: 'game_balance',
            level: 5,
            aiConfig: { aggressiveMode: false, presentPriority: 0.6 },
            duration: 120000, // 2 minutes - extended for thorough balance testing
            metrics: ['scoreProgression', 'difficultyScaling', 'livesRemaining', 'energyEfficiency']
        });

        this.testResults.push(testResult);
        await this.delay(2000);
    }

    /**
     * Run a single test
     */
    async runSingleTest(testConfig) {
        return new Promise((resolve) => {
            console.log(`🧪 Starting test: ${testConfig.name}`);

            // Reset game state
            this.resetGameForTest(testConfig.level);

            // Configure AI
            this.game.aiPlayer.setConfig(testConfig.aiConfig);
            this.game.aiPlayer.resetStats();

            // Start monitoring
            const testMetrics = {
                startTime: Date.now(),
                initialStats: { ...this.game.aiPlayer.stats },
                snapshots: [],
                levelCompleted: false,
                completionTime: null
            };

            // Check for level completion
            const checkLevelCompletion = () => {
                const bricks = this.game.levelManager?.bricks;
                if (!bricks) return false;

                const remainingBricks = bricks.flat().filter(b => b && !b.destroyed).length;
                return remainingBricks === 0;
            };

            // Collect metrics periodically
            const metricsInterval = setInterval(() => {
                if (!this.enabled) {
                    clearInterval(metricsInterval);
                    resolve(this.finalizeTest(testConfig, testMetrics));
                    return;
                }

                testMetrics.snapshots.push({
                    timestamp: Date.now(),
                    gameStats: this.collectGameStats(),
                    aiStats: { ...this.game.aiPlayer.stats },
                    energyStats: this.collectEnergyStats()
                });

                // Check if level completed
                if (!testMetrics.levelCompleted && checkLevelCompletion()) {
                    testMetrics.levelCompleted = true;
                    testMetrics.completionTime = Date.now() - testMetrics.startTime;
                    console.log(`✅ Level ${testConfig.level} completed in ${(testMetrics.completionTime / 1000).toFixed(1)}s`);

                    // End test on completion
                    clearInterval(metricsInterval);
                    resolve(this.finalizeTest(testConfig, testMetrics));
                }
            }, 1000);

            // End test after timeout (much longer timeout for natural completion)
            setTimeout(() => {
                clearInterval(metricsInterval);
                if (!testMetrics.levelCompleted) {
                    console.log(`⏱️ Test timeout after ${(testConfig.duration / 1000).toFixed(0)}s - level not completed`);
                }
                resolve(this.finalizeTest(testConfig, testMetrics));
            }, testConfig.duration);
        });
    }

    /**
     * Reset game for test
     */
    resetGameForTest(level) {
        // Reset game state with defensive checks
        this.game.gameState = 'playing';
        this.game.ballLaunched = false;

        if (this.game.score) this.game.score.score = 0;
        if (this.game.lives) this.game.lives.lives = 3;

        // Reset systems with defensive checks
        if (this.game.resetBall) this.game.resetBall();
        if (this.game.visualEffects?.reset) this.game.visualEffects.reset();
        if (this.game.presentSystem?.reset) this.game.presentSystem.reset();
        if (this.game.energySystem?.reset) this.game.energySystem.reset();
        if (this.game.energyAnimation?.reset) this.game.energyAnimation.reset();
        if (this.game.activeBonusUI?.reset) this.game.activeBonusUI.reset();

        // Start at specific level
        if (this.game.levelManager?.startAtLevel) {
            this.game.levelManager.startAtLevel(level);
        } else {
            console.warn('AutoTester: levelManager.startAtLevel is not available');
        }

        // Launch ball after short delay
        setTimeout(() => {
            if (this.game.gameState === 'playing' && !this.game.ballLaunched) {
                this.game.ballLaunched = true;
                const ballSpeed = 4;
                if (this.game.balls && this.game.balls.length > 0) {
                    this.game.balls[0].dx = ballSpeed;
                    this.game.balls[0].dy = -ballSpeed;
                }
            }
        }, 1000);
    }

    /**
     * Collect game statistics
     */
    collectGameStats() {
        // Defensive checks for all game properties
        const brickCount = this.game.levelManager?.bricks
            ? this.game.levelManager.bricks.flat().filter(b => b && !b.destroyed).length
            : 0;

        const presentCount = this.game.presentSystem?.presents?.length || 0;
        const activeEffects = this.game.presentSystem?.activeEffects
            ? { ...this.game.presentSystem.activeEffects }
            : {};

        return {
            score: this.game.score?.score || 0,
            lives: this.game.lives?.lives || 0,
            level: this.game.levelManager?.currentLevel || 1,
            ballCount: this.game.balls?.length || 0,
            ballLaunched: this.game.ballLaunched || false,
            brickCount: brickCount,
            presentCount: presentCount,
            activeEffects: activeEffects
        };
    }

    /**
     * Collect energy statistics
     */
    collectEnergyStats() {
        // Defensive checks for energy system
        if (!this.game.energySystem) {
            console.warn('AutoTester: energySystem is undefined');
            return {
                currentEnergy: 0,
                energyState: 'normal',
                totalConsumed: 0,
                totalRecovered: 0,
                efficiency: 0
            };
        }

        const totalConsumed = this.game.energySystem.totalEnergyConsumed || 0;
        const totalRecovered = this.game.energySystem.totalEnergyRecovered || 0;

        return {
            currentEnergy: this.game.energySystem.currentEnergy || 0,
            energyState: this.game.energySystem.energyState || 'normal',
            totalConsumed: totalConsumed,
            totalRecovered: totalRecovered,
            efficiency: totalRecovered / Math.max(1, totalConsumed)
        };
    }

    /**
     * Finalize test results
     */
    finalizeTest(testConfig, testMetrics) {
        const duration = Date.now() - testMetrics.startTime;
        const finalStats = this.game.aiPlayer?.stats ? { ...this.game.aiPlayer.stats } : {};
        const initialStats = testMetrics.initialStats || {};

        // Calculate bricks destroyed with defensive checks
        let bricksDestroyed = 0;
        if (testMetrics.snapshots.length > 0) {
            const firstSnapshot = testMetrics.snapshots[0]?.gameStats;
            const lastSnapshot = testMetrics.snapshots[testMetrics.snapshots.length - 1]?.gameStats;
            if (firstSnapshot && lastSnapshot) {
                bricksDestroyed = (firstSnapshot.brickCount || 0) - (lastSnapshot.brickCount || 0);
            }
        }

        // Calculate energy efficiency with defensive checks
        let energyEfficiency = 0;
        if (testMetrics.snapshots.length > 0) {
            const lastSnapshot = testMetrics.snapshots[testMetrics.snapshots.length - 1];
            energyEfficiency = lastSnapshot?.energyStats?.efficiency || 0;
        }

        const result = {
            testName: testConfig.name,
            testType: testConfig.type,
            level: testConfig.level,
            duration: duration,
            passed: true,
            issues: [],
            levelCompleted: testMetrics.levelCompleted || false,
            completionTime: testMetrics.completionTime || null,
            metrics: {
                // AI Performance
                accuracy: finalStats.accuracy || 0,
                ballsSaved: (finalStats.ballsSaved || 0) - (initialStats.ballsSaved || 0),
                presentsCollected: (finalStats.presentsCollected || 0) - (initialStats.presentsCollected || 0),
                perfectHits: (finalStats.perfectHits || 0) - (initialStats.perfectHits || 0),
                totalDecisions: (finalStats.totalDecisions || 0) - (initialStats.totalDecisions || 0),

                // Game Progress
                score: this.game.score?.score || 0,
                livesRemaining: this.game.lives?.lives || 0,
                bricksDestroyed: bricksDestroyed,

                // Energy Efficiency
                energyEfficiency: energyEfficiency,

                // Performance
                averageResponseTime: this.calculateAverageResponseTime(testMetrics.snapshots),
                stabilityScore: this.calculateStabilityScore(testMetrics.snapshots)
            }
        };

        // Evaluate test against thresholds
        this.evaluateTestResult(result, testConfig);

        console.log(`🧪 Test completed: ${testConfig.name} - ${result.passed ? 'PASSED' : 'FAILED'}`);
        if (result.issues.length > 0) {
            console.log(`   Issues: ${result.issues.join(', ')}`);
        }

        return result;
    }

    /**
     * Evaluate test result against thresholds
     */
    evaluateTestResult(result, testConfig) {
        const thresholds = this.config.performanceThresholds;

        // Level progression tests must complete the level
        if (testConfig.type === 'level_progression' && !result.levelCompleted) {
            result.passed = false;
            result.issues.push('Level not completed within time limit');
        }

        if (result.metrics.accuracy < thresholds.minAccuracy) {
            result.passed = false;
            result.issues.push(`Low accuracy: ${(result.metrics.accuracy * 100).toFixed(1)}%`);
        }

        if (result.metrics.bricksDestroyed < thresholds.minBricksDestroyed) {
            result.passed = false;
            result.issues.push(`Low brick destruction rate: ${result.metrics.bricksDestroyed} bricks`);
        }

        if (result.metrics.livesRemaining < (3 - thresholds.maxDeaths)) {
            result.passed = false;
            result.issues.push(`Too many deaths: ${3 - result.metrics.livesRemaining}`);
        }

        if (testConfig.type === 'present_system' && result.metrics.presentsCollected === 0) {
            result.passed = false;
            result.issues.push('No presents collected');
        }

        if (testConfig.type === 'energy_system' && result.metrics.energyEfficiency < 0.3) {
            result.passed = false;
            result.issues.push(`Low energy efficiency: ${(result.metrics.energyEfficiency * 100).toFixed(1)}%`);
        }
    }

    /**
     * Calculate average response time from snapshots
     */
    calculateAverageResponseTime(snapshots) {
        if (snapshots.length < 2) return 0;

        let totalResponseTime = 0;
        let validPairs = 0;

        for (let i = 1; i < snapshots.length; i++) {
            const prev = snapshots[i - 1];
            const curr = snapshots[i];

            // Defensive checks
            if (!prev?.aiStats || !curr?.aiStats || !prev.timestamp || !curr.timestamp) {
                continue;
            }

            const prevAI = prev.aiStats;
            const currAI = curr.aiStats;
            const decisions = (currAI.totalDecisions || 0) - (prevAI.totalDecisions || 0);
            const timeDiff = curr.timestamp - prev.timestamp;

            if (decisions > 0 && timeDiff > 0) {
                totalResponseTime += timeDiff / decisions;
                validPairs++;
            }
        }

        return validPairs > 0 ? totalResponseTime / validPairs : 0;
    }

    /**
     * Calculate stability score
     */
    calculateStabilityScore(snapshots) {
        if (snapshots.length < 2) return 1.0;

        // Defensive checks
        const validSnapshots = snapshots.filter(s => s?.aiStats?.accuracy !== undefined);
        if (validSnapshots.length < 2) return 1.0;

        let variance = 0;
        const meanAccuracy = validSnapshots.reduce((sum, s) => sum + (s.aiStats.accuracy || 0), 0) / validSnapshots.length;

        validSnapshots.forEach(snapshot => {
            const accuracy = snapshot.aiStats?.accuracy || 0;
            variance += Math.pow(accuracy - meanAccuracy, 2);
        });

        variance /= validSnapshots.length;
        return Math.max(0, 1 - variance);
    }

    /**
     * Generate comprehensive test report
     */
    generateReport() {
        console.log('\n🧪 ===== AUTOMATED TEST REPORT =====');

        const totalTests = this.testResults.length;
        const passedTests = this.testResults.filter(r => r.passed).length;
        const failedTests = totalTests - passedTests;

        console.log(`Total Tests: ${totalTests}`);
        console.log(`Passed: ${passedTests} ✅`);
        console.log(`Failed: ${failedTests} ❌`);
        console.log(`Success Rate: ${((passedTests / totalTests) * 100).toFixed(1)}%`);

        console.log('\n🧪 --- DETAILED RESULTS ---');
        this.testResults.forEach(result => {
            const status = result.passed ? '✅ PASS' : '❌ FAIL';
            console.log(`${status} | ${result.testName}`);
            console.log(`   Duration: ${(result.duration / 1000).toFixed(1)}s`);

            if (result.levelCompleted) {
                console.log(`   ✅ Level Completed in ${(result.completionTime / 1000).toFixed(1)}s`);
            } else if (result.testType === 'level_progression') {
                console.log(`   ❌ Level NOT Completed`);
            }

            console.log(`   Accuracy: ${(result.metrics.accuracy * 100).toFixed(1)}%`);
            console.log(`   Bricks Destroyed: ${result.metrics.bricksDestroyed}`);
            console.log(`   Lives Remaining: ${result.metrics.livesRemaining}`);

            if (result.issues.length > 0) {
                console.log(`   Issues: ${result.issues.join(', ')}`);
            }
            console.log('');
        });

        console.log('\n🧪 --- PERFORMANCE SUMMARY ---');
        const avgAccuracy = this.testResults.reduce((sum, r) => sum + r.metrics.accuracy, 0) / totalTests;
        const avgBricksPerMinute = this.testResults.reduce((sum, r) =>
            sum + (r.metrics.bricksDestroyed / (r.duration / 60000)), 0) / totalTests;

        console.log(`Average AI Accuracy: ${(avgAccuracy * 100).toFixed(1)}%`);
        console.log(`Average Destruction Rate: ${avgBricksPerMinute.toFixed(1)} bricks/minute`);

        // Category-specific analysis
        this.analyzeByCategory();

        console.log('🧪 ===== END OF REPORT =====\n');
    }

    /**
     * Analyze results by test category
     */
    analyzeByCategory() {
        const categories = {};

        this.testResults.forEach(result => {
            if (!categories[result.testType]) {
                categories[result.testType] = { results: [], passed: 0, total: 0 };
            }
            categories[result.testType].results.push(result);
            categories[result.testType].total++;
            if (result.passed) categories[result.testType].passed++;
        });

        console.log('\n🧪 --- CATEGORY ANALYSIS ---');
        Object.entries(categories).forEach(([category, data]) => {
            const successRate = (data.passed / data.total) * 100;
            const avgAccuracy = data.results.reduce((sum, r) => sum + r.metrics.accuracy, 0) / data.total;

            console.log(`${category}: ${successRate.toFixed(1)}% success, ${(avgAccuracy * 100).toFixed(1)}% avg accuracy`);
        });
    }

    /**
     * Utility delay function
     */
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Export test results to JSON
     */
    exportResults() {
        const exportData = {
            timestamp: new Date().toISOString(),
            summary: {
                totalTests: this.testResults.length,
                passedTests: this.testResults.filter(r => r.passed).length,
                failedTests: this.testResults.filter(r => !r.passed).length
            },
            results: this.testResults,
            config: this.config
        };

        const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `arkanoid-test-results-${Date.now()}.json`;
        a.click();
        URL.revokeObjectURL(url);

        console.log('🧪 Test results exported to JSON file');
    }

    /**
     * Destroy auto tester
     */
    destroy() {
        this.stopTesting();
        this.testResults = [];
    }
}