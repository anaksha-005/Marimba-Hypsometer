
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const W = canvas.width;
const H = canvas.height;

const ui = {
    level: document.getElementById("level"),
    score: document.getElementById("score"),
    measurements: document.getElementById("measurements"),
    alert: document.getElementById("alert"),
    startScreen: document.getElementById("startScreen"),
    instructionsScreen: document.getElementById("instructionsScreen"),
    endScreen: document.getElementById("endScreen"),
    endTitle: document.getElementById("endTitle"),
    endMessage: document.getElementById("endMessage"),
    levelCompleteScreen: document.getElementById("levelCompleteScreen"),
    levelCompleteTitle: document.getElementById("levelCompleteTitle"),
    levelCompleteMessage: document.getElementById("levelCompleteMessage")
};

const keys = {};

let gameState = "menu";
let level = 1;
let score = 0;
let measurements = 0;

let message = "Find the glowing measurement nodes.";
let messageTimer = 0;

let strikeCooldown = 0;
let strikeAnimation = 0;

let beatPulse = 0;
let particles = [];
let waves = [];

let lastTime = 0;
let elapsed = 0;
let alertLevel = 0;

let soundOn = true;
let audioContext = null;

let nodes = [];
let guards = [];
let dampeners = [];

const player = {
    x: 145,
    y: 445,
    speed: 3.3,
    direction: 1
};

// --------------------------------------------------
// SOUND SYSTEM
// --------------------------------------------------

function initializeAudio() {
    const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) return;

    if (!audioContext) {
        audioContext = new AudioContextClass();
    }

    if (audioContext.state === "suspended") {
        audioContext.resume();
    }
}

function playTone(frequency, duration, type = "sine", volume = 0.08) {
    if (!soundOn || !audioContext) return;

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(
        frequency,
        audioContext.currentTime
    );

    gain.gain.setValueAtTime(
        volume,
        audioContext.currentTime
    );

    gain.gain.exponentialRampToValueAtTime(
        0.001,
        audioContext.currentTime + duration
    );

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
}

function playSuccessSound() {
    playTone(523, 0.15);
    setTimeout(() => playTone(659, 0.18), 130);
    setTimeout(() => playTone(784, 0.25), 260);
}

function playWrongSound() {
    playTone(160, 0.3, "sawtooth", 0.09);
}

function playWarningSound() {
    playTone(300, 0.18, "square", 0.07);
    setTimeout(() => playTone(230, 0.2, "square", 0.07), 180);
}

function playGuardSound() {
    playTone(180, 0.3, "sawtooth", 0.09);
    setTimeout(() => playTone(140, 0.3, "sawtooth", 0.09), 220);
}

function toggleSound() {
    soundOn = !soundOn;

    if (soundOn) {
        initializeAudio();
        playTone(660, 0.15);
        showMessage("SOUND EFFECTS: ON");
    } else {
        showMessage("SOUND EFFECTS: OFF");
    }
}

// --------------------------------------------------
// LEVEL CREATION
// --------------------------------------------------

function createLevel(number) {
    level = number;

    measurements = 0;
    alertLevel = 0;

    particles = [];
    waves = [];

    strikeCooldown = 0;
    strikeAnimation = 0;

    player.x = 145;
    player.y = 445;
    player.direction = 1;

    if (number === 1) {
        nodes = [
            { x: 390, y: 370, height: 1, measured: false },
            { x: 700, y: 370, height: 2, measured: false }
        ];

        guards = [];
        dampeners = [];

        message = "LEVEL 1: Measure both elevation shafts.";

    } else {
        nodes = [
            { x: 300, y: 370, height: 2, measured: false },
            { x: 500, y: 370, height: 3, measured: false },
            { x: 740, y: 370, height: 1, measured: false }
        ];

        guards = [
            {
                x: 570,
                y: 445,
                start: 540,
                end: 850,
                speed: 1.4,
                direction: 1,
                suspicion: 0,
                investigateX: null,
                investigateTimer: 0
            },
            {
                x: 830,
                y: 445,
                start: 600,
                end: 900,
                speed: 1.1,
                direction: -1,
                suspicion: 0,
                investigateX: null,
                investigateTimer: 0
            }
        ];

        dampeners = [
            {
                x: 410,
                y: 445,
                radius: 45,
                phase: 0,
                wasInside: false
            },
            {
                x: 680,
                y: 445,
                radius: 45,
                phase: 2,
                wasInside: false
            }
        ];

        message = "LEVEL 2: Avoid sentries and active sound zones!";
    }

    updateHUD();
    showMessage(message);
}

