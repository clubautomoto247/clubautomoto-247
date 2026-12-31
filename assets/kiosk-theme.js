/* ═══════════════════════════════════════════════════════════════
   THÈMES DU KIOSQUE - fond saisonnier automatique
   © 2026 Club AutoMoto 24/7 | ThomsFR

   Chaque créneau de l'année remplace l'image du kiosque par une
   variante thématique (les objets cliquables restent identiques -
   seuls les hotspots changent de décor, pas de position).
   Hors créneaux : l'image de base (kiosk.jpg) est conservée.

   Test manuel : ajouter ?theme=<id> à l'URL (ex. ?theme=halloween)
   ou ?theme=base pour forcer le kiosque classique.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  // Créneaux : [jour, mois] en début et fin (inclus).
  // Un créneau peut traverser l'année (déc → janv).
  // En cas de chevauchement (rare), le premier de la liste gagne.
  const THEMES = [
    { id: 'noel',         file: 'themes/theme-noel.jpg',         from: [11, 15], to: [12, 25], icon: '🎄',  label: 'Noël' },
    { id: 'nouvel-an',    file: 'themes/theme-nouvel-an.jpg',    from: [12, 26], to: [1,  20], icon: '🎆',  label: 'Nouvel An' },
    { id: 'valentin',     file: 'themes/theme-valentin.jpg',     from: [1,  21], to: [2,  14], icon: '💘',  label: 'Saint-Valentin' },
    { id: 'printemps',    file: 'themes/theme-printemps.jpg',    from: [3,  1],  to: [4,  30], icon: '🌸',  label: 'Fête du printemps' },
    { id: 'october-rose', file: 'themes/theme-october-rose.jpg', from: [9,  25], to: [10, 20], icon: '🎀',  label: 'Octobre Rose' },
    { id: 'halloween',    file: 'themes/theme-halloween.jpg',    from: [10, 21], to: [11, 14], icon: '🎃',  label: 'Halloween' },
  ];

  // La date est dans le créneau ? (gère le passage d'une année à l'autre)
  function inWindow(now, from, to) {
    const v = (now.getMonth() + 1) * 100 + now.getDate();   // ex. 12-22 → 1222
    const f = from[0] * 100 + from[1];
    const t = to[0]   * 100 + to[1];
    return f <= t ? (v >= f && v <= t) : (v >= f || v <= t);
  }

  function themeForDate(date) {
    return THEMES.find(t => inWindow(date, t.from, t.to)) || null;
  }

  // ── choix du fond ─────────────────────────────────────────────
  const img = document.querySelector('.kiosk-frame img');
  if (!img) return;

  const forced = new URLSearchParams(location.search).get('theme');
  let theme = null;
  if (forced && forced !== 'base') theme = THEMES.find(t => t.id === forced) || null;
  else if (!forced)               theme = themeForDate(new Date());

  if (!theme) return;                                       // sinon : kiosk.jpg de base

  img.setAttribute('src', 'assets/images/' + theme.file);
  img.setAttribute('alt', 'Le kiosque Club AutoMoto 24/7 en décor ' + theme.label +
    ' - cliquez sur les objets pour explorer le site');
  // filet de sécurité : si la variante échoue à charger, retour au fond de base
  img.addEventListener('error', () => { img.setAttribute('src', 'assets/images/kiosk.jpg'); }, { once: true });
})();