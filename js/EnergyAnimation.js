export class EnergyAnimation {
    constructor() {
        this.enabled = true;
        this.reset();
    }

    reset() {
        this.time = 0;
        this.motion = 0;
    }

    setEnabled(enabled) {
        this.enabled = enabled;
        if (!enabled) this.reset();
    }

    update(deltaTime, paddle) {
        if (!this.enabled) return;
        this.time += deltaTime / 1000;
        const speed = Math.min(1, Math.abs(paddle.velocity) / paddle.keyboardMaxSpeed);
        this.motion += (speed - this.motion) * (1 - Math.exp(-deltaTime / 100));
    }

    draw(ctx, paddle, energySystem) {
        if (!this.enabled) return;
        const charge = Math.max(0, (energySystem.getEnergyPercentage() - 0.3) / 0.7);
        if (!charge) return;

        const color = charge > 0.5 ? '#41ffbf' : '#ffc456';
        const power = Math.sqrt(charge) * (0.65 + 0.35 * this.motion);
        ctx.save();
        ctx.translate(paddle.x + paddle.width / 2, paddle.y + paddle.height / 2);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        for (const side of [-1, 1]) {
            ctx.save();
            ctx.scale(side, 1);
            ctx.translate(paddle.width / 2, 0);
            ctx.scale(paddle.height, paddle.height);
            this.drawArc(ctx, side, color, power);
            ctx.restore();
        }
        ctx.restore();
    }

    drawArc(ctx, side, color, power) {
        // Keep the arc anchored to the end cap and leave the ball contact surface clear.
        const phase = this.time * 6 + side * 1.8;
        const pulse = (1 + Math.sin(phase)) / 2;
        const reach = 0.4 + 0.18 * pulse + 0.35 * this.motion;
        const jitter = 0.09 * Math.sin(phase * 2.4);
        const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1.25);
        glow.addColorStop(0, color);
        glow.addColorStop(1, 'transparent');
        ctx.globalAlpha = power * (0.45 + 0.2 * pulse);
        ctx.fillStyle = glow;
        ctx.fillRect(-1.25, -1.25, 2.5, 2.5);

        ctx.beginPath();
        ctx.moveTo(-0.25, -0.42);
        ctx.lineTo(0.13, -0.5 + jitter);
        ctx.lineTo(reach, -0.19 + jitter);
        ctx.lineTo(0.18, -0.05);
        ctx.lineTo(reach * 0.8, 0.22 - jitter);
        ctx.lineTo(0, 0.54);
        ctx.lineTo(-0.45, 0.48 + jitter);
        ctx.lineTo(-0.7, 0.72);
        ctx.lineTo(-1.25 - this.motion * 0.55, 0.45);
        ctx.globalAlpha = power * (0.72 + 0.28 * pulse);
        ctx.strokeStyle = color;
        ctx.lineWidth = 0.19;
        ctx.stroke();
        ctx.strokeStyle = '#f2fff8';
        ctx.lineWidth = 0.075;
        ctx.stroke();
    }
}
