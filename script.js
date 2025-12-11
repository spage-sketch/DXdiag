// --- CONFIG & STATE ---
const state = {
    rotatingSpeed: 0.005,
    chaosMode: false,
    camera: null, // Dodajemo referencu na kameru da je možemo kontrolirati
    core: null    // Dodajemo referencu na Core za rotaciju
};

const BENCHMARK_SCORE = {
    // Arbitrarne ocjene za rangiranje, bazirane na snazi GPU klase
    'RTX 40': 100,
    'RTX 30': 85,
    'RTX 20': 60,
    'GTX 16': 45,
    'Radeon Graphics': 15, 
    'RX 7': 95,
    'RX 6': 75
};

// --- THREE.JS VISUALIZATION ---
const init3D = () => {
    const canvas = document.getElementById('bg-canvas');
    const scene = new THREE.Scene();
    
    // Kamera (Spremljena u state)
    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = 5;
    state.camera = camera; // Spremi referencu

    // Renderer
    const renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);

    // Geometry: Cyberpunk Wireframe Sphere (Spremljena u state)
    const geometry = new THREE.IcosahedronGeometry(2, 1);
    const material = new THREE.MeshBasicMaterial({ 
        color: 0x00f3ff, 
        wireframe: true,
        transparent: true,
        opacity: 0.3
    });
    const core = new THREE.Mesh(geometry, material);
    scene.add(core);
    state.core = core; // Spremi referencu

    // Inner Core (Red if Chaos Mode)
    const innerGeo = new THREE.OctahedronGeometry(1, 0);
    const innerMat = new THREE.MeshBasicMaterial({ color: 0x0f0, wireframe: true });
    const innerCore = new THREE.Mesh(innerGeo, innerMat);
    scene.add(innerCore);

    // --- GRID HELPER (Cyberpunk Floor) ---
    const gridHelper = new THREE.GridHelper(50, 50, 0x00f3ff, 0x222222);
    scene.add(gridHelper);
    
    // Poveži kontrole giroskopa s kamerom (Poziva se odmah)
    setupGyroControls(camera, core); 

    // Animation Loop
    const animate = () => {
        requestAnimationFrame(animate);

        // Standardna rotacija samo ako Gyro mode nije aktivan (ili ako je na desktopu)
        if (!window.gyroActive) {
            core.rotation.x += state.rotatingSpeed;
            core.rotation.y += state.rotatingSpeed;
        }

        innerCore.rotation.x -= state.rotatingSpeed * 2;
        innerCore.rotation.y -= state.rotatingSpeed * 2;

        // Dynamic Color Change based on Chaos
        if (state.chaosMode) {
            innerMat.color.setHex(0xff003c); // Red
            core.rotation.z += 0.02; // Unstable wobble
        } else {
            innerMat.color.setHex(0x00ff00); // Green
        }

        renderer.render(scene, camera);
    };

    animate();

    // Resize Handler
    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });
};

