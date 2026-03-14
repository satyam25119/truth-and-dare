// ── STARS: Canvas-based — replaces 350 DOM nodes × 2 CSS animations
// This eliminates ~700 simultaneous CSS animations which caused input lag.
window.addEventListener("DOMContentLoaded", () => {
    const container = document.getElementById("star-container");
    if (!container) return;

    // Replace the empty div with a canvas
    const canvas = document.createElement("canvas");
    canvas.style.cssText = "position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:none;";
    container.appendChild(canvas);

    const ctx = canvas.getContext("2d");
    let W, H, stars;

    function resize() {
        W = canvas.width  = window.innerWidth;
        H = canvas.height = window.innerHeight;
    }

    function initStars() {
        stars = Array.from({ length: 180 }, () => ({
            x:       Math.random() * W,
            y:       Math.random() * H,
            r:       Math.random() * 1.4 + 0.3,
            speed:   Math.random() * 0.25 + 0.05,
            opacity: Math.random(),
            delta:   (Math.random() * 0.008 + 0.003) * (Math.random() < 0.5 ? 1 : -1)
        }));
    }

    function draw() {
        ctx.clearRect(0, 0, W, H);
        for (const s of stars) {
            // Twinkle
            s.opacity += s.delta;
            if (s.opacity >= 1)   { s.opacity = 1;   s.delta = -Math.abs(s.delta); }
            if (s.opacity <= 0.1) { s.opacity = 0.1; s.delta =  Math.abs(s.delta); }
            // Drift upward, wrap around
            s.y -= s.speed;
            if (s.y < -4) { s.y = H + 4; s.x = Math.random() * W; }

            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255,255,255,${s.opacity.toFixed(2)})`;
            ctx.fill();
        }
        requestAnimationFrame(draw);
    }

    resize();
    initStars();
    draw();
    window.addEventListener("resize", () => { resize(); initStars(); });
});
