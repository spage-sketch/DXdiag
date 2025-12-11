const CACHE_NAME = 'chaos-analyzer-v1';
const urlsToCache = [
    '/',
    'index.html',
    'style.css',
    'script.js',
    // 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', // Ne cacheajmo CDN, za jednostavnost
    'https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&display=swap'
    // Dodaj i ikone ovdje!
];

// Instalacija: Cacheaj statične assete
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => {
                console.log('Opened cache');
                return cache.addAll(urlsToCache);
            })
    );
});

// Fetch: Prvo pokušaj s mrežom, inače koristi cache
self.addEventListener('fetch', (event) => {
    // Implementiramo Chaos: Ako je MREŽA PUKLA (offline), poslužujemo fake error.
    if (!navigator.onLine) {
        // VRAĆANJE CUSTOM OFFLINE ODGOVORA (Chaos!)
        if (event.request.mode === 'navigate') {
            const chaosHtml = `
                <html>
                <head>
                    <title>ACCESS DENIED</title>
                    <style>
                        body { background: #110000; color: #ff003c; font-family: 'Orbitron', sans-serif; text-align: center; padding-top: 50px; }
                        h1 { font-size: 3rem; text-shadow: 0 0 10px #ff003c; }
                    </style>
                </head>
                <body>
                    <h1>NETWORK FAILURE: UPLINK SEVERED</h1>
                    <p>ACCESS TO CYBERSPACE DENIED. UPGRADE YOUR CONNECTION (OR HARDWARE) TO REGAIN ACCESS.</p>
                </body>
                </html>
            `;
            return event.respondWith(new Response(chaosHtml, {
                headers: { 'Content-Type': 'text/html' }
            }));
        }
    }

    // Standardni Cache-first/Network-fallback
    event.respondWith(
        caches.match(event.request)
            .then((response) => {
                if (response) {
                    return response;
                }
                return fetch(event.request);
            })
    );
});