const CACHE_NAME = "titikdana-shell-v2";
const APP_SHELL = [
    "/",
    "/index.html",
    "/manifest.webmanifest",
    "/Logo-TitikDana.png",
    ];

self.addEventListener("install", (event) => {
    event.waitUntil(
        (async () => {
        const cache = await caches.open(CACHE_NAME);
        await Promise.all(APP_SHELL.map((path) => cache.add(path)));

        const response = await fetch("/index.html");
        const html = await response.text();

        const assets = [
            ...new Set(
            [...html.matchAll(/(?:src|href)=["']([^"']+)["']/g)]
                .map((match) => match[1])
                .filter((path) => path.startsWith("/") && !path.startsWith("/api/"))
            ),
        ];

        await Promise.allSettled(assets.map((path) => cache.add(path)));
        })()
    );

    self.skipWaiting();
});

    self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
        Promise.all(
            keys
            .filter((key) => key.startsWith("titikdana-shell-") && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
        )
    );
    self.clients.claim();
    });

    self.addEventListener("fetch", (event) => {
    const request = event.request;
    const url = new URL(request.url);

    if (
        request.method !== "GET" ||
        url.origin !== self.location.origin ||
        url.pathname === "/api" ||
        url.pathname.startsWith("/api/")
    ) {
        return;
    }

    event.respondWith(
        fetch(request)
        .then(async (response) => {
            if (response.ok && response.type === "basic") {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(request, response.clone());
            }
            return response;
        })
        .catch(async () => {
            const cache = await caches.open(CACHE_NAME);
            return (
            (await cache.match(request)) ||
            (request.mode === "navigate" ? await cache.match("/index.html") : null) ||
            new Response("Offline", {
                status: 503,
                headers: { "Content-Type": "text/plain" },
            })
            );
        })
    );
});