// --- HONOR MAGIC 6 PRO GYROSCOPE CONTROL (FAZA 3) ---
const setupGyroControls = (camera, core) => {
    if (!window.DeviceOrientationEvent) {
        // Skriva Gyro dugme i preskače
        return;
    }

    const grantButton = document.createElement('button');
    grantButton.innerText = "ACTIVATE HONOR GYRO SCAN";
    grantButton.style = "position: fixed; bottom: 10px; right: 10px; z-index: 1000; padding: 10px; background: var(--cyber-blue); color: black; border: none; font-family: 'Orbitron', sans-serif; cursor: pointer;";
    document.body.appendChild(grantButton);


    const handleOrientation = (event) => {
        window.gyroActive = true; // Flag da znamo da je Gyro preuzeo kontrolu rotacije
        
        // Beta (X-axis, naginjanje naprijed-nazad, -180 do 180)
        // Gamma (Y-axis, naginjanje lijevo-desno, -90 do 90)
        
        const tiltX = event.beta; 
        const tiltY = event.gamma; 
        
        // Mapiranje nagiba u kretanje (Pomaže da kretanje ne bude prebrzo)
        const mappedX = THREE.MathUtils.mapLinear(tiltX, -45, 45, -Math.PI / 4, Math.PI / 4);
        const mappedY = THREE.MathUtils.mapLinear(tiltY, -45, 45, -Math.PI / 4, Math.PI / 4);
        
        // Ovdje rotiramo CORE (sferu) umjesto kamere, jer je to "hologram" efekt
        // Ako rotiramo kameru, UI bi se previše micao
        core.rotation.x = mappedX;
        core.rotation.y = mappedY;
    }
    
    // Traženje dozvole
    grantButton.addEventListener('click', () => {
        // Provjera za iOS/novi Android (ako je funkcija dostupna)
        if (typeof DeviceOrientationEvent.requestPermission === 'function') {
            DeviceOrientationEvent.requestPermission()
                .then(response => {
                    if (response === 'granted') {
                        window.addEventListener('deviceorientation', handleOrientation);
                        grantButton.innerText = "GYRO ACTIVE";
                        grantButton.style.background = 'var(--neon-green)';
                    } else {
                        grantButton.innerText = "GYRO PERMISSION DENIED";
                    }
                })
                .catch(error => {
                     console.error("Error requesting permission:", error);
                     grantButton.innerText = "GYRO ERROR";
                });
        } else {
            // Standardni Android approach (Honor)
            window.addEventListener('deviceorientation', handleOrientation);
            grantButton.innerText = "GYRO ACTIVE";
            grantButton.style.background = 'var(--neon-green)';
        }
    });
};

// --- IMPROVED PARSER LOGIC (PATCH v1.1) ---
const parseDxDiag = (text) => {
    const specs = { cpu: "Unknown", ram: "Unknown", gpu: "Unknown" };
    
    const cpuMatch = text.match(/Processor:\s*(.*)/);
    if (cpuMatch) specs.cpu = cpuMatch[1];

    const ramMatch = text.match(/Memory:\s*(.*)/);
    if (ramMatch) specs.ram = ramMatch[1];

    // GPU SMART PARSING (Prioritet dGPU)
    const allGpus = [...text.matchAll(/Card name:\s*(.*)/g)];
    
    if (allGpus.length > 0) {
        specs.gpu = allGpus[0][1].trim();

        allGpus.forEach(match => {
            const gpuName = match[1].trim();
            if (gpuName.includes("NVIDIA") || gpuName.includes("RTX") || gpuName.includes("RX 6") || gpuName.includes("RX 7")) {
                specs.gpu = gpuName; 
            }
        });
    }

    return specs;
};

