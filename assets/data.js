
// ── LIGHTBOX ─────────────────────────────────────────────────
function openLightbox(src) {
  const lb = document.getElementById('lightbox');
  const img = document.getElementById('lightbox-img');
  if (!lb || !img || !src) return;
  img.src = sanitizeUrl(src);
  lb.classList.add('open');
  document.body.style.overflow = 'hidden';
}
function closeLightbox() {
  const lb = document.getElementById('lightbox');
  if (lb) lb.classList.remove('open');
  document.body.style.overflow = '';
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeLightbox(); });

/*! © 2026 Club AutoMoto 24/7 | ThomsFR | clubautomoto-247.pages.dev */
const REPO = 'clubautomoto247/clubautomoto-247';
const DATA_PATH = 'data/events.json';
const INSTA_URL = 'https://www.instagram.com/club.automoto.247';
const TODAY = new Date(); TODAY.setHours(0,0,0,0);

// ── LOAD DATA ────────────────────────────────────────────────
window._allEvents=[];

async function loadData() {
  try {
    const r = await fetch('data/events.json?v=' + Date.now());
    if (!r.ok) throw 0;
    return await r.json();
  } catch {
    try {
      const base = (window.location.pathname.match(/^(\/[^/]+)/) || ['','/'])[1];
      const r = await fetch(base + '/data/events.json');
      if (!r.ok) throw 0;
      return await r.json();
    } catch { return []; }
  }
}

// ── DATE UTILS ───────────────────────────────────────────────
function parseDate(s) { const [y,m,d] = s.split('-').map(Number); return new Date(y,m-1,d); }
const MONTHS_LONG  = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
const MONTHS_SHORT = ['Jan','Fév','Mar','Avr','Mai','Juin','Juil','Aoû','Sep','Oct','Nov','Déc'];
function fmtFull(s)  { const d = parseDate(s); return `${d.getDate()} ${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`; }
function fmtShort(s) { const d = parseDate(s); return { day: d.getDate(), month: MONTHS_SHORT[d.getMonth()] }; }

// ── FORMAT HOURS (supports multi-day) ────────────────────────
function fmtHours(hd, hf, dateDebut, dateFin) {
  // dateFin is optional - if different from dateDebut, show duration in days
  if (dateFin && dateFin !== dateDebut) {
    const d1 = parseDate(dateDebut), d2 = parseDate(dateFin);
    const days = Math.round((d2 - d1) / 86400000) + 1;
    const start = hd ? hd.replace(':','h') : '';
    return `${start ? '⏰ ' + start + ' → ' : ''}📅 ${days} jours`;
  }
  if (!hd) return '';
  return hd.replace(':','h') + (hf ? ' – ' + hf.replace(':','h') : '');
}

// ── EXPAND RASSEMBLEMENTS ────────────────────────────────────
function expandEvents(evts) {
  const out = [];
  evts.filter(e => e.publie !== false && e.type === 'rassemblement').forEach(e => {
    const dates = (e.dates && e.dates.length)
      ? e.dates
      : [{ date: e.date, heureDebut: e.heureDebut||'', heureFin: e.heureFin||'', dateFin: e.dateFin||'' }];
    dates.forEach((d, i) => {
      if (!d.date) return;
      const obj = parseDate(d.date);
      const df = d.dateFin||'';
      // For multi-day events: show if today is between dateDebut and dateFin (inclusive)
      if (df && df !== d.date) {
        const objFin = parseDate(df);
        if (objFin < TODAY) return; // event fully past
        // Use today as the "display date" if we're mid-event, otherwise use start date
        const displayObj = obj < TODAY ? TODAY : obj;
        const hd = d.heureDebut||'', hf = d.heureFin||'';
        const h = fmtHours(hd, hf, d.date, df);
        out.push({ ...e, _obj:displayObj, _str:d.date, _hd:hd, _hf:hf, _df:df, _h:h, _i:i, _tot:dates.length, _ongoing: obj < TODAY, _theme:d.theme||'', _theme_photo:d.theme_photo||'' });
      } else {
        if (obj < TODAY) return;
        const hd = d.heureDebut||'', hf = d.heureFin||'';
        const h = fmtHours(hd, hf, d.date, df);
        out.push({ ...e, _obj:obj, _str:d.date, _hd:hd, _hf:hf, _df:df, _h:h, _i:i, _tot:dates.length, _theme:d.theme||'', _theme_photo:d.theme_photo||'' });
      }
    });
  });
  return out.sort((a,b) => a._obj - b._obj);
}

function getWeekendEvents(evts) {
  const d = new Date(TODAY), dow = d.getDay();
  const toSat = dow <= 6 ? 6 - dow : 0;
  const sat = new Date(d); sat.setDate(d.getDate() + toSat); sat.setHours(0,0,0,0);
  const sun = new Date(sat); sun.setDate(sat.getDate() + 1); sun.setHours(23,59,59,999);
  return expandEvents(evts).filter(e => e._obj >= sat && e._obj <= sun);
}

// ── TARIF ────────────────────────────────────────────────────
function tarifBadgeClass(t) { return t==='gratuit'?'b-gratuit':t==='payant'?'b-payant':t==='mixte'?'b-mixte':''; }
function tarifLabel(t)      { return t==='gratuit'?'Gratuit':t==='payant'?'Payant':t==='mixte'?'Gratuit & Payant':''; }

// ── TIMING BADGE ─────────────────────────────────────────────
function timingBadge(e) {
  const diff = (e._obj - TODAY) / 86400000;
  if (diff === 0) return '<span class="ev-card-badge br b-today">Aujourd\'hui</span>';
  if (diff <= 7)  return '<span class="ev-card-badge br b-week">Cette semaine</span>';
  return '';
}

function recurTag(e) {
  return e._tot > 1
    ? `<span style="font-size:0.58rem;color:var(--txt-m);background:var(--surf3);padding:0.08rem 0.38rem;border-radius:4px;margin-left:0.3rem">${e._i+1}/${e._tot}</span>`
    : '';
}

// ── FAVORIS ──────────────────────────────────────────────────
function getFavs()   { try { return JSON.parse(localStorage.getItem('cam247_favs')||'[]'); } catch { return []; } }
function isFav(id)   { return getFavs().includes(id); }
function toggleFav(id, event) {
  if (event) { event.stopPropagation(); event.preventDefault(); }
  const favs = getFavs();
  const idx = favs.indexOf(id);
  if (idx >= 0) favs.splice(idx,1); else favs.push(id);
  localStorage.setItem('cam247_favs', JSON.stringify(favs));
  document.querySelectorAll(`[data-fav-id="${id}"]`).forEach(btn => {
    btn.classList.toggle('active', favs.includes(id));
    btn.title = favs.includes(id) ? 'Retirer des favoris' : 'Ajouter aux favoris';
  });
  showFavToast(favs.includes(id));
  if (typeof renderFavSection === 'function') renderFavSection();
}
function showFavToast(added) {
  document.querySelectorAll('.fav-toast').forEach(t => t.remove());
  const t = document.createElement('div');
  t.className = 'fav-toast';
  t.innerHTML = added ? '❤️ Ajouté aux favoris' : '🗑️ Retiré des favoris';
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2200);
}
function favBtn(id) {
  const active = isFav(id) ? 'active' : '';
  return `<button class="fav-btn-inline ${active}" data-fav-id="${id}" title="${isFav(id)?'Retirer des favoris':'Favori'}" onclick="toggleFav(${id},event)">♥</button>`;
}

// ── ICÔNES VÉHICULES (SVG contour, partagées site + kiosque) ──
// Rendu identique sur tous les appareils ; la couleur est héritée
// du texte du chip/badge (currentColor). Formes en <path> uniquement,
// réutilisées telles quelles pour le canvas (Path2D) de l'image de partage.
const VIC_CAR_SVG = '<svg class="vic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l1.6-3.8c.3-.7 1-1.2 1.8-1.2h7.2c.8 0 1.5.5 1.8 1.2L19 12"/><path d="M4.5 12H19.5A1.5 1.5 0 0 1 21 13.5V15A1.5 1.5 0 0 1 19.5 16.5H4.5A1.5 1.5 0 0 1 3 15V13.5A1.5 1.5 0 0 1 4.5 12Z"/><path d="M5.8 17.6a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0-3.4 0"/><path d="M14.8 17.6a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0-3.4 0"/></svg>';
const VIC_MOTO_SVG = '<svg class="vic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0"/><path d="M16 17a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0"/><path d="M5.5 17l4-6.5h5l4 6.5"/><path d="M9.5 10.5L8.5 8H11"/><path d="M14.5 10.5L16 7.5h2.5"/></svg>';
const VIC_CANVAS_PATHS = {
  car: [
    'M5 12l1.6-3.8c.3-.7 1-1.2 1.8-1.2h7.2c.8 0 1.5.5 1.8 1.2L19 12',
    'M4.5 12H19.5A1.5 1.5 0 0 1 21 13.5V15A1.5 1.5 0 0 1 19.5 16.5H4.5A1.5 1.5 0 0 1 3 15V13.5A1.5 1.5 0 0 1 4.5 12Z',
    'M5.8 17.6a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0-3.4 0',
    'M14.8 17.6a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0-3.4 0'
  ],
  moto: [
    'M3 17a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0',
    'M16 17a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0',
    'M5.5 17l4-6.5h5l4 6.5',
    'M9.5 10.5L8.5 8H11',
    'M14.5 10.5L16 7.5h2.5'
  ]
};
// Dessine une icône véhicule (viewBox 24x24) sur un contexte canvas.
function vicDraw(ctx, kind, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  const s = size / 24;
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  VIC_CANVAS_PATHS[kind].forEach(d => ctx.stroke(new Path2D(d)));
  ctx.restore();
}

