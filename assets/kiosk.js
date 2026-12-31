/* ═══════════════════════════════════════════════════════════════
   LE KIOSQUE - moteur interactif (Phase 1 : 2D + panneaux)
   © 2026 Club AutoMoto 24/7 | ThomsFR
   ═══════════════════════════════════════════════════════════════ */

let allEvents = [];

// ── ACTIONS DES OBJETS DU KIOSQUE ──────────────────────────────
const KIOSK_ACTIONS = {
  agenda:      () => openPanel('agenda'),
  musees:      () => openPanel('musees'),
  loisirs:     () => openPanel('loisirs'),
  carte:       () => navigate('decouvrir.html', '🗺️ Ouverture de la carte…'),
  shops:       () => openPanel('shops'),
  proposition: () => openPanel('proposition'),
  instagram:   () => window.open(INSTA_URL, '_blank', 'noopener'),
  mug:         () => toast('☕ Boutique - bientôt !'), // réservé : la tasse n'est pas encore une zone cliquable (surprise)
};

function navigate(url, msg) {
  toast(msg);
  setTimeout(() => { location.href = url; }, 600);
}

let lastSpot = null;

// ── HOTSPOTS : câblage au chargement ───────────────────────────
function wireHotspots() {
  document.querySelectorAll('.kiosk-spot').forEach(sp => {
    const fn = KIOSK_ACTIONS[sp.dataset.action];
    if (!fn) return;
    sp.addEventListener('click', () => { lastSpot = sp; fn(); });
    sp.setAttribute('aria-label', sp.dataset.label || sp.dataset.action);
  });
}

// ── VOILE « SPOTLIGHT » : l'objet choisi reste éclairé,
// le reste de l'image s'efface en doux fondu (aucun zoom).
function spotlightOn(sp) {
  const dim = document.getElementById('kiosk-dim');
  const fr  = document.getElementById('kiosk-frame').getBoundingClientRect();
  const sr  = sp.getBoundingClientRect();
  const cx  = Math.round(sr.left + sr.width / 2 - fr.left);
  const cy  = Math.round(sr.top  + sr.height / 2 - fr.top);
  const r   = Math.round(Math.max(sr.width, sr.height) * 0.8);
  const g   = `radial-gradient(circle ${r}px at ${cx}px ${cy}px, transparent 0, transparent 55%, #000 100%)`;
  dim.style.webkitMaskImage = g;
  dim.style.maskImage = g;
  dim.classList.add('on');
  document.querySelectorAll('.kiosk-spot.active').forEach(s => s.classList.remove('active'));
  sp.classList.add('active');
}
function spotlightOff() {
  document.getElementById('kiosk-dim').classList.remove('on');
  document.querySelectorAll('.kiosk-spot.active').forEach(s => s.classList.remove('active'));
  lastSpot = null;
}

// ── PANNEAU D'INFOS ────────────────────────────────────────────
function openPanel(type) {
  const panel = document.getElementById('kiosk-panel');
  panel.innerHTML = renderPanel(type);
  panel.classList.add('open');
  if (lastSpot) spotlightOn(lastSpot);
}
function closePanel() {
  document.getElementById('kiosk-panel').classList.remove('open');
  spotlightOff();
}

function head(icon, title, sub) {
  const p = sub ? `<p>${sub}</p>` : '';
  return `<div class="kp-head"><div><h2>${icon} ${title}</h2>${p}</div><button class="kp-close" onclick="closePanel()" aria-label="Fermer">✕</button></div>`;
}

// Accord français du compte : frCount(1, 'activité', 'activités') → « 1 activité »
function frCount(n, sing, plur) { return `${n} ${n > 1 ? plur : sing}`; }

function eventRows(evts) {
  return evts.map(e => {
    const d = fmtShort(e._str);
    const loc = `${esc(e.ville)} · ${esc(e.departement)}${e._h ? ' · ⏰ ' + esc(e._h) : ''}`;
    const badge = e.tarif ? `<span class="kp-badge ${tarifBadgeClass(e.tarif)}">${tarifLabel(e.tarif)}</span>` : '';
    // Vignette : la photo/flyer de l'événement si disponible (la date est
    // alors superposée en pastille), sinon le bloc date classique.
    const img = e._theme_photo || e.flyer;
    const visual = img
      ? `<div class="kp-thumb-wrap">
           <img class="kp-thumb" src="${sanitizeUrl(img)}" alt="" loading="lazy" style="object-position:${e._theme_photo ? 'center center' : esc(e.flyer_position || 'center center')}">
           <span class="kp-thumb-date"><b>${d.day}</b> ${d.month}</span>
         </div>`
      : `<div class="kp-date"><span class="d">${d.day}</span><span class="m">${d.month}</span></div>`;
    return `<div class="kp-row kp-row-click" title="Voir la fiche complète" onclick="event.stopPropagation();kioskOpenEvent(${e.id})">
      ${visual}
      <div class="kp-info"><h4>${esc(e.titre)}</h4><span>📍 ${loc}</span></div>
      ${badge}
      <span class="kp-go" aria-hidden="true">›</span>
    </div>`;
  }).join('');
}

// ── FICHE DÉTAILLÉE D'UN RASSEMBLEMENT ──────────────────────────
// Ouverte depuis une ligne de l'agenda. Le rendu cible le panneau
// actif : l'écran holographique 3D (.k3d-screen) OU le panneau 2D.
function activePanelEl() {
  const s3 = document.querySelector('.k3d-screen.on');
  if (s3) return s3;
  const p = document.getElementById('kiosk-panel');
  return (p && p.classList.contains('open')) ? p : null;
}

function kioskOpenEvent(id, _retry) {
  const el = activePanelEl();
  if (!el) return;
  const ev = expandEvents(allEvents).find(x => String(x.id) === String(id));
  if (!ev) {
    // Données pas encore chargées (retour depuis la fiche complète) :
    // on réessaie brièvement avant d'abandonner.
    if (!allEvents.length && (_retry || 0) < 8) setTimeout(() => kioskOpenEvent(id, (_retry || 0) + 1), 250);
    return;
  }
  el.innerHTML = renderEventDetail(ev);
  el.scrollTop = 0;
}

function kioskBackAgenda() {
  const el = activePanelEl();
  if (!el) return;
  el.innerHTML = renderPanel('agenda');
  el.scrollTop = 0;
}

