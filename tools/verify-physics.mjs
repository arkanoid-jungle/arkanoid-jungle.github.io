#!/usr/bin/env bun

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { performance as runtimePerformance } from 'perf_hooks';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_FIXTURE_DIR = path.join(ROOT, 'test', 'physics-scenarios');
const moduleUrlCache = new Map();
const IS_BUN = Boolean(globalThis.Bun);

installBrowserStubs();

const options = parseArgs(process.argv.slice(2));

if (options.help) {
    printHelp();
    process.exit(0);
}

if (!options.verbose) {
    silenceConsole();
}

try {
    if (options.question) {
        const modules = await loadGameModules();
        const result = await runQuestion(options.question, modules, options);

        if (options.json) {
            process.stdout.write(JSON.stringify(result, null, 2));
            process.stdout.write('\n');
        } else {
            printQuestionResult(result);
        }

        process.exitCode = result.passed ? 0 : 1;
        process.exit();
    }

    const fixtures = await loadFixtures(options.fixtures);
    const selected = selectScenarios(fixtures, options);

    if (options.list) {
        selected.forEach(({ scenario }) => {
            const marker = scenario.skip ? '[skip] ' : '';
            writeLine(`${marker}${scenario.name}`);
        });
        process.exit(0);
    }

    const modules = await loadGameModules();
    const results = [];

    for (const item of selected) {
        results.push(await runScenario(item, modules, options));
    }

    const summary = summarize(results);

    if (options.json) {
        process.stdout.write(JSON.stringify(summary, null, 2));
        process.stdout.write('\n');
    } else {
        printHumanSummary(summary);
    }

    process.exitCode = summary.failed > 0 ? 1 : 0;
} catch (error) {
    if (options.json) {
        process.stdout.write(JSON.stringify({
            passed: 0,
            failed: 1,
            skipped: 0,
            error: error.message
        }, null, 2));
        process.stdout.write('\n');
    } else {
        writeError(`Physics verifier failed: ${error.message}`);
    }
    process.exitCode = 1;
}

function parseArgs(args) {
    const parsed = {
        fixtures: [DEFAULT_FIXTURE_DIR],
        json: false,
        list: false,
        help: false,
        verbose: false,
        includeSkipped: false,
        scenarioPattern: null,
        question: null,
        level: null,
        energyPercent: null,
        travelPercent: null,
        presentY: null,
        ballDeviationDegrees: null
    };

    for (let i = 0; i < args.length; i++) {
        const arg = args[i];

        if (arg === '--json') {
            parsed.json = true;
        } else if (arg === '--list') {
            parsed.list = true;
        } else if (arg === '--help' || arg === '-h') {
            parsed.help = true;
        } else if (arg === '--verbose') {
            parsed.verbose = true;
        } else if (arg === '--include-skipped') {
            parsed.includeSkipped = true;
        } else if (arg === '--scenario') {
            parsed.scenarioPattern = args[++i];
            if (!parsed.scenarioPattern) {
                throw new Error('--scenario requires a name or regular expression');
            }
        } else if (arg === '--question') {
            parsed.question = args[++i];
            if (!parsed.question) {
                throw new Error('--question requires a known question name');
            }
        } else if (arg === '--level') {
            parsed.level = parseNumericArg(args[++i], '--level');
        } else if (arg === '--energy') {
            parsed.energyPercent = parseNumericArg(args[++i], '--energy');
        } else if (arg === '--travel-percent') {
            parsed.travelPercent = parseNumericArg(args[++i], '--travel-percent');
        } else if (arg === '--present-y') {
            parsed.presentY = parseNumericArg(args[++i], '--present-y');
        } else if (arg === '--ball-deviation-degrees') {
            parsed.ballDeviationDegrees = parseNumericArg(args[++i], '--ball-deviation-degrees');
        } else if (arg === '--fixtures') {
            const fixturePath = args[++i];
            if (!fixturePath) {
                throw new Error('--fixtures requires a file or directory path');
            }
            parsed.fixtures = [path.resolve(ROOT, fixturePath)];
        } else {
            throw new Error(`Unknown argument: ${arg}`);
        }
    }

    return parsed;
}

function parseNumericArg(value, flag) {
    if (value === undefined) {
        throw new Error(`${flag} requires a number`);
    }

    const parsed = Number(value);
    if (!Number.isFinite(parsed)) {
        throw new Error(`${flag} must be a finite number`);
    }

    return parsed;
}

function printHelp() {
    writeLine(`Usage: bun tools/verify-physics.mjs [options]

Runs deterministic physics scenarios against the game's real browser modules.

Options:
  --json               Print machine-readable JSON.
  --list               List scenario names.
  --question <name>    Run a named gameplay balance question.
  --level <number>     Override question level.
  --energy <percent>   Override question starting energy percent.
  --travel-percent <n> Override question paddle travel percent.
  --present-y <px>     Override question present start y position.
  --ball-deviation-degrees <deg>
                       Override incoming ball deviation from straight down.
  --scenario <text>    Run scenarios whose name matches text or /regex/.
  --fixtures <path>    Use a scenario JSON file or directory.
  --include-skipped    Run scenarios marked "skip": true.
  --verbose            Preserve logs from imported game systems.
  -h, --help           Show this help.
`);
}

