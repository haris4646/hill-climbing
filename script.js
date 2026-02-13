// ============================================
// CANVAS SETUP
// ============================================

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Set canvas size
canvas.width = 1000;
canvas.height = 500;

// ============================================
// GAME STATE VARIABLES
// ============================================

let gameRunning = true;
let animationId;

// Camera offset (for scrolling effect)
let cameraX = 0;

// ============================================
// CAR OBJECT
// ============================================

const car = {
    // Position and size
    x: 200,
    y: 300,
    width: 60,
    height: 30,
    
    // Physics
    velocityX: 0,
    velocityY: 0,
    rotation: 0, // In radians
    rotationVelocity: 0,
    
    // Car properties
    acceleration: 0.5,
    maxSpeed: 12,
    brake: 0.3,
    gravity: 0.6,
    
    // Fuel system
    fuel: 100,
    maxFuel: 100,
    fuelConsumption: 0.05, // Fuel used per frame when accelerating
    
    // Ground contact
    onGround: false,
    
    // Wheel positions (relative to car center)
    frontWheel: { x: 25, y: 15 },
    rearWheel: { x: -25, y: 15 }
};

// ============================================
// TERRAIN GENERATION
// ============================================

// Array to store terrain points
const terrain = [];
let terrainSegmentWidth = 40; // Width of each terrain segment
let terrainLength = 5000; // Total terrain length

// Generate terrain
function generateTerrain() {
    terrain.length = 0; // Clear existing terrain
    
    let y = 350; // Starting height
    
    for (let x = 0; x < terrainLength; x += terrainSegmentWidth) {
        // Create hills with sine wave and random variation
        const hillHeight = Math.sin(x * 0.01) * 80;
        const randomVariation = (Math.random() - 0.5) * 30;
        
        y = 350 + hillHeight + randomVariation;
        
        // Keep y within reasonable bounds
        y = Math.max(250, Math.min(450, y));
        
        terrain.push({ x: x, y: y });
    }
}

// ============================================
// FUEL PICKUPS
// ============================================

const fuelPickups = [];
const fuelPickupSize = 20;

// Generate fuel pickups
function generateFuelPickups() {
    fuelPickups.length = 0;
    
    // Place fuel pickups every 300-500 units
    for (let x = 400; x < terrainLength; x += Math.random() * 200 + 300) {
        const terrainY = getTerrainYAt(x);
        fuelPickups.push({
            x: x,
            y: terrainY - 50, // Float above terrain
            collected: false
        });
    }
}

// ============================================
// KEYBOARD CONTROLS
// ============================================

const keys = {
    ArrowRight: false,
    ArrowLeft: false
};

document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        keys[e.key] = true;
    }
});

document.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        keys[e.key] = false;
    }
});

// ============================================
// TERRAIN HELPER FUNCTIONS
// ============================================

// Get terrain Y coordinate at a given X position
function getTerrainYAt(x) {
    // Find the two terrain points that surround this x position
    for (let i = 0; i < terrain.length - 1; i++) {
        if (x >= terrain[i].x && x <= terrain[i + 1].x) {
            // Linear interpolation between the two points
            const t = (x - terrain[i].x) / (terrain[i + 1].x - terrain[i].x);
            return terrain[i].y + (terrain[i + 1].y - terrain[i].y) * t;
        }
    }
    return 350; // Default height
}

// Get terrain angle at a given X position
function getTerrainAngleAt(x) {
    for (let i = 0; i < terrain.length - 1; i++) {
        if (x >= terrain[i].x && x <= terrain[i + 1].x) {
            const dx = terrain[i + 1].x - terrain[i].x;
            const dy = terrain[i + 1].y - terrain[i].y;
            return Math.atan2(dy, dx);
        }
    }
    return 0;
}

// ============================================
// CAR PHYSICS UPDATE
// ============================================

function updateCar() {
    // Apply gravity
    car.velocityY += car.gravity;
    
    // Handle acceleration and braking
    if (keys.ArrowRight && car.fuel > 0) {
        car.velocityX += car.acceleration;
        car.fuel -= car.fuelConsumption;
        car.fuel = Math.max(0, car.fuel); // Don't go below 0
    }
    
    if (keys.ArrowLeft) {
        car.velocityX -= car.brake;
    }
    
    // Limit max speed
    car.velocityX = Math.max(0, Math.min(car.maxSpeed, car.velocityX));
    
    // Apply friction when on ground
    if (car.onGround) {
        car.velocityX *= 0.98;
    }
    
    // Update position
    car.x += car.velocityX;
    car.y += car.velocityY;
    
    // Update rotation
    car.rotation += car.rotationVelocity;
    
    // Check ground collision for both wheels
    checkGroundCollision();
    
    // Check if car has flipped over (upside down)
    checkFlip();
    
    // Update camera to follow car
    cameraX = car.x - 300;
}