// ── FICHE MUSÉE / LOISIR (kiosque) ─────────────────────────────
// Même principe que la fiche rasso, mais adaptée aux données de ces
// types (pas de dates ni de véhicules) : badge de type, adresse,
// horaires et contacts (Waze + sociaux). Le lien « fiche complète »
// mène vers musees.html / loisirs.html?ev=<id>&from=kiosk, dont la
// fermeture ramène ici (index.html?retour=musees|loisirs&ev=<id>).
function kioskOpenSpot(id, _retry) {
  const el = activePanelEl();
  if (!el) return;
  const e = allEvents.find(x => String(x.id) === String(id) && (x.type === 'musee' || x.type === 'loisir' || x.type === 'professionnel'));
  if (!e) {
    // Données pas encore chargées (retour depuis la fiche complète) :
    // on réessaie brièvement avant d'abandonner.
    if (!allEvents.length && (_retry || 0) < 8) setTimeout(() => kioskOpenSpot(id, (_retry || 0) + 1), 250);
    return;
  }
  el.innerHTML = renderSpotDetail(e);
  el.scrollTop = 0;
}

function kioskBackMusees() {
  const el = activePanelEl();
  if (!el) return;
  el.innerHTML = renderPanel('musees');
  el.scrollTop = 0;
}
function kioskBackLoisirs() {
  const el = activePanelEl();
  if (!el) return;
  el.innerHTML = renderPanel('loisirs');
  el.scrollTop = 0;
}
function kioskBackPros() {
  const el = activePanelEl();
  if (!el) return;
  el.innerHTML = renderPanel('shops');
  el.scrollTop = 0;
}

// Vue « tous les horaires » d'un musée / loisir : ouverte par un clic
// sur le bloc horaires de la fiche compacte. Les plages sont dépliées
// jour par jour, en grand, avec le jour actuel surligné. « ← Retour »
// revient à la fiche, « ✕ » revient à la liste.
function kioskOpenHoraires(id, _retry) {
  const el = activePanelEl();
  if (!el) return;
  const e = allEvents.find(x => String(x.id) === String(id) && (x.type === 'musee' || x.type === 'loisir' || x.type === 'professionnel'));
  if (!e) {
    // Données pas encore chargées : on réessaie brièvement.
    if (!allEvents.length && (_retry || 0) < 8) setTimeout(() => kioskOpenHoraires(id, (_retry || 0) + 1), 250);
    return;
  }
  el.innerHTML = renderHorairesFull(e);
  el.scrollTop = 0;
}

// Vue « toutes les offres » d'un musée / loisir / pro : ouverte par un
// clic sur la ligne tarif de la fiche compacte. Chaque formule est
// affichée en grand (libellé + détail + prix). « ← Retour » et « ✕ »
// reviennent sur la fiche compacte du spot.
function kioskOpenTarifs(id, _retry) {
  const el = activePanelEl();
  if (!el) return;
  const e = allEvents.find(x => String(x.id) === String(id) && (x.type === 'musee' || x.type === 'loisir' || x.type === 'professionnel'));
  if (!e) {
    // Données pas encore chargées : on réessaie brièvement.
    if (!allEvents.length && (_retry || 0) < 8) setTimeout(() => kioskOpenTarifs(id, (_retry || 0) + 1), 250);
    return;
  }
  el.innerHTML = renderTarifsFull(e);
  el.scrollTop = 0;
}

// ── HORAIRES (fiche compacte musée / loisir) ──────────────────
// L'analyse des horaires et la grille « tous les horaires » sont
// partagées avec le site : fonctions dm* dans data.js (chargé avant
// kiosk.js) - source unique de vérité. Le kiosque ne garde que ses
// rendus spécifiques : la fiche compacte (horaire du jour) et la vue
// « tous les horaires » (délégation à dmHorairesGridHTML).

// Bloc compact de la fiche : horaires du JOUR uniquement (une ligne
// « Aujourd'hui : X » ou « Fermé aujourd'hui »). Cliquable (si `id`
// est fourni) : un tap ouvre la vue « tous les horaires »
// (kioskOpenHoraires). Le texte libre non décomposable est affiché
// tel quel (le jour y est impossible à dégager).
function kpHorairesTodayHTML(h, id) {
  const p = dmParseHoraires(h);
  if (!p) return '';
  const clickable = id != null;
  const cls = 'kp-horaires' + (clickable ? ' kp-h-open' : '');
  const openAttr = clickable
    ? ` onclick="event.stopPropagation();kioskOpenHoraires(${id})" title="Voir tous les horaires"`
    : '';
  const more = clickable ? '<span class="kp-h-more">Tous les horaires →</span>' : '';

  // Texte libre : on affiche la description (pas de jour dégageable).
  if (p.type === 'free') {
    return `<div class="${cls}"${openAttr}><div class="kp-h-title">🕐 Horaires${more}</div><div class="kp-h-free">${esc(p.text)}</div></div>`;
  }

  // Horaires du jour : même calcul que les fiches du site (dmHorairesToday).
  const val = dmHorairesToday(p);
  const body = val
    ? `<div class="kp-h-today-line"><span class="kp-h-today-val">${esc(val)}</span></div>`
    : `<div class="kp-h-today-line"><span class="kp-h-ferme">Fermé aujourd'hui</span></div>`;
  return `<div class="${cls}"${openAttr}><div class="kp-h-title">🕐 Aujourd'hui${more}</div>${body}</div>`;
}

// Vue « tous les horaires » (sous-fiche du kiosque) : délègue à la
// grille partagée (dmHorairesGridHTML de data.js) avec le préfixe kp-h -
// même rendu que la fiche du site : plages dépliées jour par jour
// (Lun-Ven → Lundi, Mardi, ...), jour actuel surligné, texte non
// parsable affiché tel quel.
function kpHorairesFullHTML(h) {
  return dmHorairesGridHTML(h, 'kp-h');
}

// Avertissement de non-responsabilité affiché en bas de chaque fiche
// du kiosque (rasso, musée / loisir / pro, vues horaires et tarifs) :
// le club ne peut pas garantir l'exactitude des informations publiées.
const KP_DISCLAIMER = `<div class="kp-disclaimer">⚠️ Club AutoMoto 24/7 ne pourra être tenu responsable en cas de modification, report ou annulation d'une manifestation, ni en cas d'erreur ou d'obsolescence des informations publiées (horaires, tarifs, adresses...). Veuillez vérifier ces informations auprès des organisateurs avant de vous déplacer.</div>`;