async function loadFixtures(paths) {
    const files = [];

    for (const fixturePath of paths) {
        const absolutePath = path.resolve(ROOT, fixturePath);
        const stat = await fs.stat(absolutePath);

        if (stat.isDirectory()) {
            const entries = await fs.readdir(absolutePath);
            for (const entry of entries.sort()) {
                if (entry.endsWith('.json')) {
                    files.push(path.join(absolutePath, entry));
                }
            }
        } else {
            files.push(absolutePath);
        }
    }

    if (files.length === 0) {
        throw new Error('No physics scenario JSON files found');
    }

    const fixtures = [];

    for (const file of files) {
        const raw = await fs.readFile(file, 'utf8');
        const parsed = JSON.parse(raw);
        const scenarios = Array.isArray(parsed) ? parsed : parsed.scenarios;

        if (!Array.isArray(scenarios)) {
            throw new Error(`${relative(file)} must contain a "scenarios" array`);
        }

        for (const scenario of scenarios) {
            fixtures.push({ file, scenario });
        }
    }

    return fixtures;
}

function selectScenarios(fixtures, options) {
    let selected = fixtures;

    if (!options.includeSkipped) {
        selected = selected.filter(({ scenario }) => !scenario.skip);
    }

    if (options.scenarioPattern) {
        const matcher = makeScenarioMatcher(options.scenarioPattern);
        selected = selected.filter(({ scenario }) => matcher(scenario.name));
    }

    if (selected.length === 0) {
        throw new Error('No scenarios selected');
    }

    return selected;
}

function makeScenarioMatcher(pattern) {
    if (pattern.startsWith('/') && pattern.endsWith('/') && pattern.length > 2) {
        const regex = new RegExp(pattern.slice(1, -1));
        return (name) => regex.test(name);
    }

    const lowerPattern = pattern.toLowerCase();
    return (name) => name.toLowerCase().includes(lowerPattern);
}

async function loadGameModules() {
    const [gameModule, ballModule, brickModule, paddleModule, energyModule, presentModule, layoutModule] = await Promise.all([
        importBrowserModule('js/Game.js'),
        importBrowserModule('js/Ball.js'),
        importBrowserModule('js/Brick.js'),
        importBrowserModule('js/Paddle.js'),
        importBrowserModule('js/EnergySystem.js'),
        importBrowserModule('js/Present.js'),
        importBrowserModule('js/brick-layout.js')
    ]);

    return {
        Game: gameModule.Game,
        Ball: ballModule.Ball,
        Brick: brickModule.Brick,
        Paddle: paddleModule.Paddle,
        EnergySystem: energyModule.EnergySystem,
        brickLayout: layoutModule.brickLayout,
        Present: presentModule.Present
    };
}

async function importBrowserModule(projectRelativePath) {
    const absolutePath = path.resolve(ROOT, projectRelativePath);
    if (IS_BUN) {
        return import(pathToFileURL(absolutePath).href);
    }

    const moduleUrl = await makeDataModuleUrl(absolutePath);
    return import(moduleUrl);
}

async function makeDataModuleUrl(absolutePath) {
    const normalizedPath = path.normalize(absolutePath);

    if (moduleUrlCache.has(normalizedPath)) {
        return moduleUrlCache.get(normalizedPath);
    }

    const promise = buildDataModuleUrl(normalizedPath);
    moduleUrlCache.set(normalizedPath, promise);
    return promise;
}

async function buildDataModuleUrl(absolutePath) {
    let source = await fs.readFile(absolutePath, 'utf8');
    const replacements = [];

    source = source.replace(/(from\s*['"])(\.{1,2}\/[^'"]+)(['"])/g, (match, before, specifier, after) => {
        const token = `__PHYSICS_MODULE_${replacements.length}__`;
        replacements.push({
            token,
            target: path.resolve(path.dirname(absolutePath), specifier)
        });
        return `${before}${token}${after}`;
    });

    source = source.replace(/(import\s*['"])(\.{1,2}\/[^'"]+)(['"])/g, (match, before, specifier, after) => {
        const token = `__PHYSICS_MODULE_${replacements.length}__`;
        replacements.push({
            token,
            target: path.resolve(path.dirname(absolutePath), specifier)
        });
        return `${before}${token}${after}`;
    });

    for (const replacement of replacements) {
        const childUrl = await makeDataModuleUrl(replacement.target);
        source = source.replaceAll(replacement.token, childUrl);
    }

    source += `\n//# sourceURL=${absolutePath}\n`;

    return `data:text/javascript;base64,${Buffer.from(source, 'utf8').toString('base64')}`;
}