// --------------------------------------------------
// HUD AND MESSAGES
// --------------------------------------------------

function updateHUD() {
    ui.level.textContent = level;
    ui.score.textContent = score;

    ui.measurements.textContent =
        `${measurements} / ${nodes.length}`;

    ui.alert.textContent =
        alertLevel > 60 ? "DANGER" :
        alertLevel > 20 ? "CAUTION" : "SAFE";

    ui.alert.style.color =
        alertLevel > 60 ? "#ff5555" :
        alertLevel > 20 ? "#ffc45c" : "#7df0a0";
}

function showMessage(text) {
    message = text;
    messageTimer = 180;
}

// --------------------------------------------------
// BACKGROUND
// --------------------------------------------------

function drawBackground() {
    const gradient = ctx.createLinearGradient(0, 0, 0, H);

    gradient.addColorStop(0, "#15132d");
    gradient.addColorStop(0.55, "#392a49");
    gradient.addColorStop(1, "#171322");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);

    for (let i = 0; i < 7; i++) {
        const x = i * 165 - 30;

        ctx.strokeStyle = "#80604e";
        ctx.lineWidth = 10;

        ctx.beginPath();
        ctx.arc(x + 80, 245, 100, Math.PI, 0);
        ctx.stroke();

        ctx.fillStyle = "#282038";
        ctx.fillRect(x, 245, 155, 130);
    }

    for (let i = 0; i < 8; i++) {
        const x = i * 145 + 20;

        ctx.fillStyle = "#64505e";
        ctx.fillRect(x, 190, 20, 290);

        ctx.fillStyle = "#b28a64";
        ctx.fillRect(x - 8, 184, 36, 12);
        ctx.fillRect(x - 8, 470, 36, 10);
    }

    ctx.fillStyle = "#201a30";
    ctx.fillRect(0, 480, W, 120);

    ctx.strokeStyle = "#b18a57";
    ctx.lineWidth = 3;

    ctx.beginPath();
    ctx.moveTo(0, 480);
    ctx.lineTo(W, 480);
    ctx.stroke();

    for (let i = 0; i < 12; i++) {
        ctx.strokeStyle = "#49364e";
        ctx.lineWidth = 1;

        ctx.beginPath();
        ctx.moveTo(i * 100, 480);
        ctx.lineTo(i * 100 + 35, 600);
        ctx.stroke();
    }

    for (let i = 0; i < 6; i++) {
        const x = 100 + i * 165;

        ctx.fillStyle = "#f6c66c";
        ctx.shadowColor = "#f6b54a";
        ctx.shadowBlur = 15;

        ctx.beginPath();
        ctx.arc(x, 155, 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
    }
}

// --------------------------------------------------
// MEASUREMENT SHAFTS
// --------------------------------------------------

function drawShafts() {
    nodes.forEach((node, index) => {
        ctx.fillStyle = "#100d20";
        ctx.fillRect(node.x - 35, 225, 70, 255);

        ctx.strokeStyle = node.measured
            ? "#f4d58a" : "#a17a54";

        ctx.lineWidth = 4;
        ctx.strokeRect(node.x - 35, 225, 70, 255);

        const barHeight = node.height * 55;

        ctx.fillStyle = node.measured
            ? "#9cffb2" : "#55dce6";

        ctx.shadowColor = node.measured
            ? "#7dffa0" : "#40f5ff";

        ctx.shadowBlur = 20;

        ctx.fillRect(
            node.x - 9,
            445 - barHeight,
            18,
            barHeight
        );

        ctx.shadowBlur = 0;

        ctx.fillStyle = "#f4d58a";
        ctx.font = "bold 13px Trebuchet MS";
        ctx.textAlign = "center";

        ctx.fillText(
            node.measured
                ? "COMPLETE"
                : "NODE " + (index + 1),
            node.x,
            207
        );

        ctx.fillStyle = "#b7dce4";
        ctx.font = "11px Trebuchet MS";

        ctx.fillText(
            "HEIGHT " + node.height,
            node.x,
            460
        );
    });
}