// Fiche « tous les horaires » d'un musée / loisir : en-tête identique
// aux autres fiches (← Retour + h2, sans sous-titre) pour que la croix
// soit exactement à la même place ; la ✕ comme « ← Retour » ramènent
// sur la fiche compacte du spot (pas sur la liste).
function renderHorairesFull(e) {
  return `<div class="kp-head"><div><button class="kp-back" onclick="event.stopPropagation();kioskOpenSpot(${e.id})">← Retour</button><h2>🕐 Horaires</h2></div><button class="kp-close" onclick="event.stopPropagation();kioskOpenSpot(${e.id})" aria-label="Retour à la fiche">✕</button></div>
    <div class="kp-ev-body">
      ${kpHorairesFullHTML(e.horaires)}
      ${KP_DISCLAIMER}
    </div>`;
}

// Fiche « toutes les offres » d'un musée / loisir / pro : chaque formule
// (libellé, détail éventuel, prix) dans un encadré lisible de loin.
// En-tête identique aux autres fiches (← Retour + h2, sans sous-titre) ;
// la ✕ comme « ← Retour » ramènent sur la fiche compacte du spot.
function renderTarifsFull(e) {
  const arr = Array.isArray(e.tarifs) ? e.tarifs.filter(t => t && (t.label || t.prix)) : [];
  const rows = arr.map(t => `
    <div class="kp-t-row">
      <div><div class="kp-t-label">${esc(t.label) || 'Formule'}</div>${t.detail ? `<div class="kp-t-detail">${esc(t.detail)}</div>` : ''}</div>
      <div class="kp-t-prix">${esc(t.prix) || '-'}</div>
    </div>`).join('');
  return `<div class="kp-head"><div><button class="kp-back" onclick="event.stopPropagation();kioskOpenSpot(${e.id})">← Retour</button><h2>🎟️ Tarifs</h2></div><button class="kp-close" onclick="event.stopPropagation();kioskOpenSpot(${e.id})" aria-label="Retour à la fiche">✕</button></div>
    <div class="kp-ev-body">
      ${arr.length ? `<div class="kp-t-list">${rows}</div>` : '<div class="kp-t-empty">Aucun tarif renseigné.</div>'}
      ${KP_DISCLAIMER}
    </div>`;
}

function renderSpotDetail(e) {
  const isMusee = e.type === 'musee';
  const isPro = e.type === 'professionnel';
  const img = e.flyer || (e.photos && e.photos[0]) || '';
  const hero = img ? `<div class="kp-ev-hero"><img src="${sanitizeUrl(img)}" alt="" loading="lazy"></div>` : '';
  const typeBadge = isMusee
    ? '<span class="kp-badge b-musee">🏛️ Musée</span>'
    : isPro
      ? `<span class="kp-badge b-pro">🧰 ${esc(e.type_pro) || 'Pro'}</span>`
      : `<span class="kp-badge b-loisir">🎯 ${esc(e.type_loisir) || 'Loisir'}</span>`;
  // Normalisation robuste des champs sociaux (même logique que la fiche rasso).
  const kpSocials = v => (Array.isArray(v) ? v : (v ? [v] : []))
    .flatMap(s => String(s).split(',')).map(s => s.trim()).filter(Boolean)
    .filter((u, i, a) => a.indexOf(u) === i);
  const insta = kpSocials(e.instagram);
  const fb    = kpSocials(e.facebook);
  const contacts = [];
  // Waze : lien direct si enregistré, sinon recherche depuis l'adresse + la ville.
  const wazeUrl = sanitizeUrl(e.waze) || `https://www.waze.com/ul?q=${encodeURIComponent([e.adresse, e.ville].filter(Boolean).join(', '))}`;
  contacts.push(`<a href="${wazeUrl}" target="_blank" rel="noopener" class="kp-ev-waze">📍 Itinéraire Waze</a>`);
  insta.forEach(u => contacts.push(`<a href="${sanitizeUrl(u)}" target="_blank" rel="noopener" class="kp-ev-social" title="Instagram" aria-label="Instagram">${ICON_INSTAGRAM}</a>`));
  fb.forEach(u => contacts.push(`<a href="${sanitizeUrl(u)}" target="_blank" rel="noopener" class="kp-ev-social" title="Facebook" aria-label="Facebook">${ICON_FACEBOOK}</a>`));
  // Horaires : horaires du JOUR uniquement (kpHorairesTodayHTML), une
  // ligne lisible. Cliquable : un tap ouvre la vue « tous les horaires »
  // (kioskOpenHoraires) - jour par jour, en grand.
  const horairesBlock = kpHorairesTodayHTML(e.horaires, e.id);
  // Tarifs : résumé compact « À partir de X€ » (prix le plus bas).
  // Cliquable : un tap ouvre la vue « toutes les offres »
  // (kioskOpenTarifs) - chaque formule en grand.
  const tarifsArr = Array.isArray(e.tarifs) ? e.tarifs.filter(t => t && t.prix) : [];
  let tarifsLine = '';
  if (tarifsArr.length) {
    const nums = tarifsArr.map(t => {
      const m = String(t.prix).match(/(\d+(?:[.,]\d+)?)/);
      return m ? parseFloat(m[1].replace(',', '.')) : NaN;
    }).filter(n => !isNaN(n));
    if (nums.length) {
      const min = Math.min(...nums);
      const minStr = (min % 1 === 0 ? String(min) : min.toFixed(2).replace('.', ',')) + '€';
      tarifsLine = `<div class="kp-ev-line kp-t-open" onclick="event.stopPropagation();kioskOpenTarifs(${e.id})" title="Voir toutes les offres">🎟️ À partir de ${minStr}${tarifsArr.length > 1 ? ` · ${tarifsArr.length} formules` : ''}<span class="kp-t-more">Toutes les offres →</span></div>`;
    } else {
      tarifsLine = `<div class="kp-ev-line kp-t-open" onclick="event.stopPropagation();kioskOpenTarifs(${e.id})" title="Voir toutes les offres">🎟️ ${esc(tarifsArr[0].label)} : ${esc(tarifsArr[0].prix)}<span class="kp-t-more">Détail →</span></div>`;
    }
  }
  const spotIcon = isMusee ? '🏛️' : isPro ? '🧰' : '🎯';
  const backFn  = isMusee ? 'kioskBackMusees()' : isPro ? 'kioskBackPros()' : 'kioskBackLoisirs()';
  const fullUrl = isMusee ? `musees.html?ev=${e.id}&from=kiosk` : isPro ? `professionnels.html?ev=${e.id}&from=kiosk` : `loisirs.html?ev=${e.id}&from=kiosk`;
  const fullIcon = spotIcon;
  return `<div class="kp-head"><div><button class="kp-back" onclick="event.stopPropagation();${backFn}">← Retour</button><h2>${spotIcon} ${esc(e.titre)}</h2></div><button class="kp-close" onclick="event.stopPropagation();${backFn}" aria-label="Retour à la liste">✕</button></div>
    <div class="kp-ev-body">
      ${hero}
      <div class="kp-ev-lines">
        <div class="kp-ev-line">${typeBadge}</div>
        <div class="kp-ev-line">📍 ${esc(e.ville)} · dép. ${esc(e.departement)}${e.adresse ? ' - ' + esc(e.adresse) : ''}</div>
        ${horairesBlock}
        ${tarifsLine}
        ${e.accroche ? `<p class="kp-ev-acc">${esc(e.accroche)}</p>` : ''}
        ${e.description ? `<p class="kp-ev-desc">${esc(e.description)}</p>` : ''}
        ${e.credit_photos ? `<p class="kp-ev-credit">📸 Crédit photos : ${esc(e.credit_photos)}</p>` : ''}
        ${contacts.length ? `<div class="kp-ev-contacts">${contacts.join('')}</div>` : ''}
      </div>
      ${KP_DISCLAIMER}
    </div>
    <div class="kp-foot"><a href="${fullUrl}">${fullIcon} Ouvrir la fiche complète →</a></div>`;
}