async function runScenario(item, modules, options) {
    const { file, scenario } = item;
    const startedAt = runtimePerformance.now();

    if (scenario.skip && !options.includeSkipped) {
        return {
            name: scenario.name,
            file: relative(file),
            type: scenario.type,
            status: 'skipped',
            reason: scenario.reason || 'skip flag set',
            durationMs: 0,
            assertions: []
        };
    }

    const restoreRandom = installSeededRandom(scenario.seed ?? 1);

    try {
        const run = async () => {
            const snapshot = await runScenarioByType(scenario, modules);
            const assertions = evaluateAssertions(scenario.expect || [], snapshot);
            const failedAssertions = assertions.filter((assertion) => !assertion.pass);

            return {
                name: scenario.name,
                file: relative(file),
                type: scenario.type,
                status: failedAssertions.length === 0 ? 'passed' : 'failed',
                durationMs: round(runtimePerformance.now() - startedAt, 3),
                assertions,
                snapshot: options.verbose || failedAssertions.length > 0 ? snapshot : undefined
            };
        };

        return options.verbose ? await run() : await withQuietConsole(run);
    } catch (error) {
        return {
            name: scenario.name,
            file: relative(file),
            type: scenario.type,
            status: 'failed',
            durationMs: round(runtimePerformance.now() - startedAt, 3),
            error: error.message,
            assertions: []
        };
    } finally {
        restoreRandom();
    }
}

async function runScenarioByType(scenario, modules) {
    switch (scenario.type) {
        case 'ball-step':
            return runBallStepScenario(scenario, modules);
        case 'paddle-step':
            return runPaddleStepScenario(scenario, modules);
        case 'energy-step':
            return runEnergyStepScenario(scenario, modules);
        default:
            throw new Error(`Unsupported scenario type: ${scenario.type}`);
    }
}

async function runQuestion(questionName, modules, options) {
    const normalizedQuestion = normalizeQuestionName(questionName);

    switch (normalizedQuestion) {
        case 'hit-ball-catch-present':
            return runHitBallCatchPresentQuestion(modules, options, questionName);
        default:
            throw new Error(`Unsupported question: ${questionName}`);
    }
}

function normalizeQuestionName(questionName) {
    if (questionName === 'level1-hit-ball-catch-present') {
        return 'hit-ball-catch-present';
    }

    return questionName;
}