// ── VEHICLE CHIPS ─────────────────────────────────────────────
function vehChips(e) {
  const hasVoit = (e.vehicules||[]).includes('Voitures');
  const hasMoto = (e.vehicules||[]).includes('Motos');
  const chips = [];
  // Voitures
  if (hasVoit && e.vehicules_anciens)  chips.push(`<span class="chip chip-ancien">${VIC_CAR_SVG} Anciennes</span>`);
  if (hasVoit && e.vehicules_modernes) chips.push(`<span class="chip chip-moderne">${VIC_CAR_SVG} Modernes</span>`);
  if (hasVoit && !e.vehicules_anciens && !e.vehicules_modernes) chips.push(`<span class="chip">${VIC_CAR_SVG} Voitures</span>`);
  // Motos
  if (hasMoto && e.vehicules_anciens)  chips.push(`<span class="chip chip-ancien">${VIC_MOTO_SVG} Anciennes</span>`);
  if (hasMoto && e.vehicules_modernes) chips.push(`<span class="chip chip-moderne">${VIC_MOTO_SVG} Modernes</span>`);
  if (hasMoto && !e.vehicules_anciens && !e.vehicules_modernes) chips.push(`<span class="chip">${VIC_MOTO_SVG} Motos</span>`);
  return chips;
}


// ── STORY INSTAGRAM (admin only) ─────────────────────────────
function generateStory(eventId, dateStr) {
  if (!localStorage.getItem('gh_token')) return; // admin only
  const e = (window._allEvents||[]).find(x => x.id === eventId);
  if (!e) { alert('Événement introuvable'); return; }
  const dates = e.dates?.length ? e.dates
    : [{date:e.date||dateStr,heureDebut:e.heureDebut||'',heureFin:e.heureFin||'',theme:e.theme||'',theme_photo:e.theme_photo||''}];
  const d = dates.find(x => x.date === dateStr) || dates[0];

  const W=1080, H=1920;
  const canvas = document.createElement('canvas');
  canvas.width=W; canvas.height=H;
  const ctx = canvas.getContext('2d');

  function rr(x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.quadraticCurveTo(x+w,y,x+w,y+r);ctx.lineTo(x+w,y+h-r);ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);ctx.lineTo(x+r,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-r);ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();}

  const draw = (flyerImg) => {
    // BG gradient
    const grad = ctx.createLinearGradient(0,0,W,H);
    grad.addColorStop(0,'#080611'); grad.addColorStop(0.5,'#0d0a18'); grad.addColorStop(1,'#080611');
    ctx.fillStyle=grad; ctx.fillRect(0,0,W,H);
    // Glows
    [['rgba(139,107,181,0.28)',900,250,620],['rgba(100,70,160,0.18)',160,1700,480]].forEach(([c,x,y,r])=>{
      const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,c);g.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    });

    // FLYER IMAGE
    if(flyerImg){
      const fw=1000,fh=760,fx=40,fy=150;
      const scale=Math.max(fw/flyerImg.width,fh/flyerImg.height);
      const sw=flyerImg.width*scale,sh=flyerImg.height*scale;
      ctx.save();rr(fx,fy,fw,fh,28);ctx.clip();
      ctx.drawImage(flyerImg,(fw-sw)/2+fx,(fh-sh)/2+fy,sw,sh);
      ctx.restore();
      // Bottom fade
      const fg=ctx.createLinearGradient(0,700,0,910);fg.addColorStop(0,'rgba(8,6,17,0)');fg.addColorStop(1,'rgba(8,6,17,0.9)');
      ctx.save();rr(fx,fy,fw,fh,28);ctx.clip();ctx.fillStyle=fg;ctx.fillRect(fx,fy,fw,fh);ctx.restore();
    } else {
      ctx.save();rr(40,150,1000,760,28);ctx.clip();
      ctx.fillStyle='rgba(139,107,181,0.07)';ctx.fill();
      for(let i=0;i<W;i+=44){ctx.strokeStyle='rgba(139,107,181,0.05)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(i,150);ctx.lineTo(i,910);ctx.stroke();}
      ctx.restore();
      ctx.font='180px serif';ctx.textAlign='center';ctx.fillStyle='rgba(168,136,212,0.15)';ctx.fillText('🏁',W/2,590);
    }

    // HANDLE
    ctx.font='500 38px Outfit,sans-serif';ctx.fillStyle='rgba(255,255,255,0.55)';ctx.textAlign='center';ctx.fillText('@club.automoto.247',W/2,100);
    ctx.fillStyle='#A888D4';ctx.beginPath();ctx.arc(W/2,132,5,0,Math.PI*2);ctx.fill();

    // DATE
    const dObj=parseDate(d.date);
    const DAYS=['DIMANCHE','LUNDI','MARDI','MERCREDI','JEUDI','VENDREDI','SAMEDI'];
    const MTHS=['JANVIER','FÉVRIER','MARS','AVRIL','MAI','JUIN','JUILLET','AOÛT','SEPTEMBRE','OCTOBRE','NOVEMBRE','DÉCEMBRE'];
    const dayLbl=DAYS[dObj.getDay()];
    const dateLbl=`${dObj.getDate()} ${MTHS[dObj.getMonth()]} ${dObj.getFullYear()}`;
    ctx.save();ctx.fillStyle='#A888D4';rr(40,940,ctx.measureText ? 320:300,78,16);
    ctx.font='bold 32px Syne,sans-serif';ctx.textAlign='left';
    const dw=ctx.measureText(dayLbl).width+60;rr(40,940,dw,78,16);ctx.fill();
    ctx.fillStyle='#fff';ctx.fillText(dayLbl,70,990);ctx.restore();
    ctx.font='bold 56px Syne,sans-serif';ctx.fillStyle='#fff';ctx.textAlign='left';ctx.fillText(dateLbl,40,1090);

    // TITRE / THÈME
    const titre=(d.theme||e.titre||'').toUpperCase();
    ctx.font='bold 90px Syne,sans-serif';ctx.fillStyle='#A888D4';ctx.textAlign='left';
    const words=titre.split(' ');let line='',lines=[];
    for(const w of words){const t=line+(line?' ':'')+w;if(ctx.measureText(t).width>1000&&line){lines.push(line);line=w;}else line=t;}
    lines.push(line);
    lines.slice(0,3).forEach((l,i)=>ctx.fillText(l,40,1220+i*105));

    // LIEU
    ctx.font='500 52px Outfit,sans-serif';ctx.fillStyle='rgba(255,255,255,0.75)';ctx.fillText(`📍 ${esc(e.ville)} · ${esc(e.departement)}`,40,1570);

    // HORAIRES
    if(d.heureDebut){
      const hStr=d.heureDebut.replace(':','h')+(d.heureFin?' – '+d.heureFin.replace(':','h'):'');
      ctx.font='400 46px Outfit,sans-serif';ctx.fillStyle='rgba(255,255,255,0.5)';ctx.fillText(`⏰ ${hStr}`,40,1650);
    }

    // CHIPS VÉHICULES (icônes SVG dessinées au trait via Path2D)
    const chips=[];
    const hv=e.vehicules||[];
    if(hv.includes('Voitures')){
      if(e.vehicules_anciens)chips.push({i:'car',t:'Anciennes'});
      if(e.vehicules_modernes)chips.push({i:'car',t:'Modernes'});
      if(!e.vehicules_anciens&&!e.vehicules_modernes)chips.push({i:'car',t:'Voitures'});
    }
    if(hv.includes('Motos')){
      if(e.vehicules_anciens)chips.push({i:'moto',t:'Anciennes'});
      if(e.vehicules_modernes)chips.push({i:'moto',t:'Modernes'});
      if(!e.vehicules_anciens&&!e.vehicules_modernes)chips.push({i:'moto',t:'Motos'});
    }
    ctx.font='bold 34px Outfit,sans-serif';
    let cx=40;
    chips.forEach(c=>{
      const tw=ctx.measureText(c.t).width;
      const cw=tw+78; // 44 de marge + 32 pour l'icône
      ctx.fillStyle='rgba(139,107,181,0.18)';rr(cx,1700,cw,56,12);ctx.fill();
      ctx.strokeStyle='rgba(139,107,181,0.35)';ctx.lineWidth=1.5;rr(cx,1700,cw,56,12);ctx.stroke();
      vicDraw(ctx,c.i,cx+16,1712,32,'#A888D4');
      ctx.fillStyle='#A888D4';ctx.fillText(c.t,cx+56,1737);cx+=cw+20;
    });

    // TARIF
    const tLabel=e.tarif==='gratuit'?'GRATUIT':e.tarif==='payant'?'PAYANT':'MIXTE';
    const tColor=e.tarif==='gratuit'?'#4ade80':e.tarif==='payant'?'#f87171':'#fb923c';
    ctx.font='bold 34px Syne,sans-serif';const tw=ctx.measureText(tLabel).width;
    ctx.fillStyle=tColor+'22';rr(W-tw-90,940,tw+50,70,14);ctx.fill();
    ctx.strokeStyle=tColor+'55';ctx.lineWidth=2;rr(W-tw-90,940,tw+50,70,14);ctx.stroke();
    ctx.fillStyle=tColor;ctx.textAlign='right';ctx.fillText(tLabel,W-55,988);

    // URL
    ctx.font='400 36px Outfit,sans-serif';ctx.fillStyle='rgba(168,136,212,0.5)';ctx.textAlign='center';ctx.fillText('clubautomoto-247.pages.dev',W/2,1880);

    // TÉLÉCHARGEMENT
    const a=document.createElement('a');
    a.download=`story-${(e.titre||'event').replace(/\s+/g,'-').toLowerCase()}-${d.date}.jpg`;
    a.href=canvas.toDataURL('image/jpeg',0.92);
    document.body.appendChild(a);a.click();setTimeout(()=>a.remove(),300);
  };

  const src=d.theme_photo||e.flyer;
  if(src){const img=new Image();img.crossOrigin='anonymous';img.onload=()=>draw(img);img.onerror=()=>draw(null);img.src=src;}
  else draw(null);
}