// Icônes de marque (SVG inline, aucune dépendance externe) pour les
// boutons sociaux de la fiche détaillée.
const ICON_INSTAGRAM = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.843 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>';
const ICON_FACEBOOK = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>';

function renderEventDetail(e) {
  const img = e._theme_photo || e.flyer || (e.photos && e.photos[0]) || '';
  const hero = img
    ? `<div class="kp-ev-hero"><img src="${sanitizeUrl(img)}" alt="" style="object-position:${e._theme_photo ? 'center center' : esc(e.flyer_position || 'center center')}"></div>`
    : '';
  // Badge tarif + badge de vérification : « ✅ Vérifié » (vert) quand le
  // club a visité l'événement, sinon « 🔴 Non vérifié » (rouge).
  const badge = (e.tarif ? `<span class="kp-badge ${tarifBadgeClass(e.tarif)}">${tarifLabel(e.tarif)}</span>` : '')
    + (e.visite ? '<span class="kp-badge b-verifie">✅ Vérifié</span>' : '<span class="kp-badge b-nonverifie">🔴 Non vérifié</span>');
  // Normalisation robuste des champs sociaux : chaîne simple, tableau,
  // ou (données historiques) plusieurs URLs collées séparées par des virgules.
  const kpSocials = v => (Array.isArray(v) ? v : (v ? [v] : []))
    .flatMap(s => String(s).split(',')).map(s => s.trim()).filter(Boolean)
    .filter((u, i, a) => a.indexOf(u) === i);
  const insta = kpSocials(e.instagram);
  const fb    = kpSocials(e.facebook);
  const contacts = [];
  // Actions de la fiche, identiques pour tous les événements : Waze +
  // réseaux sociaux uniquement (pas de mail ni de téléphone, pour que
  // chaque fiche reste propre et homogène).
  // Waze : lien direct si l'événement en a un, sinon recherche depuis
  // l'adresse / la ville.
  const wazeUrl = sanitizeUrl(e.waze) || `https://www.waze.com/ul?q=${encodeURIComponent([e.localisation_detail, e.ville].filter(Boolean).join(', '))}`;
  contacts.push(`<a href="${wazeUrl}" target="_blank" rel="noopener" class="kp-ev-waze">📍 Itinéraire Waze</a>`);
  insta.forEach((u, i) => {
    const label = esc(e['instagram_label' + (i > 0 ? i + 1 : '')] || 'Instagram');
    contacts.push(`<a href="${sanitizeUrl(u)}" target="_blank" rel="noopener" class="kp-ev-social" title="${label}" aria-label="${label}">${ICON_INSTAGRAM}</a>`);
  });
  fb.forEach((u, i) => {
    const label = esc(e['facebook_label' + (i > 0 ? i + 1 : '')] || 'Facebook');
    contacts.push(`<a href="${sanitizeUrl(u)}" target="_blank" rel="noopener" class="kp-ev-social" title="${label}" aria-label="${label}">${ICON_FACEBOOK}</a>`);
  });
  // Collaborateurs (événement organisé à 2 ou plus) : leurs comptes
  // sociaux s'ajoutent à la suite des comptes principaux, avec le nom
  // du collaborateur dans l'info-bulle.
  const collabs = Array.isArray(e.collaborateurs) ? e.collaborateurs : [];
  collabs.forEach(c => {
    if (!c) return;
    const nom = c.nom ? ' - ' + esc(c.nom) : '';
    if (c.instagram) contacts.push(`<a href="${sanitizeUrl(c.instagram)}" target="_blank" rel="noopener" class="kp-ev-social" title="Instagram${nom}" aria-label="Instagram${nom}">${ICON_INSTAGRAM}</a>`);
    if (c.facebook)  contacts.push(`<a href="${sanitizeUrl(c.facebook)}" target="_blank" rel="noopener" class="kp-ev-social" title="Facebook${nom}" aria-label="Facebook${nom}">${ICON_FACEBOOK}</a>`);
  });
  // Chips véhicules : icônes SVG contour partagées (VIC_CAR_SVG / VIC_MOTO_SVG
  // de data.js), classes badge du kiosque (b-ancien brun / b-moderne bleu).
  const veh = [];
  const hv = e.vehicules || [];
  if (hv.includes('Voitures')) {
    if (e.vehicules_anciens)  veh.push(`<span class="kp-badge b-ancien">${VIC_CAR_SVG} Anciennes</span>`);
    if (e.vehicules_modernes) veh.push(`<span class="kp-badge b-moderne">${VIC_CAR_SVG} Modernes</span>`);
    if (!e.vehicules_anciens && !e.vehicules_modernes) veh.push(`<span class="kp-badge">${VIC_CAR_SVG} Voitures</span>`);
  }
  if (hv.includes('Motos')) {
    if (e.vehicules_anciens)  veh.push(`<span class="kp-badge b-ancien">${VIC_MOTO_SVG} Anciennes</span>`);
    if (e.vehicules_modernes) veh.push(`<span class="kp-badge b-moderne">${VIC_MOTO_SVG} Modernes</span>`);
    if (!e.vehicules_anciens && !e.vehicules_modernes) veh.push(`<span class="kp-badge">${VIC_MOTO_SVG} Motos</span>`);
  }
  // Animations & services condensées en une ligne (icônes + libellés courts).
  // La précision (*_detail : repas, boisson, food truck…) suit le libellé : « 🍔 Restauration & buvette : … ».
  const anims = [];
  const pushAnim = (on, txt) => { if (on) anims.push(txt); };
  const withDetail = (lbl, detail) => lbl + (detail ? ' : ' + esc(detail) : '');
  pushAnim(e.restauration,   withDetail('🍔 Restauration & buvette', e.restauration_detail));
  pushAnim(e.afterwork_dj,   withDetail('🎧 DJ',           e.afterwork_dj_detail));
  pushAnim(e.show,           withDetail('🔥 Show',         e.show_detail));
  pushAnim(e.animations,     withDetail('🎉 Animations',   e.animations_detail));
  pushAnim(e.balade,         withDetail('🗺️ Balade',       e.balade_detail));
  return `<div class="kp-head"><div><button class="kp-back" onclick="event.stopPropagation();kioskBackAgenda()">← Retour à l'agenda</button><h2>📅 ${esc(e.titre)}</h2></div><button class="kp-close" onclick="event.stopPropagation();kioskBackAgenda()" aria-label="Retour à la liste">✕</button></div>
    <div class="kp-ev-body">
      ${hero}
      <div class="kp-ev-lines">
        <div class="kp-ev-line">${badge} 📅 <b>${fmtFull(e._str)}</b>${e._h ? ' · ⏰ ' + esc(e._h) : ''}</div>
        <div class="kp-ev-line">📍 ${esc(e.ville)} · dép. ${esc(e.departement)}${e.localisation_detail ? ' - ' + esc(e.localisation_detail) : ''}</div>
        ${veh.length ? `<div class="kp-ev-line kp-ev-veh">${veh.join('')}${e.vehicules_detail ? `<span class="kp-ev-veh-d">${esc(e.vehicules_detail)}</span>` : ''}</div>` : ''}
        ${e.recurrence ? `<div class="kp-ev-line">↻ ${esc(e.recurrence)}</div>` : ''}
        ${e.accroche ? `<p class="kp-ev-acc">${esc(e.accroche)}</p>` : ''}
        ${e.description ? `<p class="kp-ev-desc">${esc(e.description)}</p>` : ''}
        ${e.important ? `<div class="kp-ev-important">⚠️ <span><b>Important :</b> ${esc(e.important)}</span></div>` : ''}
        ${e.organisateur ? `<div class="kp-ev-line">👥 Organisateur : <b>${esc(e.organisateur)}</b></div>` : ''}
        ${anims.length ? `<div class="kp-ev-line">${anims.join(' · ')}</div>` : ''}
        ${contacts.length ? `<div class="kp-ev-contacts">${contacts.join('')}</div>` : ''}
      </div>
      ${KP_DISCLAIMER}
    </div>
    <div class="kp-foot"><a href="rassemblements.html?ev=${e.id}&from=kiosk">🏁 Ouvrir la fiche complète →</a><button type="button" class="kp-foot-signaler" onclick="event.stopPropagation();kioskOpenSignaler(${e.id})">⚠️ Signaler</button></div>`;
}