async function runHitBallCatchPresentQuestion(modules, options, requestedQuestionName) {
    const defaults = requestedQuestionName === 'level1-hit-ball-catch-present'
        ? { level: 1, energyPercent: 50, travelPercent: 60 }
        : { level: 1, energyPercent: 50, travelPercent: 60 };

    const level = options.level ?? defaults.level;
    const energyPercent = options.energyPercent ?? defaults.energyPercent;
    const travelPercent = options.travelPercent ?? defaults.travelPercent;
    const ballDeviationDegrees = options.ballDeviationDegrees ?? 0;

    validatePercent(energyPercent, '--energy');
    validatePercent(travelPercent, '--travel-percent');
    validateBallDeviationDegrees(ballDeviationDegrees);

    if (!Number.isInteger(level) || level < 1) {
        throw new Error('--level must be a positive integer');
    }

    const canvas = { width: 900, height: 900 };
    const frameMs = 1000 / 60;
    const wallThickness = canvas.width * 0.011;
    const paddleWidth = canvas.width * 0.13;
    const paddleHeight = 18;
    const paddleY = canvas.height * 0.93;
    const centerMin = wallThickness + paddleWidth / 2;
    const centerMax = canvas.width - wallThickness - paddleWidth / 2;
    const legalPaddleCenterTravelRange = centerMax - centerMin;
    const requiredPaddleTravel = legalPaddleCenterTravelRange * (travelPercent / 100);
    const targetWithinRange = requiredPaddleTravel <= legalPaddleCenterTravelRange;

    const gameConfig = await loadGameConfig();
    const game = { presentSystem: { activeEffects: makeActiveEffects({}) } };
    const energySystem = new modules.EnergySystem(game);
    await energySystem.initializeConfig();

    const levelConfig = energySystem.configManager.getLevelConfig(level);
    if (!levelConfig) {
        throw new Error(`No level config available for level ${level}`);
    }

    if (energySystem.currentLevel !== level) {
        energySystem.setLevel(level);
    }
    energySystem.config.currentEnergy = energySystem.config.maxEnergy * (energyPercent / 100);
    energySystem.updateEnergyState();
    energySystem.updateSpeedMultiplier();

    const { brickHeight, brickOffsetTop } = modules.brickLayout(canvas, levelConfig.brickSystem, gameConfig.brickSystem);
    const defaultPresentY = brickOffsetTop + brickHeight / 2;
    const presentY = options.presentY ?? defaultPresentY;

    const fakeGame = {
        config: gameConfig,
        levelManager: { levelConfig }
    };
    const present = new modules.Present(0, presentY, 'MULTI_BALL', fakeGame);
    const presentFallSpeed = present.velocity;
    const presentHeight = present.height;
    const firstCatchFrame = Math.max(0, (paddleY - (presentY + presentHeight)) / presentFallSpeed);
    const latestCatchFrame = Math.max(0, ((paddleY + paddleHeight) - presentY) / presentFallSpeed);

    const startCenter = centerMin;
    const targetCenter = centerMin + requiredPaddleTravel;
    const startX = startCenter - paddleWidth / 2;
    const targetX = targetCenter - paddleWidth / 2;
    const paddle = new modules.Paddle(startX, paddleY, paddleWidth, paddleHeight, gameConfig);
    paddle.applyEnergyEffects(energySystem);

    const startSpeedMultiplier = energySystem.getSpeedMultiplier();
    const actualPaddleSpeedAtStart = paddle.keyboardMaxSpeed;
    const ballSpeedPxPerFrame = levelConfig.gameBalance?.ballSpeed ?? gameConfig.ball?.baseSpeed ?? 0;
    const incomingBall = buildIncomingBallHitModel({
        ballSpeedPxPerFrame,
        ballDeviationDegrees,
        startCenter,
        ballStartY: presentY,
        paddleY,
        paddleWidth,
        paddleHeight,
        canvasWidth: canvas.width
    });
    const availableMovementFrame = Math.max(0, latestCatchFrame - incomingBall.hitFrameRaw);
    const availableTimeSeconds = availableMovementFrame / 60;
    const hitBeforeLatestCatch = incomingBall.hitFrameRaw <= latestCatchFrame;
    const presentTopYAtBallHit = presentY + presentFallSpeed * incomingBall.hitFrameRaw;
    const presentBottomYAtBallHit = presentTopYAtBallHit + presentHeight;
    const requiredSpeedPxPerFrame = availableMovementFrame > 0 ? requiredPaddleTravel / availableMovementFrame : null;

    const simulation = simulatePaddleTravel({
        paddle,
        energySystem,
        targetCenter,
        canvasWidth: canvas.width,
        frameMs,
        deadlineFrame: availableMovementFrame
    });

    const passed = targetWithinRange
        && incomingBall.pathWithinCanvas
        && hitBeforeLatestCatch
        && simulation.reached
        && simulation.framesToReach <= availableMovementFrame;
    const timeMarginSeconds = passed ? (availableMovementFrame - simulation.framesToReach) / 60 : null;
    const distanceShortfallPx = passed ? 0 : Math.max(0, targetCenter - simulation.centerAtDeadline);

    return {
        question: 'hit-ball-catch-present',
        requestedQuestion: requestedQuestionName,
        status: passed ? 'passed' : 'failed',
        passed,
        answer: passed ? 'feasible' : 'not feasible',
        assumptions: {
            level,
            energyPercent,
            travelPercent,
            ballDeviationDegrees,
            fieldDefinition: 'legal paddle-center travel range',
            timeStartsAt: 'present spawn / incoming ball start',
            movementStartsAt: 'paddle hit frame',
            incomingBallModel: 'same-start-height descent with configurable deviation from straight down',
            latestCatchTime: 'last frame before present top passes paddle bottom',
            runtime: 'bun'
        },
        metrics: {
            canvasWidthPx: canvas.width,
            canvasHeightPx: canvas.height,
            wallThicknessPx: round(wallThickness, 6),
            paddleWidthPx: round(paddleWidth, 6),
            paddleHeightPx: paddleHeight,
            paddleYPx: round(paddleY, 6),
            legalPaddleCenterTravelRangePx: round(legalPaddleCenterTravelRange, 6),
            requiredPaddleTravelPx: round(requiredPaddleTravel, 6),
            targetWithinRange,
            startCenterPx: round(startCenter, 6),
            targetCenterPx: round(targetCenter, 6),
            targetXPx: round(targetX, 6),
            ballSpeedPxPerFrame: round(ballSpeedPxPerFrame, 6),
            ball: incomingBall,
            presentStartYPx: round(presentY, 6),
            presentHeightPx: presentHeight,
            presentFallSpeedPxPerFrame: round(presentFallSpeed, 6),
            presentTopYAtBallHitPx: round(presentTopYAtBallHit, 6),
            presentBottomYAtBallHitPx: round(presentBottomYAtBallHit, 6),
            firstCatchFrame: round(firstCatchFrame, 6),
            latestCatchFrame: round(latestCatchFrame, 6),
            hitBeforeLatestCatch,
            totalCatchWindowSeconds: round(latestCatchFrame / 60, 6),
            availableMovementFrame: round(availableMovementFrame, 6),
            availableTimeSeconds: round(availableTimeSeconds, 6),
            requiredSpeedPxPerFrame: round(requiredSpeedPxPerFrame, 6),
            requiredSpeedPxPerSecond: requiredSpeedPxPerFrame === null ? null : round(requiredSpeedPxPerFrame * 60, 6),
            actualPaddleSpeedAtStartPxPerFrame: round(actualPaddleSpeedAtStart, 6),
            actualPaddleSpeedAtStartPxPerSecond: round(actualPaddleSpeedAtStart * 60, 6),
            energySpeedMultiplierAtStart: round(startSpeedMultiplier, 6),
            observedMaxPaddleSpeedPxPerFrame: round(simulation.observedMaxVelocity, 6),
            observedAveragePaddleSpeedPxPerFrame: round(simulation.observedAverageVelocity, 6),
            simulatedTravelTimeSeconds: simulation.framesToReach === null ? null : round(simulation.framesToReach / 60, 6),
            energyRemainingAfterMovement: round(simulation.energyRemainingAfterMovement, 6),
            energyRemainingPercentAfterMovement: round(simulation.energyRemainingPercentAfterMovement, 6),
            timeMarginSeconds: timeMarginSeconds === null ? null : round(timeMarginSeconds, 6),
            distanceShortfallPx: round(distanceShortfallPx, 6),
            centerAtDeadlinePx: round(simulation.centerAtDeadline, 6)
        }
    };
}