// --- CHAOS ENGINE & ANALYTICS (FAZA 2) ---
const analyzeSpecs = (specs) => {
    const ui = {
        cpu: document.getElementById('cpu-data'),
        gpu: document.getElementById('gpu-data'),
        ram: document.getElementById('ram-data'),
        chaos: document.getElementById('chaos-message'),
        results: document.getElementById('results'),
        dropzone: document.getElementById('drop-zone')
    };

    ui.results.classList.remove('hidden');
    ui.dropzone.style.display = 'none';
    
    ui.cpu.innerText = specs.cpu;
    ui.gpu.innerText = specs.gpu;
    ui.ram.innerText = specs.ram;


    // === BENCHMARK CALCULATOR ===
    let baseScore = 0;
    let rank = "Novice Unit";
    
    // 1. GPU Scoring
    for (const [key, score] of Object.entries(BENCHMARK_SCORE)) {
        if (specs.gpu.includes(key)) {
            baseScore += score;
            break;
        }
    }

    // 2. RAM Modifikator (2 boda po GB iznad 16GB)
    const ramVal = parseInt(specs.ram) || 0;
    const ramGB = ramVal / 1024;
    
    if (ramGB > 16) {
        baseScore += Math.floor((ramGB - 16) * 2); 
    }

    // 3. Rangiranje i Kaos
    if (baseScore >= 95) {
        rank = "OMEGA PREDATOR (TOP 1%)";
        ui.chaos.style.color = "gold";
        state.rotatingSpeed = 0.005;
        ui.chaos.innerText = `[${rank}] - SYSTEM OPTIMAL. MAXIMUM FPS POTENTIAL.`;

    } else if (baseScore >= 70) {
        rank = "Elite Cyber-Runner (Tier 2)";
        ui.chaos.style.color = "var(--neon-green)";
        ui.chaos.innerText = `[${rank}] - READY FOR CYBERSPACE. BASE SCORE: ${baseScore}`;
        
    } else if (baseScore < 45) {
        // --- KAOS TRIGGER ---
        state.chaosMode = true;
        state.rotatingSpeed = 0.05; 
        rank = "BOTTOM 50% - POTATO CLASS";
        ui.chaos.style.color = "var(--neon-red)";
        ui.chaos.innerText = `⚠️ [${rank}] ALERT: RAM/GPU DEFICIENCY DETECTED. YOUR RIG IS A BOTTLENECK.`;
        
        const utterance = new SpeechSynthesisUtterance(`Warning! Bottom tier rig detected. Initiating mockery protocols. You are slow.`);
        window.speechSynthesis.speak(utterance);
    } else {
        rank = "Mid-Level Operative (Tier 3)";
        ui.chaos.style.color = "var(--cyber-blue)";
        ui.chaos.innerText = `[${rank}] - ACCEPTABLE PERFORMANCE. BASE SCORE: ${baseScore}`;
    }

    // Prikaz Rangiranja (stat-box)
    const rankBox = document.createElement('div');
    rankBox.className = 'stat-box';
    rankBox.style.gridColumn = '1 / -1'; 
    rankBox.innerHTML = `<h3>GLOBAL RANKING</h3><p id="rank-data">${rank} (Score: ${baseScore})</p>`;
    
    const existingRankBox = document.querySelector('#results .stat-box:last-child');
    if (existingRankBox && existingRankBox.querySelector('h3').innerText === 'GLOBAL RANKING') {
        existingRankBox.remove();
    }
    
    ui.results.appendChild(rankBox);

    // NITRO V 15 SPECIFIC CHECK
    if (specs.cpu.includes("Ryzen") && specs.gpu.includes("RTX")) {
         const nitroMsg = document.createElement('p');
         nitroMsg.innerText = "✨ NITRO V 15 HARDWARE RECOGNIZED. DEDICATED FPS TIER UNLOCKED.";
         nitroMsg.style.color = "gold";
         nitroMsg.style.gridColumn = '1 / -1'; 
         ui.results.appendChild(nitroMsg);
    }
};

// --- EVENT LISTENERS ---
const setupEvents = () => {
    const dropZone = document.getElementById('drop-zone');
    const fileInput = document.getElementById('fileInput');

    dropZone.addEventListener('click', () => fileInput.click());

    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.style.background = 'rgba(0, 243, 255, 0.2)';
    });

    dropZone.addEventListener('dragleave', () => {
        dropZone.style.background = 'rgba(0, 0, 0, 0.7)';
    });

    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        const file = e.dataTransfer.files[0];
        handleFile(file);
    });

    fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        handleFile(file);
    });
};

const handleFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    
    reader.onload = (e) => {
        const text = e.target.result;
        const specs = parseDxDiag(text);
        analyzeSpecs(specs);
    };
    reader.readAsText(file, 'UTF-8'); 
};

// --- INIT ---
init3D();
setupEvents();

// --- SERVICE WORKER INIT ---
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js')
            .then(reg => console.log('SW Registered:', reg.scope))
            .catch(err => console.error('SW Registration Failed:', err));
    });
}