// ── DISCLAIMER ───────────────────────────────────────────────
const DISCLAIMER = `<div class="modal-disclaimer"><span class="modal-disclaimer-icon">⚠️</span><p><strong>Notification</strong> - Club AutoMoto 24/7 ne pourra être tenu responsable en cas de modification, report ou annulation d'une manifestation, ni en cas d'erreur ou d'obsolescence des informations publiées (horaires, tarifs, adresses, etc.). Veuillez vérifier ces informations auprès des organisateurs avant de vous déplacer.</p></div>`;

// ── RASSO CARD ───────────────────────────────────────────────
function evCardHTML(e) {
  const chips = vehChips(e);
  return `
  <div class="ev-card" onclick="openModal(${e.id},'${escapeAttrUrl(e._str)}')" >
    <div class="ev-card-img">
      ${(e._theme_photo||e.flyer) ? `<img src="${sanitizeUrl(e._theme_photo||e.flyer)}" alt="${esc(e.titre)}" loading="lazy" style="object-position:${e._theme_photo?'center center':(esc(e.flyer_position)||'center center')}">` : '🏁'}
      <span class="ev-card-badge tr b-rasso">Rasso.</span>
      <span class="ev-card-badge tl ${tarifBadgeClass(e.tarif)}">${tarifLabel(e.tarif)}</span>
      ${timingBadge(e)}
    </div>
    <div class="ev-card-body">
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:0.5rem">
        <div>
          <div class="ev-card-date">${fmtFull(e._str)}${recurTag(e)}</div>
          <div class="ev-card-title">${esc(e.titre)}</div>
        </div>
        ${favBtn(e.id)}
      </div>
      <div class="ev-card-loc">📍 ${esc(e.ville)} · ${esc(e.departement)}</div>
      ${chips.length ? `<div style="display:flex;flex-wrap:wrap;gap:0.25rem;margin-top:0.2rem">${chips.join('')}</div>` : ''}
      <div class="ev-card-footer">
        <span class="ev-card-time">${e._df && e._df !== e._str ? (e._ongoing ? '🔴 En cours · jusqu\'au ' + fmtFull(e._df) : '📅 ' + fmtFull(e._str) + ' → ' + fmtFull(e._df)) : e._h ? '⏰ ' + esc(e._h) : ''}</span>
        <span class="ev-card-arrow">Détails →</span>
      </div>
    </div>
  </div>`;
}

// ── MUSÉE CARD ───────────────────────────────────────────────
// Teaser tarif pour les cartes site : « À partir de X€ » (prix le plus
// bas des formules). La carte entière ouvre la modale qui liste TOUTES
// les offres - le teaser donne juste l'ordre de grandeur.
function tarifTeaser(e) {
  const arr = Array.isArray(e.tarifs) ? e.tarifs.filter(t => t && t.prix) : [];
  if (!arr.length) return '';
  const nums = arr.map(t => {
    const m = String(t.prix).match(/(\d+(?:[.,]\d+)?)/);
    return m ? parseFloat(m[1].replace(',', '.')) : NaN;
  }).filter(n => !isNaN(n));
  if (!nums.length) return '';
  const min = Math.min(...nums);
  const minStr = (min % 1 === 0 ? String(min) : min.toFixed(2).replace('.', ',')) + '€';
  return `🎟️ À partir de ${minStr}${arr.length > 1 ? ` · ${arr.length} formules` : ''}`;
}

function museeCardHTML(e) {
  return `
  <div class="ev-card" onclick="openMuseeModal(${e.id})">
    <div class="ev-card-img">
      ${e.flyer ? `<img src="${sanitizeUrl(e.flyer)}" alt="${esc(e.titre)}" loading="lazy" style="object-position:${esc(e.flyer_position)||'center center'}">` : '🏛️'}
      <span class="ev-card-badge tr b-musee">Musée</span>
    </div>
    <div class="ev-card-body">
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:0.5rem"><div class="ev-card-title" style="flex:1">${esc(e.titre)}</div>${favBtn(e.id)}</div>
      <div class="ev-card-loc">📍 ${esc(e.ville)} · ${esc(e.departement)}</div>
      ${e.accroche ? `<div style="font-size:0.78rem;color:var(--txt-d);font-style:italic;line-height:1.4">${esc(e.accroche)}</div>` : ''}
      ${(() => { const t = tarifTeaser(e); return t ? `<div class="ev-card-tarif">${t}</div>` : ''; })()}
      <div class="ev-card-footer"><span></span><span class="ev-card-arrow">Découvrir →</span></div>
    </div>
  </div>`;
}

// ── LOISIR CARD ──────────────────────────────────────────────
function loisirCardHTML(e) {
  return `
  <div class="ev-card" onclick="openLoisirModal(${e.id})">
    <div class="ev-card-img">
      ${e.flyer ? `<img src="${sanitizeUrl(e.flyer)}" alt="${esc(e.titre)}" loading="lazy" style="object-position:${esc(e.flyer_position)||'center center'}">` : '🎯'}
      <span class="ev-card-badge tr b-loisir">Loisir</span>
      ${e.type_loisir ? `<span class="ev-card-badge tl b-loisir">${esc(e.type_loisir)}</span>` : ''}
    </div>
    <div class="ev-card-body">
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:0.5rem"><div class="ev-card-title" style="flex:1">${esc(e.titre)}</div>${favBtn(e.id)}</div>
      <div class="ev-card-loc">📍 ${esc(e.ville)} · ${esc(e.departement)}</div>
      ${e.accroche ? `<div style="font-size:0.78rem;color:var(--txt-d);font-style:italic;line-height:1.4">${esc(e.accroche)}</div>` : ''}
      ${(() => { const t = tarifTeaser(e); return t ? `<div class="ev-card-tarif">${t}</div>` : ''; })()}
      <div class="ev-card-footer"><span class="ev-card-time">${esc(e.type_loisir)||''}</span><span class="ev-card-arrow">Découvrir →</span></div>
    </div>
  </div>`;
}