function buildIncomingBallHitModel({ ballSpeedPxPerFrame, ballDeviationDegrees, startCenter, ballStartY, paddleY, paddleWidth, paddleHeight, canvasWidth }) {
    const radius = 10;
    const deviationRadians = ballDeviationDegrees * Math.PI / 180;
    const dx = Math.sin(deviationRadians) * ballSpeedPxPerFrame;
    const dy = Math.cos(deviationRadians) * ballSpeedPxPerFrame;
    const hitX = startCenter;
    const hitY = paddleY - radius;
    const verticalTravel = hitY - ballStartY;
    const hitFrame = verticalTravel >= 0 && dy > 0 ? verticalTravel / dy : 0;
    const startX = hitX - dx * hitFrame;
    const speed = Math.sqrt(dx * dx + dy * dy);
    const angleDegrees = speed > 0 ? normalizeDegrees(Math.atan2(dy, dx) * 180 / Math.PI) : null;
    const startWithinCanvas = startX - radius >= 0 && startX + radius <= canvasWidth;
    const hitWithinCanvas = hitX - radius >= 0 && hitX + radius <= canvasWidth;

    const model = {
        x: round(hitX, 6),
        y: round(hitY, 6),
        startX: round(startX, 6),
        startY: round(ballStartY, 6),
        hitX: round(hitX, 6),
        hitY: round(hitY, 6),
        radius,
        dx: round(dx, 6),
        dy: round(dy, 6),
        speedPxPerFrame: round(speed, 6),
        angleDegrees: angleDegrees === null ? null : round(angleDegrees, 6),
        angleReference: 'canvas coordinates, 0=east, 90=down',
        deviationFromVerticalDegrees: round(ballDeviationDegrees, 6),
        deviationReference: 'positive=down-right, negative=down-left',
        fallsStraight: round(dx, 12) === 0 && dy > 0,
        startFrame: 0,
        hitFrame: round(hitFrame, 6),
        verticalTravelPx: round(verticalTravel, 6),
        startWithinCanvas,
        hitWithinCanvas,
        pathWithinCanvas: startWithinCanvas && hitWithinCanvas,
        paddleXAtHitPx: round(startCenter - paddleWidth / 2, 6),
        paddleCenterAtHitPx: round(startCenter, 6),
        paddleYAtHitPx: round(paddleY, 6),
        paddleWidthAtHitPx: round(paddleWidth, 6),
        paddleHeightAtHitPx: round(paddleHeight, 6)
    };
    Object.defineProperty(model, 'hitFrameRaw', {
        value: hitFrame,
        enumerable: false
    });
    return model;
}

function normalizeDegrees(value) {
    return ((value % 360) + 360) % 360;
}

function validatePercent(value, flag) {
    if (value < 0 || value > 100) {
        throw new Error(`${flag} must be between 0 and 100`);
    }
}

function validateBallDeviationDegrees(value) {
    if (value <= -90 || value >= 90) {
        throw new Error('--ball-deviation-degrees must be greater than -90 and less than 90');
    }
}

async function loadGameConfig() {
    const response = await fetch('config/energy-config.json');
    if (!response.ok) {
        throw new Error('Could not load config/energy-config.json');
    }

    return response.json();
}

function simulatePaddleTravel({ paddle, energySystem, targetCenter, canvasWidth, frameMs, deadlineFrame }) {
    let frames = 0;
    let framesToReach = null;
    let observedMaxVelocity = 0;
    let velocitySum = 0;
    let velocitySamples = 0;
    let centerAtDeadline = paddle.x + paddle.width / 2;
    let energyRemainingAfterMovement = energySystem.config.currentEnergy;
    const maxFrames = Math.max(Math.ceil(deadlineFrame) + 1200, 1200);

    while (frames < maxFrames) {
        const currentCenter = paddle.x + paddle.width / 2;

        if (framesToReach === null && currentCenter >= targetCenter) {
            framesToReach = frames;
            energyRemainingAfterMovement = energySystem.config.currentEnergy;
            centerAtDeadline = targetCenter;
            break;
        }

        if (frames >= Math.floor(deadlineFrame)) {
            centerAtDeadline = currentCenter;
            break;
        }

        paddle.applyEnergyEffects(energySystem);
        paddle.update(false, true, energySystem, canvasWidth);
        energySystem.update(frameMs, paddle.velocity, 0, false, false);

        observedMaxVelocity = Math.max(observedMaxVelocity, Math.abs(paddle.velocity));
        velocitySum += Math.abs(paddle.velocity);
        velocitySamples++;
        frames++;
    }

    if (framesToReach === null && paddle.x + paddle.width / 2 >= targetCenter) {
        framesToReach = frames;
        energyRemainingAfterMovement = energySystem.config.currentEnergy;
        centerAtDeadline = targetCenter;
    }

    const reached = framesToReach !== null;
    if (!reached) {
        energyRemainingAfterMovement = energySystem.config.currentEnergy;
    }

    return {
        reached,
        framesToReach,
        observedMaxVelocity,
        observedAverageVelocity: velocitySamples > 0 ? velocitySum / velocitySamples : 0,
        centerAtDeadline,
        energyRemainingAfterMovement,
        energyRemainingPercentAfterMovement: energySystem.config.maxEnergy
            ? (energyRemainingAfterMovement / energySystem.config.maxEnergy) * 100
            : 0
    };
}

