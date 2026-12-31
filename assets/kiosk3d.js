/* ═══════════════════════════════════════════════════════════════
   LE KIOSQUE - Phase 2 : couche 3D desktop (Three.js)
   © 2026 Club AutoMoto 24/7 | ThomsFR

   L'image du kiosque devient une texture 3D - mode « jeu vidéo » :
   - caméra STATIQUE : l'image ne bouge plus au survol (la
     parallaxe a été supprimée) - seul le ZOOM au clic déplace
     la caméra ;
   - glow « silhouette » par zone (clip-path identique à la 2D) ;
   - clic : la caméra s'enfonce jusqu'à ce que l'objet remplisse
     ~85 % du cadre ;
   - un écran holographique (bordure mauve) affiche les infos DANS
     le cadre - pas de panneau latéral ;
   - « la carte » : une VRAIE carte interactive (Leaflet +
     OpenStreetMap) s'installe sur l'affiche du mur, un marker
     mauve par ville (positions réelles) - clic → puce d'infos ;
     repli sur decouvrir.html si la carte ne charge pas ;
   - fermeture : ✕ de l'écran, Échap ou clic sur l'image → retour caméra.

   Mobile / tablette : le mode écran est ACTIF aussi (même expérience -
   tap = clic, plein cadre, carte interactive). Le survol « silhouette »
   est naturellement desktop : sur tactile, le glow s'illumine brièvement
   pendant le touch puis s'éteint au relâchement. Si Three.js ne charge
   pas (réseau, ancien appareil), le repli 2D de kiosk.js prend le
   relais automatiquement (init().catch, bas de fichier).
   ═══════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  // Actif sur tous les appareils (desktop + mobile) : le repli 2D se
  // déclenche seul si la couche 3D échoue à charger.

  // Zones : mêmes rectangles et mêmes silhouettes (clip-path) qu'en 2D.
  const SPOTS = [
    { action: 'shops',       label: 'Shops - les pros', rect: [13.5, 5.5, 38.5, 13.5],  clip: 'polygon(5% 12%, 97% 4%, 93% 96%, 3% 100%)' },
    { action: 'musees',      label: 'Musées',                         rect: [47, 10, 50, 23],         clip: 'polygon(2% 12%, 98% 2%, 96% 96%, 2% 90%)' },
    { action: 'carte',       label: 'Carte des événements',       rect: [10, 20, 32, 31],         clip: 'polygon(3% 8%, 97% 2%, 95% 96%, 3% 92%)' },
    { action: 'agenda',      label: 'Agenda',                        rect: [13, 51, 42.5, 18.5],     clip: 'polygon(3% 30%, 30% 2%, 97% 22%, 94% 98%, 5% 86%)' },
    { action: 'instagram',   label: 'Instagram @club.automoto.247',  rect: [50, 61.5, 35, 21],       clip: 'polygon(6% 22%, 42% 0, 94% 10%, 100% 48%, 96% 100%, 6% 100%, 0 48%)' },
    { action: 'proposition', label: 'Fait ta proposition',           rect: [23, 78, 37, 14.5],       clip: 'polygon(6% 12%, 94% 0, 90% 94%, 2% 100%)' },
    { action: 'loisirs',     label: 'Loisirs',           rect: [58, 80, 36, 14.5],       clip: 'polygon(8% 0, 98% 14%, 86% 98%, 2% 84%)' },
  ];

  // Actions sans écran (pas de zoom caméra) : les autres zones passent
  // par openScreen() / openMap() - le panneau latéral 2D n'est pas utilisé
  // en 3D, son contenu est rendu DANS le cadre via renderPanel().
  const ACTIONS = {
    instagram: () => window.open(INSTA_URL, '_blank', 'noopener'),
  };

  const EASE = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function tween(dur, fn, done) {
    const t0 = performance.now();
    (function step(now) {
      const k = Math.min((now - t0) / dur, 1);
      fn(EASE(k));
      if (k < 1) requestAnimationFrame(step);
      else if (done) done();
    })(t0);
  }

  async function init() {
    const frame = document.getElementById('kiosk-frame');
    const img   = frame.querySelector('img');
    if (!frame || !img) return;

    // Three.js via CDN (deux sources de secours).
    let THREE;
    try { THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js'); }
    catch { THREE = await import('https://unpkg.com/three@0.160.0/build/three.module.js'); }

    // Conteneur du canvas : même cadre que l'image 2D.
    const box = document.createElement('div');
    box.className = 'k3d';
    box.setAttribute('aria-hidden', 'true');
    frame.insertBefore(box, img.nextSibling);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const canvas = renderer.domElement;
    box.appendChild(canvas);

    const scene  = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, .1, 100);

    const AR = 1084 / 1451;                                  // largeur / hauteur
    const H  = 2 / AR;                                       // hauteur de l'image (largeur = 2)
    const fov  = camera.fov * Math.PI / 180;
    const tanF = Math.tan(fov / 2);

    // Plan = l'image elle-même, sans marge : le zoom est BORNÉ à l'intérieur
    // du plan (voir zoomTo) - la caméra ne sort jamais de la photo, donc
    // plus de halo flouté aux bords du zoom : les bords restent nets.
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(2, H),
      new THREE.MeshBasicMaterial());
    plane.visible = false;                                   // pas de flash blanc pendant le chargement
    const group = new THREE.Group();
    group.add(plane);
    scene.add(group);

    // Texture de l'image : dès qu'elle est chargée, le plan la prend en
    // charge et l'image d'origine est masquée (pas de double image).
    new THREE.TextureLoader().load(img.getAttribute('src'), (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      plane.material.map = t;
      plane.material.needsUpdate = true;
      plane.visible = true;
      img.style.display = 'none';
    });

    // Distance caméra : l'image (le plan entier) remplit exactement le cadre.
    const dist = H / (2 * tanF);
    const BASE = { x: 0, y: 0, z: dist };
    camera.position.set(BASE.x, BASE.y, BASE.z);

    // Zones invisibles pour le raycasting (mêmes rectangles qu'en 2D).
    const meshes = [];
    SPOTS.forEach(s => {
      const w = 2 * s.rect[2] / 100, h = H * s.rect[3] / 100;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
      m.position.set(-1 + (s.rect[0] + s.rect[2] / 2) / 100 * 2,
                      H / 2 - (s.rect[1] + s.rect[3] / 2) / 100 * H, .001);
      m.userData = s;
      meshes.push(m);
      group.add(m);
    });

    // Glow « silhouette » + labels : divs DOM qui suivent la projection 3D.
    const glows = {}, labels = {};
    SPOTS.forEach(s => {
      const g = document.createElement('div');
      g.className = 'k3d-glow';
      g.style.clipPath = s.clip;
      box.appendChild(g);
      glows[s.action] = g;
      const l = document.createElement('div');
      l.className = 'k3d-label';
      l.textContent = s.label;
      box.appendChild(l);
      labels[s.action] = l;
    });

    // ── état ──────────────────────────────────────────────────────
    let hovered = null, lit = null, zooming = false;
    let screenOpen = false, zoomId = 0;
    const look = new THREE.Vector3();           // cible du regard caméra
    const tmp  = new THREE.Vector3();
    const meshOf = a => meshes.find(m => m.userData.action === a);

    // Projette un point 3D en pixels écran (relatifs au cadre).
    const pv = new THREE.Vector3();
    function project(v3) {
      const r = frame.getBoundingClientRect();
      pv.copy(v3).project(camera);
      return { x: (pv.x * .5 + .5) * r.width, y: (-pv.y * .5 + .5) * r.height };
    }

    // Glow « silhouette » + label suivent l'objet projeté à l'écran.
    function syncOverlays() {
      const r = frame.getBoundingClientRect();
      for (const m of meshes) {
        const s = m.userData;
        m.getWorldPosition(tmp); tmp.project(camera);
        const px = (tmp.x * .5 + .5) * r.width, py = (-tmp.y * .5 + .5) * r.height;
        const w = s.rect[2] / 100 * r.width, h = s.rect[3] / 100 * r.height;
        const g = glows[s.action], l = labels[s.action];
        g.style.left = (px - w / 2) + 'px'; g.style.top = (py - h / 2) + 'px';
        g.style.width = w + 'px'; g.style.height = h + 'px';
        l.style.left = px + 'px'; l.style.top = py + 'px';
      }
    }

    // Voile spotlight : le trou découpé suit l'objet éclairé, projeté.
    function spotlight(s) {
      const dim = document.getElementById('kiosk-dim');
      const m   = meshOf(s.action);
      const w   = 2 * s.rect[2] / 100, h = H * s.rect[3] / 100;
      let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
      const c = new THREE.Vector3();
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        c.set(m.position.x + sx * w / 2, m.position.y + sy * h / 2, m.position.z);
        group.localToWorld(c);
        const p = project(c);
        minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
      }
      const cx = Math.round((minX + maxX) / 2), cy = Math.round((minY + maxY) / 2);
      const rad = Math.round(Math.max(maxX - minX, maxY - minY) * .8);
      const g = `radial-gradient(circle ${rad}px at ${cx}px ${cy}px, transparent 0, transparent 55%, #000 100%)`;
      dim.style.webkitMaskImage = g;
      dim.style.maskImage = g;
      lit = s;
      dim.classList.add('on');
    }
    function spotlightOff3D() {
      document.getElementById('kiosk-dim').classList.remove('on');
      lit = null;
    }

    // ── ZOOM « jeu vidéo » : l'objet cliqué remplit ~85 % du cadre ──
    // zoomId permet d'annuler un zoom en cours (fermeture pendant le trajet).
    function zoomDist(s) {
      const w = s.rect[2] / 100 * 2, h = s.rect[3] / 100 * H;   // tailles monde
      const tan = Math.tan(fov / 2);
      const dH = h / (.85 * 2 * tan);                            // contrainte hauteur
      const dW = w / (.85 * 2 * tan * camera.aspect);            // contrainte largeur
      return Math.max(dH, dW, .3);
    }
    function zoomTo(s, done, instant) {
      const id = ++zoomId;
      const m = meshOf(s.action);
      const d  = zoomDist(s);
      // Bornes : le champ visible (2·hh × 2·hw) doit rester À L'INTÉRIEUR
      // du plan (2 × H). Le centre du champ est donc borné aux bords de la
      // photo - les zones près des bords (coffre, musées, loisirs) zooment
      // avec la photo nette, jamais le vide ou un flou étiré.
      const hh = d * tanF, hw = hh * camera.aspect;
      const t  = new THREE.Vector3(); group.localToWorld(t.copy(m.position));
      const cx = 2 * hw >= 2 ? 0 : Math.min(Math.max(t.x, -1 + hw), 1 - hw);
      const cy = 2 * hh >= H ? 0 : Math.min(Math.max(t.y, -H / 2 + hh), H / 2 - hh);
      const p1 = new THREE.Vector3(cx, cy, d);                   // position caméra
      const lt = new THREE.Vector3(cx, cy, .001);                // cible du regard
      if (instant) {
        // Retour depuis la fiche complète : aucune animation caméra,
        // la position est appliquée directement (retour net et immédiat).
        camera.position.copy(p1);
        look.copy(lt);
        camera.lookAt(look);
        zooming = false;
        if (done) done();
        return;
      }
      const p0 = camera.position.clone(), l0 = look.clone();
      zooming = true;
      tween(720, k => {
        if (id !== zoomId) return;                               // zoom annulé
        camera.position.lerpVectors(p0, p1, k);
        look.lerpVectors(l0, lt, k);
        camera.lookAt(look);
      }, () => { if (id !== zoomId) return; zooming = false; if (done) done(); });
    }
    function zoomBack() {
      const id = ++zoomId;
      const p0 = camera.position.clone(), l0 = look.clone();
      const home = new THREE.Vector3(BASE.x, BASE.y, BASE.z), origin = new THREE.Vector3();
      zooming = true;
      tween(620, k => {
        if (id !== zoomId) return;
        camera.position.lerpVectors(p0, home, k);
        look.lerpVectors(l0, origin, k);
        camera.lookAt(look);
      }, () => { if (id !== zoomId) return; zooming = false; });
    }

    // ── ÉCRAN HOLOGRAPHIQUE : les infos DANS le cadre ─────────────
    // (réutilise renderPanel() de kiosk.js - mêmes lignes, mêmes badges)
    const screen = document.createElement('div');
    screen.className = 'k3d-screen';
    frame.appendChild(screen);                                   // dans le cadre, au-dessus du canvas
    const PANEL_OF = { agenda: 'agenda',
                       musees: 'musees', loisirs: 'loisirs', shops: 'shops',
                       proposition: 'proposition' };
    function openScreen(s) {
      screen.innerHTML = renderPanel(PANEL_OF[s.action]);
      screen.classList.add('on');
      box.classList.add('k3d-focus');                            // masque glow/labels pendant l'écran
    }

    // ── CARTE INTERACTIVE : une VRAIE carte sur l'affiche du mur ──
    // Leaflet + tuiles OpenStreetMap s'installent sur la zone « carte »
    // projetée à l'écran ; un marker mauve par ville du site. Si le
    // chargement échoue → repli sur decouvrir.html (comme la version 2D).
    const chip = document.createElement('div');
    chip.className = 'k3d-chip';
    frame.appendChild(chip);
    let chipCity = null, chipType = null, chipMarker = null;
    let mapWrap = null, leafletMap = null, markersByCityType = {}, markersByKey = {}, markerBase = {}, markerSlot = {};
    let lastW = 0, lastH = 0, tileIdx = 0;

    // Positions des villes du site (approximatives - suffisent pour un
    // zoom régional). Les clés sont en minuscules SANS accents : la ville
    // des données est normalisée par stripAccents() avant comparaison,
    // ce qui regroupe les variantes « Sélestat » / « Selestat » du JSON.
    const CITY_COORDS = {
      'issenheim':          [47.938, 7.287],
      'mulhouse':           [47.750, 7.335],
      'soultz-sous-forets': [48.870, 7.955],
      'selestat':           [48.194, 7.160],
      'cernay':             [47.807, 7.163],
      'rosheim':            [48.552, 7.468],
      'brumath':            [48.733, 7.729],
      'colmar':             [48.079, 7.356],
      'dorlisheim':         [48.551, 7.651],
      'altkirch':           [47.598, 7.202],
      'molsheim':           [48.538, 7.446],
      'petit-landau':       [47.963, 7.373],
      'haguenau':           [48.818, 7.788],
      'wissembourg':        [49.033, 7.942],
      'betschdorf':         [48.928, 7.749],
      'horbourg-wihr':      [48.100, 7.420],
      'lutterbach':         [47.828, 7.222],
      'guebwiller':         [47.909, 7.311],
      'strasbourg':         [48.573, 7.745],
      'sausheim':           [47.802, 7.302],
      'bernolsheim':        [48.520, 7.710],
      'geispolsheim':       [48.473, 7.680],
      'tieffenbach':        [48.972, 7.473],
      'belfort':            [47.626, 6.847],
      'reguisheim':         [48.120, 7.335],
    };
    // Normalisation : minuscules + accents retirés (Sélestat → selestat)
    // pour que les variantes du JSON retombent sur la bonne coordonnée.
    const stripAccents = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const normCity = s => stripAccents(String(s).trim().toLowerCase());
    const coordOf = c => CITY_COORDS[normCity(c)];

    // Types d'activités du site : chaque type a sa couleur de marker et
    // son bouton de filtre sur la carte (lisibilité = couleur + filtre).
    // Couleurs choisies pour le fond sombre de la carte (CartoDB dark) :
    // mauve, doré, vert - et argent pour les pros (palette du site).
    const TYPE_META = {
      rassemblement: { label: 'Rassemblements', emoji: '🚗', dot: '',           empty: 'Aucun rassemblement à venir' },
      musee:         { label: 'Musées',         emoji: '🏛️', dot: 'dot-musee',  empty: 'Aucun musée répertorié' },
      loisir:        { label: 'Loisirs',        emoji: '🎯', dot: 'dot-loisir',  empty: 'Aucune activité répertoriée' },
      pro:           { label: 'Pros',           emoji: '🔧', dot: 'dot-pro',     empty: 'Aucun professionnel répertorié' },
    };
    const TYPE_ON = { rassemblement: true, musee: true, loisir: true, pro: true }; // état des filtres
    // Décalage entre plusieurs markers d'une MÊME ville, en pixels écran
    // (indépendant du zoom - cf. repositionCityMarkers).
    const PIX_OFFS = [[0, 0], [-26, -16], [26, -16], [26, 16]];

    // Index par ville : rassemblements à venir (expandEvents), musées,
    // loisirs et pros. Reconstruit à CHAQUE ouverture de la carte :
    // allEvents est chargé asynchronement par kiosk.js et est vide au
    // moment où ce script s'initialise.
    let rdvByCity = {}, museesByCity = {}, loisirsByCity = {}, prosByCity = {};
    let cityLabels = {};   // ville normalisée → graphie d'origine (affichage puce)
    function buildIndex() {
      rdvByCity = {}; museesByCity = {}; loisirsByCity = {}; prosByCity = {};
      cityLabels = {};
      expandEvents(allEvents).forEach(e => {
        if (e.ville && coordOf(e.ville)) {
          const c = normCity(e.ville);
          cityLabels[c] = cityLabels[c] || e.ville.trim();   // première graphie lisible
          if (!rdvByCity[c]) rdvByCity[c] = [];
          rdvByCity[c].push(e);
        }
      });
      allEvents.forEach(e => {
        if (e.publie === false || !e.ville || !coordOf(e.ville)) return;
        const c = normCity(e.ville);
        cityLabels[c] = cityLabels[c] || e.ville.trim();   // première graphie lisible
        if (e.type === 'musee')  { if (!museesByCity[c])  museesByCity[c]  = []; museesByCity[c].push(e); }
        if (e.type === 'loisir') { if (!loisirsByCity[c]) loisirsByCity[c] = []; loisirsByCity[c].push(e); }
        // « Pro » : les données shops n'existent pas encore dans events.json,
        // mais le code est prêt - dès qu'un type pro/shop arrive, le marker
        // argent et le filtre « Pros » s'activent automatiquement.
        if (e.type === 'pro' || e.type === 'shop') { if (!prosByCity[c]) prosByCity[c] = []; prosByCity[c].push(e); }
      });
    }

    // Leaflet 1.9.4 (même version que decouvrir.html) : cdnjs puis jsdelivr.
    let leafletPromise = null;
    function loadLeaflet() {
      if (leafletPromise) return leafletPromise;
      const load = src => new Promise(res => {
        const s = document.createElement('script');
        s.src = src;
        s.onload  = () => res(!!window.L);
        s.onerror = () => res(false);
        document.head.appendChild(s);
      });
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css';
      document.head.appendChild(css);
      leafletPromise = load('https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js')
        .then(ok => ok || load('https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js'));
      return leafletPromise;
    }

    // Construit la carte dans le cadre : fond sombre (tuiles CartoDB dark,
    // repli OSM) pour la lisibilité dans le cadre holographique + un marker
    // coloré par (ville, type d'activité) - mauve rassemblements, doré musées,
    // vert loisirs, argent pros - avec une barre de filtres pour masquer/
    // afficher chaque type. Positions réelles des villes du site.
    function buildMap() {
      hideChip();
      buildIndex();                                                  // données fraîches de kiosk.js
      Object.keys(TYPE_ON).forEach(k => { TYPE_ON[k] = true; });   // filtres réinitialisés
      markersByCityType = { rassemblement: [], musee: [], loisir: [], pro: [] };
      markersByKey = {}; markerBase = {}; markerSlot = {};
      mapWrap = document.createElement('div');
      mapWrap.className = 'k3d-map';
      // Boutons de filtre (un par type) :
      const filters = Object.keys(TYPE_META).map(t => {
        const m = TYPE_META[t];
        return `<button class="k3d-filter" type="button" data-type="${t}" `
          + `title="Afficher/masquer les ${m.label.toLowerCase()}">${m.emoji} ${m.label}</button>`;
      }).join('');
      // Thème de carte sobre : sombre par défaut, clair au choix ; le choix
      // est mémorisé en localStorage et appliqué via la classe .map-light.
      // L'icône indique le mode VERS lequel on clique : en sombre on voit
      // le soleil ☼ (→ « cliquer pour passer en clair »), en clair la lune ☾.
      const savedTheme = localStorage.getItem('k3dMapTheme') || 'dark';
      const themeBtn = `<button class="k3d-theme" type="button" onclick="k3dToggleMapTheme()" `
        + `title="Passer en mode ${savedTheme === 'light' ? 'sombre' : 'clair'}" `
        + `aria-label="Changer le thème de la carte">${savedTheme === 'light' ? '☾' : '☼'}</button>`;
      mapWrap.innerHTML =
        '<div class="k3d-map-head"><span>Carte des événements</span>'
        + themeBtn
        + '<button class="kp-close" type="button" onclick="k3dCloseMap()" aria-label="Fermer la carte">✕</button></div>'
        + `<div class="k3d-map-filters">${filters}</div>`
        + '<div class="k3d-map-body"></div>';
      if (savedTheme === 'light') mapWrap.classList.add('map-light');
      frame.appendChild(mapWrap);
      // Clic sur un marker OU un filtre : délégation sur le conteneur de
      // la carte (un listener par-element est fragile avec les divIcons).
      mapWrap.addEventListener('click', e => {
        const dot = e.target.closest('.k3d-city-dot');
        if (dot) { e.stopPropagation(); toggleChip(dot.dataset.city, dot.dataset.type); return; }
        const fbtn = e.target.closest('.k3d-filter');
        if (fbtn) { e.stopPropagation(); toggleFilter(fbtn.dataset.type, fbtn); }
      });

      const cities = [...new Set([
        ...Object.keys(rdvByCity), ...Object.keys(museesByCity), ...Object.keys(loisirsByCity), ...Object.keys(prosByCity),
      ])].filter(c => coordOf(c));

      leafletMap = window.L.map(mapWrap.querySelector('.k3d-map-body'),
        { zoomControl: true, scrollWheelZoom: false, zoomSnap: .5 });
      // La carte est dimensionnée sur la zone projetée AVANT fitBounds :
      // sinon le zoom est calculé sur un conteneur encore vide.
      syncMap();
      // Fond de carte sobre dans le cadre holographique : tuiles OSM (standard,
      // puis repli OSM France hot si bloquées), grisées/fondues en thème sombre
      // ou légèrement désaturées en thème clair - deux filtres CSS dans
      // kiosk.css, bascuables via le bouton ☾/☼ de l'en-tête. CartoDB dark a
      // été retiré : il exige désormais une clé API (tuiles « API KEY REQUIRED »).
      const CHAINS = [
        { url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
          opts: { maxZoom: 18, attribution: '&copy; OpenStreetMap' } },
        { url: 'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
          opts: { maxZoom: 18, subdomains: 'abc', attribution: '&copy; OpenStreetMap France' } },
      ];
      let activeTiles = null;
      function addTiles() {
        activeTiles = window.L.tileLayer(CHAINS[tileIdx].url, CHAINS[tileIdx].opts).addTo(leafletMap);
        activeTiles.on('tileerror', () => {
          if (tileIdx >= CHAINS.length - 1) return;   // dernier repli : on garde ce fond
          activeTiles.remove();
          tileIdx++;
          addTiles();
        });
      }
      addTiles();

      // Un marker par type présent dans la ville. Les décalages entre markers
      // d'une même ville sont en PIXELS écran (et non en degrés) : au zoom
      // régional (z7-8), un décalage de 0.02° retombait sous 5 px et les
      // anneaux de 30 px se superposaient en un blob illisible.
      cities.forEach(city => {
        const [lat0, lng0] = coordOf(city);
        const types = [];
        if (rdvByCity[city])     types.push('rassemblement');
        if (museesByCity[city])  types.push('musee');
        if (loisirsByCity[city]) types.push('loisir');
        if (prosByCity[city])    types.push('pro');
        types.forEach((t, i) => {
          const key = city + '|' + t;
          const m = TYPE_META[t];
          const icon = window.L.divIcon({
            className: 'k3d-city-icon',
            html: `<button class="k3d-city-dot ${m.dot}" type="button" `
              + `data-city="${escapeAttrUrl(city)}" data-type="${t}" title="${escapeAttrUrl(city + ' · ' + m.label)}" `
              + `aria-label="${escapeAttrUrl(m.label + ' à ' + city)}"></button>`,
            iconSize: [18, 18],
            iconAnchor: [9, 9],
          });
          const mk = window.L.marker([lat0, lng0], { icon });
          markerBase[key] = [lat0, lng0];   // position sans décalage (reprojection au zoom)
          markerSlot[key] = i;
          if (TYPE_ON[t]) mk.addTo(leafletMap);
          markersByCityType[t].push(mk);
          markersByKey[key] = mk;
        });
      });

      // Vue par défaut : le cadrage large de la référence « Taille carte.png »
      // - la Sarre et Sarrebruck au nord, Neuchâtel/Lucerne au sud, Besançon
      // à l'ouest, Karlsruhe/Zurich à l'est. Bounds FIXES : le cadrage ne
      // dépend plus ni de la taille du cadre ni des données du JSON, la carte
      // s'ouvre toujours sur la même zone.
      // (L'ancien « zoom plancher » RING_GAP recalculait le zoom sur la
      // distance entre les villes du JSON et recentrait sur leur centre :
      // avec plusieurs types dans une même ville la distance minimale
      // tombait à 0 px et la carte s'ouvrait zoomée à fond sur un blob,
      // markers hors écran - d'où le cadrage stable ci-dessous.)
      const REF_VIEW = [[46.90, 5.85], [49.55, 8.85]];
      leafletMap.fitBounds(REF_VIEW, { padding: [14, 14], animate: false });
      // Décalages en pixels écran : à appliquer maintenant (zoom connu),
      // puis à recalculer à chaque zoom utilisateur.
      repositionCityMarkers();
      leafletMap.on('zoomend', repositionCityMarkers);
      syncMap();
      leafletMap.invalidateSize(false);
      requestAnimationFrame(() => mapWrap.classList.add('on'));   // apparition « pop »
    }

    // Applique les décalages en pixels écran aux markers d'une même ville :
    // la projection courante de la carte convertit les décalages fixes en
    // coordonnées géographiques - les anneaux restent espacés à tout zoom.
    function repositionCityMarkers() {
      if (!leafletMap) return;
      Object.keys(markerBase).forEach(key => {
        const mk = markersByKey[key];
        if (!mk) return;
        const [dx, dy] = PIX_OFFS[markerSlot[key] % PIX_OFFS.length];
        const p = leafletMap.project(markerBase[key]);
        mk.setLatLng(leafletMap.unproject({ x: p.x + dx, y: p.y + dy }));
      });
    }

    // Bascule d'un filtre : masque/affiche les markers du type concerné
    // (et ferme la puce si son type vient d'être masqué).
    function toggleFilter(type, btn) {
      TYPE_ON[type] = !TYPE_ON[type];
      btn.classList.toggle('off', !TYPE_ON[type]);
      (markersByCityType[type] || []).forEach(mk => {
        if (TYPE_ON[type]) mk.addTo(leafletMap); else mk.remove();
      });
      if (chipType === type && !TYPE_ON[type]) hideChip();
    }

    // La carte occupe TOUT le cadre, comme les écrans catégorie
    // (.k3d-screen en inset:0) : même fond holographique, même
    // emplacement pour la croix ✕. Plus de colle sur la zone 3D du
    // kiosque - sinon le panneau flotte en petit rectangle au milieu
    // de la photo (différence de mise en page constatée).
    function syncMap() {
      if (!mapWrap || !leafletMap) return;
      const r = frame.getBoundingClientRect();
      const W = Math.round(r.width), Ht = Math.round(r.height);
      mapWrap.style.left = '0px'; mapWrap.style.top = '0px';
      mapWrap.style.width = W + 'px'; mapWrap.style.height = Ht + 'px';
      if (Math.abs(W - lastW) > 2 || Math.abs(Ht - lastH) > 2) {
        lastW = W; lastH = Ht;
        leafletMap.invalidateSize(false);
      }
    }

    function hideMap() {
      hideChip();
      if (leafletMap) { leafletMap.remove(); leafletMap = null; }
      if (mapWrap) { mapWrap.remove(); mapWrap = null; }
      markersByCityType = {}; markersByKey = {}; markerBase = {}; markerSlot = {};
      Object.keys(TYPE_ON).forEach(k => { TYPE_ON[k] = true; });
      lastW = 0; lastH = 0;
      tileIdx = 0;
    }
    window.k3dCloseMap = close3D;

    // Bascule sobre du thème de carte (sombre par défaut / clair au choix),
    // mémorisée en localStorage pour la prochaine ouverture.
    // L'icône suit la règle « le mode vers lequel on clique » : après le
    // passage en clair on affiche la lune ☾ (→ retour au sombre), et en
    // sombre le soleil ☼ (→ passage en clair).
    window.k3dToggleMapTheme = () => {
      const wrap = document.querySelector('.k3d-map');
      if (!wrap) return;
      const light = wrap.classList.toggle('map-light');
      const btn = wrap.querySelector('.k3d-theme');
      if (btn) {
        btn.textContent = light ? '☾' : '☼';
        btn.title = `Passer en mode ${light ? 'sombre' : 'clair'}`;
      }
      try { localStorage.setItem('k3dMapTheme', light ? 'light' : 'dark'); } catch (_) {}
    };

    // Puce d'infos : clic sur un marker → les événements de cette ville
    // POUR LE TYPE du marker (rassemblements à venir, musées ou loisirs).
    function toggleChip(city, type) {
      if (chipCity === city && chipType === type && chip.classList.contains('on')) { hideChip(); return; }
      const m = TYPE_META[type] || TYPE_META.rassemblement;
      let rows = '', total = 0, word = 'rassemblement';
      if (type === 'musee') {
        const ms = museesByCity[city] || [];
        total = ms.length; word = 'musée';
        rows = ms.map(x => `<div class="kp-row">
          <div class="kp-info"><h4>${esc(x.titre)}</h4><span>🏛️ 📍 ${esc(x.ville)} · ${esc(x.departement)}</span></div>
        </div>`).join('');
      } else if (type === 'loisir') {
        const ls = loisirsByCity[city] || [];
        total = ls.length; word = 'activité';
        rows = ls.map(x => `<div class="kp-row">
          <div class="kp-info"><h4>${esc(x.titre)}</h4><span>🎯 ${esc(x.type_loisir) || 'Loisir'} · 📍 ${esc(x.ville)}</span></div>
        </div>`).join('');
      } else if (type === 'pro') {
        const ps = prosByCity[city] || [];
        total = ps.length; word = 'professionnel';
        rows = ps.map(x => `<div class="kp-row">
          <div class="kp-info"><h4>${esc(x.titre)}</h4><span>🔧 📍 ${esc(x.ville)}${x.departement ? ' · ' + esc(x.departement) : ''}</span></div>
        </div>`).join('');
      } else {
        const rdv = rdvByCity[city] || [];
        total = rdv.length;
        rows = total ? eventRows(rdv.slice(0, 6)) : '';
      }
      const label = esc(cityLabels[city] || city);
      chip.innerHTML = `<div class="k3d-chip-head">`
        + `<span class="k3d-chip-dot ${m.dot}"></span>`
        + `<span class="k3d-chip-city">📍 ${label}</span>`
        + `<em>${frCount(total, word, word + 's')}</em>`
        + `<button class="kp-close" onclick="event.stopPropagation();k3dCloseChip()" aria-label="Fermer">✕</button></div>`
        + `<div class="kp-list">${rows || `<div class="kp-empty">${m.empty} à ${label}.</div>`}</div>`;
      chipCity = city;
      chipType = type;
      chipMarker = markersByKey[city + '|' + type] || null;
      chip.classList.add('on');
      syncChip();
    }
    function hideChip() { chip.classList.remove('on'); chipCity = null; chipType = null; chipMarker = null; chip.innerHTML = ''; }
    // La puce s'ancre sur son marker : position écran calculée via la carte.
    function syncChip() {
      if (!chipMarker || !leafletMap) return;
      const r = frame.getBoundingClientRect();
      const p = leafletMap.latLngToContainerPoint(chipMarker.getLatLng());
      const mb = leafletMap.getContainer().getBoundingClientRect();
      const px = mb.left - r.left + p.x, py = mb.top - r.top + p.y;
      const cw = chip.offsetWidth, ch = chip.offsetHeight;
      chip.style.left = Math.min(Math.max(px - cw / 2, 10), r.width - cw - 10) + 'px';
      let top = py + 26;
      if (top + ch > r.height - 10) top = py - ch - 26;
      chip.style.top = Math.max(top, 10) + 'px';
    }
    window.k3dCloseChip = hideChip;

    // ── ouverture / fermeture du mode écran ───────────────────────
    function openMap(s) {
      box.classList.add('k3d-focus');
      loadLeaflet().then(ok => {
        if (!screenOpen) return;                    // écran déjà fermé pendant le chargement
        if (!ok) {                                  // Leaflet injoignable → carte 2D classique
          navigate('decouvrir.html', '🗺️ Ouverture de la carte…');
          close3D();
          return;
        }
        buildMap();
      });
    }
    function close3D() {
      if (!screenOpen) return;
      screenOpen = false;
      screen.classList.remove('on');
      screen.innerHTML = '';
      hideMap();
      box.classList.remove('k3d-focus');
      spotlightOff3D();
      zoomBack();
    }

    // ── raycasting : survol & clic ────────────────────────────────
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    function pick(cx, cy) {
      const r = canvas.getBoundingClientRect();
      ndc.x =  ((cx - r.left) / r.width)  * 2 - 1;
      ndc.y = -((cy - r.top)  / r.height) * 2 + 1;
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(meshes, false)[0];
      return hit ? hit.object.userData : null;
    }
    function setHover(s) {
      const prev = hovered;
      hovered = s;
      if (prev && (!s || prev.action !== s.action)) {
        glows[prev.action].classList.remove('on');
        labels[prev.action].classList.remove('on');
      }
      if (s) { glows[s.action].classList.add('on'); labels[s.action].classList.add('on'); }
      canvas.style.cursor = s ? 'pointer' : 'default';
    }

    // Survol des zones uniquement - la caméra reste statique (aucune
    // parallaxe : l'image ne bouge jamais d'elle-même).
    box.addEventListener('pointermove', e => {
      if (screenOpen || zooming) return;   // écran ouvert ou zoom en cours : pas de survol
      setHover(pick(e.clientX, e.clientY));
    });
    box.addEventListener('pointerleave', () => setHover(null));

    // Clic sur l'image : zoom vers l'objet, puis écran holographique.
    // (les clics sur l'écran / les markers / la puce sont gérés par leurs
    //  propres listeners et ne remontent pas ici)
    box.addEventListener('click', e => {
      if (screenOpen) { close3D(); return; }   // clic « ailleurs » → retour
      if (zooming) return;
      const s = pick(e.clientX, e.clientY);
      if (!s) return;
      // action sans écran : ouverture directe, pas de zoom
      if (s.action === 'instagram') {
        ACTIONS[s.action]();
        return;
      }
      screenOpen = true;
      setHover(null);
      zoomTo(s, () => { spotlight(s); s.action === 'carte' ? openMap(s) : openScreen(s); });
      e.stopPropagation();  // ce clic a OUVERT l'écran : il ne doit pas
                            // remonter au listener « clic ailleurs »
    });

    // Fermeture : Échap / clic hors de l'image / ✕ de l'écran (closePanel).
    const _closePanel = window.closePanel;
    window.closePanel = function () {
      _closePanel();
      if (screenOpen) { close3D(); return; }
      if (zooming) { zoomId++; zooming = false; zoomBack(); }  // zoom annulé en cours
    };
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && screenOpen) close3D();
    });
    document.addEventListener('click', e => {
      if (!screenOpen) return;
      if (screen.contains(e.target) || chip.contains(e.target) ||
          (mapWrap && mapWrap.contains(e.target))) return;
      close3D();
    });

    // Bouton œil : kiosk.js a déjà enregistré son listener (il bascule
    // .showall sur les spots 2D). On ajoute le nôtre APRÈS : il lit le
    // résultat et illumine les glow 3D des zones.
    document.getElementById('kiosk-highlight').addEventListener('click', () => {
      box.classList.toggle('k3d-all', document.querySelector('.kiosk-spots').classList.contains('showall'));
    });

    // ── boucle de rendu ───────────────────────────────────────────
    document.body.classList.add('k3d-on');   // masque les spots 2D (remplacés par la 3D)

    function resize() {
      const r = frame.getBoundingClientRect();
      renderer.setSize(Math.max(1, Math.round(r.width)), Math.max(1, Math.round(r.height)));
      camera.aspect = r.width / Math.max(1, r.height);
      camera.updateProjectionMatrix();
    }
    new ResizeObserver(resize).observe(frame);
    resize();

    const dim = document.getElementById('kiosk-dim');
    (function loop() {
      requestAnimationFrame(loop);
      // caméra statique : aucune rotation du groupe (parallaxe supprimée)
      syncOverlays();
      // la carte et la puce suivent la projection 3D à chaque frame
      if (mapWrap) syncMap();
      if (chipCity && chipMarker) syncChip();
      // le trou du spotlight suit l'objet éclairé pendant le zoom
      if (dim.classList.contains('on') && lit) spotlight(lit);
      renderer.render(scene, camera);
    })();

    // ── Retour depuis « fiche complète » (rassemblements / musées / loisirs / pros) ──
    // index.html?retour=<panneau>&ev=<id> : réouverture DIRECTE de la
    // fiche - caméra placée sans animation et écran sans fondu, pour
    // un retour net et immédiat (pas de zoom ni de sequence lente).
    const _rp = new URLSearchParams(location.search);
    const _retour = _rp.get('retour');
    // agenda -> fiche rasso (kioskOpenEvent) ; musees/loisirs/professionnels -> fiche spot (kioskOpenSpot)
    const _openFn = _retour === 'agenda' ? 'kioskOpenEvent'
                  : (_retour === 'musees' || _retour === 'loisirs' || _retour === 'professionnels') ? 'kioskOpenSpot'
                  : null;
    if (_openFn) {
      // le panneau pros correspond au spot « shops » du kiosque
      const _spotAction = _retour === 'professionnels' ? 'shops' : _retour;
      const _s = SPOTS.find(x => x.action === _spotAction);
      if (_s) {
        const _evId = _rp.get('ev');
        screenOpen = true;
        setHover(null);
        zoomTo(_s, () => {
          spotlight(_s);
          screen.classList.add('no-anim');    // fondu désactivé pour cet affichage
          openScreen(_s);
          if (_evId && typeof window[_openFn] === 'function') window[_openFn](_evId);
          // réactivation de l'animation une fois l'écran affiché (2 frames)
          requestAnimationFrame(() => requestAnimationFrame(() => screen.classList.remove('no-anim')));
        }, true);                             // instant : caméra placée directement
      }
    }
  }

  // ── Repli 2D : même réouverture automatique si la 3D échoue ──
  function autoReopen2D() {
    const p = new URLSearchParams(location.search);
    const _retour = p.get('retour');
    // agenda -> kioskOpenEvent ; musees/loisirs/professionnels -> kioskOpenSpot
    const _openFn = _retour === 'agenda' ? 'kioskOpenEvent'
                  : (_retour === 'musees' || _retour === 'loisirs' || _retour === 'professionnels') ? 'kioskOpenSpot'
                  : null;
    if (!_openFn) return;
    const tryOpen = () => {
      if (typeof openPanel !== 'function') { setTimeout(tryOpen, 100); return; }
      const panel = document.getElementById('kiosk-panel');
      if (panel) panel.classList.add('no-anim');   // pas de glissement/fondu
      openPanel(_retour === 'professionnels' ? 'shops' : _retour);
      const ev = p.get('ev');
      if (ev && typeof window[_openFn] === 'function') window[_openFn](ev);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (panel) panel.classList.remove('no-anim');
      }));
    };
    tryOpen();
  }

  // ── lancement : en cas d'échec, retour propre à la version 2D ──
  init().catch(err => {
    console.warn('Couche 3D indisponible - la version 2D du kiosque reste active :', err);
    const b = document.querySelector('.k3d');
    if (b) b.remove();
    document.body.classList.remove('k3d-on');
    autoReopen2D();
  });
})();
