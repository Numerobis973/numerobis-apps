/* Boussole de Waldo (08/12/2026), inspirée de celle de Google Maps :
   - l'aiguille est la pyramide dorée de Numérobis : sa pointe indique toujours le Nord ;
   - le cadran s'incline quand la carte est en 3D ;
   - clic : retour au Nord (2e clic, ou déjà au Nord : vue du dessus) ;
   - glisser sur la boussole : gauche/droite = tourner, haut/bas = incliner ;
   - flèches ‹ › au survol : tourner de 45° ; touche « N » : retour au Nord.
   Fonctionne aussi pendant la balade dans les rues (elle suit le cap du promeneur). */
(function () {
  // Mode téléphone (<script data-mode="telephone">) : comme Google Maps sur mobile, en haut à droite, visible seulement
  // quand la carte est tournée ou inclinée ; un appui remet le Nord ET la vue du dessus.
  const TEL = ((document.currentScript && document.currentScript.dataset.mode) || '') === 'telephone';
  // « carte » est la carte MapLibre de la page (attention : window.carte désigne le <div id="carte">)
  let carte = null; try { carte = window.eval('carte'); } catch (e) {}
  if (!carte || typeof carte.addControl !== 'function') return;
  const balade = () => { try { return window.eval('typeof bal !== "undefined" ? bal : null'); } catch (e) { return null; } };
  const css = document.createElement('style');
  css.textContent = `
  .waldo-boussole{position:relative;width:64px;height:64px;margin:0 0 10px auto;pointer-events:auto;user-select:none}
  .waldo-boussole .bs-cadran{position:absolute;inset:6px;border-radius:50%;background:rgba(4,17,12,.88);border:1.5px solid var(--or,#e8b44c);
    box-shadow:0 4px 14px rgba(0,0,0,.55),inset 0 0 0 4px rgba(232,180,76,.08);cursor:pointer;perspective:160px;transition:border-color .2s,opacity .3s}
  .waldo-boussole .bs-cadran:hover{border-color:#f0c766}
  .waldo-boussole .bs-cadran:active{cursor:grabbing}
  .waldo-boussole .bs-plateau{position:absolute;inset:0;transform-style:preserve-3d;transition:transform .08s linear}
  .waldo-boussole svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
  .waldo-boussole .bs-fl{position:absolute;top:50%;margin-top:-11px;width:20px;height:22px;padding:0;border-radius:50%;border:1px solid rgba(227,211,174,.35);
    background:rgba(4,17,12,.86);color:var(--sable,#e3d3ae);font:600 15px/18px var(--titre,sans-serif);opacity:0;transition:opacity .2s;cursor:pointer}
  .waldo-boussole .bs-fl.g{left:-16px} .waldo-boussole .bs-fl.d{right:-16px}
  .waldo-boussole:hover .bs-fl{opacity:1}
  .waldo-boussole.au-nord .bs-cadran{opacity:.72}
  .waldo-boussole .bs-info{position:absolute;right:84px;top:50%;transform:translateY(-50%);white-space:nowrap;font:400 11px var(--titre,sans-serif);letter-spacing:.08em;
    color:var(--sable,#e3d3ae);background:rgba(4,17,12,.9);border:1px solid var(--trait,rgba(95,191,122,.22));padding:3px 8px;border-radius:2px 8px 2px 8px;opacity:0;transition:opacity .2s;pointer-events:none}
  .waldo-boussole:hover .bs-info{opacity:1}
  .waldo-boussole.tel{width:52px;height:52px;margin:calc(78px + env(safe-area-inset-top,0px)) max(12px,env(safe-area-inset-right,0px)) 0 0;transition:opacity .35s,transform .35s}
  .waldo-boussole.tel .bs-cadran{inset:2px;background:var(--carte,#fff);border-width:1px;box-shadow:0 3px 12px rgba(0,0,0,.22)}
  .waldo-boussole.tel .bs-fl,.waldo-boussole.tel .bs-info{display:none}
  .waldo-boussole.tel.au-nord{opacity:0;transform:scale(.6);pointer-events:none}`;
  document.head.appendChild(css);

  // aiguille : pyramide dorée (pointe au Nord), queue sombre au Sud, « N » au-dessus — tout tourne ensemble
  const SVG = `<svg viewBox="-26 -26 52 52">
    <g class="bs-rose">
      <g stroke="rgba(227,211,174,.35)" stroke-width="1">${[45,90,135,180,225,270,315].map(a => `<line x1="0" y1="-19" x2="0" y2="${a % 90 ? -17 : -15.5}" transform="rotate(${a})"/>`).join('')}</g>
      <path d="M0 5 L-5.5 11 L0 17.5 L5.5 11 Z" fill="#2a3a32" stroke="#04110c" stroke-width=".8"/>
      <ellipse cx="0" cy="6.2" rx="9.5" ry="1.6" fill="#04110c" opacity=".5"/>
      <path d="M0 -15 L9.5 5 L0 5 Z" fill="#a87a22" stroke="#04110c" stroke-width=".9" stroke-linejoin="round"/>
      <path d="M0 -15 L-9.5 5 L0 5 Z" fill="#f0c766" stroke="#04110c" stroke-width=".9" stroke-linejoin="round"/>
      <path d="M0 -15 L-9.5 5" stroke="#fff3cf" stroke-width=".6" opacity=".8"/>
      <text x="0" y="-17" text-anchor="middle" font-family="Bahnschrift,Segoe UI,sans-serif" font-size="7" font-weight="700" fill="#ff5a3c">N</text>
    </g></svg>`;
  const el = document.createElement('div');
  el.className = 'waldo-boussole maplibregl-ctrl' + (TEL ? ' tel' : '');
  el.innerHTML = `<span class="bs-info">Clic : Nord · glisser : tourner</span>
    <button class="bs-fl g" title="Tourner à gauche (45°)">‹</button>
    <div class="bs-cadran" title="Boussole : cliquer pour revenir au Nord, glisser pour tourner et incliner"><div class="bs-plateau">${SVG}</div></div>
    <button class="bs-fl d" title="Tourner à droite (45°)">›</button>`;
  const plateau = el.querySelector('.bs-plateau'), rose = el.querySelector('.bs-rose'), info = el.querySelector('.bs-info');

  const cap = () => { const b = balade(); return b && b.on ? b.cap : carte.getBearing(); };
  const norm = a => ((a % 360) + 540) % 360 - 180;   // -180..180
  function maj() {
    const c = cap(), p = carte.getPitch();
    rose.setAttribute('transform', `rotate(${-c})`);
    plateau.style.transform = `rotateX(${Math.min(60, p * .7)}deg)`;
    const auNord = Math.abs(norm(c)) < .5;
    el.classList.toggle('au-nord', auNord && p < .5);
    const pts = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'][Math.round(((c % 360) + 360) % 360 / 45) % 8];
    info.textContent = auNord ? (p < .5 ? 'Nord en haut' : 'Clic : vue du dessus') : `Vue vers ${pts} (${Math.round(((c % 360) + 360) % 360)}°) · clic : Nord`;
  }
  function tourner(vers, pitch) {
    const b = balade();
    if (b && b.on) { b.cap = ((vers % 360) + 360) % 360; b.bouge = true; maj(); return; }
    const o = {bearing: vers, duration: 650, easing: t => 1 - Math.pow(1 - t, 3)};
    if (pitch != null) o.pitch = pitch;
    carte.easeTo(o);
  }
  function auNord() {
    const deja = Math.abs(norm(cap())) < .5;
    if (TEL || (deja && carte.getPitch() > .5)) tourner(0, 0);      // 2e clic (ou téléphone) : vue du dessus
    else tourner(0, (balade() || {}).on ? null : undefined);
  }
  el.querySelector('.g').onclick = e => { e.stopPropagation(); tourner(cap() - 45); };
  el.querySelector('.d').onclick = e => { e.stopPropagation(); tourner(cap() + 45); };

  // glisser sur le cadran (souris ou doigt)
  const cad = el.querySelector('.bs-cadran'); let x0 = null, y0 = 0, c0 = 0, p0 = 0, bouge = false;
  cad.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; c0 = cap(); p0 = carte.getPitch(); bouge = false; cad.setPointerCapture(e.pointerId); e.preventDefault(); e.stopPropagation(); });
  cad.addEventListener('pointermove', e => {
    if (x0 == null) return; const dx = e.clientX - x0, dy = e.clientY - y0;
    if (!bouge && Math.hypot(dx, dy) < 4) return; bouge = true;
    const b = balade();
    if (b && b.on) { b.cap = ((c0 + dx * .9) % 360 + 360) % 360; b.bouge = true; maj(); }
    else carte.jumpTo({bearing: c0 + dx * .9, pitch: Math.max(0, Math.min(carte.getMaxPitch(), p0 - dy * .5))});
  });
  cad.addEventListener('pointerup', e => { if (x0 != null && !bouge) auNord(); x0 = null; });
  cad.addEventListener('pointercancel', () => { x0 = null; });
  addEventListener('keydown', e => {
    if ((e.key === 'n' || e.key === 'N') && !e.ctrlKey && !e.altKey && !e.metaKey && !/INPUT|TEXTAREA|SELECT/.test((e.target.tagName || '')) && !e.target.isContentEditable) auNord();
  });

  carte.addControl({onAdd: () => el, onRemove: () => el.remove()}, TEL ? 'top-right' : 'bottom-right');

  // ordres de Numérobis (« remets le nord », « oriente la carte vers le sud ») : champ « orienter » de l'état de la page
  let vuOrdre = Date.now() / 1000 - 20;
  setInterval(() => {
    let e = null; try { e = window.eval('typeof etat !== "undefined" ? etat : null'); } catch (x) {}
    const o = e && e.orienter;
    if (o && o.h > vuOrdre) { vuOrdre = o.h; tourner(o.cap || 0, o.dessus ? 0 : undefined); }
  }, 400);
  for (const ev of ['rotate', 'pitch', 'move', 'render']) carte.on(ev, maj);
  setInterval(maj, 250);   // la balade bouge la caméra elle-même
  maj();
  window.WaldoBoussole = {auNord, tourner, cap};
})();