// ── PRO CARD ──────────────────────────────────────────────────
// Fiche « professionnel » (garages, pièces, équipement, circuits...) :
// même carte que les loisirs, badge doré « Pro » + type_pro.
function proCardHTML(e) {
  return `
  <div class="ev-card" onclick="openProModal(${e.id})">
    <div class="ev-card-img">
      ${e.flyer ? `<img src="${sanitizeUrl(e.flyer)}" alt="${esc(e.titre)}" loading="lazy" style="object-position:${esc(e.flyer_position)||'center center'}">` : '🧰'}
      <span class="ev-card-badge tr b-pro">Pro</span>
      ${e.type_pro ? `<span class="ev-card-badge tl b-pro">${esc(e.type_pro)}</span>` : ''}
    </div>
    <div class="ev-card-body">
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:0.5rem"><div class="ev-card-title" style="flex:1">${esc(e.titre)}</div>${favBtn(e.id)}</div>
      <div class="ev-card-loc">📍 ${esc(e.ville)} · ${esc(e.departement)}</div>
      ${e.accroche ? `<div style="font-size:0.78rem;color:var(--txt-d);font-style:italic;line-height:1.4">${esc(e.accroche)}</div>` : ''}
      ${(() => { const t = tarifTeaser(e); return t ? `<div class="ev-card-tarif">${t}</div>` : ''; })()}
      <div class="ev-card-footer"><span class="ev-card-time">${esc(e.type_pro)||''}</span><span class="ev-card-arrow">Découvrir →</span></div>
    </div>
  </div>`;
}

// ── LIST ITEM ────────────────────────────────────────────────
function evListHTML(e) {
  const d = fmtShort(e._str);
  return `
  <div class="ev-list-item" onclick="openModal(${e.id},'${escapeAttrUrl(e._str)}')">
    <div class="eli-date"><div class="eli-day">${d.day}</div><div class="eli-month">${d.month}</div></div>
    <div class="eli-info">
      <h4>${esc(e.titre)}${recurTag(e)}</h4>
      <span>📍 ${esc(e.ville)} · ${esc(e.departement)}${e._h ? ' · ⏰ '+esc(e._h) : ''}</span>
    </div>
    <div class="eli-right">
      <span class="modal-badge ${tarifBadgeClass(e.tarif)}">${tarifLabel(e.tarif)}</span>
      ${favBtn(e.id)}
    </div>
  </div>`;
}

// ── LIST ITEMS: MUSÉE & LOISIR ───────────────────────────────
// Pas de date pour ces types : la 1re colonne affiche une icône + un
// libellé à la place du jour/mois, et la colonne de droite porte le
// badge de type (pour les loisirs) au lieu du badge tarif.
function museeListHTML(e) {
  return `
  <div class="ev-list-item" onclick="openMuseeModal(${e.id})">
    <div class="eli-date"><div class="eli-day" style="font-size:1.3rem;line-height:1.2">🏛️</div><div class="eli-month">Musée</div></div>
    <div class="eli-info">
      <h4>${esc(e.titre)}</h4>
      <span>📍 ${esc(e.ville)} · dép. ${esc(e.departement)}</span>
    </div>
    <div class="eli-right">
      <span class="modal-badge b-musee">Musée</span>
      ${favBtn(e.id)}
    </div>
  </div>`;
}

function loisirListHTML(e) {
  return `
  <div class="ev-list-item" onclick="openLoisirModal(${e.id})">
    <div class="eli-date"><div class="eli-day" style="font-size:1.3rem;line-height:1.2">🎯</div><div class="eli-month">Loisir</div></div>
    <div class="eli-info">
      <h4>${esc(e.titre)}</h4>
      <span>📍 ${esc(e.ville)} · dép. ${esc(e.departement)}</span>
    </div>
    <div class="eli-right">
      ${e.type_loisir ? `<span class="modal-badge b-loisir">${esc(e.type_loisir)}</span>` : ''}
      ${favBtn(e.id)}
    </div>
  </div>`;
}

function proListHTML(e) {
  return `
  <div class="ev-list-item" onclick="openProModal(${e.id})">
    <div class="eli-date"><div class="eli-day" style="font-size:1.3rem;line-height:1.2">🧰</div><div class="eli-month">Pro</div></div>
    <div class="eli-info">
      <h4>${esc(e.titre)}</h4>
      <span>📍 ${esc(e.ville)} · dép. ${esc(e.departement)}</span>
    </div>
    <div class="eli-right">
      ${e.type_pro ? `<span class="modal-badge b-pro">${esc(e.type_pro)}</span>` : ''}
      ${favBtn(e.id)}
    </div>
  </div>`;
}

// ── PHOTOS GRID ──────────────────────────────────────────────
function photosGrid(photos) {
  const p = (photos||[]).filter(Boolean);
  if (!p.length) return '';
  return `<div class="modal-row"><div class="modal-icon">📷</div><div class="modal-wrap"><div class="modal-label">Photos</div>
    <div class="modal-photos">${p.map(src => `<img class="modal-photo" src="${sanitizeUrl(src)}" alt="" loading="lazy" onclick="openLightbox('${escapeAttrUrl(src)}')">`).join('')}</div>
  </div></div>`;
}

// ── HORAIRES (partagés : fiches du site + kiosque) ────────────
// Source unique de vérité pour l'analyse des horaires, réutilisée par :
//  - les modales musée / loisir du site (dmHorairesBlockHTML ci-dessous)
//  - le kiosque : fiche compacte (horaire du jour) et vue « tous les
//    horaires » (kiosk.js - les fonctions kp* délèguent vers dm*).
// Formats gérés :
//  - tableau admin : [{jour, ouverture, fermeture, ferme}]
//  - texte libre : motifs « Lun-Ven 14h-22h · Sam 10h-0h » (avec étiquettes
//    type « Vacances scolaires : ... » et notes entre parenthèses), sinon
//    repli en texte brut.
const DM_JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const DM_DAY_IDX = { lun: 0, mar: 1, mer: 2, jeu: 3, ven: 4, sam: 5, dim: 6 };
DM_JOURS.forEach((j, i) => { DM_DAY_IDX[j.slice(0, 3).toLowerCase()] = i; });
const DM_DAY_RE = '(Lundi|Mardi|Mercredi|Jeudi|Vendredi|Samedi|Dimanche|Lun|Mar|Mer|Jeu|Ven|Sam|Dim)';

function dmDayIdx(tok) { return DM_DAY_IDX[String(tok).slice(0, 3).toLowerCase()]; }
// Index du jour actuel : 0 = lundi ... 6 = dimanche
function dmTodayIdx() { return (new Date().getDay() + 6) % 7; }

// Analyse des horaires en une structure unique :
//  - {type:'rows', rows:[{jour, idx, heures, ferme}]}  tableau admin
//  - {type:'segs', segs:[{label, jours, idxA, idxB, heures, note}], freeLines}
//  - {type:'free', text}                                texte non parsable
function dmParseHoraires(h) {
  if (!h) return null;

  // ── Format tableau (admin) : une ligne par jour ──
  if (Array.isArray(h)) {
    return {
      type: 'rows',
      rows: h.map((r, i) => {
        const idx = DM_JOURS.indexOf(r.jour) >= 0 ? DM_JOURS.indexOf(r.jour) : i;
        return {
          jour: r.jour || DM_JOURS[idx] || '',
          idx,
          heures: r.ferme ? '' : `${r.ouverture || '?'} - ${r.fermeture || '?'}`,
          ferme: !!r.ferme
        };
      })
    };
  }

  // ── Texte libre : parsing en segments « jours + heures » ──
  const segs = [];
  const freeLines = [];
  String(h).split(/\n+/).forEach(line => {
    line = line.trim();
    if (!line) return;
    // Étiquette en tête éventuelle : « Vacances scolaires : ... »
    let label = '', rest = line;
    const lm = line.match(/^([^:]{2,40}):\s*(.+)$/);
    if (lm && !new RegExp(DM_DAY_RE, 'i').test(lm[1])) { label = lm[1].trim(); rest = lm[2]; }
    const lineSegs = [];
    rest.split(/\s*[·;]\s*/).forEach(part => {
      part = part.trim();
      if (!part) return;
      // Note entre parenèses en fin de segment
      let note = '';
      const nm = part.match(/\(([^)]+)\)\s*$/);
      if (nm) { note = nm[1].trim(); part = part.replace(/\s*\([^)]+\)\s*$/, '').trim(); }
      const m = part.match(new RegExp('^' + DM_DAY_RE + '(?:\\s*[-àa ]\\s*' + DM_DAY_RE + ')?\\s*:?\\s*(.+)$', 'i'));
      if (m && m[3]) {
        lineSegs.push({
          label,
          jours: m[1] + (m[2] ? '-' + m[2] : ''),
          idxA: dmDayIdx(m[1]),
          idxB: m[2] != null ? dmDayIdx(m[2]) : null,
          heures: m[3].trim(),
          note
        });
      }
    });
    if (lineSegs.length) segs.push(...lineSegs);
    else freeLines.push(line); // ligne entière non parsable : repli texte
  });
  if (!segs.length) return { type: 'free', text: String(h) };
  return { type: 'segs', segs, freeLines };
}

