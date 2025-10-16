export class Ball {
    static ballImage = null;
    static imageLoaded = false;

    constructor(x, y, radius, color, hueOffset = 0) {
        this.x = x;
        this.y = y;
        this.radius = radius;
        this.color = color;
        this.hueOffset = hueOffset;
        this.dx = 0;
        this.dy = 0;

        // Unique ID for tracking effects
        this.id = Math.random().toString(36).substr(2, 9);

        // Power shot effect
        this.powerShot = false;

        if (!Ball.ballImage) {
            Ball.ballImage = new Image();
            Ball.ballImage.onload = () => Ball.imageLoaded = true;
            Ball.ballImage.src = 'images/ball.png';
        }
    }

    update(canvas, paddle, bricks, score, lives) {
        this.x += this.dx;
        this.y += this.dy;

        // Wall collision (left/right)
        if (this.x - this.radius <= 0 || this.x + this.radius >= canvas.width) {
            this.dx = -this.dx;
            this.x = this.x - this.radius <= 0 ? this.radius : canvas.width - this.radius;
        }

        // Wall collision (top)
        if (this.y - this.radius <= 30) {
            this.dy = -this.dy;
            this.y = 30 + this.radius;
        }

        // Paddle collision
        if (this.y + this.radius > paddle.y &&
            this.y < paddle.y + paddle.height &&
            this.x > paddle.x &&
            this.x < paddle.x + paddle.width &&
            this.dy > 0) {
            
            // Calculate hit position (-1 to 1)
            const hitPos = (this.x - paddle.x - paddle.width / 2) / (paddle.width / 2);
            
            // Set new velocity based on hit position
            const speed = Math.sqrt(this.dx * this.dx + this.dy * this.dy);
            this.dx = hitPos * speed * 0.8;
            this.dy = -Math.abs(speed * Math.cos(hitPos * Math.PI / 4));
        }

        // Brick collision
        for (let c = 0; c < bricks.length; c++) {
            for (let r = 0; r < bricks[c].length; r++) {
                const brick = bricks[c][r];
                if (brick.destroyed) continue;

                if (this.x + this.radius > brick.x &&
                    this.x - this.radius < brick.x + brick.width &&
                    this.y + this.radius > brick.y &&
                    this.y - this.radius < brick.y + brick.height) {

                    // Handle Power Shot effect
                    if (this.powerShot) {
                        // Power Shot destroys brick without bouncing
                        brick.destroyed = true;
                        score.addPoints(20); // Double points for power shot

                        // Reset power shot effect after collision
                        this.powerShot = false;
                        return;
                    }

                    // Determine collision side
                    const overlapLeft = (this.x + this.radius) - brick.x;
                    const overlapRight = (brick.x + brick.width) - (this.x - this.radius);
                    const overlapTop = (this.y + this.radius) - brick.y;
                    const overlapBottom = (brick.y + brick.height) - (this.y - this.radius);

                    const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);

                    if (minOverlap === overlapLeft || minOverlap === overlapRight) {
                        this.dx = -this.dx;
                    } else {
                        this.dy = -this.dy;
                    }

                    brick.destroyed = true;
                    score.addPoints(10);
                    return;
                }
            }
        }

        // Bottom wall collision (lose life)
        if (this.y + this.radius > canvas.height) {
            lives.loseLife();
            this.dx = 0;
            this.dy = 0;
            return true; // Signal life lost
        }
        return false;
    }

    reset() {
        this.x = 400;
        this.y = 500;
        this.dx = 0;
        this.dy = 0;
    }

    draw(ctx) {
        ctx.save();

        // Power Shot visual effect
        if (this.powerShot) {
            // Draw lightning effect around ball
            ctx.shadowColor = '#F5A623';
            ctx.shadowBlur = 20 + Math.sin(Date.now() * 0.01) * 5;

            // Draw electric particles
            for (let i = 0; i < 6; i++) {
                const angle = (Math.PI * 2 * i) / 6 + Date.now() * 0.005;
                const distance = this.radius + 8 + Math.sin(Date.now() * 0.008 + i) * 3;
                const px = this.x + Math.cos(angle) * distance;
                const py = this.y + Math.sin(angle) * distance;

                ctx.beginPath();
                ctx.arc(px, py, 2, 0, Math.PI * 2);
                ctx.fillStyle = '#F5A623';
                ctx.globalAlpha = 0.8 + Math.sin(Date.now() * 0.01 + i) * 0.2;
                ctx.fill();
            }

            ctx.globalAlpha = 1;
        }

        if (Ball.imageLoaded) {
            if (this.hueOffset !== 0) {
                ctx.filter = `hue-rotate(${this.hueOffset}deg)`;
            }
            const size = this.radius * 2;
            ctx.drawImage(Ball.ballImage, this.x - this.radius, this.y - this.radius, size, size);
        } else {
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);

            // Change color if power shot is active
            if (this.powerShot) {
                ctx.fillStyle = '#F5A623';
                ctx.strokeStyle = '#FFD700';
            } else {
                ctx.fillStyle = '#FFD700';
                ctx.strokeStyle = '#FFA500';
            }

            ctx.fill();
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.closePath();
        }

        ctx.restore();
    }
}