// --------------------------------------------------
// MARIMBA
// --------------------------------------------------

function drawMarimba() {
    for (let i = 0; i < 7; i++) {
        const x = 270 + i * 75;
        const width = 65;

        ctx.fillStyle = "#57313c";
        ctx.fillRect(x + 8, 463, 12, 20);
        ctx.fillRect(x + width - 20, 463, 12, 20);

        ctx.fillStyle = [
            "#a35f39",
            "#bb7744",
            "#d29a54"
        ][i % 3];

        ctx.fillRect(x, 445, width, 17);

        ctx.fillStyle = "#f2c87b";
        ctx.fillRect(x, 445, width, 4);

        ctx.fillStyle = "#fff0c4";
        ctx.font = "11px Trebuchet MS";
        ctx.textAlign = "center";

        ctx.fillText(i + 1, x + width / 2, 435);
    }

    ctx.fillStyle = "#d9aa67";
    ctx.font = "bold 12px Trebuchet MS";
    ctx.textAlign = "center";

    ctx.fillText("ANCIENT MARIMBA", 520, 515);
}

// --------------------------------------------------
// PLAYER
// --------------------------------------------------

function drawPlayer() {
    const x = player.x;
    const y = player.y;

    ctx.fillStyle = "#100b18";

    ctx.beginPath();
    ctx.ellipse(x, y + 23, 20, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#26616a";

    ctx.beginPath();
    ctx.moveTo(x - 11, y - 9);
    ctx.lineTo(x - 20, y + 19);
    ctx.lineTo(x + 20, y + 19);
    ctx.lineTo(x + 11, y - 9);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#d7a75f";
    ctx.fillRect(x - 10, y - 8, 20, 25);

    ctx.fillStyle = "#edc49d";

    ctx.beginPath();
    ctx.arc(x, y - 19, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#382434";

    ctx.beginPath();
    ctx.arc(x, y - 22, 11, Math.PI, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#251a22";
    ctx.fillRect(x + player.direction * 3, y - 21, 2, 2);

    ctx.save();

    ctx.translate(
        x + player.direction * 15,
        y - 7
    );

    let angle = -0.45;

    if (strikeAnimation > 0) {
        angle = -1.5;
    }

    ctx.rotate(angle);

    ctx.fillStyle = "#a87340";
    ctx.fillRect(-3, -25, 6, 30);

    ctx.fillStyle = "#f3d18b";

    ctx.beginPath();
    ctx.arc(0, -27, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

// --------------------------------------------------
// GUARDS
// --------------------------------------------------

function drawGuards() {
    guards.forEach(guard => {
        ctx.fillStyle = "#0e1020";

        ctx.beginPath();
        ctx.ellipse(
            guard.x,
            guard.y + 18,
            18,
            7,
            0,
            0,
            Math.PI * 2
        );

        ctx.fill();

        ctx.fillStyle = "#a34c5d";
        ctx.fillRect(
            guard.x - 12,
            guard.y - 8,
            24,
            26
        );

        ctx.fillStyle = "#e1b48d";

        ctx.beginPath();
        ctx.arc(
            guard.x,
            guard.y - 17,
            10,
            0,
            Math.PI * 2
        );

        ctx.fill();

        ctx.fillStyle = "#35202a";
        ctx.fillRect(
            guard.x - 11,
            guard.y - 25,
            22,
            7
        );

        ctx.fillStyle = "#f5c36b";

        ctx.beginPath();
        ctx.arc(
            guard.x + guard.direction * 4,
            guard.y - 18,
            2,
            0,
            Math.PI * 2
        );

        ctx.fill();

        ctx.fillStyle = "#ff5252";
        ctx.globalAlpha = 0.12;

        ctx.beginPath();
        ctx.moveTo(guard.x, guard.y);

        ctx.lineTo(
            guard.x + guard.direction * 150,
            guard.y - 70
        );

        ctx.lineTo(
            guard.x + guard.direction * 150,
            guard.y + 40
        );

        ctx.closePath();
        ctx.fill();

        ctx.globalAlpha = 1;

        if (guard.investigateTimer > 0) {
            ctx.fillStyle = "#ff4444";
            ctx.font = "bold 27px Trebuchet MS";
            ctx.textAlign = "center";

            ctx.fillText(
                "!",
                guard.x,
                guard.y - 42
            );

            ctx.fillStyle = "#ffb2a8";
            ctx.font = "bold 10px Trebuchet MS";

            ctx.fillText(
                "INVESTIGATING",
                guard.x,
                guard.y - 54
            );

        } else if (guard.suspicion > 10) {
            ctx.fillStyle = "#ffc45c";
            ctx.font = "bold 23px Trebuchet MS";
            ctx.textAlign = "center";

            ctx.fillText(
                "?",
                guard.x,
                guard.y - 42
            );
        }
    });
}

// --------------------------------------------------
// ACOUSTIC DAMPENERS
// --------------------------------------------------

function isDampenerActive(zone) {
    return Math.sin(elapsed * 0.003 + zone.phase) > 0;
}

function drawDampeners() {
    dampeners.forEach(zone => {
        const active = isDampenerActive(zone);

        ctx.fillStyle = active
            ? "#ff5757" : "#238de0";

        ctx.globalAlpha = active ? 0.25 : 0.15;

        ctx.beginPath();
        ctx.arc(
            zone.x,
            zone.y,
            zone.radius,
            0,
            Math.PI * 2
        );

        ctx.fill();
        ctx.globalAlpha = 1;

        ctx.strokeStyle = active
            ? "#ff7777" : "#55baff";

        ctx.lineWidth = 3;

        ctx.beginPath();
        ctx.arc(
            zone.x,
            zone.y,
            zone.radius,
            0,
            Math.PI * 2
        );

        ctx.stroke();

        ctx.fillStyle = active
            ? "#ff9999" : "#91d9ff";

        ctx.font = "bold 11px Trebuchet MS";
        ctx.textAlign = "center";

        ctx.fillText(
            active ? "RED: ACTIVE" : "BLUE: SAFE",
            zone.x,
            zone.y - 57
        );

        ctx.fillStyle = active
            ? "#ffcccc" : "#b7e5ff";

        ctx.font = "10px Trebuchet MS";

        ctx.fillText(
            active ? "AVOID THIS ZONE" : "SAFE TO PASS",
            zone.x,
            zone.y + 65
        );
    });
}

// --------------------------------------------------
// PARTICLES AND WAVES
// --------------------------------------------------

function drawParticles() {
    if (Math.random() < 0.06 && gameState !== "victory") {
        particles.push({
            x: Math.random() * W,
            y: 480 + Math.random() * 100,
            size: Math.random() * 2 + 1,
            alpha: 0.8
        });
    }

    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];

        p.y -= 0.35;
        p.alpha -= 0.006;

        ctx.fillStyle =
            `rgba(255,205,130,${Math.max(0, p.alpha)})`;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();

        if (p.alpha <= 0) {
            particles.splice(i, 1);
        }
    }
}

function drawWaves() {
    for (let i = waves.length - 1; i >= 0; i--) {
        const wave = waves[i];

        wave.radius += 2.5;
        wave.alpha -= 0.018;

        ctx.strokeStyle =
            `rgba(100,235,245,${Math.max(0, wave.alpha)})`;

        ctx.lineWidth = 3;

        ctx.beginPath();
        ctx.arc(
            wave.x,
            wave.y,
            wave.radius,
            0,
            Math.PI * 2
        );

        ctx.stroke();

        if (wave.alpha <= 0) {
            waves.splice(i, 1);
        }
    }
}

// --------------------------------------------------
// RHYTHM
// --------------------------------------------------

function isGoldenBeat() {
    return beatPulse < 240 || beatPulse > 960;
}

function drawBeat() {
    const pulse = beatPulse / 1200;

    ctx.fillStyle = "#eac67e";
    ctx.font = "bold 14px Trebuchet MS";
    ctx.textAlign = "left";

    ctx.fillText("RHYTHM", 25, 35);

    ctx.strokeStyle = "#735a75";
    ctx.lineWidth = 5;

    ctx.beginPath();
    ctx.arc(105, 30, 15, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = isGoldenBeat()
        ? "#ffe27c" : "#a17a54";

    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.arc(
        105,
        30,
        15,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * pulse
    );

    ctx.stroke();

    ctx.fillStyle = isGoldenBeat()
        ? "#ffe27c" : "#fff0c5";

    ctx.font = "bold 12px Trebuchet MS";

    ctx.fillText(
        isGoldenBeat()
            ? "STRIKE NOW!"
            : "WAIT FOR GOLDEN BEAT",
        135,
        35
    );

    ctx.fillStyle = "#d9c9aa";
    ctx.font = "11px Trebuchet MS";

    ctx.fillText(
        `SOUND: ${soundOn ? "ON" : "OFF"} (M)`,
        810,
        35
    );
}

// --------------------------------------------------
// MESSAGES
// --------------------------------------------------

function drawMessage() {
    if (messageTimer > 0) {
        ctx.fillStyle = "#100d20ee";
        ctx.fillRect(170, 65, 660, 42);

        ctx.strokeStyle = "#a47d42";
        ctx.lineWidth = 1;
        ctx.strokeRect(170, 65, 660, 42);

        ctx.fillStyle = "#f5d18b";
        ctx.font = "bold 15px Trebuchet MS";
        ctx.textAlign = "center";

        ctx.fillText(message, 500, 91);
    }
}

// --------------------------------------------------
// DRAW SCENE
// --------------------------------------------------

function drawScene() {
    ctx.clearRect(0, 0, W, H);

    drawBackground();
    drawShafts();
    drawMarimba();

    if (level === 2) {
        drawDampeners();
        drawGuards();
    }

    drawWaves();
    drawParticles();
    drawPlayer();
    drawBeat();
    drawMessage();
}

// --------------------------------------------------
// MEASUREMENT AND SOUND DETECTION
// --------------------------------------------------

function isNearNode(node) {
    return Math.abs(player.x - node.x) < 55 &&
        Math.abs(player.y - node.y) < 100;
}

function alertGuardsFromSound(soundRadius) {
    if (level !== 2) return;

    let heardByGuard = false;

    guards.forEach(guard => {
        const distance = Math.hypot(
            player.x - guard.x,
            player.y - guard.y
        );

        if (distance <= soundRadius) {
            guard.investigateX = player.x;
            guard.investigateTimer = 5500;
            guard.suspicion = Math.max(
                guard.suspicion,
                30
            );

            heardByGuard = true;
        }
    });

    if (heardByGuard) {
        alertLevel = Math.min(100, alertLevel + 12);

        showMessage(
            "SOUND DETECTED! Sentries are investigating your position!"
        );

        playGuardSound();

        updateHUD();
    }
}

// --------------------------------------------------
// MALLET STRIKE
// --------------------------------------------------

function strikeMallet() {
    if (gameState !== "playing" || strikeCooldown > 0) {
        return;
    }

    strikeCooldown = 28;
    strikeAnimation = 12;

    const node = nodes.find(
        n => !n.measured && isNearNode(n)
    );

    waves.push({
        x: player.x,
        y: player.y - 5,
        radius: 8,
        alpha: 0.9
    });

    const accurate = isGoldenBeat();

    let soundRadius = accurate ? 220 : 360;

    if (level === 2) {
        const insideActiveZone = dampeners.some(zone => {
            return isDampenerActive(zone) &&
                Math.hypot(
                    player.x - zone.x,
                    player.y - zone.y
                ) < zone.radius + 15;
        });

        if (insideActiveZone) {
            soundRadius = 420;
        }
    }

    alertGuardsFromSound(soundRadius);

    if (!node) {
        showMessage(
            "No measurement node nearby. Move closer to a glowing shaft!"
        );

        playTone(220, 0.12);

        return;
    }

    if (accurate) {
        node.measured = true;
        measurements++;

        score += 150;

        alertLevel = Math.max(0, alertLevel - 10);

        for (let i = 0; i < 18; i++) {
            particles.push({
                x: node.x,
                y: node.y,
                size: Math.random() * 4 + 2,
                alpha: 1
            });
        }

        showMessage(
            "PERFECT STRIKE! Elevation successfully measured!"
        );

        playSuccessSound();

        updateHUD();

        if (measurements === nodes.length) {
            if (level === 1) {

                // LEVEL 1 BONUS AND COMPLETION CARD
                const bonus = 500;
                score += bonus;

                gameState = "levelComplete";

                ui.levelCompleteTitle.textContent =
                    "LEVEL 1 COMPLETE!";

                ui.levelCompleteMessage.textContent =
                    `Amazing rhythm! Both elevation shafts measured successfully. ` +
                    `Bonus earned: ${bonus} points. Total score: ${score}.`;

                ui.levelCompleteScreen.classList.remove("hidden");

                updateHUD();
                playSuccessSound();

            } else {

                // LEVEL 2 COMPLETION BONUS
                score += 1000;
                updateHUD();

                gameState = "victory";

                showMessage(
                    "FINAL NODE ACTIVATED! ALL FIVE MEASUREMENTS COMPLETE!"
                );

                for (let i = 0; i < 55; i++) {
                    particles.push({
                        x: node.x + (Math.random() - 0.5) * 100,
                        y: node.y + (Math.random() - 0.5) * 90,
                        size: Math.random() * 6 + 3,
                        alpha: 1
                    });
                }

                waves.push({
                    x: node.x,
                    y: node.y,
                    radius: 10,
                    alpha: 1
                });

                playSuccessSound();

                setTimeout(() => {
                    finishGame(true);
                }, 1800);
            }
        }

    } else {
        score = Math.max(0, score - 20);

        alertLevel = Math.min(
            100,
            alertLevel + 15
        );

        showMessage(
            "OFF BEAT! The sound echoed. Wait for the golden rhythm!"
        );

        playWrongSound();

        updateHUD();
    }
}

// --------------------------------------------------
// PLAYER MOVEMENT
// --------------------------------------------------

function updatePlayer(delta) {
    if (gameState !== "playing") return;

    const step = player.speed * delta / 16.67;

    if (keys.ArrowLeft || keys.a) {
        player.x -= step;
        player.direction = -1;
    }

    if (keys.ArrowRight || keys.d) {
        player.x += step;
        player.direction = 1;
    }

    if (keys.ArrowUp || keys.w) {
        player.y -= step;
    }

    if (keys.ArrowDown || keys.s) {
        player.y += step;
    }

    player.x = Math.max(
        25,
        Math.min(W - 25, player.x)
    );

    player.y = Math.max(
        285,
        Math.min(455, player.y)
    );
}

// --------------------------------------------------
// GUARD MOVEMENT - FIXED
// --------------------------------------------------

function updateGuards(delta) {
    if (level !== 2 || gameState !== "playing") {
        return;
    }

    guards.forEach(guard => {
        const movement = guard.speed * delta / 16.67;

        // Reduce the investigation timer only once per update.
        if (guard.investigateTimer > 0) {
            guard.investigateTimer = Math.max(
                0,
                guard.investigateTimer - delta
            );

            if (guard.investigateTimer === 0) {
                guard.investigateX = null;
            }
        }

        // Investigate the sound location while the timer is active.
        if (
            guard.investigateTimer > 0 &&
            guard.investigateX !== null
        ) {
            const targetX = Math.max(
                guard.start,
                Math.min(guard.end, guard.investigateX)
            );

            const difference = targetX - guard.x;

            if (Math.abs(difference) > 8) {
                // Move towards the sound location.
                guard.direction = difference > 0 ? 1 : -1;

                guard.x +=
                    guard.direction * movement * 1.6;

            } else {
                // The guard reached the sound location.
                // Resume normal patrol instead of freezing.
                guard.x += movement * guard.direction;

                if (guard.x >= guard.end) {
                    guard.x = guard.end;
                    guard.direction = -1;
                }

                if (guard.x <= guard.start) {
                    guard.x = guard.start;
                    guard.direction = 1;
                }
            }

        } else {
            // Normal independent guard patrol.
            guard.x += movement * guard.direction;

            if (guard.x >= guard.end) {
                guard.x = guard.end;
                guard.direction = -1;
            }

            if (guard.x <= guard.start) {
                guard.x = guard.start;
                guard.direction = 1;
            }
        }

        // Existing player detection remains unchanged.
        const distance = Math.hypot(
            player.x - guard.x,
            player.y - guard.y
        );

        if (distance < 115) {
            guard.suspicion = Math.min(
                100,
                guard.suspicion + 0.35
            );

            alertLevel = Math.min(
                100,
                alertLevel + 0.22
            );

            if (distance < 85) {
                if (messageTimer < 30) {
                    showMessage(
                        "WARNING! A SENTRY IS VERY CLOSE! ESCAPE!"
                    );

                    playWarningSound();
                }
            }

            if (distance < 38) {
                finishGame(
                    false,
                    "A sentry caught you on the central walkway. Keep your distance and avoid making sounds nearby."
                );
            }

        } else {
            guard.suspicion = Math.max(
                0,
                guard.suspicion - 0.3
            );
        }
    });

    if (alertLevel >= 100 && gameState === "playing") {
        finishGame(
            false,
            "Your alert level reached 100%. The sentries detected your repeated sounds and discovered your position."
        );
    }

    updateHUD();
}

// --------------------------------------------------
// DAMPENER MOVEMENT
// --------------------------------------------------

function updateDampeners(delta) {
    if (level !== 2 || gameState !== "playing") {
        return;
    }

    dampeners.forEach(zone => {
        const active = isDampenerActive(zone);

        const distance = Math.hypot(
            player.x - zone.x,
            player.y - zone.y
        );

        const inside = distance < zone.radius + 15;

        if (active && inside) {
            alertLevel = Math.min(
                100,
                alertLevel + 0.25
            );

            if (!zone.wasInside) {
                showMessage(
                    "DANGER! RED ACOUSTIC DAMPENER ACTIVE! MOVE AWAY!"
                );

                playWarningSound();
            }

        } else if (inside && !active) {
            if (!zone.wasInside) {
                showMessage(
                    "BLUE DAMPENER: SAFE ZONE. You can pass through."
                );

                playTone(650, 0.12);
            }
        }

        zone.wasInside = inside && active;
    });

    if (alertLevel >= 100 && gameState === "playing") {
        finishGame(
            false,
            "You remained inside active acoustic dampener zones for too long. Your alert level reached 100%."
        );
    }

    updateHUD();
}

// --------------------------------------------------
// GAME UPDATE
// --------------------------------------------------

function update(delta) {
    if (gameState !== "playing") return;

    elapsed += delta;

    beatPulse = elapsed % 1200;

    updatePlayer(delta);

    updateGuards(delta);

    if (gameState !== "playing") return;

    updateDampeners(delta);

    if (gameState !== "playing") return;

    if (strikeCooldown > 0) {
        strikeCooldown--;
    }

    if (strikeAnimation > 0) {
        strikeAnimation--;
    }

    if (messageTimer > 0) {
        messageTimer--;
    }
}

// --------------------------------------------------
// GAME RESULT
// --------------------------------------------------

function finishGame(won, reason = "") {
    if (
        gameState === "won" ||
        gameState === "lost"
    ) {
        return;
    }

    gameState = won ? "won" : "lost";

    if (won) {
        ui.endTitle.textContent =
            "VICTORY! ALL FIVE NODES COMPLETE!";

        ui.endMessage.textContent =
            `THE AMPHITHEATER IS RESTORED! Both stages completed successfully. ` +
            `All five elevation measurements are complete. ` +
            `Final score: ${score}. You mastered the ancient rhythm!`;

        playSuccessSound();

    } else {
        ui.endTitle.textContent =
            "MISSION FAILED!";

        ui.endMessage.textContent =
            `${reason} Final score: ${score}. ` +
            `Try again and use the rhythm, dampeners and safe movement to survive.`;

        playGuardSound();
    }

    ui.endScreen.classList.remove("hidden");
}

// --------------------------------------------------
// LEVEL COMPLETION BUTTONS
// --------------------------------------------------

function continueToLevelTwo() {
    ui.levelCompleteScreen.classList.add("hidden");

    createLevel(2);

    gameState = "playing";
}

function restartFromLevelCard() {
    ui.levelCompleteScreen.classList.add("hidden");

    startGame();
}

// --------------------------------------------------
// START AND RESTART
// --------------------------------------------------

function startGame() {
    initializeAudio();

    score = 0;
    elapsed = 0;
    alertLevel = 0;

    gameState = "playing";

    createLevel(1);

    ui.startScreen.classList.add("hidden");
    ui.instructionsScreen.classList.add("hidden");
    ui.endScreen.classList.add("hidden");
    ui.levelCompleteScreen.classList.add("hidden");

    updateHUD();
}

function restartGame() {
    ui.endScreen.classList.add("hidden");

    startGame();
}

function openInstructions() {
    gameState = "instructions";

    ui.startScreen.classList.add("hidden");
    ui.instructionsScreen.classList.remove("hidden");
    ui.endScreen.classList.add("hidden");
}

function backToMenu() {
    gameState = "menu";

    ui.instructionsScreen.classList.add("hidden");
    ui.startScreen.classList.remove("hidden");
    ui.endScreen.classList.add("hidden");
}

// --------------------------------------------------
// GAME LOOP
// --------------------------------------------------

function gameLoop(timestamp) {
    const delta = lastTime
        ? Math.min(timestamp - lastTime, 40)
        : 16.67;

    lastTime = timestamp;

    update(delta);

    drawScene();

    requestAnimationFrame(gameLoop);
}

// --------------------------------------------------
// KEYBOARD CONTROLS
// --------------------------------------------------

document.addEventListener("keydown", event => {
    const key = event.key.toLowerCase();

    keys[key] = true;
    keys[event.key] = true;

    if (event.code === "Space") {
        event.preventDefault();

        if (!event.repeat) {
            strikeMallet();
        }
    }

    if (key === "m" && !event.repeat) {
        toggleSound();
    }
});

document.addEventListener("keyup", event => {
    keys[event.key.toLowerCase()] = false;
    keys[event.key] = false;
});

// --------------------------------------------------
// MOUSE CONTROL
// --------------------------------------------------

canvas.addEventListener("click", () => {
    if (gameState === "playing") {
        strikeMallet();
    }
});

// --------------------------------------------------
// BUTTON EVENTS
// --------------------------------------------------

document.getElementById("startBtn")
    .addEventListener("click", startGame);

document.getElementById("howToPlayBtn")
    .addEventListener("click", openInstructions);

document.getElementById("backToMenuBtn")
    .addEventListener("click", backToMenu);

document.getElementById("restartBtn")
    .addEventListener("click", restartGame);

document.getElementById("continueBtn")
    .addEventListener("click", continueToLevelTwo);

document.getElementById("levelRestartBtn")
    .addEventListener("click", restartFromLevelCard);

// --------------------------------------------------
// INITIALIZE GAME
// --------------------------------------------------

createLevel(1);

gameState = "menu";

requestAnimationFrame(gameLoop);