// ============================================
// GROUND COLLISION DETECTION
// ============================================

function checkGroundCollision() {
    // Calculate world positions of both wheels
    const cos = Math.cos(car.rotation);
    const sin = Math.sin(car.rotation);
    
    // Front wheel world position
    const frontWheelX = car.x + (car.frontWheel.x * cos - car.frontWheel.y * sin);
    const frontWheelY = car.y + (car.frontWheel.x * sin + car.frontWheel.y * cos);
    
    // Rear wheel world position
    const rearWheelX = car.x + (car.rearWheel.x * cos - car.rearWheel.y * sin);
    const rearWheelY = car.y + (car.rearWheel.x * sin + car.rearWheel.y * cos);
    
    // Get terrain heights at wheel positions
    const frontGroundY = getTerrainYAt(frontWheelX);
    const rearGroundY = getTerrainYAt(rearWheelX);
    
    let onGroundCount = 0;
    
    // Check front wheel collision
    if (frontWheelY > frontGroundY) {
        const penetration = frontWheelY - frontGroundY;
        car.y -= penetration * 0.5;
        car.velocityY *= -0.3; // Bounce
        onGroundCount++;
    }
    
    // Check rear wheel collision
    if (rearWheelY > rearGroundY) {
        const penetration = rearWheelY - rearGroundY;
        car.y -= penetration * 0.5;
        car.velocityY *= -0.3; // Bounce
        onGroundCount++;
    }
    
    // Car is on ground if at least one wheel touches
    car.onGround = onGroundCount > 0;
    
    // Adjust car rotation to match terrain when on ground
    if (car.onGround) {
        const terrainAngle = getTerrainAngleAt(car.x);
        const angleDiff = terrainAngle - car.rotation;
        car.rotation += angleDiff * 0.1; // Smooth rotation adjustment
        car.rotationVelocity *= 0.8; // Dampen rotation
    } else {
        // Rotate in air based on velocity
        car.rotationVelocity += car.velocityX * 0.001;
        car.rotationVelocity *= 0.99; // Air resistance
    }
}

// ============================================
// FLIP DETECTION
// ============================================

function checkFlip() {
    // Normalize rotation to -PI to PI range
    let normalizedRotation = car.rotation % (Math.PI * 2);
    if (normalizedRotation > Math.PI) normalizedRotation -= Math.PI * 2;
    if (normalizedRotation < -Math.PI) normalizedRotation += Math.PI * 2;
    
    // If car is rotated more than 90 degrees, it's flipped
    if (Math.abs(normalizedRotation) > Math.PI / 2) {
        gameOver("You flipped over!");
    }
}

// ============================================
// FUEL PICKUP COLLISION
// ============================================

function checkFuelPickups() {
    fuelPickups.forEach(pickup => {
        if (!pickup.collected) {
            const distance = Math.sqrt(
                Math.pow(car.x - pickup.x, 2) + 
                Math.pow(car.y - pickup.y, 2)
            );
            
            if (distance < 40) {
                pickup.collected = true;
                car.fuel = Math.min(car.maxFuel, car.fuel + 30);
            }
        }
    });
}

// ============================================
// DRAWING FUNCTIONS
// ============================================

function draw() {
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Save context state
    ctx.save();
    
    // Apply camera translation
    ctx.translate(-cameraX, 0);
    
    // Draw terrain
    drawTerrain();
    
    // Draw fuel pickups
    drawFuelPickups();
    
    // Draw car
    drawCar();
    
    // Restore context
    ctx.restore();
    
    // Update UI
    updateUI();
}

function drawTerrain() {
    ctx.fillStyle = '#8B4513';
    ctx.strokeStyle = '#654321';
    ctx.lineWidth = 3;
    
    ctx.beginPath();
    ctx.moveTo(terrain[0].x, terrain[0].y);
    
    // Draw terrain curve
    for (let i = 1; i < terrain.length; i++) {
        ctx.lineTo(terrain[i].x, terrain[i].y);
    }
    
    // Complete the shape
    ctx.lineTo(terrain[terrain.length - 1].x, canvas.height);
    ctx.lineTo(terrain[0].x, canvas.height);
    ctx.closePath();
    
    ctx.fill();
    ctx.stroke();
    
    // Draw grass on top
    ctx.fillStyle = '#228B22';
    ctx.beginPath();
    ctx.moveTo(terrain[0].x, terrain[0].y);
    for (let i = 1; i < terrain.length; i++) {
        ctx.lineTo(terrain[i].x, terrain[i].y);
    }
    ctx.lineTo(terrain[terrain.length - 1].x, terrain[terrain.length - 1].y - 10);
    
    for (let i = terrain.length - 1; i >= 0; i--) {
        ctx.lineTo(terrain[i].x, terrain[i].y - 10);
    }
    ctx.closePath();
    ctx.fill();
}