// ── FILTRES DE L'AGENDA ────────────────────────────────────────
// Sélection simple : département + tarif (mêmes règles que
// rassemblements.html : « gratuit » et « payant incluent le mixte).
// L'état persiste tant que la page est ouverte (retour de fiche inclus).
let kpAgendaF = { dept: 'all', tarif: 'all' };

function kpAgendaFiltered() {
  return expandEvents(allEvents).filter(e => {
    if (kpAgendaF.dept !== 'all' && String(e.departement) !== String(kpAgendaF.dept)) return false;
    if (kpAgendaF.tarif !== 'all') {
      const t = (e.tarif || '').toLowerCase();
      const isMix = t === 'mixte' || (t.indexOf('gratuit') >= 0 && t.indexOf('payant') >= 0);
      if (kpAgendaF.tarif === 'gratuit' && !isMix && t !== 'gratuit') return false;
      if (kpAgendaF.tarif === 'payant'  && !isMix && t !== 'payant')  return false;
    }
    return true;
  });
}

// Départements couverts par le club : tous les rassemblements PUBLIÉS,
// y compris ceux sans date à venir - la barre de filtres reste donc
// stable (67, 68, 90...) même si un département n'a rien de prévu.
function kpAgendaDepts() {
  return [...new Set(allEvents
    .filter(e => e.type === 'rassemblement' && e.publie !== false)
    .map(e => String(e.departement)).filter(Boolean))].sort();
}

// Message de l'état vide, adapté au contexte (département sans date
// à venir vs combinaison de filtres sans résultat).
function kpAgendaEmptyMsg() {
  const anyF = kpAgendaF.dept !== 'all' || kpAgendaF.tarif !== 'all';
  if (!anyF) return 'Aucun rassemblement à venir pour le moment.';
  if (kpAgendaF.dept !== 'all') {
    const hasDept = expandEvents(allEvents).some(e => String(e.departement) === String(kpAgendaF.dept));
    if (!hasDept) return `Aucun rassemblement à venir dans le dép. ${kpAgendaF.dept} pour le moment.`;
  }
  return 'Aucun rassemblement ne correspond à ces filtres.';
}

function kpAgendaCountTxt(filtered) {
  const anyF = kpAgendaF.dept !== 'all' || kpAgendaF.tarif !== 'all';
  const base = frCount(filtered.length, 'rassemblement', 'rassemblements');
  return anyF ? `${base} trouvé${filtered.length > 1 ? 's' : ''}` : `${base} à venir`;
}

function kpSetAgendaF(kind, val, btn) {
  kpAgendaF[kind] = val;
  if (btn && btn.parentElement) {
    btn.parentElement.querySelectorAll('.kp-fbtn').forEach(b => b.classList.remove('on'));
    btn.classList.add('on');
  }
  const el = activePanelEl();
  if (!el) return;
  const listEl = el.querySelector('#kp-agenda-list');
  if (!listEl) return;
  const filtered = kpAgendaFiltered();
  const list = filtered.slice(0, 8);
  listEl.innerHTML = list.length ? eventRows(list)
    : `<div class="kp-empty">${kpAgendaEmptyMsg()}</div>`;
  const cnt = el.querySelector('#kp-agenda-count');
  if (cnt) cnt.textContent = kpAgendaCountTxt(filtered);
}

