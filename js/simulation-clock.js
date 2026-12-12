export const STEP_MS = 1000 / 60;

// Bound recovery after a stall. Paused and hidden time never enters the simulation.
export function createClock(step) {
    let previous = null;
    let pending = 0;
    return (now, running) => {
        if (!running || previous === null) {
            previous = running ? now : null;
            pending = 0;
            return;
        }
        pending = Math.min(5 * STEP_MS, pending + Math.max(0, now - previous));
        previous = now;
        while (pending + 1e-8 >= STEP_MS) {
            pending -= STEP_MS;
            step(STEP_MS);
        }
    };
}