function printQuestionResult(result) {
    const metrics = result.metrics;
    writeLine(`${result.status.toUpperCase()} ${result.question}: ${result.answer}`);
    writeLine(`Level: ${result.assumptions.level}`);
    writeLine(`Starting energy: ${result.assumptions.energyPercent}%`);
    writeLine(`Incoming ball: start=(${metrics.ball.startX}, ${metrics.ball.startY}), hit=(${metrics.ball.hitX}, ${metrics.ball.hitY}), dx=${metrics.ball.dx}, dy=${metrics.ball.dy}, angle=${metrics.ball.angleDegrees} deg, deviation=${metrics.ball.deviationFromVerticalDegrees} deg`);
    writeLine(`Ball hit frame: ${metrics.ball.hitFrame}; path within canvas: ${metrics.ball.pathWithinCanvas}`);
    writeLine(`Paddle at ball hit: center=${metrics.ball.paddleCenterAtHitPx} px, x=${metrics.ball.paddleXAtHitPx} px`);
    writeLine(`Required paddle travel: ${metrics.requiredPaddleTravelPx} px (${result.assumptions.travelPercent}% of ${result.assumptions.fieldDefinition})`);
    writeLine(`Total present fall window: ${metrics.totalCatchWindowSeconds} s (${metrics.latestCatchFrame} frames)`);
    writeLine(`Present at ball hit: top=${metrics.presentTopYAtBallHitPx} px, bottom=${metrics.presentBottomYAtBallHitPx} px`);
    writeLine(`Available movement time after hit: ${metrics.availableTimeSeconds} s (${metrics.availableMovementFrame} frames)`);
    if (metrics.requiredSpeedPxPerFrame === null) {
        writeLine('Required speed: not available; no movement window remains after ball hit');
    } else {
        writeLine(`Required speed: ${metrics.requiredSpeedPxPerFrame} px/frame (${metrics.requiredSpeedPxPerSecond} px/s)`);
    }
    writeLine(`Actual paddle speed at start: ${metrics.actualPaddleSpeedAtStartPxPerFrame} px/frame (${metrics.actualPaddleSpeedAtStartPxPerSecond} px/s)`);
    writeLine(`Observed max paddle speed: ${metrics.observedMaxPaddleSpeedPxPerFrame} px/frame`);
    writeLine(`Observed average paddle speed: ${metrics.observedAveragePaddleSpeedPxPerFrame} px/frame`);
    writeLine(`Simulated travel time: ${metrics.simulatedTravelTimeSeconds ?? 'not reached'} s`);
    writeLine(`Energy remaining after movement: ${metrics.energyRemainingAfterMovement} (${metrics.energyRemainingPercentAfterMovement}%)`);

    if (result.passed) {
        writeLine(`Time margin: ${metrics.timeMarginSeconds} s`);
    } else {
        writeLine(`Distance shortfall at deadline: ${metrics.distanceShortfallPx} px`);
    }
}

function runBallStepScenario(scenario, modules) {
    const state = scenario.state || {};
    const canvas = {
        width: state.canvas?.width ?? 900,
        height: state.canvas?.height ?? 900
    };
    const ball = createBall(modules.Ball, state.ball || {});
    const paddle = createPaddleShape(state.paddle || {});
    const { bricks, flatBricks } = createBrickGrid(modules.Brick, state.bricks || []);
    const events = {
        destroyedBricks: 0,
        shieldHits: 0,
        score: 0,
        spawnedPresents: 0
    };

    const activeEffects = makeActiveEffects(state.activeEffects || {});
    const game = Object.create(modules.Game.prototype);
    game.canvas = canvas;
    game.paddle = paddle;
    game.levelManager = {
        bricks,
        bricksDestroyed: 0,
        stats: { totalBricksDestroyed: 0 },
        levelConfig: {},
        game: null,
        onBrickDestroyed(brick) {
            this.bricksDestroyed += 1;
            this.stats.totalBricksDestroyed += 1;
            events.destroyedBricks += 1;
            brick.destroy();
        }
    };
    game.levelManager.game = game;
    game.presentSystem = {
        activeEffects,
        checkShieldCollision() {
            events.shieldHits += 1;
            activeEffects.shield.active = false;
            return true;
        },
        spawnPresent() {
            events.spawnedPresents += 1;
        }
    };
    game.visualEffects = {
        createShieldEffect() {},
        createPowerShotEffect() {},
        createExplosion() {}
    };
    game.score = {
        addPoints(points) {
            events.score += points;
        }
    };
    game.audioManager = null;

    let lifeLost = false;
    const stepCount = scenario.steps ?? 1;

    for (let i = 0; i < stepCount; i++) {
        lifeLost = modules.Game.prototype.updateBall.call(game, ball);
        if (lifeLost) {
            break;
        }
    }

    return {
        ball: pickBall(ball),
        paddle: pickPaddle(paddle),
        bricks: flatBricks.map(pickBrick),
        events,
        lifeLost
    };
}