function renderPanel(type) {
  const upcoming = expandEvents(allEvents);

  if (type === 'agenda') {
    const filtered = kpAgendaFiltered();
    const list = filtered.slice(0, 8);
    const deptBtns = ['all', ...kpAgendaDepts()].map(v =>
      `<button class="kp-fbtn${kpAgendaF.dept === v ? ' on' : ''}" onclick="event.stopPropagation();kpSetAgendaF('dept','${v}',this)">${v === 'all' ? 'Tous' : v}</button>`).join('');
    const tarifBtns = [['all', 'Tous'], ['gratuit', 'Gratuit'], ['payant', 'Payant']].map(([v, l]) =>
      `<button class="kp-fbtn${kpAgendaF.tarif === v ? ' on' : ''}" onclick="event.stopPropagation();kpSetAgendaF('tarif','${v}',this)">${l}</button>`).join('');
    return head('📅', 'Agenda Auto Moto', `<span id="kp-agenda-count">${kpAgendaCountTxt(filtered)}</span>`)
      + `<div class="kp-filters">
           <div class="kp-fgroup"><span class="kp-flabel">Dept</span>${deptBtns}</div>
           <div class="kp-fgroup"><span class="kp-flabel">Tarif</span>${tarifBtns}</div>
         </div>`
      + `<div class="kp-list" id="kp-agenda-list">${list.length ? eventRows(list)
          : `<div class="kp-empty">${kpAgendaEmptyMsg()}</div>`}</div>`
      + `<div class="kp-foot"><a href="rassemblements.html">🏁 Voir tous les rassemblements →</a></div>`;
  }

  if (type === 'musees') {
    const items = allEvents.filter(e => e.type === 'musee' && e.publie !== false);
    const rows = items.map(m => `<div class="kp-row kp-row-click" title="Voir la fiche" onclick="event.stopPropagation();kioskOpenSpot(${m.id})">
      <div class="kp-info"><h4>${esc(m.titre)}</h4><span>📍 ${esc(m.ville)} · ${esc(m.departement)}</span></div>
      <span class="kp-go" aria-hidden="true">›</span>
    </div>`).join('');
    return head('🏛️', 'Musées Automobile', `${frCount(items.length, 'musée répertorié', 'musées répertoriés')}`)
      + `<div class="kp-list">${rows || '<div class="kp-empty">Aucun musée répertorié pour le moment.</div>'}</div>`
      + `<div class="kp-foot"><a href="musees.html">🏛️ Découvrir les musées →</a></div>`;
  }

  if (type === 'loisirs') {
    const items = allEvents.filter(e => e.type === 'loisir' && e.publie !== false);
    const rows = items.map(l => `<div class="kp-row kp-row-click" title="Voir la fiche" onclick="event.stopPropagation();kioskOpenSpot(${l.id})">
      <div class="kp-info"><h4>${esc(l.titre)}</h4><span>🎯 ${esc(l.type_loisir) || 'Loisir'} · 📍 ${esc(l.ville)}</span></div>
      <span class="kp-go" aria-hidden="true">›</span>
    </div>`).join('');
    return head('🏁', 'Loisirs', `${frCount(items.length, 'activité', 'activités')}`)
      + `<div class="kp-list">${rows || '<div class="kp-empty">Aucune activité répertoriée pour le moment.</div>'}</div>`
      + `<div class="kp-foot"><a href="loisirs.html">🎯 Voir les loisirs →</a></div>`;
  }

  if (type === 'shops') {
    const items = allEvents.filter(e => e.type === 'professionnel' && e.publie !== false);
    const rows = items.map(p => `<div class="kp-row kp-row-click" title="Voir la fiche" onclick="event.stopPropagation();kioskOpenSpot(${p.id})">
      <div class="kp-info"><h4>${esc(p.titre)}</h4><span>🧰 ${esc(p.type_pro) || 'Pro'} · 📍 ${esc(p.ville)}</span></div>
      <span class="kp-go" aria-hidden="true">›</span>
    </div>`).join('');
    return head('🧰', 'Les pros', `${frCount(items.length, 'professionnel', 'professionnels')}`)
      + `<div class="kp-list">${rows || '<div class="kp-empty">Aucun professionnel répertorié pour le moment.</div>'}</div>`
      + `<div class="kp-foot"><a href="professionnels.html">🧰 Découvrir les professionnels →</a></div>`;
  }

  if (type === 'proposition') return renderProposition();

  return head('❓', '-', '-');
}

// ── « FAIT TA PROPOSITION » : formulaire intégré au kiosque ─────
// Rendu DANS le panneau 2D ET dans l'écran holographique 3D
// (mêmes champs, mêmes IDs - kiosk3d.js réutilise renderPanel()).
// Simplifié par rapport à l'ancien contact.html : choix du lieu
// d'apparition (rassemblement / musée / loisir) + l'essentiel.
const PROP_TYPES = {
  rassemblement: { label: 'Rassemblement', emoji: '🏁' },
  musee:         { label: 'Musée',         emoji: '🏛️' },
  loisir:        { label: 'Loisir',        emoji: '🎯' },
  professionnel: { label: 'Professionnel', emoji: '🧰' },
};
let propType = 'rassemblement';

