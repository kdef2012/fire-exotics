(function () {
  const STORE = window.FIRE_STORE;
  const DATA = window.FIRE_DATA;

  let activeBreed = 'all';
  let activeCheckoutItem = null; // { type: 'pup'|'stud', item }

  const fmtMoney = (n) => '$' + Number(n || 0).toLocaleString('en-US');

  function showToast(msg) {
    const el = document.getElementById('toast');
    el.innerHTML = msg;
    el.classList.add('show');
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove('show'), 4500);
  }

  function openModal(id) {
    document.getElementById(id).classList.add('open');
  }

  window.closeModal = function (id) {
    document.getElementById(id).classList.remove('open');
  };

  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) backdrop.classList.remove('open');
    });
  });

  const moreDropdown = document.getElementById('more-dropdown');
  const moreBtn = document.getElementById('more-dropdown-btn');
  moreBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    moreDropdown.classList.toggle('open');
  });
  document.addEventListener('click', () => moreDropdown.classList.remove('open'));

  // --- 1. Fire & Ember Particle Canvas ---
  const canvas = document.getElementById('fire-canvas');
  const ctx = canvas.getContext('2d');
  let particles = [];
  let fireConfig = { count: 110, speed: 1.25, glow: 1 };

  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  function createEmber(x, y, burst = false) {
    const colors = [
      'rgba(255, 220, 110, ALPHA)',
      'rgba(255, 145, 20, ALPHA)',
      'rgba(255, 72, 0, ALPHA)',
      'rgba(255, 38, 0, ALPHA)'
    ];
    return {
      x: x ?? Math.random() * canvas.width,
      y: y ?? canvas.height + Math.random() * 80,
      vx: (Math.random() - 0.5) * (burst ? 2.8 : 0.75),
      vy: -(Math.random() * (burst ? 3.2 : 1.6) + 0.65) * fireConfig.speed,
      size: Math.random() * (burst ? 3.5 : 3.0) + 1.1,
      life: 0,
      maxLife: Math.random() * 150 + 90,
      colorTpl: colors[Math.floor(Math.random() * colors.length)],
      wobble: Math.random() * Math.PI * 2
    };
  }

  for (let i = 0; i < 80; i++) {
    particles.push(createEmber(Math.random() * canvas.width, Math.random() * canvas.height));
  }

  window.addEventListener('mousemove', (e) => {
    if (fireConfig.glow > 0.3 && Math.random() < 0.35) {
      particles.push(createEmber(e.clientX, e.clientY, true));
    }
  });

  window.setFireLevel = function (level, btn) {
    document.querySelectorAll('[data-fire-level]').forEach((b) => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    if (level === 'high') fireConfig = { count: 110, speed: 1.25, glow: 1 };
    if (level === 'medium') fireConfig = { count: 60, speed: 0.95, glow: 0.65 };
    if (level === 'low') fireConfig = { count: 25, speed: 0.7, glow: 0.3 };
  };

  function animateFire() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (fireConfig.glow > 0) {
      const grad = ctx.createLinearGradient(0, canvas.height, 0, canvas.height - 220);
      grad.addColorStop(0, `rgba(255, 58, 0, ${0.14 * fireConfig.glow})`);
      grad.addColorStop(0.5, `rgba(255, 115, 0, ${0.05 * fireConfig.glow})`);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, canvas.height - 220, canvas.width, 220);
    }
    while (particles.length < fireConfig.count) particles.push(createEmber());
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life++;
      p.wobble += 0.05;
      p.x += p.vx + Math.sin(p.wobble) * 0.35;
      p.y += p.vy;
      const progress = p.life / p.maxLife;
      const alpha = Math.max(0, (1 - progress) * 0.85 * fireConfig.glow);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 - progress * 0.4), 0, Math.PI * 2);
      ctx.fillStyle = p.colorTpl.replace('ALPHA', alpha.toFixed(3));
      ctx.shadowBlur = 12 * fireConfig.glow;
      ctx.shadowColor = '#ff5500';
      ctx.fill();
      ctx.shadowBlur = 0;
      if (p.life >= p.maxLife || p.y < -20) particles.splice(i, 1);
    }
    requestAnimationFrame(animateFire);
  }
  animateFire();

  // --- 2. Render Puppies ---
  function getFilteredPups() {
    const pups = STORE.getState().pups;
    const q = (document.getElementById('pup-search').value || '').trim().toLowerCase();
    const sex = document.getElementById('sex-filter').value;
    const sort = document.getElementById('sort-filter').value;

    let list = pups.filter((p) => {
      if (activeBreed !== 'all' && p.breedCategory !== activeBreed) return false;
      if (sex !== 'all' && p.sex !== sex) return false;
      if (q) {
        const hay = `${p.name} ${p.breed} ${p.color} ${p.bio}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sort === 'price-asc') list.sort((a, b) => a.price - b.price);
    if (sort === 'price-desc') list.sort((a, b) => b.price - a.price);
    if (sort === 'gohome') list.sort((a, b) => (a.goHome || '').localeCompare(b.goHome || ''));
    return list;
  }

  function renderPups() {
    const state = STORE.getState();
    const grid = document.getElementById('pups-grid');
    const list = getFilteredPups();
    const reservedPupIds = new Set(state.orders.filter((o) => o.type === 'pup').map((o) => o.itemId));

    const openCount = state.pups.filter((p) => p.status !== 'Sold' && !reservedPupIds.has(p.id)).length;
    document.getElementById('reservation-status-pill').innerHTML =
      `<span>🔥 ${reservedPupIds.size} Reserved • ${openCount} Open</span>`;
    document.getElementById('stat-available-count').textContent = `${openCount} Pups`;

    if (!list.length) {
      grid.innerHTML = `<div class="info-card" style="grid-column:1/-1;text-align:center;">
        <h3>No matching puppies found</h3>
        <p>Try clearing your search or switching breed filters.</p>
      </div>`;
      return;
    }

    grid.innerHTML = list.map((p) => {
      const isRes = reservedPupIds.has(p.id) || p.status === 'Deposit Placed';
      const photoCount = (p.gallery || [p.image]).length;
      return `
        <article class="pup-card" ${p.videoUrl ? `onmouseenter="this.querySelector('video')?.play()" onmouseleave="const v=this.querySelector('video');if(v){v.pause();v.currentTime=0;}"` : ''}>
          <div class="pup-img-wrap">
            <img src="${p.image}" alt="${p.name} — ${p.breed}" loading="lazy" />
            ${p.videoUrl ? `<video src="${p.videoUrl}" muted loop playsinline preload="none" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity 0.25s;" onplaying="this.style.opacity=1" onpause="this.style.opacity=0"></video>` : ''}
            <span class="pup-status-badge ${isRes ? 'reserved' : ''}">
              ${isRes ? 'Deposit Placed' : p.status}
            </span>
            ${p.videoUrl ? `<span class="pup-photo-count" style="right:auto;left:0.85rem;top:2.8rem;">▶ Clip</span>` : ''}
            ${photoCount > 1 ? `<span class="pup-photo-count">📷 ${photoCount}</span>` : ''}
            <span class="pup-price-badge">${fmtMoney(p.price)}</span>
          </div>
          <div class="pup-body">
            <div class="pup-title-row">
              <h3>${p.name}</h3>
              <span class="pup-sex">${p.sex} • ${p.breed}</span>
            </div>
            <div class="pup-meta">
              DOB: <strong>${p.dobDisplay}</strong> • Go-home: <strong>${p.goHomeDisplay}</strong>
            </div>
            <p class="pup-bio">${p.bio}</p>
            <div class="trait-tags">
              ${(p.traits || []).map((t) => `<span class="trait-tag">${t}</span>`).join('')}
            </div>
            <div class="pup-actions" style="grid-template-columns:1fr 1fr 0.75fr;">
              <button type="button" class="btn btn-fire btn-sm" onclick="openPupCheckout('${p.id}', 'deposit')">
                ${isRes ? 'Deposit' : `Deposit ($${state.settings.depositAmount})`}
              </button>
              <button type="button" class="btn btn-outline-fire btn-sm" onclick="openPupCheckout('${p.id}', 'full')">
                Buy Full
              </button>
              <button type="button" class="btn btn-ghost btn-sm" onclick="openPupDetail('${p.id}')">
                Details
              </button>
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  document.querySelectorAll('#breed-filters .pill-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#breed-filters .pill-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeBreed = btn.dataset.breed;
      STORE.trackEvent('breed_filter', { breed: activeBreed });
      renderPups();
    });
  });

  let searchTimer = null;
  document.getElementById('pup-search').addEventListener('input', (e) => {
    renderPups();
    clearTimeout(searchTimer);
    const val = e.target.value.trim();
    if (val.length >= 2) {
      searchTimer = setTimeout(() => STORE.trackEvent('search', { q: val }), 600);
    }
  });
  document.getElementById('sex-filter').addEventListener('change', renderPups);
  document.getElementById('sort-filter').addEventListener('change', renderPups);

  // --- 3. Render Studs (Tantrum & TTG) + Progesterone Booking Calendar ---
  function renderStuds() {
    const state = STORE.getState();
    const studs = state.studs;
    const windows = state.settings.studWindows || ['Dec 12 – Dec 22, 2026', 'Jan 4 – Jan 18, 2027'];
    document.getElementById('stud-container').innerHTML = studs.map((s, idx) => `
      <div class="stud-showcase" style="${idx > 0 ? 'margin-top:1.75rem;' : ''}">
        <div class="stud-img-box">
          <img src="${s.image}" alt="${s.name} — ${s.subtitle}" />
        </div>
        <div>
          <span class="eyebrow">${s.subtitle}</span>
          <h3 style="font-size:2.1rem;font-weight:900;margin-bottom:0.35rem;">${s.name}</h3>
          <p style="color:var(--fire-gold);font-weight:800;font-size:1.15rem;margin-bottom:0.8rem;">
            Stud Fee: ${fmtMoney(s.studFee)} • Lock-In Deposit: ${fmtMoney(s.lockInFee)}
          </p>
          <p style="color:#d7cbc4;font-size:0.94rem;margin-bottom:1rem;">${s.bio}</p>
          <div style="font-size:0.86rem;color:var(--text-muted);margin-bottom:0.5rem;">
            <strong>Color:</strong> ${s.color} &nbsp;|&nbsp; <strong>Coat:</strong> ${s.coat} &nbsp;|&nbsp; <strong>Location:</strong> ${s.location}
          </div>
          <div class="dna-chips">
            ${(s.genetics || []).map((g) => `
              <div class="dna-chip" title="${g.desc}">
                <code>${g.code}</code>
                <span>${g.label}</span>
              </div>
            `).join('')}
          </div>

          <div class="summary-box" style="margin-top:1rem;">
            <span class="eyebrow">Breeder-to-Breeder Booking &amp; Progesterone Timing</span>
            <div class="form-grid" style="margin:0.5rem 0;">
              <div class="form-field full">
                <label>Available Stud Collection Windows (Set by Kennel)</label>
                <select id="stud-open-window-${s.id}" class="select-dark">
                  ${windows.map((w) => `<option value="${w}">${w} — Open</option>`).join('')}
                </select>
              </div>
              <div class="form-field">
                <label>Female Heat Day 1</label>
                <input type="date" id="stud-heat-date-${s.id}" class="input-dark" onchange="updateProgesteroneWindow('${s.id}')" />
              </div>
              <div class="form-field">
                <label>Breeding Method</label>
                <select id="stud-service-type-${s.id}" class="select-dark" onchange="updateProgesteroneWindow('${s.id}')">
                  <option value="Winston-Salem AI">Winston-Salem AI ($0 ship)</option>
                  <option value="Overnight Chilled Shipping">Overnight Chilled (+$175 est.)</option>
                </select>
              </div>
            </div>
            <div id="progesterone-guide-${s.id}" style="font-size:0.83rem;color:#ffd9ad;">
              Select your female's Day 1 heat date to calculate optimal progesterone test &amp; breeding days (Days 9–13).
            </div>
            <div style="font-size:0.78rem;color:var(--text-muted);margin-top:0.55rem;border-top:1px solid rgba(255,120,40,0.2);padding-top:0.45rem;">
              <strong>Outside Breeder Requirements:</strong> Signed stud agreement, verified lock-in deposit, progesterone timing, negative brucellosis test, female registration/info, and approved shipping schedule. <em>No guarantees on pregnancy, litter size, or colors.</em>
            </div>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:0.75rem;margin-top:1rem;">
            <button type="button" class="btn btn-fire" onclick="openStudCheckout('${s.id}')">Book a Date with Destiny (${fmtMoney(s.lockInFee)} Lock-In) 🔥</button>
            <button type="button" class="btn btn-outline-fire" onclick="openFaceTimeModal(null, 'Stud Service: ${s.name}')">Inquire Pedigree &amp; Shipping</button>
          </div>
        </div>
      </div>
    `).join('');
  }

  window.updateProgesteroneWindow = function (studId = 'tantrum') {
    const dtStr = document.getElementById(`stud-heat-date-${studId}`)?.value;
    const method = document.getElementById(`stud-service-type-${studId}`)?.value;
    const out = document.getElementById(`progesterone-guide-${studId}`);
    if (!out) return;
    if (!dtStr) {
      out.innerHTML = 'Select your female\'s Day 1 heat date to calculate optimal progesterone test &amp; breeding days.';
      return;
    }
    const base = new Date(dtStr + 'T12:00:00');
    const addDays = (d) => {
      const copy = new Date(base);
      copy.setDate(copy.getDate() + d);
      return copy.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    };
    out.innerHTML = `
      <strong>Recommended Schedule (${method}):</strong>
      1st Progesterone Test: <strong>${addDays(6)}</strong> (Day 7) •
      Target Breeding Window: <strong>${addDays(9)} – ${addDays(12)}</strong> (Days 10–13).
      Lock in now to reserve collection slot.
    `;
  };

  // --- 4. Render Trust Vault, Females, Productions, Reviews, FAQs ---
  function renderExtras() {
    const state = STORE.getState();

    document.getElementById('trust-vault-grid').innerHTML = DATA.TRUST_VAULT.map((t) => `
      <div class="info-card">
        <span class="eyebrow">${t.badge}</span>
        <h3>${t.title}</h3>
        <p style="color:var(--fire-gold);font-weight:700;font-size:0.82rem;margin-bottom:0.45rem;">✓ ${t.status}</p>
        <p>${t.detail}</p>
      </div>
    `).join('');

    const femEl = document.getElementById('females-grid');
    femEl.innerHTML = state.females.length ? state.females.map((f) => `
      <div class="pup-card">
        ${f.image ? `<div class="pup-img-wrap"><img src="${f.image}" alt="${f.name} — ${f.breed}" loading="lazy" /></div>` : ''}
        <div class="pup-body">
          <span class="eyebrow">${f.breed}</span>
          <h3 style="margin-bottom:0.25rem;">${f.name}</h3>
          <p style="color:var(--fire-gold);font-weight:700;font-size:0.85rem;margin-bottom:0.5rem;">${f.color} • ${f.weight}</p>
          <p class="pup-bio">${f.note}</p>
          <div class="trait-tags" style="margin-bottom:0;">
            <span class="trait-tag">${f.status}</span>
            <span class="trait-tag">${f.testing}</span>
          </div>
        </div>
      </div>
    `).join('') : `<div class="info-card" style="grid-column:1/-1;text-align:center;">
      <h3>Foundation Dams Showcase</h3>
      <p>Pedigrees, DNA panels, and mother profiles are being updated. Contact us or join the VIP Litter Drop for upcoming dam details.</p>
    </div>`;

    document.getElementById('productions-grid').innerHTML = state.productions.map((pr) => `
      <div class="pup-card">
        <div class="pup-img-wrap">
          <img src="${pr.image}" alt="${pr.name} — ${pr.breed}" loading="lazy" />
          <span class="pup-status-badge">${pr.age}</span>
        </div>
        <div class="pup-body">
          <div class="pup-title-row">
            <h3>${pr.name}</h3>
            <span class="pup-sex">${pr.breed}</span>
          </div>
          <div class="pup-meta">Color: <strong>${pr.color}</strong></div>
          <p class="pup-bio" style="margin-bottom:0;">${pr.caption}</p>
        </div>
      </div>
    `).join('');

    const revEl = document.getElementById('reviews-grid');
    revEl.innerHTML = DATA.REVIEWS.length ? DATA.REVIEWS.map((r) => `
      <div class="info-card">
        <div style="color:var(--fire-gold);margin-bottom:0.45rem;">${'★'.repeat(r.rating)}</div>
        <p style="color:#efe6df;margin-bottom:0.85rem;">“${r.text}”</p>
        <div style="font-size:0.82rem;color:var(--text-muted);">
          <strong style="color:#fff;">${r.author}</strong> • ${r.location}<br />
          <span>${r.pup}</span>
        </div>
      </div>
    `).join('') : `<div class="info-card" style="grid-column:1/-1;text-align:center;">
      <h3>Verified Fire Exotics Reviews</h3>
      <p>Verified customer testimonials and pickup photos will be posted here with family permission.</p>
    </div>`;

    document.getElementById('faq-list').innerHTML = DATA.FAQS.map((item, idx) => `
      <div class="faq-item ${idx === 0 ? 'open' : ''}">
        <button type="button" class="faq-q" onclick="this.parentElement.classList.toggle('open')">
          <span>${item.q}</span>
          <span class="icon">+</span>
        </button>
        <div class="faq-a">${item.a}</div>
      </div>
    `).join('');
  }

  // --- 5. Populate Select Dropdowns & Calculators ---
  function initCalculators() {
    const state = STORE.getState();
    const calcSelect = document.getElementById('calc-pup-select');
    const ftSelect = document.getElementById('ft-pup');
    const stateOpts = DATA.US_STATES.map((st) => `<option value="${st}">${st}</option>`).join('');
    ['co-state', 'vip-state'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = stateOpts;
    });

    calcSelect.innerHTML = state.pups.map((p) => `<option value="${p.id}">${p.name} — ${p.breed} (${fmtMoney(p.price)})</option>`).join('') +
      state.studs.map((s) => `<option value="stud:${s.id}">${s.name} — ${s.subtitle || s.breed} (${fmtMoney(s.studFee)})</option>`).join('');
    ftSelect.innerHTML = state.pups.map((p) => `<option value="${p.name} (${p.breed})">${p.name} — ${p.breed}</option>`).join('') +
      state.studs.map((s) => `<option value="Stud Service: ${s.name}">Stud Service: ${s.name}</option>`).join('');

    const updatePaymentCalc = () => {
      const id = calcSelect.value;
      const plan = document.getElementById('calc-plan-type').value;
      const breedingFee = Number(document.getElementById('calc-breeding').value);
      const isStud = id.startsWith('stud:');
      const studObj = isStud ? state.studs.find((s) => s.id === id.slice(5)) : null;
      const pupObj = !isStud ? state.pups.find((p) => p.id === id) : null;
      const base = isStud ? (studObj ? studObj.studFee : 1000) : (pupObj ? pupObj.price : 3000);
      const total = base + (isStud ? 0 : breedingFee);
      const deposit = isStud ? (studObj ? studObj.lockInFee : 500) : state.settings.depositAmount;
      const remaining = Math.max(0, total - deposit);

      let html = `<div><strong>Total Estimated Price:</strong> ${fmtMoney(total)}</div>`;
      if (plan === 'deposit') {
        html += `<div><strong>Due Today (Non-Refundable Deposit):</strong> <span style="color:var(--fire-gold);font-weight:800;">${fmtMoney(deposit)}</span></div>
                 <div><strong>Balance Due at Pickup / Delivery:</strong> ${fmtMoney(remaining)}</div>`;
      } else if (plan === 'split') {
        const half = Math.round(remaining / 2);
        html += `<div><strong>Due Today (Deposit):</strong> <span style="color:var(--fire-gold);font-weight:800;">${fmtMoney(deposit)}</span></div>
                 <div><strong>2 Milestone Payments:</strong> ${fmtMoney(half)} each before Go-Home</div>`;
      } else {
        html += `<div><strong>Pay in Full Today:</strong> <span style="color:var(--fire-gold);font-weight:800;">${fmtMoney(total)}</span></div>
                 <div><strong>Remaining Balance:</strong> $0</div>`;
      }
      document.getElementById('calc-output').innerHTML = html;
    };

    calcSelect.onchange = updatePaymentCalc;
    document.getElementById('calc-plan-type').onchange = updatePaymentCalc;
    document.getElementById('calc-breeding').onchange = updatePaymentCalc;
    updatePaymentCalc();

    const delivSelect = document.getElementById('deliv-region');
    const delivCity = document.getElementById('deliv-city');

    const STATE_TIERS = {
      NC: { label: 'North Carolina (In-State / Winston-Salem)', method: 'Pickup or Local Courier', eta: 'Same Day – 3 hrs', cost: 125 },
      SC: { label: 'South Carolina', method: 'I-85 / I-77 Halfway Meetup', eta: '2–4 hrs', cost: 175 },
      VA: { label: 'Virginia', method: 'I-85 / I-77 / I-81 Ground', eta: '2–5 hrs', cost: 195 },
      GA: { label: 'Georgia', method: 'I-85 Ground / Courier', eta: '4–6 hrs', cost: 245 },
      TN: { label: 'Tennessee', method: 'I-40 Ground / Courier', eta: '4–7 hrs', cost: 275 },
      MD: { label: 'Maryland / DC', method: 'I-95 / I-85 Corridor', eta: '5–6 hrs', cost: 350 },
      PA: { label: 'Pennsylvania', method: 'Ground or Flight Nanny', eta: '2 hr flight / 7h drive', cost: 425 },
      NJ: { label: 'New Jersey', method: 'Ground or Flight Nanny (EWR)', eta: '1.5 hr flight', cost: 450 },
      NY: { label: 'New York', method: 'In-Cabin Flight Nanny (JFK/LGA)', eta: '1.5 hr flight', cost: 475 },
      FL: { label: 'Florida', method: 'In-Cabin Flight Nanny (MIA/MCO/TPA)', eta: '2 hr flight', cost: 595 },
      OH: { label: 'Ohio', method: 'Ground or Flight Nanny', eta: '2 hr flight / 6.5h drive', cost: 425 },
      IL: { label: 'Illinois', method: 'In-Cabin Flight Nanny (ORD)', eta: '2 hr flight', cost: 575 },
      TX: { label: 'Texas', method: 'In-Cabin Flight Nanny (DFW/IAH)', eta: '2.5 hr flight', cost: 650 },
      AL: { label: 'Alabama', method: 'Ground or Flight Nanny', eta: '2 hr flight / 6.5h drive', cost: 425 },
      LA: { label: 'Louisiana', method: 'In-Cabin Flight Nanny (MSY)', eta: '2.5 hr flight', cost: 625 },
      MI: { label: 'Michigan', method: 'In-Cabin Flight Nanny (DTW)', eta: '2 hr flight', cost: 550 },
      AZ: { label: 'Arizona', method: 'In-Cabin Flight Nanny (PHX)', eta: '4.5 hr flight', cost: 725 },
      CO: { label: 'Colorado', method: 'In-Cabin Flight Nanny (DEN)', eta: '4 hr flight', cost: 695 },
      CA: { label: 'California', method: 'In-Cabin Flight Nanny (LAX/SFO)', eta: '5 hr flight', cost: 750 },
      WA: { label: 'Washington', method: 'In-Cabin Flight Nanny (SEA)', eta: '5.5 hr flight', cost: 775 }
    };

    const updateDeliv = () => {
      const cityRaw = (delivCity?.value || '').trim();
      const stateMatch = cityRaw.toUpperCase().match(/\b(NC|SC|VA|GA|TN|MD|PA|NJ|NY|FL|OH|IL|TX|AL|LA|MI|AZ|CO|WA)\b/);
      if (cityRaw && stateMatch && STATE_TIERS[stateMatch[1]]) {
        const t = STATE_TIERS[stateMatch[1]];
        window.INSTANT_QUOTE = { city: cityRaw, ...t };
        document.getElementById('deliv-output').innerHTML = `
          <div><strong>Instant Quote for ${cityRaw}:</strong> <span style="color:var(--fire-gold);font-weight:900;font-size:1.1rem;">${fmtMoney(t.cost)}</span></div>
          <div><strong>Method:</strong> ${t.method} • <strong>ETA:</strong> ${t.eta}</div>
        `;
        return;
      }
      window.INSTANT_QUOTE = null;
      const map = {
        'pickup': '<strong>Winston-Salem, NC Pickup:</strong> <span style="color:var(--fire-gold);font-weight:800;">$0</span> — Same-day scheduled meetup.',
        'nc-sc-va': '<strong>Regional Halfway Meetup:</strong> <span style="color:var(--fire-gold);font-weight:800;">$150–$250</span> — 2–5 hrs along I-40 / I-85 / I-77.',
        'east-coast': '<strong>East Coast Ground Courier:</strong> <span style="color:var(--fire-gold);font-weight:800;">$300–$450</span> — Climate-controlled door-to-door.',
        'flight-nanny': '<strong>In-Cabin Flight Nanny:</strong> <span style="color:var(--fire-gold);font-weight:800;">$550–$750</span> — Direct from GSO / CLT / RDU.'
      };
      document.getElementById('deliv-output').innerHTML = map[delivSelect.value];
    };
    delivSelect.onchange = updateDeliv;
    if (delivCity) delivCity.oninput = updateDeliv;
    updateDeliv();
  }

  document.querySelectorAll('#care-tabs .pill-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#care-tabs .pill-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      document.querySelectorAll('#care .tab-panel').forEach((p) => p.classList.remove('active'));
      document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
    });
  });

  // --- 6. Checkout / Deposit Modal (Features 1, 6, 10) ---
  function populateCheckoutSelects() {
    const kitSel = document.getElementById('co-kit-select');
    if (kitSel) {
      kitSel.innerHTML = DATA.GO_HOME_KITS.map((k) => `<option value="${k.id}">${k.name} (${k.price ? '+' + fmtMoney(k.price) : '$0'})</option>`).join('');
    }
    const delSel = document.getElementById('co-delivery');
    if (delSel) {
      let opts = DATA.DELIVERY_ROUTES.map((r) => `<option value="${r.id}">${r.city} — ${r.type} (${r.cost ? '+' + fmtMoney(r.cost) : '$0'})</option>`);
      if (window.INSTANT_QUOTE) {
        opts.unshift(`<option value="instant-quote">⚡ Instant Quote: ${window.INSTANT_QUOTE.city} (+${fmtMoney(window.INSTANT_QUOTE.cost)})</option>`);
      }
      delSel.innerHTML = opts.join('');
      if (window.INSTANT_QUOTE) delSel.value = 'instant-quote';
      else if (window.PREFILL_DELIVERY) delSel.value = window.PREFILL_DELIVERY;
    }
  }

  window.openPupCheckout = function (id, preferredPayType) {
    const pup = STORE.getState().pups.find((p) => p.id === id);
    if (!pup) return;
    STORE.trackEvent('checkout_start', { itemId: pup.id, breed: pup.breed });
    activeCheckoutItem = { type: 'pup', item: pup };
    document.getElementById('checkout-title').textContent = `Purchase / Reserve ${pup.name}`;
    document.getElementById('checkout-subtitle').textContent = `${pup.sex} ${pup.breed} • ${pup.color} • Go-Home: ${pup.goHomeDisplay}`;
    document.getElementById('checkout-form-view').style.display = 'block';
    document.getElementById('checkout-receipt-view').style.display = 'none';
    document.getElementById('co-kit-wrap').style.display = 'flex';
    populateCheckoutSelects();
    const paySel = document.getElementById('co-paytype');
    if (preferredPayType) paySel.value = preferredPayType;
    else if (window.PREFILL_DELIVERY && window.PREFILL_DELIVERY !== 'ws-pickup') paySel.value = 'full';
    else paySel.value = 'deposit';
    refreshCheckoutSummary();
    openModal('checkout-modal');
    setTimeout(() => window.initSignaturePad && window.initSignaturePad(), 60);
  };

  window.openCustomReservation = function (customItem) {
    activeCheckoutItem = { type: 'pup', item: customItem };
    document.getElementById('checkout-title').textContent = customItem.name;
    document.getElementById('checkout-subtitle').textContent = customItem.subtitle || 'Planned Litter Priority Pick';
    document.getElementById('checkout-form-view').style.display = 'block';
    document.getElementById('checkout-receipt-view').style.display = 'none';
    document.getElementById('co-kit-wrap').style.display = 'flex';
    populateCheckoutSelects();
    refreshCheckoutSummary();
    openModal('checkout-modal');
    setTimeout(() => window.initSignaturePad && window.initSignaturePad(), 60);
  };

  window.openStudCheckout = function (id) {
    const stud = STORE.getState().studs.find((s) => s.id === id);
    if (!stud) return;
    STORE.trackEvent('checkout_start', { itemId: stud.id, breed: stud.breed });
    const win = document.getElementById(`stud-open-window-${id}`)?.value || '';
    activeCheckoutItem = { type: 'stud', item: stud, windowNote: win };
    document.getElementById('checkout-title').textContent = `Book Stud: ${stud.name}`;
    document.getElementById('checkout-subtitle').textContent = `${stud.subtitle} • Window: ${win || 'Open'} • DNA: ${stud.dna}`;
    document.getElementById('checkout-form-view').style.display = 'block';
    document.getElementById('checkout-receipt-view').style.display = 'none';
    document.getElementById('co-kit-wrap').style.display = 'none';
    populateCheckoutSelects();
    refreshCheckoutSummary();
    openModal('checkout-modal');
    setTimeout(() => window.initSignaturePad && window.initSignaturePad(), 60);
  };

  window.refreshCheckoutSummary = function () {
    if (!activeCheckoutItem) return;
    const settings = STORE.getState().settings;
    const isPup = activeCheckoutItem.type === 'pup';
    const basePrice = isPup ? activeCheckoutItem.item.price : activeCheckoutItem.item.studFee;
    const kitId = isPup ? (document.getElementById('co-kit-select')?.value || 'none') : 'none';
    const kitObj = DATA.GO_HOME_KITS.find((k) => k.id === kitId) || DATA.GO_HOME_KITS[0];
    const delId = document.getElementById('co-delivery')?.value || 'ws-pickup';
    const delObj = (delId === 'instant-quote' && window.INSTANT_QUOTE)
      ? { city: window.INSTANT_QUOTE.city, code: 'QUOTE', type: window.INSTANT_QUOTE.method, cost: window.INSTANT_QUOTE.cost }
      : (DATA.DELIVERY_ROUTES.find((r) => r.id === delId) || DATA.DELIVERY_ROUTES[0]);
    const isVip = document.getElementById('co-vip-member')?.checked;

    const total = basePrice + kitObj.price + delObj.cost;
    const payType = document.getElementById('co-paytype').value;
    const standardDep = isPup ? settings.depositAmount : activeCheckoutItem.item.lockInFee;
    const dep = (isPup && isVip) ? (settings.vipDiscountDeposit || 400) : standardDep;
    const dueToday = payType === 'full' ? total : dep;
    const balance = Math.max(0, total - dueToday);

    document.getElementById('checkout-summary').innerHTML = `
      <div class="summary-row"><span>Selection</span><strong>${activeCheckoutItem.item.name}</strong></div>
      <div class="summary-row"><span>Base Price</span><span>${fmtMoney(basePrice)}</span></div>
      ${kitObj.price ? `<div class="summary-row"><span>${kitObj.name}</span><span>+${fmtMoney(kitObj.price)}</span></div>` : ''}
      ${delObj.cost ? `<div class="summary-row"><span>Delivery (${delObj.code})</span><span>+${fmtMoney(delObj.cost)}</span></div>` : ''}
      <div class="summary-row"><span>Total Price</span><span>${fmtMoney(total)}</span></div>
      <div class="summary-row"><span>Remaining Balance</span><span>${fmtMoney(balance)}</span></div>
      <div class="summary-row total"><span>Due Today ${isVip && isPup ? '(VIP Discount!)' : ''}</span><span>${fmtMoney(dueToday)}</span></div>
    `;
  };

  window.submitCheckout = async function (e) {
    e.preventDefault();
    if (!activeCheckoutItem) return;
    const sigImg = window.getSignatureDataUrl && window.getSignatureDataUrl();
    const buyer = document.getElementById('co-name').value.trim();
    if (!sigImg && !buyer) {
      alert('Please sign in the DocuSign signature box.');
      return;
    }

    const settings = STORE.getState().settings;
    const isPup = activeCheckoutItem.type === 'pup';
    const phone = document.getElementById('co-phone').value.trim();
    const email = document.getElementById('co-email').value.trim();
    const buyerState = document.getElementById('co-state').value;
    const method = document.getElementById('co-method').value;
    const payType = document.getElementById('co-paytype').value;
    const kitId = isPup ? (document.getElementById('co-kit-select')?.value || 'none') : 'none';
    const kitObj = DATA.GO_HOME_KITS.find((k) => k.id === kitId) || DATA.GO_HOME_KITS[0];
    const delId = document.getElementById('co-delivery')?.value || 'ws-pickup';
    const delObj = (delId === 'instant-quote' && window.INSTANT_QUOTE)
      ? { city: window.INSTANT_QUOTE.city, code: 'QUOTE', type: window.INSTANT_QUOTE.method, cost: window.INSTANT_QUOTE.cost }
      : (DATA.DELIVERY_ROUTES.find((r) => r.id === delId) || DATA.DELIVERY_ROUTES[0]);
    const isVip = document.getElementById('co-vip-member')?.checked;

    const basePrice = isPup ? activeCheckoutItem.item.price : activeCheckoutItem.item.studFee;
    const totalPrice = basePrice + kitObj.price + delObj.cost;
    const standardDep = isPup ? settings.depositAmount : activeCheckoutItem.item.lockInFee;
    const dep = (isPup && isVip) ? (settings.vipDiscountDeposit || 400) : standardDep;
    const dueToday = payType === 'full' ? totalPrice : dep;
    const balanceDue = Math.max(0, totalPrice - dueToday);
    const refId = 'FE-2026-' + Math.floor(1000 + Math.random() * 9000);

    const order = {
      refId,
      type: activeCheckoutItem.type,
      itemId: activeCheckoutItem.item.id,
      itemName: activeCheckoutItem.item.name,
      breed: activeCheckoutItem.item.breed,
      buyerName: buyer,
      buyerPhone: phone,
      buyerEmail: email,
      buyerState,
      method,
      payType,
      delivery: `${delObj.city} (${delObj.type})`,
      starterKit: kitObj.price > 0,
      kitName: kitObj.name,
      signatureData: sigImg || '',
      totalPrice,
      amountPaid: dueToday,
      balanceDue,
      status: method.includes('Square') ? 'Square Checkout Initiated' : 'DocuSigned • Pending Payment',
      createdAt: new Date().toISOString(),
      milestones: [
        { date: new Date().toISOString().slice(0, 10), title: 'DocuSign Agreement Signed & Locked', note: `${fmtMoney(dueToday)} via ${method}.` }
      ]
    };

    STORE.addOrder(order);

    // If Square selected, attempt live /api/square-checkout redirect
    if (method.includes('Square')) {
      try {
        const resp = await fetch('/api/square-checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            itemName: `${order.itemName} (${payType === 'full' ? 'Full Purchase' : 'Deposit'}${kitObj.price ? ' + ' + kitObj.name : ''})`,
            amountCents: dueToday * 100,
            customerEmail: email,
            refId
          })
        });
        const data = await resp.json();
        if (resp.ok && data.url) {
          window.location.href = data.url;
          return;
        }
      } catch (_) {}
    }

    const handleNote = method === 'Cash App' ? `Send to <strong>${settings.cashApp}</strong>`
      : method === 'Venmo' ? `Send to <strong>${settings.venmo}</strong>`
      : method === 'Zelle' ? `Send to <strong>${settings.zelle}</strong>`
      : method.includes('Square') ? `Reservation &amp; DocuSign saved! (Add <code>SQUARE_ACCESS_TOKEN</code> &amp; <code>SQUARE_LOCATION_ID</code> in Vercel to enable live Square redirect.)`
      : `Cash balance noted for Winston-Salem pickup.`;

    document.getElementById('checkout-form-view').style.display = 'none';
    const rec = document.getElementById('checkout-receipt-view');
    rec.style.display = 'block';
    rec.innerHTML = `
      <div class="summary-box" style="border-color:var(--fire-gold);">
        <h3 style="color:var(--fire-gold);margin-bottom:0.4rem;">🔥 DocuSign Agreement &amp; Reservation Confirmed!</h3>
        <p style="font-size:0.86rem;color:var(--text-muted);margin-bottom:0.7rem;">
          Buyer Portal Ref ID: <strong style="color:#fff;">${refId}</strong>
        </p>
        <div class="summary-row"><span>Buyer</span><strong>${buyer} (${buyerState})</strong></div>
        <div class="summary-row"><span>Reserved</span><strong>${order.itemName}</strong></div>
        ${kitObj.price ? `<div class="summary-row"><span>Go-Home Kit</span><span>${kitObj.name}</span></div>` : ''}
        <div class="summary-row"><span>Payment Method</span><strong>${method}</strong></div>
        <div class="summary-row"><span>Remaining Balance</span><span>${fmtMoney(balanceDue)}</span></div>
        <div class="summary-row total"><span>Amount Due Today</span><span>${fmtMoney(dueToday)}</span></div>
      </div>
      <p style="font-size:0.85rem;color:#d7cbc4;margin-bottom:0.9rem;">${handleNote} with memo <strong>${refId}</strong>.</p>
      <div style="display:flex;gap:0.55rem;flex-wrap:wrap;">
        <button type="button" class="btn btn-fire btn-sm" onclick="downloadPurchaseAgreement('${refId}')">📄 Download Signed Agreement</button>
        <button type="button" class="btn btn-outline-fire btn-sm" onclick="closeModal('checkout-modal'); openBuyerPortalWithRef('${refId}')">Open My Pup Portal</button>
        <button type="button" class="btn btn-ghost btn-sm" onclick="closeModal('checkout-modal')">Done</button>
      </div>
    `;
    showToast(`🔥 ${order.itemName} reserved &amp; signed! Ref: <strong>${refId}</strong>`);
  };

  window.downloadPurchaseAgreement = function (refId) {
    const o = STORE.findOrder(refId);
    if (!o) return;
    const html = `<!DOCTYPE html><html><head><title>Fire Exotics Purchase Agreement - ${o.refId}</title>
    <style>body{font-family:Arial,sans-serif;max-width:760px;margin:40px auto;color:#111;line-height:1.6}h1{color:#c93200}table{width:100%;border-collapse:collapse;margin:20px 0}td,th{border:1px solid #ccc;padding:8px;text-align:left}</style></head><body>
    <h1>FIRE EXOTICS — PUPPY / STUD PURCHASE AGREEMENT</h1>
    <p><strong>Kennel:</strong> Fire Exotics • Winston-Salem, NC • fireexotic.com<br><strong>Reference ID:</strong> ${o.refId} • <strong>Date:</strong> ${new Date(o.createdAt).toLocaleDateString()}</p>
    <table>
      <tr><th>Buyer Name</th><td>${o.buyerName} (${o.buyerState})</td><th>Contact</th><td>${o.buyerPhone} / ${o.buyerEmail}</td></tr>
      <tr><th>Dog / Service</th><td>${o.itemName} (${o.breed})</td><th>Delivery</th><td>${o.delivery}</td></tr>
      <tr><th>Total Price</th><td>${fmtMoney(o.totalPrice)}</td><th>Paid Today / Balance</th><td>${fmtMoney(o.amountPaid)} / ${fmtMoney(o.balanceDue)}</td></tr>
    </table>
    <h3>Terms &amp; Guarantees</h3>
    <ol>
      <li><strong>Non-Refundable Deposit:</strong> The $500 deposit is non-refundable in the event of buyer cancellation or change of mind and is applied toward the total purchase price.</li>
      <li><strong>Health &amp; Readiness:</strong> Puppies depart at 8+ weeks of age with age-appropriate vaccinations, deworming, and veterinary clearance.</li>
      <li><strong>Complimentary Hold:</strong> Up to 14 days complimentary holding after ready-to-go-home date with prior arrangement.</li>
      <li><strong>Remaining Balance:</strong> Due in full prior to transport departure or in cash at Winston-Salem pickup.</li>
    </ol>
    <p style="margin-top:24px;"><strong>Digital Buyer Signature (DocuSign Audit ${o.refId}):</strong></p>
    ${o.signatureData ? `<img src="${o.signatureData}" style="height:64px;border-bottom:1px solid #333;background:#222;padding:4px;border-radius:4px;" />` : ''}
    <p>Signed online by <em>${o.buyerName}</em> (${new Date(o.createdAt).toLocaleString()})</p>
    </body></html>`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    a.download = `Fire-Exotics-Agreement-${o.refId}.html`;
    a.click();
  };

  // --- 7. Puppy Detail Modal (with Multi-Photo Gallery) ---
  window.openPupDetail = function (id) {
    const p = STORE.getState().pups.find((x) => x.id === id);
    if (!p) return;
    STORE.trackEvent('pup_detail', { itemId: p.id, breed: p.breed });
    const gallery = p.gallery && p.gallery.length ? p.gallery : [p.image];
    document.getElementById('pup-detail-content').innerHTML = `
      <button type="button" class="modal-close" onclick="closeModal('pup-detail-modal')" aria-label="Close">×</button>
      <div style="display:grid;gap:1rem;">
        <img id="detail-main-img" src="${gallery[0]}" alt="${p.name}" style="width:100%;max-height:310px;object-fit:cover;border-radius:14px;" />
        ${gallery.length > 1 ? `
          <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
            ${gallery.map((src) => `<img src="${src}" onclick="document.getElementById('detail-main-img').src='${src}'" style="width:62px;height:62px;object-fit:cover;border-radius:8px;cursor:pointer;border:1px solid var(--fire-orange);" />`).join('')}
          </div>` : ''}
        <div>
          <span class="eyebrow">${p.breed} • ${p.sex}</span>
          <h2 style="font-size:1.85rem;">${p.name} — <span class="fire-gradient-text">${fmtMoney(p.price)}</span></h2>
          <p style="color:var(--text-muted);font-size:0.88rem;margin:0.3rem 0 0.7rem;">
            Color: <strong>${p.color}</strong> • Eyes: <strong>${p.eyes}</strong><br />
            DOB: <strong>${p.dobDisplay}</strong> • Go-Home: <strong>${p.goHomeDisplay}</strong>
          </p>
          <p style="color:#e2d7d0;font-size:0.93rem;margin-bottom:0.9rem;">${p.bio}</p>
          <div class="summary-box" style="margin:0.75rem 0;">
            <span class="eyebrow">Weekly Growth Timeline</span>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:0.45rem;font-size:0.78rem;margin-top:0.4rem;">
              <div><strong>Week 2</strong><br/><span style="color:var(--text-muted);">Eyes Open</span></div>
              <div><strong>Week 4</strong><br/><span style="color:var(--text-muted);">First Solid Food</span></div>
              <div><strong>Week 6</strong><br/><span style="color:var(--text-muted);">Vet Exam &amp; Shots</span></div>
              <div><strong>Week 8+</strong><br/><span style="color:var(--text-muted);">Go-Home Ready</span></div>
            </div>
          </div>
          <div class="trait-tags">${(p.traits || []).map((t) => `<span class="trait-tag">${t}</span>`).join('')}</div>
          <div style="display:flex;gap:0.7rem;flex-wrap:wrap;">
            <button type="button" class="btn btn-fire" onclick="closeModal('pup-detail-modal'); openPupCheckout('${p.id}', 'deposit')">Reserve ($${STORE.getState().settings.depositAmount} Deposit)</button>
            <button type="button" class="btn btn-outline-fire" onclick="closeModal('pup-detail-modal'); openPupCheckout('${p.id}', 'full')">Buy in Full (${fmtMoney(p.price)})</button>
            <button type="button" class="btn btn-ghost" onclick="closeModal('pup-detail-modal'); openFaceTimeModal(null, '${p.name} (${p.breed})')">Book Live FaceTime</button>
          </div>
        </div>
      </div>
    `;
    openModal('pup-detail-modal');
  };

  // --- 8. Buyer Portal ("My Fire Exotics Pup") — Feature 8 ---
  window.openBuyerPortalModal = function () {
    openModal('buyer-portal-modal');
  };

  window.openBuyerPortalWithRef = function (refId) {
    document.getElementById('bp-ref-input').value = refId;
    openModal('buyer-portal-modal');
    lookupBuyerPortal();
  };

  window.lookupBuyerPortal = function (e) {
    if (e) e.preventDefault();
    const ref = document.getElementById('bp-ref-input').value.trim();
    const order = STORE.findOrder(ref);
    const out = document.getElementById('bp-result');
    if (!order) {
      out.innerHTML = `<div class="calc-result" style="border-color:#ff2e00;">No reservation found for <strong>${ref}</strong>. Please check your Reference ID from your confirmation receipt.</div>`;
      return;
    }
    out.innerHTML = `
      <div class="summary-box">
        <div class="summary-row"><span>Pup / Service</span><strong>${order.itemName} (${order.breed})</strong></div>
        <div class="summary-row"><span>Status</span><strong style="color:var(--fire-gold);">${order.status}</strong></div>
        <div class="summary-row"><span>Total Paid</span><span>${fmtMoney(order.amountPaid)} of ${fmtMoney(order.totalPrice)}</span></div>
        <div class="summary-row total"><span>Remaining Balance</span><span>${fmtMoney(order.balanceDue)}</span></div>
      </div>
      <h4 style="margin:0.85rem 0 0.45rem;">🐾 Growth &amp; Vet Milestones</h4>
      <div style="display:grid;gap:0.45rem;margin-bottom:0.9rem;">
        ${(order.milestones || []).map((m) => `
          <div style="padding:0.55rem 0.75rem;background:#0d0807;border:1px solid var(--border-ember);border-radius:9px;font-size:0.84rem;">
            <strong style="color:var(--fire-amber);">${m.date} — ${m.title}</strong><br />
            <span style="color:#d7cbc4;">${m.note}</span>
          </div>
        `).join('')}
      </div>
      <div style="display:flex;gap:0.55rem;flex-wrap:wrap;">
        <button type="button" class="btn btn-fire btn-sm" onclick="downloadPurchaseAgreement('${order.refId}')">📄 Download Contract</button>
        <button type="button" class="btn btn-outline-fire btn-sm" onclick="closeModal('buyer-portal-modal'); document.getElementById('care')?.scrollIntoView({behavior:'smooth'})">📋 Shot &amp; Care Checklist</button>
        ${order.balanceDue > 0 ? `<button type="button" class="btn btn-outline-fire btn-sm" onclick="makePortalMilestonePayment('${order.refId}')">Pay \$500 Toward Balance</button>` : ''}
      </div>
    `;
  };

  window.makePortalMilestonePayment = function (refId) {
    const order = STORE.findOrder(refId);
    if (!order || order.balanceDue <= 0) return;
    const pay = Math.min(500, order.balanceDue);
    STORE.updateOrder(refId, {
      amountPaid: order.amountPaid + pay,
      balanceDue: order.balanceDue - pay,
      status: order.balanceDue - pay === 0 ? 'Paid in Full' : 'Milestone Payment Recorded'
    });
    lookupBuyerPortal();
    showToast(`🔥 Payment of <strong>${fmtMoney(pay)}</strong> recorded on ${refId}!`);
  };

  // --- 9. VIP Litter Drop ($2/mo Club), Quiz, FaceTime & Contact ---
  window.submitVipSignup = async function (e) {
    e.preventDefault();
    const entry = {
      name: document.getElementById('vip-name').value.trim(),
      contact: document.getElementById('vip-contact').value.trim(),
      breed: document.getElementById('vip-breed').value,
      state: document.getElementById('vip-state').value,
      priorityPass: document.getElementById('vip-pass').checked
    };
    STORE.addVip(entry);
    if (entry.priorityPass) {
      try {
        const res = await fetch('/api/stripe-checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            itemName: 'Fire Exotics VIP Litter Drop Club ($2/month)',
            amountCents: 200,
            mode: 'subscription',
            refId: 'VIP-' + Date.now()
          })
        });
        const data = await res.json();
        if (res.ok && data.url) { window.location.href = data.url; return; }
      } catch (_) {}
    }
    e.target.reset();
    showToast(`🔥 Welcome to the <strong>$2/mo VIP Fire Club</strong>, <strong>${entry.name}</strong>! You've unlocked early access & $100 off deposits ($400 VIP rate).`);
  };

  window.openQuizModal = () => openModal('quiz-modal');
  window.runBreedQuiz = function () {
    const vibe = document.getElementById('q-vibe').value;
    const budget = Number(document.getElementById('q-budget').value);
    const cat = vibe === 'bully' ? 'micro-bully' : 'toy-poodle';
    const pups = STORE.getState().pups;
    const pick = pups.find((p) => p.breedCategory === cat && p.price <= budget) || pups.find((p) => p.breedCategory === cat) || pups[0];

    document.getElementById('quiz-result').innerHTML = `
      <div class="calc-result">
        <span class="eyebrow">Best Fire Exotics Match</span>
        <h3 style="margin-bottom:0.3rem;">${pick.name} — ${pick.breed} (${fmtMoney(pick.price)})</h3>
        <p style="font-size:0.86rem;color:#d7cbc4;margin-bottom:0.75rem;">${pick.tagline} Go-home: ${pick.goHomeDisplay}.</p>
        <button type="button" class="btn btn-fire btn-sm" onclick="closeModal('quiz-modal'); openPupDetail('${pick.id}')">View ${pick.name}</button>
      </div>
    `;
  };

  window.openFaceTimeModal = function (e, preselect) {
    if (e) e.preventDefault();
    if (preselect) {
      const sel = document.getElementById('ft-pup');
      for (const opt of sel.options) {
        if (opt.value === preselect) opt.selected = true;
      }
    }
    const dateInput = document.getElementById('ft-date');
    if (dateInput && !dateInput.value) {
      const today = new Date().toISOString().slice(0, 10);
      dateInput.min = today;
      dateInput.value = today;
    }
    renderFaceTimeSlots();
    openModal('facetime-modal');
  };

  window.renderFaceTimeSlots = function () {
    const dateStr = document.getElementById('ft-date')?.value;
    const grid = document.getElementById('ft-slots-grid');
    const hidden = document.getElementById('ft-selected-hour');
    if (!grid || !hidden) return;
    hidden.value = '';
    const hours = STORE.getFaceTimeSlotsForDate(dateStr);
    if (!hours.length) {
      grid.innerHTML = `<span style="font-size:0.84rem;color:#ff8c66;">No open FaceTime slots on this date. Please pick another day.</span>`;
      return;
    }
    const fmtHr = (h) => `${h % 12 || 12}:00 ${h < 12 ? 'AM' : 'PM'}`;
    grid.innerHTML = hours.map((h) => `
      <button type="button" class="pill-btn" onclick="selectFaceTimeSlot(${h}, this)">${fmtHr(h)}</button>
    `).join('');
  };

  window.selectFaceTimeSlot = function (hour, btn) {
    document.querySelectorAll('#ft-slots-grid .pill-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('ft-selected-hour').value = String(hour);
  };

  window.submitFaceTime = function (e) {
    e.preventDefault();
    const name = document.getElementById('ft-name').value.trim();
    const phone = document.getElementById('ft-phone').value.trim();
    const pup = document.getElementById('ft-pup').value;
    const date = document.getElementById('ft-date').value;
    const hourRaw = document.getElementById('ft-selected-hour').value;
    if (!hourRaw) {
      alert('Please click an available hourly time slot.');
      return;
    }
    const hour = Number(hourRaw);
    const fmtHr = `${hour % 12 || 12}:00 ${hour < 12 ? 'AM' : 'PM'} EST`;
    const time = `${date} @ ${fmtHr}`;
    STORE.addFaceTime({ name, phone, pup, date, hour, time });
    closeModal('facetime-modal');
    showToast(`📱 FaceTime booked for <strong>${pup}</strong> on <strong>${time}</strong>! We'll text ${name} to confirm.`);
  };

  window.handleContactSubmit = function (e) {
    e.preventDefault();
    const name = document.getElementById('c-name').value;
    e.target.reset();
    showToast(`🔥 Thanks, <strong>${name}</strong>! Your Fire Exotics inquiry has been received.`);
  };

  window.requestTransportQuote = function () {
    const city = document.getElementById('deliv-city').value.trim();
    if (window.INSTANT_QUOTE) {
      document.getElementById('pups')?.scrollIntoView({ behavior: 'smooth' });
      showToast(`⚡ Applied <strong>${window.INSTANT_QUOTE.city} (${fmtMoney(window.INSTANT_QUOTE.cost)})</strong> delivery! Pick a pup below to pay deposit or full price.`);
    } else {
      showToast(`✈️ Type your City &amp; 2-letter State (e.g. <strong>Dallas, TX</strong>) for an instant flat-rate quote${city ? ` for ${city}` : ''}.`);
    }
  };

  window.openWaitlistToast = function () {
    document.getElementById('vip-drop')?.scrollIntoView({ behavior: 'smooth' });
    showToast(`🔥 Join the VIP Litter Drop below for 24-hour early access!`);
  };

  // --- Render & Subscribe ---
  function renderAll() {
    renderPups();
    renderStuds();
    renderExtras();
    initCalculators();
    window.renderDnaPredictor && window.renderDnaPredictor();
    window.renderKennelCam && window.renderKennelCam();
    window.renderRouteMap && window.renderRouteMap();
  }

  STORE.subscribe(renderAll);
  renderAll();
})();