function runPaddleStepScenario(scenario, modules) {
    const state = scenario.state || {};
    const canvas = {
        width: state.canvas?.width ?? 900,
        height: state.canvas?.height ?? 900
    };
    const paddleState = state.paddle || {};
    const paddle = new modules.Paddle(
        paddleState.x ?? 350,
        paddleState.y ?? 837,
        paddleState.width ?? 117,
        paddleState.height ?? 18,
        state.config || null
    );

    if (Number.isFinite(paddleState.velocity)) {
        paddle.velocity = paddleState.velocity;
    }

    const stepCount = scenario.steps ?? 1;
    const input = scenario.input || {};

    for (let i = 0; i < stepCount; i++) {
        paddle.update(Boolean(input.leftPressed), Boolean(input.rightPressed), null, canvas.width);
    }

    return {
        paddle: pickPaddle(paddle),
        canvas
    };
}

async function runEnergyStepScenario(scenario, modules) {
    const state = scenario.state || {};
    const activeEffects = makeActiveEffects(state.activeEffects || {});
    const game = { presentSystem: { activeEffects } };
    const energySystem = new modules.EnergySystem(game);

    await energySystem.initializeConfig();

    if (Number.isFinite(state.currentEnergy)) {
        energySystem.config.currentEnergy = state.currentEnergy;
    }
    if (Number.isFinite(state.maxEnergy)) {
        energySystem.config.maxEnergy = state.maxEnergy;
    }

    const input = scenario.input || {};
    const stepCount = scenario.steps ?? 1;

    for (let i = 0; i < stepCount; i++) {
        energySystem.update(
            input.deltaTime ?? 16,
            input.paddleVelocity ?? 0,
            input.mouseInfluence ?? 0,
            Boolean(input.isHittingWall),
            Boolean(input.mouseInputBlocked)
        );
    }

    return {
        energy: {
            currentEnergy: round(energySystem.config.currentEnergy, 6),
            maxEnergy: energySystem.config.maxEnergy,
            state: energySystem.energyState,
            isMoving: energySystem.isMoving,
            speedMultiplier: round(energySystem.currentSpeedMultiplier, 6)
        },
        debug: { ...energySystem.debugInfo }
    };
}

function createBall(Ball, state) {
    const ball = new Ball(
        state.x ?? 450,
        state.y ?? 450,
        state.radius ?? 10,
        state.color || '#0095DD',
        state.hueOffset ?? 0
    );

    ball.dx = state.dx ?? 0;
    ball.dy = state.dy ?? 0;
    ball.powerShot = Boolean(state.powerShot);

    if (state.id) {
        ball.id = state.id;
    }

    return ball;
}

function createPaddleShape(state) {
    return {
        x: state.x ?? 350,
        y: state.y ?? 837,
        width: state.width ?? 117,
        height: state.height ?? 18,
        velocity: state.velocity ?? 0
    };
}

function createBrickGrid(Brick, brickStates) {
    const flatBricks = brickStates.map((brickState, index) => {
        const brick = new Brick(
            brickState.x,
            brickState.y,
            brickState.width,
            brickState.height,
            brickState.type || 'standard',
            brickState.row ?? 0,
            brickState.currentLevel ?? 1,
            {
                durabilityBonusChance: 0,
                ...(brickState.brickConfig || {})
            }
        );

        if (Number.isFinite(brickState.currentDurability)) {
            brick.currentDurability = brickState.currentDurability;
        }
        if (Number.isFinite(brickState.maxDurability)) {
            brick.maxDurability = brickState.maxDurability;
        }
        if (brickState.destroyed) {
            brick.destroyed = true;
        }

        brick.__fixtureIndex = index;
        return brick;
    });

    return {
        flatBricks,
        bricks: flatBricks.map((brick) => [brick])
    };
}

function makeActiveEffects(overrides) {
    return {
        expandedPaddle: { level: 0, duration: 0, ...(overrides.expandedPaddle || {}) },
        slowBall: { active: false, duration: 0, ...(overrides.slowBall || {}) },
        powerShot: { active: false, ...(overrides.powerShot || {}) },
        shield: { active: false, duration: 0, ...(overrides.shield || {}) },
        energyBoost: { active: false, duration: 0, ...(overrides.energyBoost || {}) },
        energyFree: { active: false, duration: 0, ...(overrides.energyFree || {}) }
    };
}

function pickBall(ball) {
    return {
        x: round(ball.x, 6),
        y: round(ball.y, 6),
        dx: round(ball.dx, 6),
        dy: round(ball.dy, 6),
        radius: ball.radius,
        powerShot: ball.powerShot
    };
}

function pickPaddle(paddle) {
    return {
        x: round(paddle.x, 6),
        y: round(paddle.y, 6),
        width: round(paddle.width, 6),
        height: round(paddle.height, 6),
        velocity: round(paddle.velocity ?? 0, 6)
    };
}

function pickBrick(brick) {
    return {
        x: round(brick.x, 6),
        y: round(brick.y, 6),
        width: round(brick.width, 6),
        height: round(brick.height, 6),
        type: brick.type,
        destroyed: brick.destroyed,
        currentDurability: brick.currentDurability,
        maxDurability: brick.maxDurability
    };
}

