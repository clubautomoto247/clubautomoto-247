/* ═══════════════════════════════════════════════════════════════
   SÉCURITÉ — utilitaires partagés (anti-XSS, anti-clickjacking)
   © 2026 Club AutoMoto 24/7 | ThomsFR
   ⚠️ Chargé en PREMIER sur toutes les pages, avant data.js/kiosk.js.
   Fournit :
     - escapeHtml(v)   : échappe & < > " '  → safe dans innerHTML (texte)
     - sanitizeUrl(v)  : n'autorise que http(s), chemins relatifs,
                         data:image → bloque javascript:, data:text/html…
     - frameBust()     : empêche l'injection du site en iframe
   Exposé globalement (window.esc, window.escapeHtml, window.sanitizeUrl).
   ═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  // ── Échappement HTML ────────────────────────────────────────
  // Neutralise les 5 caractères dangereux. À utiliser pour TOUT champ
  // texte issu des données (titre, ville, description, notes…).
  const ESC = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  };
  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value).replace(/[&<>"']/g, function (ch) { return ESC[ch]; });
  }

  // ── Échappement minimal pour une URL déjà validée ───────────
  // Dans un attribut href/src entre guillemets, seuls & " ' sont
  // dangereux. On n'échappe PAS / < > pour ne pas casser les URL.
  function escapeAttrUrl(url) {
    if (url === null || url === undefined) return '';
    return String(url).replace(/[&"']/g, function (ch) {
      return ch === '&' ? '&amp;' : ch === '"' ? '&quot;' : '&#39;';
    });
  }

  // ── Validation d'URL (allowlist de protocoles) ──────────────
  // Autorise : http, https, chemins relatifs (./ ../ / assets/…),
  // data:image/{png,jpeg,gif,webp}. Bloque : javascript:, vbscript:,
  // blob:, data:text/html, etc. Anti-bypass : retire les caractères
  // de contrôle/espaces utilisés pour masquer un protocole (java\tscript:).
  function sanitizeUrl(url) {
    if (url === null || url === undefined) return '';
    var u = String(url).trim();
    if (!u) return '';
    // Normalisation anti-bypass : retire contrôles + espaces internes.
    var normalized = u.replace(/[\u0000-\u0020\u007F\u00A0\u2028\u2029]/g, '');
    var m = normalized.match(/^([a-zA-Z][a-zA-Z0-9+.\-]*):/);
    if (m) {
      var scheme = m[1].toLowerCase();
      if (scheme === 'http' || scheme === 'https') return escapeAttrUrl(u);
      if (scheme === 'data' && /^data:image\/(png|jpe?g|gif|webp)/i.test(normalized)) return escapeAttrUrl(u);
      return ''; // protocole non autorisé → bloqué
    }
    // Pas de protocole → chemin relatif : autorisé (échappé pour l'attribut).
    return escapeAttrUrl(u);
  }

  // ── Anti-clickjacking ───────────────────────────────────────
  // GitHub Pages n'autorise pas d'en-têtes HTTP, donc `frame-ancestors`
  // (CSP) est impossible via <meta>. On utilise ce frame-bust en JS :
  // si la page est dans une iframe, on redirige le top-level vers elle.
  function frameBust() {
    try {
      if (window.top !== window.self) {
        window.top.location = window.self.location;
      }
    } catch (e) {
      // Origine croisée : on ne peut pas lire top, on force quand même.
      try { window.top.location = window.self.location; } catch (e2) { /* ignoré */ }
    }
  }

  // ── Exposition globale ──────────────────────────────────────
  window.escapeHtml = escapeHtml;
  window.escapeAttrUrl = escapeAttrUrl;
  window.sanitizeUrl = sanitizeUrl;
  window.esc = escapeHtml; // alias court pour les template literals

  // ── Démarrage anti-clickjacking ─────────────────────────────
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', frameBust);
  } else {
    frameBust();
  }
})();