function renderProposition() {
  propType = 'rassemblement';                       // réinitialisé à chaque ouverture
  const types = Object.entries(PROP_TYPES).map(([t, m]) =>
    `<button type="button" class="kp-type${t === 'rassemblement' ? ' sel' : ''}" `
    + `data-type="${t}" onclick="kioskPropType('${t}', this)">${m.emoji} ${m.label}</button>`
  ).join('');
  const depts = [['67', '67 - Bas-Rhin'], ['68', '68 - Haut-Rhin'], ['88', '88 - Vosges'], ['90', '90 - Belfort']]
    .map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
  return head('✉️', 'Fait ta proposition', '')
    + `<div class="kp-form" id="kp-prop">
      <div class="kp-fld">
        <span class="kp-qlabel">Où doit apparaître ta proposition ?</span>
        <div class="kp-types">${types}</div>
      </div>
      <div class="kp-fld"><label for="kp-p-titre" id="kp-p-titre-lbl">Nom de l'événement *</label>
        <input id="kp-p-titre" type="text" placeholder="Ex: Raid des Américaines"></div>
      <div class="kp-fld"><label for="kp-p-dept">Département *</label>
        <select id="kp-p-dept"><option value="">- Choisir -</option>${depts}</select></div>
      <div class="kp-fld"><label for="kp-p-ville">Ville *</label>
        <input id="kp-p-ville" type="text" placeholder="Ex: Strasbourg"></div>
      <div class="kp-fgrp on" data-for="rassemblement">
        <div class="kp-fld"><label for="kp-p-date">Date *</label>
          <input id="kp-p-date" type="date"></div>
        <div class="kp-fld"><label for="kp-p-orga">Organisateur *</label>
          <input id="kp-p-orga" type="text" placeholder="Club, association, groupe…"></div>
        <div class="kp-fld"><label for="kp-p-tarif">Tarif</label>
          <select id="kp-p-tarif"><option value="">- Choisir -</option>
            <option value="gratuit">Gratuit</option><option value="payant">Payant</option>
            <option value="mixte">Gratuit &amp; Payant</option></select></div>
      </div>
      <div class="kp-fgrp" data-for="loisir">
        <div class="kp-fld"><label for="kp-p-type-l">Type de loisir</label>
          <select id="kp-p-type-l"><option value="">- Choisir -</option>
            <option>Karting</option><option>Circuit</option><option>Stage de conduite</option>
            <option>Simulateur</option><option>Bar</option><option>Autre</option></select></div>
      </div>
      <div class="kp-fgrp" data-for="professionnel">
        <div class="kp-fld"><label for="kp-p-type-p">Type de professionnel</label>
          <select id="kp-p-type-p"><option value="">- Choisir -</option>
            <option>Pièces &amp; Tuning</option><option>Équipement 4x4</option>
            <option>Circuit &amp; Stages</option><option>Garage / Réparation</option>
            <option>Autre</option></select></div>
      </div>
      <div class="kp-fld"><label for="kp-p-lieu">Adresse / lieu</label>
        <input id="kp-p-lieu" type="text" placeholder="Rue, parking, salle…"></div>
      <div class="kp-fld"><label for="kp-p-mail">Email</label>
        <input id="kp-p-mail" type="email" placeholder="ton@email.fr"></div>
      <div class="kp-fld"><label for="kp-p-tel">Téléphone</label>
        <input id="kp-p-tel" type="tel" placeholder="06 12 34 56 78"></div>
      <div class="kp-fld"><label for="kp-p-insta">Instagram</label>
        <input id="kp-p-insta" type="text" placeholder="@tonpseudo"></div>
      <div class="kp-fld"><label for="kp-p-notes">Notes (facultatif)</label>
        <textarea id="kp-p-notes" placeholder="Details, liens, infos utiles…"></textarea></div>
      <div class="kp-prop-err" id="kp-p-err"></div>
      <button type="button" class="kp-submit" id="kp-p-btn" onclick="kioskSubmitProp(this)">📤 Proposer</button>
    </div>
    <div class="kp-prop-ok" id="kp-prop-ok">✅ Proposition envoyée - merci !<br>
      <span>Elle sera examinée puis publiée rapidement sur le site.</span></div>`;
}

function kioskPropType(t, btn) {
  propType = t;
  document.querySelectorAll('.kp-type').forEach(b => b.classList.toggle('sel', b.dataset.type === t));
  document.querySelectorAll('.kp-fgrp').forEach(g => g.classList.toggle('on', g.dataset.for === t));
  // Libellé du champ nom adapté au type choisi
  const lbl = document.getElementById('kp-p-titre-lbl');
  if (lbl) {
    const names = { rassemblement: "Nom de l'événement *", musee: 'Nom du musée *', loisir: "Nom de l'activité *", professionnel: 'Nom du professionnel *' };
    lbl.textContent = names[t] || "Nom de l'événement *";
  }
}