function evaluateAssertions(assertions, snapshot) {
    return assertions.map((assertion) => {
        const actual = getPath(snapshot, assertion.path);
        const pass = compare(actual, assertion);

        return {
            path: assertion.path,
            op: assertion.op,
            expected: assertion.value,
            actual,
            pass,
            message: pass ? undefined : assertion.message
        };
    });
}

function compare(actual, assertion) {
    const op = assertion.op || '==';
    const expected = assertion.value;
    const tolerance = assertion.tolerance ?? 1e-9;

    switch (op) {
        case '==':
            if (typeof actual === 'number' && typeof expected === 'number') {
                return Math.abs(actual - expected) <= tolerance;
            }
            return actual === expected;
        case '!=':
            return actual !== expected;
        case '>':
            return actual > expected;
        case '>=':
            return actual >= expected;
        case '<':
            return actual < expected;
        case '<=':
            return actual <= expected;
        case 'approx':
            return typeof actual === 'number' &&
                typeof expected === 'number' &&
                Math.abs(actual - expected) <= tolerance;
        case 'truthy':
            return Boolean(actual);
        case 'falsy':
            return !actual;
        default:
            throw new Error(`Unsupported assertion op: ${op}`);
    }
}

function getPath(root, pathExpression) {
    if (!pathExpression) {
        return root;
    }

    const parts = pathExpression
        .replace(/\[(\d+)\]/g, '.$1')
        .split('.')
        .filter(Boolean);

    let current = root;

    for (const part of parts) {
        if (current == null) {
            return undefined;
        }
        current = current[part];
    }

    return current;
}

function summarize(results) {
    return {
        passed: results.filter((result) => result.status === 'passed').length,
        failed: results.filter((result) => result.status === 'failed').length,
        skipped: results.filter((result) => result.status === 'skipped').length,
        scenarios: results
    };
}

function printHumanSummary(summary) {
    for (const scenario of summary.scenarios) {
        const label = scenario.status === 'passed' ? 'PASS' :
            scenario.status === 'skipped' ? 'SKIP' : 'FAIL';
        writeLine(`${label} ${scenario.name} (${scenario.durationMs} ms)`);

        if (scenario.error) {
            writeLine(`  error: ${scenario.error}`);
        }

        const failures = scenario.assertions.filter((assertion) => !assertion.pass);
        for (const failure of failures) {
            const message = failure.message ? ` ${failure.message}` : '';
            writeLine(`  ${failure.path}: expected ${failure.op} ${JSON.stringify(failure.expected)}, got ${JSON.stringify(failure.actual)}.${message}`);
        }
    }

    writeLine('');
    writeLine(`Physics verifier: ${summary.passed} passed, ${summary.failed} failed, ${summary.skipped} skipped`);
}

async function withQuietConsole(callback) {
    const original = {
        log: console.log,
        warn: console.warn,
        error: console.error
    };

    console.log = () => {};
    console.warn = () => {};
    console.error = () => {};

    try {
        return await callback();
    } finally {
        console.log = original.log;
        console.warn = original.warn;
        console.error = original.error;
    }
}

function installBrowserStubs() {
    if (!globalThis.performance) {
        globalThis.performance = runtimePerformance;
    }

    if (!globalThis.Image) {
        globalThis.Image = class ImageStub {
            constructor() {
                this.complete = true;
                this.onload = null;
                this._src = '';
            }

            set src(value) {
                this._src = value;
                if (typeof this.onload === 'function') {
                    queueMicrotask(() => this.onload());
                }
            }

            get src() {
                return this._src;
            }
        };
    }

    globalThis.fetch = async (resource) => {
        const requested = typeof resource === 'string' ? resource : resource?.url;

        if (!requested) {
            throw new Error('Unsupported fetch resource');
        }

        if (/^https?:\/\//.test(requested)) {
            throw new Error(`Network fetch is disabled in physics verifier: ${requested}`);
        }

        const cleaned = requested.startsWith('/') ? requested.slice(1) : requested.replace(/^\.\//, '');
        const target = path.resolve(ROOT, cleaned);
        const text = await fs.readFile(target, 'utf8');

        return {
            ok: true,
            status: 200,
            json: async () => JSON.parse(text),
            text: async () => text
        };
    };
}

function silenceConsole() {
    console.log = () => {};
    console.warn = () => {};
    console.error = () => {};
}

function writeLine(text = '') {
    process.stdout.write(`${text}\n`);
}

function writeError(text = '') {
    process.stderr.write(`${text}\n`);
}

function installSeededRandom(seed) {
    const originalRandom = Math.random;
    let state = Math.abs(Math.trunc(seed)) || 1;

    Math.random = () => {
        state = (state * 16807) % 2147483647;
        return (state - 1) / 2147483646;
    };

    return () => {
        Math.random = originalRandom;
    };
}

function relative(file) {
    return path.relative(ROOT, file);
}

function round(value, digits) {
    if (!Number.isFinite(value)) {
        return value;
    }

    const factor = 10 ** digits;
    return Math.round(value * factor) / factor;
}