// Un segment couvre-t-il le jour `day` ? (plage avec ou sans passage
// semaine ; idxB null = jour unique)
function dmSegCovers(s, day) {
  if (s.idxA == null) return false;
  return s.idxB == null ? day === s.idxA
    : (s.idxA <= s.idxB ? day >= s.idxA && day <= s.idxB : day >= s.idxA || day <= s.idxB);
}

// Jours couverts par une plage « Lun-Ven » (avec passage semaine :
// « Ven-Lun » inclut Ven, Sam, Dim, Lun). idxB null = jour unique.
function dmRangeDays(a, b) {
  if (a == null) return [];
  if (b == null) return [a];
  const days = [];
  if (a <= b) { for (let i = a; i <= b; i++) days.push(i); }
  else { for (let i = a; i < 7; i++) days.push(i); for (let i = 0; i <= b; i++) days.push(i); }
  return days;
}

// Horaire du jour (texte) à partir d'une structure parsée, '' si fermé.
function dmHorairesToday(p) {
  if (!p) return '';
  const today = dmTodayIdx();
  if (p.type === 'rows') {
    const r = p.rows.find(x => x.idx === today);
    return (r && !r.ferme) ? r.heures : '';
  }
  if (p.type === 'segs') {
    const distinct = [];
    p.segs.forEach(s => {
      if (dmSegCovers(s, today) && distinct.indexOf(s.heures) === -1) distinct.push(s.heures);
    });
    return distinct.join(' · ');
  }
  return '';
}

// Grille « tous les horaires » jour par jour (plages dépliées, jour
// actuel surligné). Partagée : `pfx` = préfixe de classes ('dm-h' côté
// site, 'kp-h' côté kiosque). Le texte non parsable est affiché tel
// quel. `h` = horaires bruts (tableau ou texte).
function dmHorairesGridHTML(h, pfx) {
  const p = dmParseHoraires(h);
  if (!p) return `<div class="${pfx}-full-empty">Aucun horaire renseigné.</div>`;
  const today = dmTodayIdx();

  if (p.type === 'free') {
    return `<div class="${pfx}-full"><div class="${pfx}-free ${pfx}-free-full">${esc(p.text)}</div></div>`;
  }

  let html = `<div class="${pfx}-full"><div class="${pfx}-grid ${pfx}-grid-full">`;
  if (p.type === 'rows') {
    p.rows.forEach(r => {
      const heures = r.ferme ? `<span class="${pfx}-ferme">Fermé</span>` : esc(r.heures);
      html += `<div class="${pfx}-row${r.idx === today ? ' ' + pfx + '-today' : ''}"><span class="${pfx}-jour">${esc(r.jour)}</span><span class="${pfx}-heure">${heures}</span></div>`;
    });
    html += '</div></div>';
    return html;
  }
  let lastLabel = null;
  p.segs.forEach(s => {
    if (s.label && s.label !== lastLabel) html += `<div class="${pfx}-label">${esc(s.label)}</div>`;
    lastLabel = s.label;
    const days = dmRangeDays(s.idxA, s.idxB);
    if (days.length) {
      days.forEach(d => {
        html += `<div class="${pfx}-row${d === today ? ' ' + pfx + '-today' : ''}"><span class="${pfx}-jour">${DM_JOURS[d]}</span><span class="${pfx}-heure">${esc(s.heures)}</span></div>`;
      });
    } else {
      // Jours non reconnus : texte brut du segment
      html += `<div class="${pfx}-row"><span class="${pfx}-jour">${esc(s.jours)}</span><span class="${pfx}-heure">${esc(s.heures)}</span></div>`;
    }
    if (s.note) html += `<div class="${pfx}-note">(${esc(s.note)})</div>`;
  });
  html += '</div>';
  if (p.freeLines.length) html += `<div class="${pfx}-free ${pfx}-free-full">${esc(p.freeLines.join('\n'))}</div>`;
  html += '</div>';
  return html;
}

// Bloc horaires des fiches musée / loisir du site : ligne « Aujourd'hui :
// X » (ou « Fermé aujourd'hui ») + dépliage natif <details> « tous les
// horaires » jour par jour, jour actuel surligné. Le texte libre non
// décomposable est affiché tel quel (pas de jour à dégager). `lien` =
// lien externe d'horaires officiels éventuel (musée).
function dmHorairesBlockHTML(h, lien) {
  const p = dmParseHoraires(h);
  if (!p) return '';
  const lienHTML = lien ? `<a class="dm-h-lien" href="${sanitizeUrl(lien)}" target="_blank" rel="noopener">Horaires complets →</a>` : '';
  // Texte libre : affiché directement, sans dépliage.
  if (p.type === 'free') {
    return `<div class="dm-h-free">${esc(p.text)}</div>${lienHTML}`;
  }
  const val = dmHorairesToday(p);
  const sum = val
    ? `<span class="dm-h-today">🕐 Aujourd'hui : <b>${esc(val)}</b></span>`
    : `<span class="dm-h-today">🕐 <b class="dm-h-ferme">Fermé aujourd'hui</b></span>`;
  return `<details class="dm-horaires"><summary class="dm-h-sum">${sum}<span class="dm-h-more"></span></summary>${dmHorairesGridHTML(h, 'dm-h')}</details>${lienHTML}`;
}