// ── ENVOI : même logique que l'ancien contact.html ──────────────
// GitHub issue (label « proposition-event ») si un token admin est
// présent en localStorage, sinon mailto vers clubautomoto247@gmail.com.
async function kioskSubmitProp(btn) {
  const err = document.getElementById('kp-p-err');
  err.textContent = ''; err.classList.remove('on');
  const v = id => document.getElementById(id);
  const titre = v('kp-p-titre').value.trim();
  const ville = v('kp-p-ville').value.trim();
  const dept  = v('kp-p-dept').value;
  const mail  = v('kp-p-mail').value.trim();
  const tel   = v('kp-p-tel').value.trim();
  const insta = v('kp-p-insta').value.trim();
  const lieu  = v('kp-p-lieu').value.trim();

  const fail = msg => { err.textContent = '⚠️ ' + msg; err.classList.add('on'); };
  if (!titre) return fail('Le nom est requis.');
  if (!dept)  return fail('Le département est requis.');
  if (!ville) return fail('La ville est requise.');
  if (propType === 'rassemblement') {
    if (!v('kp-p-date').value) return fail('Ajoute au moins une date.');
    if (!v('kp-p-orga').value.trim()) return fail("L'organisateur est requis.");
  } else if (!lieu) return fail("L'adresse du lieu est requise.");
  if (!mail && !tel && !insta) return fail('Merci de donner au moins un contact (email, téléphone ou Instagram).');

  btn.disabled = true; btn.textContent = '📤 Envoi en cours…';

  const data = { type: propType, titre, departement: dept, ville, publie: false,
                 _source: 'kiosk-form', _submitted: new Date().toISOString() };
  if (propType === 'rassemblement') {
    data.organisateur = v('kp-p-orga').value.trim();
    if (v('kp-p-tarif').value) data.tarif = v('kp-p-tarif').value;
    data.dates = [{ date: v('kp-p-date').value }];
    if (lieu) data.localisation_detail = lieu;
  } else {
    data.adresse = lieu;
    if (propType === 'loisir' && v('kp-p-type-l').value) data.type_loisir = v('kp-p-type-l').value;
    if (propType === 'professionnel' && v('kp-p-type-p').value) data.type_pro = v('kp-p-type-p').value;
  }
  if (mail)  data.mail = mail;
  if (tel)   data.tel = tel;
  if (insta) data.instagram = insta;
  const notes = v('kp-p-notes').value.trim();
  if (notes) data.notes = notes;

  const m = PROP_TYPES[propType];
  const issueTitle = `[${m.label}] ${titre} - ${ville} (${dept})`;
  const body = `## ${titre}\n**Type :** ${m.label}\n**Lieu :** ${ville} (${dept})`
    + `\n**Contact :** ${mail || tel || insta || '-'}\n\n---\n\`\`\`json\n${JSON.stringify(data, null, 2)}\n\`\`\``;

  try {
    const token = localStorage.getItem('gh_token');
    if (token) {
      const r = await fetch('https://api.github.com/repos/clubautomoto247/clubautomoto-247/issues', {
        method: 'POST',
        headers: { Authorization: `token ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'ClubAutoMoto247' },
        body: JSON.stringify({ title: issueTitle, body, labels: ['proposition-event'] }),
      });
      if (r.ok) return kioskPropSuccess();
    }
    const sub = encodeURIComponent(issueTitle);
    const mb  = encodeURIComponent(`Événement : ${titre}\nType : ${m.label}\nVille : ${ville} (${dept})`
      + `\nContact : ${mail || tel || insta}${notes ? '\nNotes : ' + notes : ''}`);
    location.href = `mailto:clubautomoto247@gmail.com?subject=${sub}&body=${mb}`;
  } catch (e) {
    location.href = `mailto:clubautomoto247@gmail.com?subject=${encodeURIComponent(issueTitle)}`;
  }
  kioskPropSuccess();
}

function kioskPropSuccess() {
  const f = document.getElementById('kp-prop');
  if (f) f.style.display = 'none';
  const ok = document.getElementById('kp-prop-ok');
  if (ok) ok.classList.add('on');
}

// ── « SIGNALER UNE CORRECTION » : signalement d'une fiche ────────
// Bouton « ⚠️ Signaler » au pied de la fiche rasso du kiosque.
// Message + email (obligatoire). Envoi : GitHub issue (label
// « signalement ») si un token admin est présent, sinon mailto vers
// clubautomoto247@gmail.com (même logique que « Proposer »).
let kpSignalerEv = null;

function kioskOpenSignaler(id, _retry) {
  const el = activePanelEl();
  if (!el) return;
  const ev = expandEvents(allEvents).find(x => String(x.id) === String(id));
  if (!ev) {
    if (!allEvents.length && (_retry || 0) < 8) setTimeout(() => kioskOpenSignaler(id, (_retry || 0) + 1), 250);
    return;
  }
  kpSignalerEv = ev;
  el.innerHTML = renderSignalerForm(ev);
  el.scrollTop = 0;
}

function renderSignalerForm(e) {
  return `<div class="kp-head"><div><button class="kp-back" onclick="event.stopPropagation();kioskOpenEvent(${e.id})">← Retour à la fiche</button><h2>⚠️ Signaler une correction</h2></div><button class="kp-close" onclick="event.stopPropagation();kioskBackAgenda()" aria-label="Retour à l'agenda">✕</button></div>
    <div class="kp-form" id="kp-sign">
      <div class="kp-fld"><span class="kp-qlabel">Fiche concernée</span>
        <input type="text" value="${esc(e.titre)} - ${esc(e.ville)} (${esc(e.departement)})" disabled></div>
      <div class="kp-fld"><label for="kp-s-msg">Ton message * (à corriger, à ajouter…)</label>
        <textarea id="kp-s-msg" placeholder="Ex: la date est erronée, il manque la restauration, l'adresse est fausse…"></textarea></div>
      <div class="kp-fld"><label for="kp-s-mail">Ton email * (pour qu'on te réponde)</label>
        <input id="kp-s-mail" type="email" placeholder="ton@email.fr"></div>
      <div class="kp-prop-err" id="kp-s-err"></div>
      <button type="button" class="kp-submit" id="kp-s-btn" onclick="kioskSubmitSignaler(this)">📤 Envoyer le signalement</button>
    </div>
    <div class="kp-prop-ok" id="kp-s-ok">✅ Signalement envoyé - merci !<br>
      <span>On vérifie et on corrige la fiche rapidement.</span></div>`;
}

async function kioskSubmitSignaler(btn) {
  const err = document.getElementById('kp-s-err');
  err.textContent = ''; err.classList.remove('on');
  const msg  = document.getElementById('kp-s-msg').value.trim();
  const mail = document.getElementById('kp-s-mail').value.trim();
  if (!msg) {
    err.textContent = '⚠️ Merci d\'écrire ton message.';
    err.classList.add('on');
    return;
  }
  if (!mail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) {
    err.textContent = '⚠️ Merci d\'indiquer une adresse email valide.';
    err.classList.add('on');
    return;
  }
  const e = kpSignalerEv;
  if (!e) return;
  btn.disabled = true; btn.textContent = '📤 Envoi en cours…';

  // Texte brut envoyé à GitHub (issue) : PAS d'échappement HTML ici,
  // ce n'est pas du HTML injecté dans la page.
  const title = `[Signalement] ${e.titre} - ${e.ville}`;
  const body  = `**Fiche :** ${e.titre}\n**Lieu :** ${e.ville} (${e.departement})\n**ID :** ${e.id}\n**Contact :** ${mail}\n\n## Message\n${msg}`;

  try {
    const token = localStorage.getItem('gh_token');
    if (token) {
      const r = await fetch('https://api.github.com/repos/clubautomoto247/clubautomoto-247/issues', {
        method: 'POST',
        headers: { Authorization: `token ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'ClubAutoMoto247' },
        body: JSON.stringify({ title, body, labels: ['signalement'] }),
      });
      if (r.ok) return kioskSignalerSuccess();
    }
    location.href = `mailto:clubautomoto247@gmail.com?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
  } catch (e2) {
    location.href = `mailto:clubautomoto247@gmail.com?subject=${encodeURIComponent(title)}`;
  }
  kioskSignalerSuccess();
}

function kioskSignalerSuccess() {
  const f = document.getElementById('kp-sign');
  if (f) f.style.display = 'none';
  const ok = document.getElementById('kp-s-ok');
  if (ok) ok.classList.add('on');
}

// ── TOAST ──────────────────────────────────────────────────────
function toast(msg) {
  document.querySelectorAll('.kiosk-toast').forEach(t => t.remove());
  const t = document.createElement('div');
  t.className = 'kiosk-toast';
  t.textContent = msg;
  document.body.appendChild(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 400); }, 2200);
}

// ── SURBRILLANCE : révèle toutes les zones cliquables ───────────
function toggleHighlight() {
  const spots = document.querySelector('.kiosk-spots');
  const btn   = document.getElementById('kiosk-highlight');
  const on    = spots.classList.toggle('showall');
  btn.classList.toggle('on', on);
  btn.setAttribute('aria-pressed', String(on));
  if (on) toast('👁 Toutes les zones cliquables sont illuminées');
}

// ── INIT ───────────────────────────────────────────────────────
async function initKiosk() {
  wireHotspots();
  document.getElementById('kiosk-highlight').addEventListener('click', toggleHighlight);
  // clic hors du panneau et hors d'un hotspot → referme le panneau
  document.addEventListener('click', e => {
    const panel = document.getElementById('kiosk-panel');
    if (!panel || !panel.classList.contains('open')) return;
    if (panel.contains(e.target) || (e.target instanceof Element && e.target.closest('.kiosk-spot'))) return;
    closePanel();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closePanel(); });
  allEvents = await loadData();
}
initKiosk();
