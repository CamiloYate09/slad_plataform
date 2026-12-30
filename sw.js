/* ============================================================
 *  CityStream Service Worker
 *  Fase 5 — PWA con cache-first para el shell del mismo origen y
 *  offline fallback. Nada de otros origenes ni de las paginas de
 *  sesion pasa por la cache (ver el handler de fetch).
 *
 *  Versionado: incrementar CACHE_VERSION en cada release. El
 *  evento `activate` limpia caches obsoletas automaticamente.
 * ============================================================ */

const CACHE_VERSION = 'v52'; // v52: "Voy", calendario y registro "muy pronto" (agenda.js, style.css, index.html); v51: parqueaderos y abonos fuera de los eventos (evento.mjs); v50: banda oscura, color de acción, carrusel de eventos y transiciones (style.css, theme.js); v49: etiqueta del bloque final sin monoespaciada (style.css); v48: párrafo y campo del bloque final (style.css); v47: etiquetas centradas, títulos y botón final coherentes, sin marco ni rayas (style.css); v46: hover del nav con contraste en tema claro (style.css); v45: enlace activo del nav con contraste en tema claro (style.css); v44: panel del menú móvil más estrecho, logo completo (style.css); v43: menú móvil con icono X y sin scroll del fondo (main.js, style.css); v42: botón de cerrar del menú móvil pulsable y zonas táctiles más grandes (style.css); v41: portada más compacta y pie de página sin hueco (style.css e index.html); v40: style.min.css con backdrop-filter estándar (header y tarjetas de cristal sin desenfoque); v39: eventos.json primero por red (blog.js dibuja la cuadrícula con él); v38: sección de confianza en index.html y style.css; v37: menú móvil y scroll de anclas en main.js; v36: hero con la palabra que rota
const CACHE_NAME = `citystream-${CACHE_VERSION}`;

// Shell estatico: archivos cacheados en install para offline-first
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/offline.html',
  '/static/css/style.min.css',
  '/static/js/main.js',
  '/static/js/city-map.js',
  '/static/img/logo-citystream.png',
  '/image/favicon-32x32.png',
  '/image/apple-touch-icon.png',
  '/image/android-chrome-192x192.png',
  '/manifest.webmanifest',
  '/privacidad.html',
  '/terminos.html'
];

// Paginas de autenticacion: siempre de la red. Muestran el estado de sesion
// actual y /reset-password/ lleva el token en la URL (no debe guardarse).
const AUTH_PAGES = ['/login', '/registro', '/cuenta', '/olvide-password', '/reset-password'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      // addAll falla atomicamente si cualquier URL falla; usar
      // add individual para tolerar 404s puntuales (ej. AVIF futuro)
      return Promise.all(
        PRECACHE_URLS.map((url) =>
          cache.add(url).catch((err) => {
            console.warn('[sw] precache skip', url, err.message);
          })
        )
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith('citystream-') && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

function isAuthPage(url) {
  // GitHub Pages sirve /login, /login.html, /reset-password/ y /reset-password/index.html
  const path = url.pathname.replace(/(\/index)?\.html$/, '').replace(/\/$/, '');
  return AUTH_PAGES.includes(path);
}

// Guarda una copia de las respuestas buenas del mismo origen y devuelve la original
function cacheCopy(req, response) {
  if (response && response.status === 200 && response.type === 'basic') {
    const clone = response.clone();
    caches.open(CACHE_NAME).then((c) => c.put(req, clone));
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // 1. Otros origenes (api.citystream.tech, Google, analytics) y paginas de
  //    sesion: SIEMPRE red. Las librerias se sirven desde static/vendor, asi que
  //    nada externo necesita cache; cachearlo guardaba respuestas con datos de
  //    usuario, como la de /auth/me.
  if (url.origin !== self.location.origin || isAuthPage(url)) {
    return; // dejar que el navegador maneje
  }

  // 1b. Video: el navegador lo pide por rangos (206); una copia cacheada
  //     completa rompería la reproducción en Safari. Siempre red.
  if (url.pathname.startsWith('/static/media/')) return;

  // 1c. El blog y eventos.json cambian cada 3 h (eventos automáticos): red primero, caché solo sin conexión.
  if (url.pathname === '/eventos.json' || url.pathname.replace(/(\/index)?\.html$/, '').replace(/\/$/, '') === '/blog') {
    event.respondWith(
      fetch(req)
        .then((response) => {
          return cacheCopy(req, response);
        })
        .catch(() => caches.match(req).then((cached) => cached || caches.match('/offline.html')))
    );
    return;
  }

  // 2. Mismo origen: cache-first con network update en background
  event.respondWith(
    caches.match(req).then((cached) => {
      const fetchPromise = fetch(req)
        .then((response) => {
          return cacheCopy(req, response);
        })
        .catch(() => null);
      // fetchPromise siempre es una promesa: sin red resuelve a null. Solo una página (navegación)
      // cae a offline.html; un script, imagen o fetch() recibe un error de red normal, no HTML.
      return cached || fetchPromise
        .then((r) => r || (req.mode === 'navigate' ? caches.match('/offline.html') : null))
        .then((r) => r || Response.error());
    })
  );
});

// Mensaje opcional desde el cliente para forzar actualizacion
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Push notification handler — Fase 5 task 16
self.addEventListener('push', (event) => {
  const data = (() => {
    try { return event.data ? event.data.json() : {}; }
    catch { return {}; }
  })();

  const title = data.title || 'CityStream';
  const options = {
    body: data.body || '¡Tenemos novedades!',
    icon: '/image/android-chrome-192x192.png',
    badge: '/image/favicon-32x32.png',
    tag: data.tag || 'citystream-default',
    data: { url: data.url || '/' }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

// El payload del push decide a donde navegar: solo se aceptan rutas de este
// sitio, para que un push no pueda abrir una pagina ajena con nuestra marca.
function sameOriginUrl(raw) {
  try {
    const u = new URL(raw || '/', self.location.origin);
    if (u.origin === self.location.origin) return u.href;
  } catch {
    // URL invalida: se usa la portada
  }
  return self.location.origin + '/';
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = sameOriginUrl(event.notification.data && event.notification.data.url);
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((wins) => {
      const existing = wins.find((w) => w.url.startsWith(self.location.origin));
      if (existing) { existing.focus(); existing.navigate(url); return; }
      self.clients.openWindow(url);
    })
  );
});
