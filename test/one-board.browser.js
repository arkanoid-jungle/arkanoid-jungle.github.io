// Run with `agent-browser eval --stdin < test/one-board.browser.js` on a fresh public page.
(async () => {
    const assert = (condition, message) => { if (!condition) throw new Error(message); };
    const byId = (id) => document.getElementById(id);
    const play = byId('play');
    const serve = byId('serve');
    const field = byId('board');
    const canvas = byId('gameCanvas');
    const remaining = () => parseInt(byId('bricks-left').textContent, 10);
    const lives = () => parseInt(byId('lives-left').textContent, 10);
    const score = () => Number(byId('score')?.textContent ?? NaN);
    const filledLives = () => byId('life-icons').querySelectorAll('span:not(.spent)').length;
    const ctx = canvas.getContext('2d');
    const arc = ctx.arc;
    let ballX, ballY;
    ctx.arc = function (x, y, ...args) {
        ballX = x;
        ballY = y;
        return arc.call(this, x, y, ...args);
    };
    const paddleCenter = () => {
        const row = ctx.getImageData(0, 845, canvas.width, 1).data;
        let first = -1, last = -1;
        for (let x = 0; x < canvas.width; x++) {
            if (row[x * 4 + 3] < 128) continue;
            if (first < 0) first = x;
            last = x;
        }
        return (first + last + 1) / 2;
    };

    const response = await fetch('test/fixtures/one-board-win.json');
    assert(response.ok, 'Could not load the win trace');
    const winInputs = await response.json();
    const nativeFrame = window.requestAnimationFrame.bind(window);
    let nextFrame;
    window.requestAnimationFrame = (callback) => {
        assert(!nextFrame, 'A second animation loop was scheduled');
        nextFrame = callback;
        return 0;
    };
    let now = performance.now();
    const step = (ms = 1000 / 60 + 0.0001) => {
        const callback = nextFrame;
        nextFrame = null;
        assert(callback, 'Expected one active animation loop');
        callback(now += ms);
    };
    const ticks = (count) => { for (let i = 0; i < count; i++) step(); };
    const steer = (x) => {
        const rect = canvas.getBoundingClientRect();
        canvas.dispatchEvent(Object.assign(new Event('pointermove'), {
            pointerType: 'mouse', clientX: rect.left + rect.width * x / canvas.width
        }));
    };
    const key = (type, key) => document.dispatchEvent(new KeyboardEvent(type, { key }));

    function start(label) {
        assert(!byId('welcome').hidden && play.textContent.trim() === label, `Expected visible ${label}`);
        play.click();
        step(0);
        assert(!field.hidden && !serve.disabled && document.activeElement === serve, 'Expected focused Serve');
        assert(remaining() === 12 && lives() === 3 && ballX === 450, 'Replay did not restore the board');
        assert(score() === 0 && filledLives() === 3 && byId('bonus-timer').hidden, 'New run did not reset the arcade HUD');
        assert(ctx.getImageData(367, 845, 1, 1).data[3] === 0, 'Wider paddle carried into a new run');
    }

    function win() {
        canvas.click();
        assert(serve.disabled, 'Clicking the board did not serve');
        for (const [target, length, left] of winInputs) {
            if (target !== null) steer(target);
            ticks(length);
            if (target === null) canvas.click(); // A second click cannot interrupt a live rally.
            assert(remaining() === left, `Win trace did not reach ${left} remaining (found ${remaining()})`);
            assert(score() === (12 - left) * 50, 'Score did not reflect the broken bricks');
        }
        assert(field.hidden && byId('title').textContent === 'Board cleared', 'No separate win screen');
        assert(byId('intro').textContent === 'All 12 bricks broken.' && document.activeElement === play, 'Win summary/focus missing');
        assert(!byId('final-score').hidden && byId('final-score').textContent === 'Final score: 600', 'Score missing from win summary');
    }

    function lose() {
        for (const left of [11, 10, 10]) {
            const previousLives = lives();
            canvas.click();
            assert(serve.disabled, 'Clicking the board did not resume play');
            steer(0);
            for (let i = 0; i < 380 && !field.hidden && serve.disabled; i++) step();
            assert(lives() === previousLives - 1 && remaining() === left, 'Miss did not preserve the board or cost exactly one life');
            assert(filledLives() === lives() && score() === (12 - left) * 50, 'Miss left the HUD out of sync');
            if (lives() > 0) {
                assert(document.activeElement === serve && byId('status').textContent === 'Ball missed. Click the board or press Space.', 'Miss feedback/focus missing');
            }
        }
        assert(field.hidden && byId('title').textContent === 'Out of lives', 'No separate loss screen');
        assert(byId('intro').textContent.includes('10 bricks left') && document.activeElement === play, 'Loss summary/focus missing');
        assert(!byId('final-score').hidden && byId('final-score').textContent === 'Final score: 100', 'Score missing from loss summary');
    }

    try {
        await new Promise((resolve) => nativeFrame(() => nativeFrame(resolve)));
        start('Play');
        byId('mute').click();
        assert(byId('mute').textContent === 'Unmute' && !serve.disabled, 'Mute must not serve the ball');
        const distance = {}, rise = {};
        for (const hz of [30, 144]) {
            win();
            start('Play again');
            serve.click();
            key('keydown', 'ArrowRight');
            for (let i = 0; i < hz / 2; i++) step(1000 / hz);
            key('keyup', 'ArrowRight');
            distance[hz] = paddleCenter() - 450;
            rise[hz] = 823 - ballY;
            assert(Math.abs(distance[hz] - 210) <= 7, `Incorrect paddle travel at ${hz} Hz`);
            assert(Math.abs(rise[hz] - 165) <= 5.5, `Incorrect ball travel at ${hz} Hz`);
            lose();
            start('Play again');
        }
        assert(Math.abs(distance[30] - distance[144]) <= 7, 'Frame cadence changed paddle speed');
        assert(Math.abs(rise[30] - rise[144]) <= 5.5, 'Frame cadence changed ball speed');

        assert(byId('mute').textContent === 'Unmute', 'Replay reset mute');
        serve.click();
        key('keydown', 'ArrowLeft');
        ticks(5);
        const beforeHide = { paddle: paddleCenter(), ball: ballY };
        let hidden = true;
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
        try {
            document.dispatchEvent(new Event('visibilitychange'));
            step(30000);
            assert(paddleCenter() === beforeHide.paddle && ballY === beforeHide.ball, 'The hidden interval advanced play');
            hidden = false;
            document.dispatchEvent(new Event('visibilitychange'));
            step(1000 / 60);
            assert(paddleCenter() === beforeHide.paddle && ballY === beforeHide.ball, 'Visible frame caught up');
            ticks(10);
            assert(paddleCenter() === beforeHide.paddle && ballY === beforeHide.ball - 55, 'A key remained stuck or the ball did not resume');
        } finally {
            delete document.hidden;
        }
        steer(450);
        for (let i = 0; i < 200 && byId('bonus-timer').hidden; i++) step();
        assert(!byId('bonus-timer').hidden && byId('bonus-timer').textContent.includes('8s'), 'Catch did not start the eight-second display');
        ticks(60);
        assert(byId('bonus-timer').textContent.includes('7s'), 'Timer did not count down in game time');
        ticks(420);
        assert(byId('bonus-timer').hidden, 'Expired timer stayed visible');
        return { wins: 2, losses: 2, cleanReplays: 4, paddleTravelInHalfSecond: distance, ballTravelInHalfSecond: rise, resumeJump: 0, arcadeHud: 'passed' };
    } finally {
        ctx.arc = arc;
        window.requestAnimationFrame = nativeFrame;
        document.dispatchEvent(new Event('visibilitychange'));
        if (nextFrame) nativeFrame(nextFrame);
    }
})()