function drawFuelPickups() {
    fuelPickups.forEach(pickup => {
        if (!pickup.collected) {
            // Draw fuel can
            ctx.fillStyle = '#FFD700';
            ctx.strokeStyle = '#FFA500';
            ctx.lineWidth = 2;
            
            ctx.fillRect(pickup.x - fuelPickupSize / 2, pickup.y - fuelPickupSize / 2, 
                         fuelPickupSize, fuelPickupSize);
            ctx.strokeRect(pickup.x - fuelPickupSize / 2, pickup.y - fuelPickupSize / 2, 
                          fuelPickupSize, fuelPickupSize);
            
            // Draw "F" letter
            ctx.fillStyle = '#FF4500';
            ctx.font = 'bold 16px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('F', pickup.x, pickup.y);
        }
    });
}

function drawCar() {
    ctx.save();
    
    // Translate to car position and rotate
    ctx.translate(car.x, car.y);
    ctx.rotate(car.rotation);
    
    // Draw car body
    ctx.fillStyle = '#FF4444';
    ctx.strokeStyle = '#CC0000';
    ctx.lineWidth = 2;
    ctx.fillRect(-car.width / 2, -car.height / 2, car.width, car.height);
    ctx.strokeRect(-car.width / 2, -car.height / 2, car.width, car.height);
    
    // Draw car window
    ctx.fillStyle = '#88CCFF';
    ctx.fillRect(-15, -car.height / 2 + 5, 25, 12);
    
    // Draw wheels
    ctx.fillStyle = '#333';
    ctx.strokeStyle = '#000';
    
    // Front wheel
    ctx.beginPath();
    ctx.arc(car.frontWheel.x, car.frontWheel.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    
    // Rear wheel
    ctx.beginPath();
    ctx.arc(car.rearWheel.x, car.rearWheel.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    
    ctx.restore();
}

// ============================================
// UI UPDATE
// ============================================

function updateUI() {
    // Update distance (based on car's X position)
    const distance = Math.floor(car.x / 10);
    document.getElementById('distance').textContent = distance + 'm';
    
    // Update fuel
    const fuelPercent = Math.floor((car.fuel / car.maxFuel) * 100);
    document.getElementById('fuel').textContent = fuelPercent + '%';
    
    // Change fuel color based on level
    const fuelElement = document.getElementById('fuel');
    if (fuelPercent < 20) {
        fuelElement.style.color = '#e74c3c';
    } else if (fuelPercent < 50) {
        fuelElement.style.color = '#f39c12';
    } else {
        fuelElement.style.color = '#2ecc71';
    }
    
    // Update speed
    const speed = Math.floor(car.velocityX * 10);
    document.getElementById('speed').textContent = speed;
    
    // Check if fuel is empty
    if (car.fuel <= 0 && car.velocityX < 0.5) {
        gameOver("Out of fuel!");
    }
}

// ============================================
// GAME LOOP
// ============================================

function gameLoop() {
    if (!gameRunning) return;
    
    // Update game state
    updateCar();
    checkFuelPickups();
    
    // Draw everything
    draw();
    
    // Continue loop
    animationId = requestAnimationFrame(gameLoop);
}

// ============================================
// GAME OVER
// ============================================

function gameOver(reason) {
    gameRunning = false;
    cancelAnimationFrame(animationId);
    
    // Show game over screen
    const gameOverScreen = document.getElementById('game-over');
    const reasonElement = document.getElementById('game-over-reason');
    const finalDistanceElement = document.getElementById('final-distance');
    
    reasonElement.textContent = reason;
    finalDistanceElement.textContent = Math.floor(car.x / 10);
    
    gameOverScreen.classList.remove('hidden');
}

// ============================================
// RESTART GAME
// ============================================

function restartGame() {
    // Reset car
    car.x = 200;
    car.y = 300;
    car.velocityX = 0;
    car.velocityY = 0;
    car.rotation = 0;
    car.rotationVelocity = 0;
    car.fuel = 100;
    car.onGround = false;
    
    // Reset camera
    cameraX = 0;
    
    // Regenerate terrain and fuel
    generateTerrain();
    generateFuelPickups();
    
    // Reset game state
    gameRunning = true;
    
    // Hide game over screen
    document.getElementById('game-over').classList.add('hidden');
    
    // Restart game loop
    gameLoop();
}

// ============================================
// EVENT LISTENERS
// ============================================

document.getElementById('restart-btn').addEventListener('click', restartGame);

// ============================================
// INITIALIZE GAME
// ============================================

// Generate initial terrain and fuel pickups
generateTerrain();
generateFuelPickups();

// Start the game loop
gameLoop();
