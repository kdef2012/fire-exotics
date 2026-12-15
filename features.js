(function () {
  const DATA = window.FIRE_DATA;
  const STORE = window.FIRE_STORE;
  const fmtMoney = (n) => '$' + Number(n || 0).toLocaleString('en-US');

  let customDamImg = '';
  let selectedRouteId = 'ws-pickup';

  // --- FEATURE #2: COAT & DNA PREDICTOR ---
  window.renderDnaPredictor = function () {
    const el = document.getElementById('dna-predictor-box');
    if (!el) return;
    const state = STORE.getState();
    const studs = state.studs;
    const females = state.females;

    el.innerHTML = `
      <div class="calc-grid">
        <div class="calc-box">
          <span class="eyebrow">Stud + Dam Pairing Tool</span>
          <h3 style="font-size:1.35rem;margin-bottom:0.6rem;">Select Pairing or Upload Your Own Dog</h3>
          <div class="form-grid">
            <div class="form-field">
              <label for="pred-stud">Select Fire Exotics Stud</label>
              <select id="pred-stud" class="select-dark" onchange="updateDnaPrediction()">
                ${studs.map((s) => `<option value="${s.id}">${s.name} (${s.color} • ${s.coat})</option>`).join('')}
              </select>
            </div>
            <div class="form-field">
              <label for="pred-dam">Select Dam or Custom Dog</label>
              <select id="pred-dam" class="select-dark" onchange="updateDnaPrediction()">
                ${females.map((f, i) => `<option value="dam-${i}">${f.name} — ${f.breed} (${f.color})</option>`).join('')}
                <option value="custom">Upload My Own Dog / Custom DNA</option>
              </select>
            </div>
            <div class="form-field" id="pred-custom-coat-wrap" style="display:none;">
              <label for="pred-custom-coat">Your Dog's Coat / Color</label>
              <select id="pred-custom-coat" class="select-dark" onchange="updateDnaPrediction()">
                <option value="lilac">Lilac / Isabella Carrier (dd coco)</option>
                <option value="choc">Chocolate Tri / Merle (Bb atat)</option>
                <option value="fluffy">Fluffy Carrier (L1/L4)</option>
                <option value="red">Deep Red / Apricot (ee)</option>
              </select>
            </div>
            <div class="form-field" id="pred-custom-img-wrap" style="display:none;">
              <label for="pred-custom-file">Upload Your Dog's Photo</label>
              <input type="file" id="pred-custom-file" accept="image/*" class="input-dark" onchange="handleCustomDamPhoto(event)" />
            </div>
          </div>

          <div id="pred-visual-pair" style="display:flex;align-items:center;gap:0.85rem;margin-top:0.75rem;"></div>
        </div>

        <div class="calc-box">
          <span class="eyebrow">Predicted Litter Outcomes</span>
          <h3 style="font-size:1.35rem;margin-bottom:0.6rem;">Projected Coats, Eyes &amp; Traits</h3>
          <div id="pred-outcomes"></div>
          <div style="display:flex;flex-wrap:wrap;gap:0.6rem;margin-top:1rem;">
            <button type="button" class="btn btn-fire btn-sm" onclick="lockPairingPick('1st Pick')">🔒 Lock In 1st Pick ($500)</button>
            <button type="button" class="btn btn-outline-fire btn-sm" onclick="lockPairingPick('2nd Pick')">🔒 Lock In 2nd Pick ($500)</button>
          </div>
        </div>
      </div>
    `;
    updateDnaPrediction();
  };

  window.handleCustomDamPhoto = function (e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      customDamImg = ev.target.result;
      updateDnaPrediction();
    };
    reader.readAsDataURL(file);
  };

  window.updateDnaPrediction = function () {
    const damVal = document.getElementById('pred-dam')?.value || 'dam-0';
    const isCustom = damVal === 'custom';
    document.getElementById('pred-custom-coat-wrap').style.display = isCustom ? 'flex' : 'none';
    document.getElementById('pred-custom-img-wrap').style.display = isCustom ? 'flex' : 'none';

    const state = STORE.getState();
    const studId = document.getElementById('pred-stud')?.value;
    const stud = state.studs.find((s) => s.id === studId) || state.studs[0];
    const dam = isCustom ? { name: 'Your Uploaded Dog', breed: 'Custom Pairing', color: document.getElementById('pred-custom-coat').value }
      : state.females[Number(damVal.replace('dam-', ''))] || state.females[0];

    const damThumb = isCustom
      ? (customDamImg || 'assets/images/luna.jpg')
      : (dam.image || (dam.breed.includes('Poodle') ? 'assets/images/maple.png' : dam.breed.includes('Bully') ? 'assets/images/roux.jpg' : 'assets/images/chanel.jpg'));

    document.getElementById('pred-visual-pair').innerHTML = `
      <div style="display:flex;align-items:center;gap:0.55rem;background:#0d0807;padding:0.55rem;border-radius:10px;border:1px solid var(--border-ember);flex:1;">
        <img src="${stud.image}" style="width:48px;height:48px;object-fit:cover;border-radius:8px;" />
        <div><strong style="font-size:0.86rem;">${stud.name}</strong><div style="font-size:0.74rem;color:var(--text-muted);">${stud.dna}</div></div>
      </div>
      <span style="color:var(--fire-gold);font-weight:900;">×</span>
      <div style="display:flex;align-items:center;gap:0.55rem;background:#0d0807;padding:0.55rem;border-radius:10px;border:1px solid var(--border-ember);flex:1;">
        <img src="${damThumb}" style="width:48px;height:48px;object-fit:cover;border-radius:8px;" />
        <div><strong style="font-size:0.86rem;">${dam.name}</strong><div style="font-size:0.74rem;color:var(--text-muted);">${dam.color}</div></div>
      </div>
    `;

    let outcomes = [];
    if (dam.breed.includes('French') || (isCustom && dam.color === 'lilac')) {
      outcomes = [
        { swatch: '#9c8578', label: 'Isabella & Tan (Visual Fluffy)', pct: '50%' },
        { swatch: '#b8a9b5', label: 'Lilac & Tan (Fluffy Carrier)', pct: '25%' },
        { swatch: '#5e4334', label: 'Chocolate & Tan (Visual Fluffy)', pct: '25%' }
      ];
    } else if (dam.breed.includes('Bully') || (isCustom && dam.color === 'choc')) {
      outcomes = [
        { swatch: '#593728', label: 'Chocolate Tri / Compact Bone', pct: '45%' },
        { swatch: '#8f7363', label: 'Chocolate Merle / Blue Eyes', pct: '35%' },
        { swatch: '#d6c6b8', label: 'Champagne / Lilac Tan Points', pct: '20%' }
      ];
    } else {
      outcomes = [
        { swatch: '#9e2b16', label: 'Deep Mahogany Red / Apricot', pct: '65%' },
        { swatch: '#d97a41', label: 'Warm Apricot Teddy-Bear Curls', pct: '35%' }
      ];
    }

    document.getElementById('pred-outcomes').innerHTML = outcomes.map((o) => `
      <div style="display:flex;align-items:center;gap:0.7rem;padding:0.55rem 0.7rem;background:#0d0807;border:1px solid var(--border-ember);border-radius:10px;margin-bottom:0.5rem;">
        <span style="width:22px;height:22px;border-radius:50%;background:${o.swatch};border:1px solid #fff3;flex-shrink:0;"></span>
        <span style="flex:1;font-size:0.88rem;">${o.label}</span>
        <strong style="color:var(--fire-gold);">${o.pct}</strong>
      </div>
    `).join('');
  };

  window.lockPairingPick = function (pickLabel) {
    const stud = STORE.getState().studs[0];
    const damSel = document.getElementById('pred-dam');
    const damName = damSel?.options[damSel.selectedIndex]?.text.split('—')[0].trim() || 'Upcoming Litter';
    if (window.openCustomReservation) {
      window.openCustomReservation({
        id: 'pick-' + Date.now(),
        name: `${pickLabel}: ${stud.name} × ${damName}`,
        breed: 'Planned Litter Pick',
        price: 3500,
        subtitle: `Priority ${pickLabel} Waitlist Lock-In`
      });
    }
  };

  // --- FEATURE #3: FIRE KENNEL CAM (Admin Active/Offline Toggle) ---
  window.renderKennelCam = function () {
    const el = document.getElementById('kennel-cam-container');
    if (!el) return;
    const s = STORE.getState().settings;

    if (s.kennelCamActive) {
      el.innerHTML = `
        <div class="calc-box" style="border-color:var(--fire-orange);">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.85rem;">
            <div><span class="pulse-dot"></span> <strong style="color:#ffd056;">LIVE NOW — Fire Kennel Cam (Winston-Salem, NC)</strong></div>
            <span class="trait-tag">Active Stream</span>
          </div>
          ${s.kennelCamUrl
            ? `<div style="aspect-ratio:16/9;background:#000;border-radius:12px;overflow:hidden;"><iframe src="${s.kennelCamUrl}" style="width:100%;height:100%;border:0;" allowfullscreen></iframe></div>`
            : `<div style="aspect-ratio:16/9;background:radial-gradient(circle,rgba(255,80,0,0.25),#090505);border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:1.5rem;">
                <strong style="font-size:1.2rem;margin-bottom:0.35rem;">🎥 Fire Kennel Cam is ACTIVE</strong>
                <p style="color:var(--text-muted);font-size:0.88rem;max-width:44ch;">Paste your YouTube Live / Twitch / Reel embed URL inside <strong>Admin → ⚙️ Studs &amp; Settings</strong> to broadcast live video right here.</p>
               </div>`
          }
        </div>
      `;
    } else {
      el.innerHTML = `
        <div class="calc-box" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:1rem;">
          <div>
            <span class="eyebrow">Live Kennel Feed</span>
            <h3 style="margin-bottom:0.25rem;">🎥 Fire Kennel Cam — Standby Mode</h3>
            <p style="color:var(--text-muted);font-size:0.88rem;">Our daily live kennel cam is currently offline between scheduled streams. Check back soon or join the VIP Litter Drop for live stream alerts.</p>
          </div>
          <span class="trait-tag">Stream Offline • Admin Controlled</span>
        </div>
      `;
    }
  };

  // --- FEATURE #5: INTERACTIVE US ROUTE MAP ---
  window.renderRouteMap = function () {
    const el = document.getElementById('us-route-map-wrap');
    if (!el) return;
    const routes = DATA.DELIVERY_ROUTES;
    const hq = routes[0];
    const active = routes.find((r) => r.id === selectedRouteId) || hq;

    el.innerHTML = `
      <div class="calc-grid">
        <div class="calc-box">
          <span class="eyebrow">Click Any Hub From Winston-Salem, NC</span>
          <h3 style="font-size:1.3rem;margin-bottom:0.65rem;">Live US Delivery &amp; Flight Nanny Map</h3>
          <div style="position:relative;background:#0a0605;border:1px solid var(--border-ember);border-radius:14px;padding:0.5rem;">
            <svg viewBox="0 0 100 100" style="width:100%;height:auto;max-height:310px;display:block;">
              <!-- Stylized US Mainland Outline -->
              <path d="M8,22 L28,18 L52,20 L74,22 L92,26 L88,42 L84,56 L82,78 L77,90 L72,82 L64,74 L52,78 L44,82 L32,72 L18,68 L10,54 L7,36 Z"
                fill="rgba(255,100,20,0.08)" stroke="rgba(255,130,50,0.35)" stroke-width="0.8" />
              <!-- Route Arcs from Winston-Salem -->
              ${routes.slice(1).map((r) => `
                <path d="M${hq.x},${hq.y} Q${(hq.x + r.x) / 2},${Math.min(hq.y, r.y) - 10} ${r.x},${r.y}"
                  fill="none" stroke="${r.id === selectedRouteId ? '#ffd056' : 'rgba(255,106,0,0.45)'}"
                  stroke-width="${r.id === selectedRouteId ? '1.3' : '0.7'}" stroke-dasharray="2 1.5" />
              `).join('')}
              <!-- City Pins -->
              ${routes.map((r) => `
                <g style="cursor:pointer;" onclick="selectRouteHub('${r.id}')">
                  <circle cx="${r.x}" cy="${r.y}" r="${r.id === selectedRouteId ? '3.3' : '2.3'}"
                    fill="${r.id === 'ws-pickup' ? '#ffd056' : (r.id === selectedRouteId ? '#ff4500' : '#ff8c00')}"
                    stroke="#fff" stroke-width="0.5" />
                  <text x="${r.x}" y="${r.y - 4}" text-anchor="middle" fill="#ffe6cc" font-size="3.4" font-weight="bold">${r.code}</text>
                </g>
              `).join('')}
            </svg>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:0.35rem;margin-top:0.65rem;">
            ${routes.map((r) => `
              <button type="button" class="pill-btn ${r.id === selectedRouteId ? 'active' : ''}" style="font-size:0.74rem;padding:0.25rem 0.6rem;" onclick="selectRouteHub('${r.id}')">
                ${r.code} ${r.cost ? fmtMoney(r.cost) : 'HQ'}
              </button>
            `).join('')}
          </div>
        </div>

        <div class="calc-box">
          <span class="eyebrow">Selected Route Details</span>
          <h3 style="font-size:1.45rem;margin-bottom:0.4rem;">${active.city}</h3>
          <div class="summary-box">
            <div class="summary-row"><span>Origin</span><strong>Winston-Salem, NC (GSO/CLT/RDU)</strong></div>
            <div class="summary-row"><span>Method</span><strong>${active.type}</strong></div>
            <div class="summary-row"><span>Route / Corridor</span><span>${active.corridor}</span></div>
            <div class="summary-row"><span>Estimated Transit</span><strong>${active.eta}</strong></div>
            <div class="summary-row total"><span>Flat-Rate Delivery Fee</span><span>${active.cost === 0 ? '$0 (Free Pickup)' : fmtMoney(active.cost)}</span></div>
          </div>
          <p style="font-size:0.84rem;color:var(--text-muted);margin-bottom:0.9rem;">
            Need a custom city? Pick the closest hub or request a door-to-door quote below.
          </p>
          <a href="#pups" class="btn btn-fire btn-sm" onclick="window.PREFILL_DELIVERY='${active.id}'">Select Pup &amp; Add ${active.code} Delivery 🔥</a>
        </div>
      </div>
    `;
  };

  window.selectRouteHub = function (id) {
    selectedRouteId = id;
    STORE.trackEvent('route_map_click', { hub: id });
    renderRouteMap();
  };

  // --- FEATURE #1: DOCUSIGN-STYLE SIGNATURE PAD ---
  let sigDrawing = false;
  let sigHasInk = false;

  window.initSignaturePad = function () {
    const c = document.getElementById('sig-canvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    ctx.strokeStyle = '#ffd056';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    sigHasInk = false;

    const getPos = (e) => {
      const r = c.getBoundingClientRect();
      const pt = e.touches ? e.touches[0] : e;
      return { x: (pt.clientX - r.left) * (c.width / r.width), y: (pt.clientY - r.top) * (c.height / r.height) };
    };

    const start = (e) => { sigDrawing = true; sigHasInk = true; const p = getPos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); };
    const move = (e) => { if (!sigDrawing) return; e.preventDefault(); const p = getPos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); };
    const end = () => { sigDrawing = false; };

    c.onmousedown = start; c.onmousemove = move; window.addEventListener('mouseup', end);
    c.ontouchstart = start; c.ontouchmove = move; c.ontouchend = end;
  };

  window.clearSignaturePad = function () {
    const c = document.getElementById('sig-canvas');
    if (!c) return;
    c.getContext('2d').clearRect(0, 0, c.width, c.height);
    sigHasInk = false;
  };

  window.getSignatureDataUrl = function () {
    const c = document.getElementById('sig-canvas');
    if (!c || !sigHasInk) return null;
    return c.toDataURL('image/png');
  };
})();
