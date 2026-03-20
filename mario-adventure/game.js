const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');
const scoreEl = document.getElementById('score');

// Set canvas dimensions
canvas.width = 800;
canvas.height = 600;

// Game State
let gameRunning = false;
let score = 0;
let lives = 3;

// Assets
const playerImg = new Image();
playerImg.src = 'assets/player.png';
const bgImg = new Image();
bgImg.src = 'assets/background.png';
const tileImg = new Image();
tileImg.src = 'assets/tiles.png';

// Configuration
const gravity = 0.8;
const friction = 0.9;
const playerSpeed = 5;
const jumpForce = 15;
const tileSize = 40;

// Input Handling
const keys = {
    w: false, a: false, s: false, d: false,
    ArrowUp: false, ArrowLeft: false, ArrowDown: false, ArrowRight: false,
    ' ': false
};

window.addEventListener('keydown', (e) => keys[e.key] = true);
window.addEventListener('keyup', (e) => keys[e.key] = false);

// Classes
class Player {
    constructor() {
        this.reset();
    }

    reset() {
        this.x = 100;
        this.y = 500;
        this.width = 40;
        this.height = 40;
        this.velX = 0;
        this.velY = 0;
        this.grounded = false;
        this.facingRight = true;
    }

    update(platforms) {
        // Horizontal Movement
        if (keys.d || keys.ArrowRight) {
            this.velX < playerSpeed && (this.velX += 1);
            this.facingRight = true;
        } else if (keys.a || keys.ArrowLeft) {
            this.velX > -playerSpeed && (this.velX -= 1);
            this.facingRight = false;
        } else {
            this.velX *= friction;
            if (Math.abs(this.velX) < 0.1) this.velX = 0;
        }

        // Jump
        if ((keys.w || keys.ArrowUp || keys[' ']) && this.grounded) {
            this.velY = -jumpForce;
            this.grounded = false;
        }

        // Gravity
        this.velY += gravity;

        // Apply Velocity
        this.x += this.velX;
        this.y += this.velY;

        // Platform Collision
        this.grounded = false;
        for (let p of platforms) {
            if (this.x < p.x + p.width &&
                this.x + this.width > p.x &&
                this.y < p.y + p.height &&
                this.y + this.height > p.y) {
                
                // Top Collision
                if (this.velY > 0 && this.y + this.height - this.velY <= p.y) {
                    this.y = p.y - this.height;
                    this.velY = 0;
                    this.grounded = true;
                }
                // Bottom Collision
                else if (this.velY < 0 && this.y - this.velY >= p.y + p.height) {
                    this.y = p.y + p.height;
                    this.velY = 0;
                }
            }
        }

        // Screen Boundary
        if (this.x < 0) this.x = 0;
        if (this.y > canvas.height) this.die();
    }

    draw(cameraX) {
        ctx.save();
        ctx.translate(this.x - cameraX, this.y);
        
        if (!this.facingRight) {
            ctx.scale(-1, 1);
            ctx.translate(-this.width, 0);
        }

        // Use image if loaded, else use red square
        if (playerImg.complete && playerImg.naturalWidth > 0) {
            ctx.drawImage(playerImg, 0, 0, this.width, this.height);
        } else {
            ctx.fillStyle = '#ff3e3e';
            ctx.fillRect(0, 0, this.width, this.height);
        }
        ctx.restore();
    }

    die() {
        this.reset();
        lives--;
        if (lives <= 0) endGame();
    }
}

class Platform {
    constructor(x, y, width, height, type = 'ground') {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.type = type;
    }

    draw(cameraX) {
        if (tileImg.complete && tileImg.naturalWidth > 0) {
            // Simple tiling
            for (let i = 0; i < this.width; i += tileSize) {
                ctx.drawImage(tileImg, this.x + i - cameraX, this.y, tileSize, tileSize);
            }
        } else {
            ctx.fillStyle = this.type === 'ground' ? '#8b4513' : '#ffd800';
            ctx.fillRect(this.x - cameraX, this.y, this.width, this.height);
        }
    }
}

class Enemy {
    constructor(x, y, range = 200) {
        this.startX = x;
        this.x = x;
        this.y = y;
        this.width = 30;
        this.height = 30;
        this.velX = 1.5;
        this.range = range;
        this.dead = false;
    }

    update(player) {
        if (this.dead) return;

        this.x += this.velX;
        if (this.x > this.startX + this.range || this.x < this.startX) {
            this.velX *= -1;
        }

        // Collision with Player
        if (player.x < this.x + this.width &&
            player.x + player.width > this.x &&
            player.y < this.y + this.height &&
            player.y + player.height > this.y) {
            
            // Stomp from top
            if (player.velY > 0 && player.y + player.height - player.velY <= this.y) {
                this.dead = true;
                player.velY = -10; // Bounce
                score += 100;
            } else {
                player.die();
            }
        }
    }

    draw(cameraX) {
        if (this.dead) return;
        ctx.fillStyle = '#ff9900';
        ctx.fillRect(this.x - cameraX, this.y, this.width, this.height);
    }
}

// Game Instances
const player = new Player();
let platforms = [];
let enemies = [];
let cameraX = 0;

function initLevel() {
    platforms = [
        new Platform(0, 560, 2000, 40),      // Floor
        new Platform(300, 450, 200, 40, 'brick'),
        new Platform(600, 350, 150, 40, 'brick'),
        new Platform(900, 450, 300, 40, 'brick'),
        new Platform(1300, 300, 100, 40, 'brick'),
        new Platform(1500, 450, 400, 40, 'brick'),
    ];

    enemies = [
        new Enemy(400, 530),
        new Enemy(700, 530),
        new Enemy(1000, 420),
        new Enemy(1600, 530, 300),
    ];
}

// Main Game Loop
function gameLoop() {
    if (!gameRunning) return;

    // 1. Update
    player.update(platforms);
    for (let e of enemies) e.update(player);

    // Camera follow
    let targetCameraX = player.x - canvas.width / 2 + player.width / 2;
    cameraX += (targetCameraX - cameraX) * 0.1;
    if (cameraX < 0) cameraX = 0;

    // 2. Draw
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Background (Parallax)
    if (bgImg.complete && bgImg.naturalWidth > 0) {
        ctx.drawImage(bgImg, -cameraX * 0.2, 0, canvas.width * 2, canvas.height);
    } else {
        ctx.fillStyle = '#87ceeb';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    // Entities
    for (let p of platforms) p.draw(cameraX);
    for (let e of enemies) e.draw(cameraX);
    player.draw(cameraX);

    // HUD Update
    scoreEl.innerText = score.toString().padStart(6, '0');
    document.getElementById('lives').innerText = `×${lives}`;

    requestAnimationFrame(gameLoop);
}

// Controls
function startGame() {
    startScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    gameRunning = true;
    score = 0;
    lives = 3;
    player.reset();
    initLevel();
    gameLoop();
}

function endGame() {
    gameRunning = false;
    gameOverScreen.classList.remove('hidden');
}

startBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', startGame);

// Initialize
initLevel();