// ── LINKIFY ──────────────────────────────────────────────────
// Converts URLs in text to clickable links
function linkify(text) {
  if (!text) return '';
  // Anti-XSS : on échappe le texte AVANT d'insérer les <a>.
  return escapeHtml(String(text)).replace(
    /(https?:\/\/[^\s<>"]+)/g,
    '<a href="$1" target="_blank" rel="noopener" style="color:var(--mauve-l);text-decoration:underline;word-break:break-all">$1</a>'
  );
}

// ── ANIMATIONS ───────────────────────────────────────────────
function animationsHTML(e) {
  const items = [
    {key:'restauration', icon:'🍔', label:'Restauration & buvette', dk:'restauration_detail'},
    {key:'show',         icon:'🔥', label:'Show',                   dk:'show_detail'},
    {key:'afterwork_dj', icon:'🎧', label:'Afterwork / DJ',         dk:'afterwork_dj_detail'},
    {key:'animations',   icon:'🎉', label:'Animations',             dk:'animations_detail'},
    {key:'balade',       icon:'🗺️', label:'Balade',                 dk:'balade_detail'},
  ].filter(it => e[it.key]);
  if (!items.length) return '';
  return `<div class="modal-row"><div class="modal-icon">✨</div><div class="modal-wrap"><div class="modal-label">Animations & services</div><div class="modal-value">
    ${items.map(it => `<div style="margin-bottom:0.4rem"><span style="font-weight:600">${it.icon} ${it.label}</span>${e[it.dk]?`<div style="font-size:0.78rem;color:var(--txt-d);margin-top:0.1rem;padding-left:1.4rem">${linkify(e[it.dk])}</div>`:''}</div>`).join('')}
  </div></div></div>`;
}

// ── BUILD MODAL: RASSEMBLEMENT ────────────────────────────────
function buildModal(id, ds, allEvents) {
  const e = allEvents.find(x => x.id === id);
  if (!e) return '';
  const dates = (e.dates && e.dates.length
    ? e.dates
    : [{date:e.date, heureDebut:e.heureDebut||'', heureFin:e.heureFin||'', dateFin:e.dateFin||''}]
  ).filter(d => parseDate(d.date) >= TODAY);
  // Support single string OR array for instagram/facebook - normalisation
  // robuste : les données historiques peuvent contenir plusieurs URLs
  // séparées par des virgules dans une seule valeur.
  const dmSocials = v => (Array.isArray(v) ? v : (v ? [v] : []))
    .flatMap(s => String(s).split(',')).map(s => s.trim()).filter(Boolean)
    .filter((u, i, a) => a.indexOf(u) === i);
  const instaArr = dmSocials(e.instagram);
  const fbArr    = dmSocials(e.facebook);
  const links = [
    ...instaArr.map((url,i) => `<a href="${sanitizeUrl(url)}" target="_blank">Instagram${instaArr.length>1?' '+(i+1):''}</a>`),
    ...fbArr.map((url,i)    => `<a href="${sanitizeUrl(url)}" target="_blank">Facebook${fbArr.length>1?' '+(i+1):''}</a>`),
    e.site && `<a href="${sanitizeUrl(e.site)}" target="_blank">Site web</a>`,
  ].filter(Boolean);
  // Waze : lien direct si enregistré, sinon recherche auto depuis le lieu
  // + la ville (même logique que la fiche compacte du kiosque).
  const dmWaze = sanitizeUrl(e.waze) || (() => {
    const q = [e.localisation_detail, e.ville].filter(Boolean).join(', ');
    return q ? `https://www.waze.com/ul?q=${encodeURIComponent(q)}` : '';
  })();
  // Collaborateurs (événement organisé à 2 ou plus) : leurs comptes sociaux
  // sont ajoutés à la suite des comptes principaux dans la ligne Contact.
  const dmCollabs = (Array.isArray(e.collaborateurs) ? e.collaborateurs : []).filter(Boolean);
  const collabChips = dmCollabs.map(c => {
    const nom = c.nom ? ` - ${esc(c.nom)}` : '';
    return [
      c.instagram ? `<a href="${sanitizeUrl(c.instagram)}" target="_blank" rel="noopener" class="contact-social-btn contact-insta">📷 Instagram${nom}</a>` : '',
      c.facebook  ? `<a href="${sanitizeUrl(c.facebook)}"  target="_blank" rel="noopener" class="contact-social-btn contact-fb">👥 Facebook${nom}</a>` : '',
    ].join('');
  }).join('');
  const chips = vehChips(e);
  const ageBadges = [
    e.vehicules_anciens  && '<span class="modal-badge b-ancien">Anciennes</span>',
    e.vehicules_modernes && '<span class="modal-badge b-moderne">Modernes</span>',
  ].filter(Boolean).join('');

  return `
    <div class="modal-handle"></div>
    ${(e._theme_photo||e.flyer) ? `<img class="modal-img" src="${sanitizeUrl(e._theme_photo||e.flyer)}" alt="${esc(e.titre)}" onclick="openLightbox('${escapeAttrUrl(e._theme_photo||e.flyer)}')" style="object-position:${e._theme_photo?'center center':(esc(e.flyer_position)||'center center')}">` : '<div class="modal-placeholder">🏁</div>'}
    <div class="modal-body">
      <div class="modal-badges">
        <span class="modal-badge b-rasso">Rassemblement</span>
        ${tarifLabel(e.tarif) ? `<span class="modal-badge ${tarifBadgeClass(e.tarif)}">🎟️ ${tarifLabel(e.tarif)}</span>` : ''}
        ${ageBadges}
        ${e.visite?'<span class="modal-badge b-verifie">✅ Vérifié</span>':''}
      </div>
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:1rem">
        <div class="modal-title" style="margin-bottom:0">${esc(e.titre)}</div>
        <button class="fav-btn ${isFav(e.id)?'active':''}" data-fav-id="${e.id}" onclick="toggleFav(${e.id},event)" style="position:static;flex-shrink:0;margin-top:0.2rem" title="${isFav(e.id)?'Retirer des favoris':'Ajouter aux favoris'}">❤</button>
      </div>
      ${dates.length ? `
      <div style="margin:1rem 0">
        <div style="font-size:0.62rem;color:var(--mauve-l);letter-spacing:0.14em;text-transform:uppercase;font-weight:600;margin-bottom:0.5rem">📅 ${dates.length>1?'Prochaines dates':'Date'}</div>
        <div class="modal-dates-list" id="dates-list-${e.id}">
          ${dates.slice(0,5).map(d => {
            const isToday = parseDate(d.date).getTime() === TODAY.getTime();
            const h = fmtHours(d.heureDebut||'', d.heureFin||'', d.date, d.dateFin||'');
            return `<div class="modal-date-row" style="display:flex;align-items:center;gap:0.6rem">${d.theme_photo?`<img src="${sanitizeUrl(d.theme_photo)}" alt="" style="width:48px;height:48px;object-fit:cover;border-radius:6px;flex-shrink:0;cursor:pointer" onclick="openLightbox('${escapeAttrUrl(d.theme_photo)}')">`:''}<div style="flex:1"><div class="modal-date-main">${fmtFull(d.date)}${d.dateFin && d.dateFin!==d.date ? ' → '+fmtFull(d.dateFin):''}</div>${d.theme?`<div class="modal-date-theme">🎨 ${esc(d.theme)}</div>`:''} ${h?`<div class="modal-date-time">⏰ ${esc(h)}</div>`:''}</div>${isToday?'<span class="modal-date-today">Aujourd\'hui</span>':''}</div>`;
          }).join('')}
        </div>
        ${dates.length > 5 ? `
        <div id="dates-more-${e.id}" style="display:none">
          <div class="modal-dates-list">
            ${dates.slice(5).map(d => {
              const isToday = parseDate(d.date).getTime() === TODAY.getTime();
              const h = fmtHours(d.heureDebut||'', d.heureFin||'', d.date, d.dateFin||'');
              return `<div class="modal-date-row" style="display:flex;align-items:center;gap:0.6rem">${d.theme_photo?`<img src="${sanitizeUrl(d.theme_photo)}" alt="" style="width:48px;height:48px;object-fit:cover;border-radius:6px;flex-shrink:0;cursor:pointer" onclick="openLightbox('${escapeAttrUrl(d.theme_photo)}')">`:''}<div style="flex:1"><div class="modal-date-main">${fmtFull(d.date)}${d.dateFin && d.dateFin!==d.date ? ' → '+fmtFull(d.dateFin):''}</div>${d.theme?`<div class="modal-date-theme">🎨 ${esc(d.theme)}</div>`:''} ${h?`<div class="modal-date-time">⏰ ${esc(h)}</div>`:''}</div>${isToday?'<span class="modal-date-today">Aujourd\'hui</span>':''}</div>`;
            }).join('')}
          </div>
        </div>
        <button class="dates-toggle-btn" onclick="
          const m=document.getElementById('dates-more-${e.id}');
          const b=this;
          const open=m.style.display==='block';
          m.style.display=open?'none':'block';
          b.textContent=open?'Voir les '+(${dates.length}-5)+' dates suivantes ▾':'Réduire ▴';
        ">Voir les ${dates.length - 5} dates suivantes ▾</button>
        ` : ''}
      </div>` : ''}
      <div class="modal-info">
        ${e.localisation_detail?`<div class="modal-row"><div class="modal-icon">📍</div><div class="modal-wrap"><div class="modal-label">Lieu · Dép. ${esc(e.departement)}</div><div class="modal-value">${esc(e.localisation_detail)}</div></div></div>`:''}
        ${chips.length?`<div class="modal-row"><div class="modal-icon">🏍️</div><div class="modal-wrap"><div class="modal-label">Véhicules</div><div class="modal-value"><div class="modal-chips" style="margin-bottom:0.3rem">${chips.join('')}</div>${esc(e.vehicules_detail)||''}</div></div></div>`:''}
        ${e.recurrence?`<div class="modal-row"><div class="modal-icon">↻</div><div class="modal-wrap"><div class="modal-label">Récurrence</div><div class="modal-value">${esc(e.recurrence)}</div></div></div>`:''}
        ${(e.organisateur||e.organisateurs)?`<div class="modal-row"><div class="modal-icon">👥</div><div class="modal-wrap"><div class="modal-label">${Array.isArray(e.organisateurs)&&e.organisateurs.length>1?'Organisateurs':'Organisateur'}</div><div class="modal-value">${Array.isArray(e.organisateurs)?e.organisateurs.map(esc).join('<br>'):esc(e.organisateur)}</div></div></div>`:''}
        ${(e.mail||e.tel||instaArr.length||fbArr.length||dmCollabs.length)?`<div class="modal-row"><div class="modal-icon">✉️</div><div class="modal-wrap"><div class="modal-label">Contact</div><div class="modal-value">${e.mail||e.tel?`<div class="contact-line">${e.mail?`<a href="mailto:${escapeAttrUrl(e.mail)}" class="contact-chip">📧 ${e.mail}</a>`:''}${e.tel?`<a href="tel:${escapeAttrUrl(e.tel)}" class="contact-chip">📞 ${e.tel}</a>`:''}</div>`:''}<div class="contact-social">${instaArr.map((url,i)=>{const handle=url.replace(/\/$/,'').split('/').pop();const label=esc(e['instagram_label'+(i>0?i+1:'')] || (handle&&handle!=='instagram.com'?'@'+esc(handle):'Instagram'+(instaArr.length>1?' '+(i+1):'')));return `<a href="${sanitizeUrl(url)}" target="_blank" rel="noopener" class="contact-social-btn contact-insta">📷 ${label}</a>`;}).join('')}${fbArr.map((url,i)=>{const handle=url.replace(/\/$/,'').split('/').pop();const label=esc(e['facebook_label'+(i>0?i+1:'')] || (handle&&handle!=='facebook.com'&&!handle.match(/^\d+$/)?esc(handle):'Facebook'+(fbArr.length>1?' '+(i+1):'')));return `<a href="${sanitizeUrl(url)}" target="_blank" rel="noopener" class="contact-social-btn contact-fb">👥 ${label}</a>`;}).join('')}${collabChips}</div></div></div></div>`:''}
        ${animationsHTML(e)}
        ${e.important?`<div class="modal-row"><div class="modal-icon">⚠️</div><div class="modal-wrap"><div class="modal-label">Important</div><div class="modal-value" style="color:var(--orange)">${esc(e.important)}</div></div></div>`:''}
        ${e.focus?`<div class="modal-row"><div class="modal-icon">📝</div><div class="modal-wrap"><div class="modal-label">Note</div><div class="modal-value">${esc(e.focus)}</div></div></div>`:''}
        ${photosGrid(e.photos)}
      </div>
      <div class="modal-actions">
        ${dmWaze?`<a href="${sanitizeUrl(dmWaze)}" target="_blank" rel="noopener" class="btn-waze">📍 Waze</a>`:''}
        ${e.site?`<a href="${sanitizeUrl(e.site)}" target="_blank" rel="noopener" class="btn-sec">🌐 Site</a>`:''}
      </div>
      <div style="margin-top:1rem;padding:0.75rem 1rem;background:var(--surf2);border-radius:var(--radius-sm);border:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;gap:1rem">
        <div style="font-size:0.78rem;color:var(--txt-d)">📷 Plus de photos de rassemblements sur Instagram</div>
        <a href="${INSTA_URL}" target="_blank" rel="noopener" class="btn-sec" style="flex-shrink:0;font-size:0.75rem;padding:0.5rem 0.9rem">Suivre →</a>
      </div>
      ${DISCLAIMER}
    </div>`;
}

// ── BUILD MODAL: MUSÉE ────────────────────────────────────────
function buildMuseeModal(id, allEvents) {
  const e = allEvents.find(x => x.id === id);
  if (!e) return '';
  // Support single string OR array for instagram/facebook
  const instaArr = Array.isArray(e.instagram) ? e.instagram : (e.instagram ? [e.instagram] : []);
  const fbArr    = Array.isArray(e.facebook)  ? e.facebook  : (e.facebook  ? [e.facebook]  : []);
  const links = [
    ...instaArr.map((url,i) => `<a href="${sanitizeUrl(url)}" target="_blank">Instagram${instaArr.length>1?' '+(i+1):''}</a>`),
    ...fbArr.map((url,i)    => `<a href="${sanitizeUrl(url)}" target="_blank">Facebook${fbArr.length>1?' '+(i+1):''}</a>`),
    e.site && `<a href="${sanitizeUrl(e.site)}" target="_blank">Site web</a>`,
  ].filter(Boolean);
  const tarifRows = (e.tarifs||[]).map(t => `<div style="display:flex;justify-content:space-between;align-items:flex-start;padding:0.45rem 0;border-bottom:1px solid var(--border)"><div><div style="font-size:0.83rem;font-weight:600;color:var(--txt)">${esc(t.label)}</div>${t.detail?`<div style="font-size:0.73rem;color:var(--txt-d);margin-top:0.1rem">${esc(t.detail)}</div>`:''}</div><div style="font-family:'Syne',sans-serif;font-weight:700;color:var(--mauve-l);white-space:nowrap;margin-left:1rem">${esc(t.prix)}</div></div>`).join('');

  return `
    <div class="modal-handle"></div>
    ${e.flyer ? `<img class="modal-img" src="${sanitizeUrl(e.flyer)}" alt="${esc(e.titre)}" onclick="openLightbox('${escapeAttrUrl(e.flyer)}')">` : '<div class="modal-placeholder">🏛️</div>'}
    <div class="modal-body">
      <div class="modal-badges"><span class="modal-badge b-musee">Musée</span></div>
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:1rem">
        <div class="modal-title" style="margin-bottom:0">${esc(e.titre)}</div>
        <button class="fav-btn ${isFav(e.id)?'active':''}" data-fav-id="${e.id}" onclick="toggleFav(${e.id},event)" style="position:static;flex-shrink:0;margin-top:0.2rem">❤</button>
      </div>
      ${e.accroche?`<p style="font-size:0.88rem;color:var(--txt-d);font-style:italic;margin:0.8rem 0 0;line-height:1.6">${esc(e.accroche)}</p>`:''}
      ${e.description?`<p style="font-size:0.83rem;color:var(--txt-d);line-height:1.7;margin-top:0.7rem">${esc(e.description)}</p>`:''}
      ${e.credit_photos?`<p style="font-size:0.7rem;color:var(--txt-m);margin-top:0.5rem">📸 Crédit photos : ${esc(e.credit_photos)}</p>`:''}
      <div class="modal-info" style="margin-top:0.8rem">
        ${e.adresse?`<div class="modal-row"><div class="modal-icon">📍</div><div class="modal-wrap"><div class="modal-label">Adresse</div><div class="modal-value">${esc(e.adresse)}</div></div></div>`:''}
        ${e.horaires?`<div class="modal-row"><div class="modal-icon">🕐</div><div class="modal-wrap"><div class="modal-label">Horaires</div><div class="modal-value">${dmHorairesBlockHTML(e.horaires, e.horaires_lien)}</div></div></div>`:''}
        ${tarifRows?`<div class="modal-row"><div class="modal-icon">🎟️</div><div class="modal-wrap"><div class="modal-label">Tarifs</div><div class="modal-value">${tarifRows}</div></div></div>`:''}
        ${e.agenda_lien?`<div class="modal-row"><div class="modal-icon">📅</div><div class="modal-wrap"><div class="modal-label">Agenda</div><div class="modal-value"><a href="${sanitizeUrl(e.agenda_lien)}" target="_blank">Voir l'agenda →</a></div></div></div>`:''}
        ${e.mail?`<div class="modal-row"><div class="modal-icon">📧</div><div class="modal-wrap"><div class="modal-label">Mail</div><div class="modal-value"><a href="mailto:${escapeAttrUrl(e.mail)}">${e.mail}</a></div></div></div>`:''}
        ${e.tel?`<div class="modal-row"><div class="modal-icon">📞</div><div class="modal-wrap"><div class="modal-label">Téléphone</div><div class="modal-value"><a href="tel:${escapeAttrUrl(e.tel)}">${e.tel}</a></div></div></div>`:''}
        ${links.length?`<div class="modal-row"><div class="modal-icon">🔗</div><div class="modal-wrap"><div class="modal-label">Liens</div><div class="modal-value">${links.join(' · ')}</div></div></div>`:''}
        ${photosGrid(e.photos)}
      </div>
      <div class="modal-actions">
        ${e.waze?`<a href="${sanitizeUrl(e.waze)}" target="_blank" rel="noopener" class="btn-waze">📍 Waze</a>`:''}
        ${e.site?`<a href="${sanitizeUrl(e.site)}" target="_blank" rel="noopener" class="btn-sec">🌐 Site</a>`:''}
      </div>
      ${DISCLAIMER}
    </div>`;
}

// ── BUILD MODAL: LOISIR ───────────────────────────────────────
function buildLoisirModal(id, allEvents) {
  const e = allEvents.find(x => x.id === id);
  if (!e) return '';
  // Support single string OR array for instagram/facebook
  const instaArr = Array.isArray(e.instagram) ? e.instagram : (e.instagram ? [e.instagram] : []);
  const fbArr    = Array.isArray(e.facebook)  ? e.facebook  : (e.facebook  ? [e.facebook]  : []);
  const links = [
    ...instaArr.map((url,i) => `<a href="${sanitizeUrl(url)}" target="_blank">Instagram${instaArr.length>1?' '+(i+1):''}</a>`),
    ...fbArr.map((url,i)    => `<a href="${sanitizeUrl(url)}" target="_blank">Facebook${fbArr.length>1?' '+(i+1):''}</a>`),
    e.site && `<a href="${sanitizeUrl(e.site)}" target="_blank">Site web</a>`,
  ].filter(Boolean);
  const tarifRows = (e.tarifs||[]).map(t => `<div style="display:flex;justify-content:space-between;align-items:center;padding:0.45rem 0;border-bottom:1px solid var(--border)"><span style="font-size:0.83rem;color:var(--txt)">${esc(t.label)}</span><span style="font-family:'Syne',sans-serif;font-weight:700;color:var(--mauve-l)">${esc(t.prix)}</span></div>`).join('');

  return `
    <div class="modal-handle"></div>
    ${e.flyer ? `<img class="modal-img" src="${sanitizeUrl(e.flyer)}" alt="${esc(e.titre)}" onclick="openLightbox('${escapeAttrUrl(e.flyer)}')">` : '<div class="modal-placeholder">🎯</div>'}
    <div class="modal-body">
      <div class="modal-badges"><span class="modal-badge b-loisir">Loisir</span>${e.type_loisir?`<span class="modal-badge b-loisir">${esc(e.type_loisir)}</span>`:''}</div>
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:1rem">
        <div class="modal-title" style="margin-bottom:0">${esc(e.titre)}</div>
        <button class="fav-btn ${isFav(e.id)?'active':''}" data-fav-id="${e.id}" onclick="toggleFav(${e.id},event)" style="position:static;flex-shrink:0;margin-top:0.2rem">❤</button>
      </div>
      ${e.accroche?`<p style="font-size:0.88rem;color:var(--txt-d);font-style:italic;margin:0.8rem 0 0;line-height:1.6">${esc(e.accroche)}</p>`:''}
      ${e.description?`<p style="font-size:0.83rem;color:var(--txt-d);line-height:1.7;margin-top:0.7rem">${esc(e.description)}</p>`:''}
      <div class="modal-info" style="margin-top:0.8rem">
        ${e.adresse?`<div class="modal-row"><div class="modal-icon">📍</div><div class="modal-wrap"><div class="modal-label">Adresse</div><div class="modal-value">${esc(e.adresse)}</div></div></div>`:''}
        ${e.horaires?`<div class="modal-row"><div class="modal-icon">🕐</div><div class="modal-wrap"><div class="modal-label">Horaires</div><div class="modal-value">${dmHorairesBlockHTML(e.horaires)}</div></div></div>`:''}
        ${tarifRows?`<div class="modal-row"><div class="modal-icon">💳</div><div class="modal-wrap"><div class="modal-label">Tarifs</div><div class="modal-value">${tarifRows}</div></div></div>`:''}
        ${e.tel?`<div class="modal-row"><div class="modal-icon">📞</div><div class="modal-wrap"><div class="modal-label">Téléphone</div><div class="modal-value"><a href="tel:${escapeAttrUrl(e.tel)}">${e.tel}</a></div></div></div>`:''}
        ${e.mail?`<div class="modal-row"><div class="modal-icon">📧</div><div class="modal-wrap"><div class="modal-label">Mail</div><div class="modal-value"><a href="mailto:${escapeAttrUrl(e.mail)}">${e.mail}</a></div></div></div>`:''}
        ${links.length?`<div class="modal-row"><div class="modal-icon">🔗</div><div class="modal-wrap"><div class="modal-label">Liens</div><div class="modal-value">${links.join(' · ')}</div></div></div>`:''}
        ${photosGrid(e.photos)}
      </div>
      <div class="modal-actions">
        ${e.waze?`<a href="${sanitizeUrl(e.waze)}" target="_blank" rel="noopener" class="btn-waze">📍 Waze</a>`:''}
        ${e.site?`<a href="${sanitizeUrl(e.site)}" target="_blank" rel="noopener" class="btn-sec">🌐 Site</a>`:''}
      </div>
      ${DISCLAIMER}
    </div>`;
}

// ── BUILD MODAL: PRO ──────────────────────────────────────────
// Fiche « professionnel » : même structure que le loisir, badge doré
// « Pro » + type_pro, avec en plus la ligne mail (nombreux pros joignables
// par mail : Équip'Raid...).
function buildProModal(id, allEvents) {
  const e = allEvents.find(x => x.id === id);
  if (!e) return '';
  // Support single string OR array for instagram/facebook
  const instaArr = Array.isArray(e.instagram) ? e.instagram : (e.instagram ? [e.instagram] : []);
  const fbArr    = Array.isArray(e.facebook)  ? e.facebook  : (e.facebook  ? [e.facebook]  : []);
  const links = [
    ...instaArr.map((url,i) => `<a href="${sanitizeUrl(url)}" target="_blank">Instagram${instaArr.length>1?' '+(i+1):''}</a>`),
    ...fbArr.map((url,i)    => `<a href="${sanitizeUrl(url)}" target="_blank">Facebook${fbArr.length>1?' '+(i+1):''}</a>`),
    e.site && `<a href="${sanitizeUrl(e.site)}" target="_blank">Site web</a>`,
  ].filter(Boolean);
  const tarifRows = (e.tarifs||[]).map(t => `<div style="display:flex;justify-content:space-between;align-items:center;padding:0.45rem 0;border-bottom:1px solid var(--border)"><span style="font-size:0.83rem;color:var(--txt)">${esc(t.label)}</span><span style="font-family:'Syne',sans-serif;font-weight:700;color:var(--mauve-l)">${esc(t.prix)}</span></div>`).join('');

  return `
    <div class="modal-handle"></div>
    ${e.flyer ? `<img class="modal-img" src="${sanitizeUrl(e.flyer)}" alt="${esc(e.titre)}" onclick="openLightbox('${escapeAttrUrl(e.flyer)}')">` : '<div class="modal-placeholder">🧰</div>'}
    <div class="modal-body">
      <div class="modal-badges"><span class="modal-badge b-pro">Pro</span>${e.type_pro?`<span class="modal-badge b-pro">${esc(e.type_pro)}</span>`:''}</div>
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:1rem">
        <div class="modal-title" style="margin-bottom:0">${esc(e.titre)}</div>
        <button class="fav-btn ${isFav(e.id)?'active':''}" data-fav-id="${e.id}" onclick="toggleFav(${e.id},event)" style="position:static;flex-shrink:0;margin-top:0.2rem">❤</button>
      </div>
      ${e.accroche?`<p style="font-size:0.88rem;color:var(--txt-d);font-style:italic;margin:0.8rem 0 0;line-height:1.6">${esc(e.accroche)}</p>`:''}
      ${e.description?`<p style="font-size:0.83rem;color:var(--txt-d);line-height:1.7;margin-top:0.7rem">${esc(e.description)}</p>`:''}
      <div class="modal-info" style="margin-top:0.8rem">
        ${e.adresse?`<div class="modal-row"><div class="modal-icon">📍</div><div class="modal-wrap"><div class="modal-label">Adresse</div><div class="modal-value">${esc(e.adresse)}</div></div></div>`:''}
        ${e.horaires?`<div class="modal-row"><div class="modal-icon">🕐</div><div class="modal-wrap"><div class="modal-label">Horaires</div><div class="modal-value">${dmHorairesBlockHTML(e.horaires)}</div></div></div>`:''}
        ${tarifRows?`<div class="modal-row"><div class="modal-icon">💳</div><div class="modal-wrap"><div class="modal-label">Tarifs</div><div class="modal-value">${tarifRows}</div></div></div>`:''}
        ${e.tel?`<div class="modal-row"><div class="modal-icon">📞</div><div class="modal-wrap"><div class="modal-label">Téléphone</div><div class="modal-value"><a href="tel:${escapeAttrUrl(e.tel)}">${e.tel}</a></div></div></div>`:''}
        ${e.mail?`<div class="modal-row"><div class="modal-icon">📧</div><div class="modal-wrap"><div class="modal-label">Mail</div><div class="modal-value"><a href="mailto:${escapeAttrUrl(e.mail)}">${e.mail}</a></div></div></div>`:''}
        ${links.length?`<div class="modal-row"><div class="modal-icon">🔗</div><div class="modal-wrap"><div class="modal-label">Liens</div><div class="modal-value">${links.join(' · ')}</div></div></div>`:''}
        ${photosGrid(e.photos)}
      </div>
      <div class="modal-actions">
        ${e.waze?`<a href="${sanitizeUrl(e.waze)}" target="_blank" rel="noopener" class="btn-waze">📍 Waze</a>`:''}
        ${e.site?`<a href="${sanitizeUrl(e.site)}" target="_blank" rel="noopener" class="btn-sec">🌐 Site</a>`:''}
      </div>
      ${DISCLAIMER}
    </div>`;
}

// ── CAT-NAV SCROLL HINT ───────────────────────────────────────
(function() {
  function init() {
    const nav  = document.getElementById('cat-nav');
    const hint = document.getElementById('cat-nav-hint');
    if (!nav || !hint) return;
    function check() {
      const canScroll = nav.scrollWidth > nav.clientWidth + 4;
      const atEnd = nav.scrollLeft + nav.clientWidth >= nav.scrollWidth - 8;
      hint.classList.toggle('show', canScroll && !atEnd);
    }
    check();
    nav.addEventListener('scroll',  check, {passive:true});
    window.addEventListener('resize', check, {passive:true});
    window.addEventListener('load',   check, {passive:true});
    hint.style.pointerEvents = 'auto';
    hint.style.cursor = 'pointer';
    hint.addEventListener('click', () => nav.scrollBy({left:120, behavior:'smooth'}));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
