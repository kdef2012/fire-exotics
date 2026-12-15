(function () {
  const ADMIN_PIN = '7621';
  let isAuthed = false;
  let activeAdminTab = 'analytics';
  let editingPupGallery = [];

  const fmtMoney = (n) => '$' + Number(n || 0).toLocaleString('en-US');

  // --- PIN Modal ---
  window.openAdminLogin = function (e) {
    if (e) e.preventDefault();
    if (isAuthed) {
      openAdminPortal();
      return;
    }
    document.getElementById('admin-pin-input').value = '';
    document.getElementById('admin-pin-error').textContent = '';
    document.getElementById('admin-pin-modal').classList.add('open');
    setTimeout(() => document.getElementById('admin-pin-input').focus(), 80);
  };

  window.submitAdminPin = function (e) {
    e.preventDefault();
    const val = document.getElementById('admin-pin-input').value.trim();
    if (val === ADMIN_PIN) {
      isAuthed = true;
      document.getElementById('admin-pin-modal').classList.remove('open');
      openAdminPortal();
    } else {
      document.getElementById('admin-pin-error').textContent = 'Incorrect PIN. Please try again.';
    }
  };

  window.openAdminPortal = function () {
    document.getElementById('admin-portal').classList.add('open');
    renderAdminPortal();
  };

  window.closeAdminPortal = function () {
    document.getElementById('admin-portal').classList.remove('open');
  };

  window.switchAdminTab = function (tab) {
    activeAdminTab = tab;
    renderAdminPortal();
  };

  window.wipeLiveAnalytics = async function () {
    if (!confirm('Wipe all recorded analytics events from Supabase & this browser so counters start fresh at 0?')) return;
    await window.FIRE_SUPABASE?.clearAllAnalytics();
    localStorage.removeItem('fe_v2_events');
    window.FIRE_STORE.getState().events = [];
    renderAdminPortal();
  };

  // --- Main Admin Renderer ---
  window.renderAdminPortal = function () {
    const portal = document.getElementById('admin-portal');
    if (!portal.classList.contains('open')) return;

    document.querySelectorAll('.admin-nav-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === activeAdminTab);
    });

    const body = document.getElementById('admin-body');
    if (activeAdminTab === 'analytics') renderAnalytics(body);
    else if (activeAdminTab === 'pups') renderAdminPups(body);
    else if (activeAdminTab === 'program') renderAdminProgram(body);
    else if (activeAdminTab === 'portal') renderAdminBuyerPortal(body);
    else if (activeAdminTab === 'orders') renderAdminOrders(body);
    else if (activeAdminTab === 'kennel') renderAdminKennel(body);
    else if (activeAdminTab === 'copilot') renderAdminCopilot(body);
  };

  // --- 1. DATA-OVERLOAD ANALYTICS PORTAL (100% LIVE PRODUCTION DATA) ---
  function computeAnalytics() {
    const state = window.FIRE_STORE.getState();
    const events = state.events || [];
    const orders = state.orders || [];

    const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const DAY_NAMES = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
    const months = MONTH_NAMES.map((month) => ({ month, views: 0, inquiries: 0, orders: 0, revenue: 0 }));
    const days = DAY_NAMES.map((day) => ({ day, views: 0, orders: 0 }));
    const hours = new Array(24).fill(0);

    events.forEach((ev) => {
      const m = months[ev.month];
      if (m) {
        if (ev.type === 'pageview') m.views++;
        if (ev.type === 'facetime' || ev.type === 'vip_signup' || ev.type === 'pup_detail') m.inquiries++;
        if (ev.type === 'order') {
          m.orders++;
          m.revenue += Number(ev.payload?.totalPrice || 0);
        }
      }
      const dIdx = ev.day === 0 ? 6 : ev.day - 1;
      if (days[dIdx]) {
        if (ev.type === 'pageview' || ev.type === 'pup_detail') days[dIdx].views++;
        if (ev.type === 'order') days[dIdx].orders++;
      }
      if (typeof ev.hour === 'number' && hours[ev.hour] !== undefined) hours[ev.hour]++;
    });

    // State breakdown + breed preference (100% from real visitors & buyers)
    const stateMap = {};
    events.forEach((ev) => {
      const st = (ev.payload?.state || '').toUpperCase();
      if (!st || st === 'UNKNOWN') return;
      if (!stateMap[st]) stateMap[st] = { state: st, visitors: 0, buyers: 0, revenue: 0, microBully: 0, toyPoodle: 0, frenchBulldog: 0 };
      if (ev.type === 'pageview') stateMap[st].visitors++;
      const b = String(ev.payload?.breed || '').toLowerCase();
      if (b.includes('bully')) stateMap[st].microBully++;
      else if (b.includes('poodle')) stateMap[st].toyPoodle++;
      else if (b.includes('french') || b.includes('stud')) stateMap[st].frenchBulldog++;
    });
    orders.forEach((o) => {
      const st = (o.buyerState || 'Unknown').toUpperCase();
      if (!stateMap[st]) stateMap[st] = { state: st, visitors: 0, buyers: 0, revenue: 0, microBully: 0, toyPoodle: 0, frenchBulldog: 0 };
      stateMap[st].buyers++;
      stateMap[st].revenue += Number(o.totalPrice || 0);
    });
    const stateRows = Object.values(stateMap).sort((a, b) => (b.revenue - a.revenue) || (b.visitors - a.visitors));

    // Device split
    const devices = { Mobile: 0, Desktop: 0 };
    events.forEach((ev) => {
      if (ev.type === 'pageview' && ev.payload?.device) {
        devices[ev.payload.device] = (devices[ev.payload.device] || 0) + 1;
      }
    });

    // Pup & Stud popularity
    const popMap = {};
    state.pups.forEach((p) => { popMap[p.id] = { id: p.id, name: p.name, breed: p.breed, price: p.price, views: 0, details: 0, checkouts: 0 }; });
    state.studs.forEach((s) => { popMap[s.id] = { id: s.id, name: s.name, breed: s.breed, price: s.studFee, views: 0, details: 0, checkouts: 0 }; });
    events.forEach((ev) => {
      const id = ev.payload && ev.payload.itemId;
      if (!id || !popMap[id]) return;
      if (ev.type === 'pup_detail') { popMap[id].details++; popMap[id].views++; }
      if (ev.type === 'checkout_start' || ev.type === 'order') popMap[id].checkouts++;
    });
    const pupRows = Object.values(popMap).sort((a, b) => (b.details + b.checkouts * 5) - (a.details + a.checkouts * 5));

    // Totals & KPIs
    const totalViews = months.reduce((s, m) => s + m.views, 0);
    const totalOrders = orders.length;
    const totalRevenue = orders.reduce((s, o) => s + Number(o.totalPrice || 0), 0);
    const depositsCollected = orders.reduce((s, o) => s + Number(o.amountPaid || 0), 0);
    const pendingBalances = orders.reduce((s, o) => s + Number(o.balanceDue || 0), 0);
    const kitCount = orders.filter((o) => o.starterKit).length;
    const kitRate = totalOrders ? Math.round((kitCount / totalOrders) * 100) : 0;
    const convRate = totalViews ? ((totalOrders / totalViews) * 100).toFixed(2) : '0.00';
    const avgOrder = totalOrders ? Math.round(totalRevenue / totalOrders) : 0;

    // Peak summaries
    const busiestMonth = [...months].sort((a, b) => b.views - a.views || b.revenue - a.revenue)[0];
    const busiestDay = [...days].sort((a, b) => b.views - a.views)[0];
    const maxHr = Math.max(...hours);
    const peakHourIdx = maxHr > 0 ? hours.indexOf(maxHr) : 0;
    const fmtHour = (h) => `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`;

    // Payment methods
    const methodCounts = {};
    orders.forEach((o) => {
      methodCounts[o.method] = (methodCounts[o.method] || 0) + 1;
    });

    // Repeat customers computed from real orders
    const custMap = {};
    orders.forEach((o) => {
      const key = (o.buyerEmail || o.buyerPhone || o.buyerName || '').toLowerCase();
      if (!key) return;
      if (!custMap[key]) custMap[key] = { name: o.buyerName, state: o.buyerState || '—', orders: 0, totalSpent: 0, favorite: o.breed };
      custMap[key].orders++;
      custMap[key].totalSpent += Number(o.totalPrice || 0);
    });
    const repeatCustomers = Object.values(custMap).filter((c) => c.orders >= 2).sort((a, b) => b.totalSpent - a.totalSpent);

    const searches = events.filter((e) => e.type === 'search' && e.payload?.q).map((e) => e.payload.q);

    return {
      months, days, hours, stateRows, pupRows, totalViews, totalOrders, totalRevenue,
      depositsCollected, pendingBalances, kitRate, convRate, avgOrder,
      busiestMonth, busiestDay, peakHourLabel: maxHr > 0 ? fmtHour(peakHourIdx) : '—',
      methodCounts, searches, devices,
      repeatCustomers,
      vipCount: state.vip.length,
      facetimeCount: state.facetime.length,
      recentEvents: [...events].reverse().slice(0, 15)
    };
  }

  function drawBarChart(canvasId, labels, values, colorStart, colorEnd) {
    const c = document.getElementById(canvasId);
    if (!c) return;
    const ctx = c.getContext('2d');
    const w = c.width = c.parentElement.clientWidth - 24;
    const h = c.height = 190;
    ctx.clearRect(0, 0, w, h);

    const max = Math.max(...values, 1);
    const padB = 26;
    const padT = 16;
    const chartH = h - padB - padT;
    const barW = Math.max(8, (w / labels.length) * 0.62);
    const gap = w / labels.length;

    values.forEach((v, i) => {
      const bh = (v / max) * chartH;
      const x = i * gap + (gap - barW) / 2;
      const y = h - padB - bh;
      const grad = ctx.createLinearGradient(0, y, 0, h - padB);
      grad.addColorStop(0, colorStart);
      grad.addColorStop(1, colorEnd);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(x, y, barW, bh, [5, 5, 0, 0]) : ctx.fillRect(x, y, barW, bh);
      ctx.fill();

      ctx.fillStyle = '#b8aba3';
      ctx.font = '11px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(labels[i], x + barW / 2, h - 8);
    });
  }

  function renderAnalytics(container) {
    const d = computeAnalytics();
    container.innerHTML = `
      <div class="admin-toolbar">
        <div>
          <h3 style="font-size:1.35rem;">🔥 Fire Exotics Live Business &amp; Customer Intelligence</h3>
          <p style="font-size:0.84rem;color:var(--text-muted);">
            100% Real Production Data •
            Peak Month: <strong style="color:var(--fire-gold);">${d.busiestMonth.month}</strong> •
            Peak Day: <strong style="color:var(--fire-gold);">${d.busiestDay.day}</strong> •
            Peak Hour: <strong style="color:var(--fire-gold);">${d.peakHourLabel}</strong> •
            Top Pup/Stud: <strong style="color:var(--fire-gold);">${d.pupRows[0]?.name || '—'}</strong>
          </p>
        </div>
        <div style="display:flex;gap:0.5rem;align-items:center;flex-wrap:wrap;">
          <span class="trait-tag">🟢 Live Supabase Telemetry</span>
          <button type="button" class="btn btn-ghost btn-sm" onclick="wipeLiveAnalytics()">🗑️ Wipe Test Analytics</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card"><span>Total Revenue</span><strong>${fmtMoney(d.totalRevenue)}</strong><small>${d.totalOrders} total orders</small></div>
        <div class="kpi-card"><span>Deposits Collected</span><strong>${fmtMoney(d.depositsCollected)}</strong><small>Pending Bal: ${fmtMoney(d.pendingBalances)}</small></div>
        <div class="kpi-card"><span>Avg Order Value</span><strong>${fmtMoney(d.avgOrder)}</strong><small>Starter Kit Attach: ${d.kitRate}%</small></div>
        <div class="kpi-card"><span>Site Views &amp; Conv.</span><strong>${d.totalViews.toLocaleString()}</strong><small>${d.convRate}% order conversion</small></div>
        <div class="kpi-card"><span>Busiest Month</span><strong>${d.busiestMonth.month}</strong><small>${fmtMoney(d.busiestMonth.revenue)} rev</small></div>
        <div class="kpi-card"><span>Busiest Day / Hour</span><strong>${d.busiestDay.day} @ ${d.peakHourLabel}</strong><small>${d.busiestDay.views.toLocaleString()} peak views</small></div>
        <div class="kpi-card"><span>VIP List &amp; FaceTime</span><strong>${d.vipCount} VIP • ${d.facetimeCount} FT</strong><small>Live captured leads</small></div>
        <div class="kpi-card"><span>Repeat Buyers</span><strong>${d.repeatCustomers.length}</strong><small>Multi-pup / stud clients</small></div>
      </div>

      <div class="admin-charts-grid">
        <div class="admin-panel">
          <h4>📅 Busiest Months (Revenue $)</h4>
          <canvas id="chart-months"></canvas>
        </div>
        <div class="admin-panel">
          <h4>📆 Busiest Days of Week (Traffic)</h4>
          <canvas id="chart-days"></canvas>
        </div>
      </div>

      <div class="admin-panel" style="margin-top:1rem;">
        <h4>⏰ Busiest Hours of Day (24-Hour Customer Activity Heatmap)</h4>
        <canvas id="chart-hours"></canvas>
      </div>

      <div class="admin-charts-grid" style="margin-top:1rem;">
        <div class="admin-panel">
          <h4>🗺️ Customer Geography &amp; Breed Preference by State</h4>
          <div class="table-wrap">
            <table class="admin-table">
              <thead><tr><th>State</th><th>Visitors</th><th>Buyers</th><th>Revenue</th><th>Micro Bully</th><th>Toy Poodle</th><th>Frenchie</th><th>Top Breed</th></tr></thead>
              <tbody>
                ${d.stateRows.map((s) => {
                  const hasBreed = (s.microBully + s.toyPoodle + s.frenchBulldog) > 0;
                  const top = !hasBreed ? '—' : (s.microBully >= s.toyPoodle && s.microBully >= s.frenchBulldog ? 'Micro Bully' :
                    (s.toyPoodle >= s.frenchBulldog ? 'Toy Poodle' : 'French Bulldog'));
                  return `<tr>
                    <td><strong>${s.state}</strong></td>
                    <td>${s.visitors || 0}</td>
                    <td>${s.buyers}</td>
                    <td>${fmtMoney(s.revenue)}</td>
                    <td>${s.microBully}</td>
                    <td>${s.toyPoodle}</td>
                    <td>${s.frenchBulldog}</td>
                    <td><span class="trait-tag">${top}</span></td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="admin-panel">
          <h4>🏆 Most Popular Pups &amp; Studs</h4>
          <div class="table-wrap">
            <table class="admin-table">
              <thead><tr><th>Name</th><th>Breed</th><th>Views</th><th>Detail Opens</th><th>Checkouts</th></tr></thead>
              <tbody>
                ${d.pupRows.map((p) => `<tr>
                  <td><strong>${p.name}</strong></td>
                  <td>${p.breed}</td>
                  <td>${p.views}</td>
                  <td>${p.details}</td>
                  <td><strong style="color:var(--fire-gold);">${p.checkouts}</strong></td>
                </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="admin-charts-grid" style="margin-top:1rem;">
        <div class="admin-panel">
          <h4>🔁 Repeat Customers Leaderboard</h4>
          <div class="table-wrap">
            <table class="admin-table">
              <thead><tr><th>Customer</th><th>State</th><th>Orders</th><th>Lifetime Spend</th><th>Favorite</th></tr></thead>
              <tbody>
                ${d.repeatCustomers.map((c) => `<tr>
                  <td><strong>${c.name}</strong></td><td>${c.state}</td><td>${c.orders}</td>
                  <td style="color:var(--fire-gold);font-weight:700;">${fmtMoney(c.totalSpent)}</td><td>${c.favorite}</td>
                </tr>`).join('') || '<tr><td colspan="5">No repeat customers in live-only mode yet.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>

        <div class="admin-panel">
          <h4>💳 Payment Methods, Devices &amp; Live Event Stream</h4>
          <div style="display:flex;flex-wrap:wrap;gap:0.45rem;margin-bottom:0.65rem;">
            ${Object.entries(d.methodCounts).map(([m, c]) => `<span class="trait-tag">${m}: <strong>${c}</strong></span>`).join('')}
            <span class="trait-tag">📱 Mobile: <strong>${d.devices.Mobile || 0}</strong></span>
            <span class="trait-tag">💻 Desktop: <strong>${d.devices.Desktop || 0}</strong></span>
          </div>
          ${d.searches.length ? `<div style="font-size:0.78rem;color:#ffd056;margin-bottom:0.5rem;">Recent Searches: ${[...new Set(d.searches)].slice(0, 8).join(', ')}</div>` : ''}
          <div style="font-size:0.8rem;color:var(--text-muted);max-height:150px;overflow-y:auto;">
            ${d.recentEvents.map((ev) => `<div>• <code>${ev.type}</code> ${JSON.stringify(ev.payload)} <span style="opacity:0.6;">(${new Date(ev.ts).toLocaleTimeString()})</span></div>`).join('') || 'No live events yet.'}
          </div>
        </div>
      </div>
    `;

    requestAnimationFrame(() => {
      drawBarChart('chart-months', d.months.map((m) => m.month), d.months.map((m) => m.revenue), '#ffb830', '#ff2e00');
      drawBarChart('chart-days', d.days.map((x) => x.day), d.days.map((x) => x.views), '#ff8c00', '#b81d00');
      drawBarChart('chart-hours', d.hours.map((_, i) => i % 3 === 0 ? `${i}h` : ''), d.hours, '#ffd056', '#ff4500');
    });
  }

  // --- 2. MANAGE PUPS TAB (CRUD + Photo Upload) ---
  function renderAdminPups(container, editId = null) {
    const state = window.FIRE_STORE.getState();
    const editing = editId ? state.pups.find((p) => p.id === editId) : null;
    if (editing && !editingPupGallery.length) {
      editingPupGallery = [...(editing.gallery || [editing.image])];
    }

    container.innerHTML = `
      <div class="admin-charts-grid" style="grid-template-columns: 1fr 1.15fr;align-items:start;">
        <form class="admin-panel" onsubmit="saveAdminPup(event)">
          <h4>${editing ? `Edit Pup: ${editing.name}` : '➕ Add New Puppy'}</h4>
          <input type="hidden" id="ap-id" value="${editing ? editing.id : ''}" />
          <div class="form-grid">
            <div class="form-field"><label>Name</label><input id="ap-name" class="input-dark" required value="${editing ? editing.name : ''}" placeholder="e.g. Blaze" /></div>
            <div class="form-field"><label>Breed</label>
              <select id="ap-breed" class="select-dark">
                <option value="Micro Bully|micro-bully" ${editing?.breedCategory === 'micro-bully' ? 'selected' : ''}>Micro Bully</option>
                <option value="Nano Bully|micro-bully" ${editing?.breed === 'Nano Bully' ? 'selected' : ''}>Nano Bully</option>
                <option value="Toy Poodle|toy-poodle" ${editing?.breedCategory === 'toy-poodle' ? 'selected' : ''}>Toy Poodle</option>
                <option value="Miniature Poodle|toy-poodle" ${editing?.breed === 'Miniature Poodle' ? 'selected' : ''}>Miniature Poodle</option>
                <option value="French Bulldog|french-bulldog" ${editing?.breedCategory === 'french-bulldog' ? 'selected' : ''}>French Bulldog</option>
                <option value="Doberman|doberman" ${editing?.breedCategory === 'doberman' ? 'selected' : ''}>Doberman</option>
              </select>
            </div>
            <div class="form-field"><label>Sex</label>
              <select id="ap-sex" class="select-dark">
                <option ${editing?.sex === 'Male' ? 'selected' : ''}>Male</option>
                <option ${editing?.sex === 'Female' ? 'selected' : ''}>Female</option>
              </select>
            </div>
            <div class="form-field"><label>Price ($)</label><input type="number" id="ap-price" class="input-dark" required value="${editing ? editing.price : 3000}" /></div>
            <div class="form-field"><label>Color</label><input id="ap-color" class="input-dark" required value="${editing ? editing.color : ''}" placeholder="Chocolate Tri" /></div>
            <div class="form-field"><label>Eyes</label><input id="ap-eyes" class="input-dark" value="${editing ? editing.eyes : 'Blue Eyes'}" /></div>
            <div class="form-field"><label>DOB Display</label><input id="ap-dob" class="input-dark" value="${editing ? editing.dobDisplay : 'December 1, 2026'}" /></div>
            <div class="form-field"><label>Go-Home Display</label><input id="ap-gohome" class="input-dark" value="${editing ? editing.goHomeDisplay : 'January 26, 2027'}" /></div>
            <div class="form-field"><label>Status Badge</label>
              <select id="ap-status" class="select-dark">
                <option ${editing?.status === 'Available Now' ? 'selected' : ''}>Available Now</option>
                <option ${editing?.status === 'Ready Dec 16' ? 'selected' : ''}>Ready Dec 16</option>
                <option ${editing?.status === 'Reserve for Jan 23' ? 'selected' : ''}>Reserve for Jan 23</option>
                <option ${editing?.status === 'Deposit Placed' ? 'selected' : ''}>Deposit Placed</option>
                <option ${editing?.status === 'Sold' ? 'selected' : ''}>Sold</option>
              </select>
            </div>
            <div class="form-field"><label>Traits (comma separated)</label><input id="ap-traits" class="input-dark" value="${editing ? editing.traits.join(', ') : 'Vet Checked, Thick Bone, Family Raised'}" /></div>
            <div class="form-field full"><label>Hover Loop Video URL (.mp4 / .webm — optional)</label><input id="ap-video" class="input-dark" value="${editing?.videoUrl || ''}" placeholder="https://.../pup-clip.mp4" /></div>
            <div class="form-field full"><label>Bio / Description</label><textarea id="ap-bio" rows="3" class="textarea-dark" required>${editing ? editing.bio : ''}</textarea></div>
            <div class="form-field full">
              <label>Upload Puppy Pictures (Add 1 or more)</label>
              <input type="file" id="ap-files" accept="image/*" multiple class="input-dark" onchange="handlePupImageUpload(event)" />
              <div id="ap-gallery-preview" style="display:flex;flex-wrap:wrap;gap:0.5rem;margin-top:0.5rem;"></div>
            </div>
          </div>
          <div style="display:flex;gap:0.6rem;">
            <button type="submit" class="btn btn-fire btn-sm">${editing ? 'Save Changes' : 'Publish Puppy'}</button>
            ${editing ? `<button type="button" class="btn btn-ghost btn-sm" onclick="cancelEditPup()">Cancel</button>` : ''}
          </div>
        </form>

        <div class="admin-panel">
          <h4>Current Puppies (${state.pups.length})</h4>
          <div style="display:grid;gap:0.65rem;max-height:600px;overflow-y:auto;">
            ${state.pups.map((p) => `
              <div style="display:flex;align-items:center;gap:0.75rem;padding:0.6rem;background:#0d0807;border:1px solid var(--border-ember);border-radius:10px;">
                <img src="${p.image}" alt="${p.name}" style="width:58px;height:58px;object-fit:cover;border-radius:8px;" />
                <div style="flex:1;min-width:0;">
                  <strong>${p.name}</strong> <span style="color:var(--fire-gold);font-weight:700;">${fmtMoney(p.price)}</span>
                  <div style="font-size:0.78rem;color:var(--text-muted);">${p.breed} • ${p.sex} • ${p.status} (${(p.gallery || [p.image]).length} photos)</div>
                </div>
                <button type="button" class="btn btn-outline-fire btn-sm" onclick="startEditPup('${p.id}')">Edit</button>
                <button type="button" class="btn btn-ghost btn-sm" onclick="deleteAdminPup('${p.id}')">🗑</button>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
    renderGalleryPreview();
  }

  function renderGalleryPreview() {
    const el = document.getElementById('ap-gallery-preview');
    if (!el) return;
    el.innerHTML = editingPupGallery.map((src, i) => `
      <div style="position:relative;">
        <img src="${src}" style="width:64px;height:64px;object-fit:cover;border-radius:8px;border:1px solid var(--fire-orange);" />
        <button type="button" onclick="removeGalleryImg(${i})" style="position:absolute;top:-5px;right:-5px;background:#ff2e00;color:#fff;border:none;border-radius:50%;width:18px;height:18px;font-size:11px;cursor:pointer;">×</button>
      </div>
    `).join('');
  }

  window.handlePupImageUpload = function (e) {
    const files = [...(e.target.files || [])];
    files.forEach((f) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        editingPupGallery.push(ev.target.result);
        renderGalleryPreview();
      };
      reader.readAsDataURL(f);
    });
  };

  window.removeGalleryImg = function (idx) {
    editingPupGallery.splice(idx, 1);
    renderGalleryPreview();
  };

  window.startEditPup = function (id) {
    const p = window.FIRE_STORE.getState().pups.find((x) => x.id === id);
    editingPupGallery = p ? [...(p.gallery || [p.image])] : [];
    renderAdminPups(document.getElementById('admin-body'), id);
  };

  window.cancelEditPup = function () {
    editingPupGallery = [];
    renderAdminPups(document.getElementById('admin-body'), null);
  };

  window.saveAdminPup = function (e) {
    e.preventDefault();
    const existingId = document.getElementById('ap-id').value;
    const name = document.getElementById('ap-name').value.trim();
    const [breed, breedCategory] = document.getElementById('ap-breed').value.split('|');
    const id = existingId || name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + Math.floor(Math.random() * 999);
    const gallery = editingPupGallery.length ? [...editingPupGallery] : ['assets/images/khaos.jpg'];

    window.FIRE_STORE.savePup({
      id,
      name,
      breed,
      breedCategory,
      sex: document.getElementById('ap-sex').value,
      color: document.getElementById('ap-color').value.trim(),
      eyes: document.getElementById('ap-eyes').value.trim(),
      dob: '2026-12-01',
      dobDisplay: document.getElementById('ap-dob').value.trim(),
      goHome: '2027-01-26',
      goHomeDisplay: document.getElementById('ap-gohome').value.trim(),
      price: Number(document.getElementById('ap-price').value),
      deposit: window.FIRE_STORE.getState().settings.depositAmount,
      status: document.getElementById('ap-status').value,
      image: gallery[0],
      gallery,
      videoUrl: document.getElementById('ap-video').value.trim(),
      tagline: document.getElementById('ap-bio').value.trim().slice(0, 65) + '...',
      bio: document.getElementById('ap-bio').value.trim(),
      traits: document.getElementById('ap-traits').value.split(',').map((s) => s.trim()).filter(Boolean)
    });

    editingPupGallery = [];
    renderAdminPups(document.getElementById('admin-body'), null);
  };

  window.deleteAdminPup = function (id) {
    if (!confirm('Remove this puppy from listings?')) return;
    window.FIRE_STORE.deletePup(id);
    renderAdminPups(document.getElementById('admin-body'), null);
  };

  // --- 3. ORDERS, MILESTONES & VIP LEADS ---
  function renderAdminOrders(container) {
    const state = window.FIRE_STORE.getState();
    container.innerHTML = `
      <div class="admin-toolbar">
        <h3>📦 Reservations, Buyer Milestones &amp; VIP Leads</h3>
        <button type="button" class="btn btn-outline-fire btn-sm" onclick="exportOrdersCsv()">Export Orders CSV</button>
      </div>
      <div class="admin-panel" style="margin-bottom:1rem;">
        <h4>Active Orders &amp; Deposits (${state.orders.length})</h4>
        <div class="table-wrap">
          <table class="admin-table">
            <thead><tr><th>Ref ID</th><th>Pup/Stud</th><th>Buyer (State)</th><th>Paid / Total</th><th>Method</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              ${state.orders.map((o) => `<tr>
                <td><code>${o.refId}</code></td>
                <td><strong>${o.itemName}</strong></td>
                <td>${o.buyerName} (${o.buyerState || 'NC'})</td>
                <td>${fmtMoney(o.amountPaid)} / ${fmtMoney(o.totalPrice)}</td>
                <td>${o.method}</td>
                <td><span class="trait-tag">${o.status}</span></td>
                <td style="display:flex;gap:0.35rem;flex-wrap:wrap;">
                  <button type="button" class="btn btn-fire btn-sm" onclick="confirmOrderPayment('${o.refId}')">Confirm Paid</button>
                  <button type="button" class="btn btn-outline-fire btn-sm" onclick="addOrderMilestone('${o.refId}')">+ Milestone</button>
                </td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="admin-charts-grid">
        <div class="admin-panel">
          <h4>🔥 VIP Litter Drop Leads (${state.vip.length})</h4>
          <div style="font-size:0.84rem;color:var(--text-muted);display:grid;gap:0.45rem;">
            ${state.vip.map((v) => `<div><strong>${v.name}</strong> (${v.state}) — ${v.breed} • ${v.contact} ${v.priorityPass ? '<span class="trait-tag">$250 Priority Pass</span>' : ''}</div>`).join('') || 'No VIP signups yet.'}
          </div>
        </div>
        <div class="admin-panel">
          <h4>📱 FaceTime Requests (${state.facetime.length})</h4>
          <div style="font-size:0.84rem;color:var(--text-muted);display:grid;gap:0.45rem;">
            ${state.facetime.map((f) => `<div><strong>${f.name}</strong> — ${f.pup} (${f.time}) • ${f.phone}</div>`).join('') || 'No FaceTime requests yet.'}
          </div>
        </div>
      </div>
    `;
  }

  window.confirmOrderPayment = function (refId) {
    window.FIRE_STORE.updateOrder(refId, { status: 'Confirmed Paid / Active' });
    renderAdminOrders(document.getElementById('admin-body'));
  };

  window.addOrderMilestone = function (refId) {
    const title = prompt('Milestone title (e.g. "8-Week Vet Check & Shots"):');
    if (!title) return;
    const note = prompt('Update note for the buyer portal (e.g. "6.2 lbs — cleared for go-home!"):') || '';
    const order = window.FIRE_STORE.findOrder(refId);
    if (!order) return;
    const milestones = [...(order.milestones || []), { date: new Date().toISOString().slice(0, 10), title, note }];
    window.FIRE_STORE.updateOrder(refId, { milestones });
    renderAdminOrders(document.getElementById('admin-body'));
  };

  window.exportOrdersCsv = function () {
    const orders = window.FIRE_STORE.getState().orders;
    const rows = [['RefID', 'Item', 'Breed', 'Buyer', 'State', 'Method', 'Paid', 'Total', 'Status']];
    orders.forEach((o) => rows.push([o.refId, o.itemName, o.breed, o.buyerName, o.buyerState, o.method, o.amountPaid, o.totalPrice, o.status]));
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'fire-exotics-orders.csv';
    a.click();
  };

  // --- 4. KENNEL SETTINGS, CAM & FACETIME CALENDAR ---
  function renderAdminKennel(container) {
    const state = window.FIRE_STORE.getState();
    const s = state.settings;
    const sbCfg = window.FIRE_SUPABASE?.getConfig() || { url: '', key: '' };
    const sbConnected = window.FIRE_SUPABASE?.isConnected();
    container.innerHTML = `
      <div class="admin-panel" style="margin-bottom:1rem;border-color:${sbConnected ? '#22c55e' : 'var(--border-hot)'};">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.5rem;">
          <h4 style="margin:0;">🗄️ Dedicated Supabase Database Connection</h4>
          <span class="trait-tag">${sbConnected ? '🟢 Connected to Supabase' : '⚪ Local Browser Mode (Not Connected Yet)'}</span>
        </div>
        <p style="font-size:0.83rem;color:var(--text-muted);margin-bottom:0.75rem;">
          Create a <strong>new Supabase project</strong> (separate from your other projects), run <code>supabase/schema.sql</code> in its SQL Editor, and paste your Project URL + Anon Key below (or in <code>config.js</code>).
        </p>
        <form onsubmit="saveSupabaseConn(event)" class="form-grid" style="margin:0;">
          <div class="form-field"><label>Supabase Project URL</label><input id="sb-url" class="input-dark" value="${sbCfg.url}" placeholder="https://xxxxx.supabase.co" /></div>
          <div class="form-field"><label>Supabase Anon Public Key</label><input id="sb-key" class="input-dark" value="${sbCfg.key}" placeholder="eyJhbGciOi..." /></div>
          <div class="form-field full"><button type="submit" class="btn btn-fire btn-sm">Save &amp; Connect Supabase</button></div>
        </form>
      </div>

      <form class="admin-panel" style="margin-bottom:1rem;" onsubmit="saveKennelCamAndWindows(event)">
        <h4>🎥 Fire Kennel Cam &amp; Stud Heat-Cycle Windows</h4>
        <div class="form-grid">
          <div class="form-field">
            <label>Fire Kennel Cam Status</label>
            <select id="kc-active" class="select-dark">
              <option value="false" ${!s.kennelCamActive ? 'selected' : ''}>Offline (Standby Mode)</option>
              <option value="true" ${s.kennelCamActive ? 'selected' : ''}>LIVE / Active on Site</option>
            </select>
          </div>
          <div class="form-field">
            <label>Stream / Video Embed URL (optional)</label>
            <input id="kc-url" class="input-dark" value="${s.kennelCamUrl || ''}" placeholder="https://www.youtube.com/embed/..." />
          </div>
          <div class="form-field full">
            <label>Stud Open Collection / Heat-Cycle Windows (comma separated)</label>
            <input id="kc-windows" class="input-dark" value="${(s.studWindows || []).join(', ')}" />
          </div>
        </div>
        <button type="submit" class="btn btn-fire btn-sm">Save Cam &amp; Stud Dates</button>
      </form>

      <div class="admin-panel" style="margin-bottom:1rem;" id="admin-ft-scheduler">
        ${renderFaceTimeSchedulerHtml(s)}
      </div>

      <div class="admin-panel" style="margin-bottom:1rem;">
        <form onsubmit="saveKennelSettings(event)">
          <h4>⚙️ Payment Handles &amp; Pricing Settings</h4>
          <div class="form-grid">
            <div class="form-field"><label>Standard Deposit ($)</label><input type="number" id="ks-dep" class="input-dark" value="${s.depositAmount}" /></div>
            <div class="form-field"><label>Go-Home Starter Kit ($)</label><input type="number" id="ks-kit" class="input-dark" value="${s.starterKitPrice}" /></div>
            <div class="form-field"><label>Cash App Handle</label><input id="ks-ca" class="input-dark" value="${s.cashApp}" /></div>
            <div class="form-field"><label>Venmo Handle</label><input id="ks-ve" class="input-dark" value="${s.venmo}" /></div>
            <div class="form-field full"><label>Zelle Email / Phone</label><input id="ks-ze" class="input-dark" value="${s.zelle}" /></div>
          </div>
          <button type="submit" class="btn btn-fire btn-sm">Save Kennel Settings</button>
        </form>
      </div>
      <div style="margin-top:1rem;text-align:right;">
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.FIRE_STORE.resetDemoData()">Reset All Local Cache</button>
      </div>
    `;
  }

  // --- 4A. STUDS, FEMALES & PAST PRODUCTIONS FULL CRUD ---
  let editStudImg = '';
  let editFemaleImg = '';
  let editProdImg = '';

  function renderAdminProgram(container, editStudId = null, editFemIdx = -1, editProdIdx = -1) {
    const state = window.FIRE_STORE.getState();
    const st = editStudId ? state.studs.find((x) => x.id === editStudId) : null;
    const fem = editFemIdx >= 0 ? state.females[editFemIdx] : null;
    const prod = editProdIdx >= 0 ? state.productions[editProdIdx] : null;
    if (st && !editStudImg) editStudImg = st.image || '';
    if (fem && !editFemaleImg) editFemaleImg = fem.image || '';
    if (prod && !editProdImg) editProdImg = prod.image || '';

    container.innerHTML = `
      <!-- STUDS CRUD -->
      <div class="admin-charts-grid" style="align-items:start;margin-bottom:1.25rem;">
        <form class="admin-panel" onsubmit="saveAdminStudFull(event)">
          <h4>${st ? `✏️ Edit Stud: ${st.name}` : '➕ Add New Stud (for Stud Lock-In)'}</h4>
          <input type="hidden" id="sd-id" value="${st ? st.id : ''}" />
          <div class="form-grid">
            <div class="form-field"><label>Stud Name (Shows on Stud Lock-In)</label><input id="sd-name" class="input-dark" required value="${st ? st.name : ''}" placeholder="e.g. TTG or TANTRUM" /></div>
            <div class="form-field"><label>Subtitle</label><input id="sd-sub" class="input-dark" value="${st ? (st.subtitle || '') : 'Merle Micro Bully Stud'}" /></div>
            <div class="form-field"><label>Breed</label><input id="sd-breed" class="input-dark" required value="${st ? st.breed : 'Micro Bully'}" /></div>
            <div class="form-field"><label>Color</label><input id="sd-color" class="input-dark" value="${st ? st.color : ''}" placeholder="Merle" /></div>
            <div class="form-field"><label>Coat</label><input id="sd-coat" class="input-dark" value="${st ? st.coat : 'Short / Sleek'}" /></div>
            <div class="form-field"><label>DNA String</label><input id="sd-dna" class="input-dark" value="${st ? st.dna : ''}" /></div>
            <div class="form-field"><label>Stud Fee ($)</label><input type="number" id="sd-fee" class="input-dark" required value="${st ? st.studFee : 1000}" /></div>
            <div class="form-field"><label>Lock-In Fee ($)</label><input type="number" id="sd-lock" class="input-dark" required value="${st ? st.lockInFee : 500}" /></div>
            <div class="form-field full"><label>Bio / Description</label><textarea id="sd-bio" rows="2" class="textarea-dark">${st ? st.bio : ''}</textarea></div>
            <div class="form-field full">
              <label>Upload Stud Picture</label>
              <input type="file" accept="image/*" class="input-dark" onchange="uploadSingleAdminImg(event, 'stud')" />
              ${editStudImg ? `<img src="${editStudImg}" style="width:72px;height:72px;object-fit:cover;border-radius:8px;margin-top:0.4rem;border:1px solid var(--fire-orange);" />` : ''}
            </div>
          </div>
          <div style="display:flex;gap:0.5rem;">
            <button type="submit" class="btn btn-fire btn-sm">${st ? 'Save Stud Changes' : 'Add Stud'}</button>
            ${st ? `<button type="button" class="btn btn-ghost btn-sm" onclick="cancelEditProgram('stud')">Cancel</button>` : ''}
          </div>
        </form>

        <div class="admin-panel">
          <h4>🧬 Active Studs (${state.studs.length})</h4>
          <div style="display:grid;gap:0.6rem;">
            ${state.studs.map((s) => `
              <div style="display:flex;align-items:center;gap:0.7rem;padding:0.55rem;background:#0d0807;border:1px solid var(--border-ember);border-radius:10px;">
                <img src="${s.image}" style="width:54px;height:54px;object-fit:cover;border-radius:8px;" />
                <div style="flex:1;min-width:0;">
                  <strong>${s.name}</strong> <span style="color:var(--fire-gold);font-weight:700;">${fmtMoney(s.studFee)}</span>
                  <div style="font-size:0.76rem;color:var(--text-muted);">${s.breed} • ${s.color} • Lock-In: ${fmtMoney(s.lockInFee)}</div>
                </div>
                <button type="button" class="btn btn-outline-fire btn-sm" onclick="startEditStud('${s.id}')">Edit</button>
                <button type="button" class="btn btn-ghost btn-sm" onclick="deleteAdminStud('${s.id}')">🗑</button>
              </div>
            `).join('')}
          </div>
        </div>
      </div>

      <!-- FEMALES CRUD -->
      <div class="admin-charts-grid" style="align-items:start;margin-bottom:1.25rem;">
        <form class="admin-panel" onsubmit="saveAdminFemale(event)">
          <h4>${fem ? `✏️ Edit Female: ${fem.name}` : '➕ Add Foundation Female'}</h4>
          <input type="hidden" id="fm-idx" value="${editFemIdx}" />
          <div class="form-grid">
            <div class="form-field"><label>Name</label><input id="fm-name" class="input-dark" required value="${fem ? fem.name : ''}" placeholder="e.g. Ember" /></div>
            <div class="form-field"><label>Breed</label><input id="fm-breed" class="input-dark" required value="${fem ? fem.breed : ''}" placeholder="Micro Bully" /></div>
            <div class="form-field"><label>Color</label><input id="fm-color" class="input-dark" value="${fem ? fem.color : ''}" /></div>
            <div class="form-field"><label>Weight / Size</label><input id="fm-weight" class="input-dark" value="${fem ? fem.weight : ''}" /></div>
            <div class="form-field full"><label>Litter / Pairing Status</label><input id="fm-status" class="input-dark" value="${fem ? fem.status : ''}" /></div>
            <div class="form-field full"><label>Health Testing</label><input id="fm-test" class="input-dark" value="${fem ? fem.testing : ''}" /></div>
            <div class="form-field full"><label>Notes / Bio</label><textarea id="fm-note" rows="2" class="textarea-dark">${fem ? fem.note : ''}</textarea></div>
            <div class="form-field full">
              <label>Upload Female Picture</label>
              <input type="file" accept="image/*" class="input-dark" onchange="uploadSingleAdminImg(event, 'female')" />
              ${editFemaleImg ? `<img src="${editFemaleImg}" style="width:72px;height:72px;object-fit:cover;border-radius:8px;margin-top:0.4rem;border:1px solid var(--fire-orange);" />` : ''}
            </div>
          </div>
          <div style="display:flex;gap:0.5rem;">
            <button type="submit" class="btn btn-fire btn-sm">${fem ? 'Save Female' : 'Add Female'}</button>
            ${fem ? `<button type="button" class="btn btn-ghost btn-sm" onclick="cancelEditProgram('female')">Cancel</button>` : ''}
          </div>
        </form>

        <div class="admin-panel">
          <h4>👑 Our Females (${state.females.length})</h4>
          <div style="display:grid;gap:0.6rem;">
            ${state.females.map((f, i) => `
              <div style="display:flex;align-items:center;gap:0.7rem;padding:0.55rem;background:#0d0807;border:1px solid var(--border-ember);border-radius:10px;">
                ${f.image ? `<img src="${f.image}" style="width:54px;height:54px;object-fit:cover;border-radius:8px;" />` : `<div style="width:54px;height:54px;border-radius:8px;background:#1d1310;display:flex;align-items:center;justify-content:center;font-size:0.7rem;color:var(--text-muted);">No Pic</div>`}
                <div style="flex:1;min-width:0;">
                  <strong>${f.name}</strong> <span style="font-size:0.78rem;color:var(--fire-amber);">${f.breed}</span>
                  <div style="font-size:0.76rem;color:var(--text-muted);">${f.color} • ${f.weight}</div>
                </div>
                <button type="button" class="btn btn-outline-fire btn-sm" onclick="startEditFemale(${i})">Edit</button>
                <button type="button" class="btn btn-ghost btn-sm" onclick="deleteAdminFemale(${i})">🗑</button>
              </div>
            `).join('')}
          </div>
        </div>
      </div>

      <!-- PAST PRODUCTIONS CRUD -->
      <div class="admin-charts-grid" style="align-items:start;">
        <form class="admin-panel" onsubmit="saveAdminProduction(event)">
          <h4>${prod ? `✏️ Edit Past Production: ${prod.name}` : '➕ Add Past Production'}</h4>
          <input type="hidden" id="pr-idx" value="${editProdIdx}" />
          <div class="form-grid">
            <div class="form-field"><label>Dog Name</label><input id="pr-name" class="input-dark" required value="${prod ? prod.name : ''}" placeholder="e.g. Titan" /></div>
            <div class="form-field"><label>Breed</label><input id="pr-breed" class="input-dark" required value="${prod ? prod.breed : ''}" /></div>
            <div class="form-field"><label>Color</label><input id="pr-color" class="input-dark" value="${prod ? prod.color : ''}" /></div>
            <div class="form-field"><label>Age / Update Label</label><input id="pr-age" class="input-dark" value="${prod ? prod.age : 'Adult Update'}" /></div>
            <div class="form-field full"><label>Caption / Story</label><textarea id="pr-cap" rows="2" class="textarea-dark">${prod ? prod.caption : ''}</textarea></div>
            <div class="form-field full">
              <label>Upload Picture</label>
              <input type="file" accept="image/*" class="input-dark" onchange="uploadSingleAdminImg(event, 'prod')" />
              ${editProdImg ? `<img src="${editProdImg}" style="width:72px;height:72px;object-fit:cover;border-radius:8px;margin-top:0.4rem;border:1px solid var(--fire-orange);" />` : ''}
            </div>
          </div>
          <div style="display:flex;gap:0.5rem;">
            <button type="submit" class="btn btn-fire btn-sm">${prod ? 'Save Production' : 'Add Production'}</button>
            ${prod ? `<button type="button" class="btn btn-ghost btn-sm" onclick="cancelEditProgram('prod')">Cancel</button>` : ''}
          </div>
        </form>

        <div class="admin-panel">
          <h4>📸 Past Productions (${state.productions.length})</h4>
          <div style="display:grid;gap:0.6rem;">
            ${state.productions.map((pr, i) => `
              <div style="display:flex;align-items:center;gap:0.7rem;padding:0.55rem;background:#0d0807;border:1px solid var(--border-ember);border-radius:10px;">
                <img src="${pr.image}" style="width:54px;height:54px;object-fit:cover;border-radius:8px;" />
                <div style="flex:1;min-width:0;">
                  <strong>${pr.name}</strong> <span style="font-size:0.78rem;color:var(--fire-amber);">${pr.breed}</span>
                  <div style="font-size:0.76rem;color:var(--text-muted);">${pr.color} • ${pr.age}</div>
                </div>
                <button type="button" class="btn btn-outline-fire btn-sm" onclick="startEditProd(${i})">Edit</button>
                <button type="button" class="btn btn-ghost btn-sm" onclick="deleteAdminProd(${i})">🗑</button>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  window.uploadSingleAdminImg = function (e, target) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (target === 'stud') editStudImg = ev.target.result;
      if (target === 'female') editFemaleImg = ev.target.result;
      if (target === 'prod') editProdImg = ev.target.result;
      renderAdminProgram(
        document.getElementById('admin-body'),
        document.getElementById('sd-id')?.value || null,
        Number(document.getElementById('fm-idx')?.value ?? -1),
        Number(document.getElementById('pr-idx')?.value ?? -1)
      );
    };
    reader.readAsDataURL(file);
  };

  window.startEditStud = function (id) {
    const s = window.FIRE_STORE.getState().studs.find((x) => x.id === id);
    editStudImg = s ? s.image : '';
    renderAdminProgram(document.getElementById('admin-body'), id, -1, -1);
  };
  window.startEditFemale = function (idx) {
    const f = window.FIRE_STORE.getState().females[idx];
    editFemaleImg = f ? (f.image || '') : '';
    renderAdminProgram(document.getElementById('admin-body'), null, idx, -1);
  };
  window.startEditProd = function (idx) {
    const p = window.FIRE_STORE.getState().productions[idx];
    editProdImg = p ? (p.image || '') : '';
    renderAdminProgram(document.getElementById('admin-body'), null, -1, idx);
  };
  window.cancelEditProgram = function (kind) {
    if (kind === 'stud') editStudImg = '';
    if (kind === 'female') editFemaleImg = '';
    if (kind === 'prod') editProdImg = '';
    renderAdminProgram(document.getElementById('admin-body'));
  };

  window.saveAdminStudFull = function (e) {
    e.preventDefault();
    const existingId = document.getElementById('sd-id').value;
    const name = document.getElementById('sd-name').value.trim();
    const existing = existingId ? window.FIRE_STORE.getState().studs.find((s) => s.id === existingId) : null;
    const id = existingId || name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + Math.floor(Math.random() * 999);
    window.FIRE_STORE.saveStud({
      id,
      name,
      subtitle: document.getElementById('sd-sub').value.trim() || 'Stud',
      breed: document.getElementById('sd-breed').value.trim(),
      color: document.getElementById('sd-color').value.trim(),
      coat: document.getElementById('sd-coat').value.trim(),
      dna: document.getElementById('sd-dna').value.trim(),
      studFee: Number(document.getElementById('sd-fee').value),
      lockInFee: Number(document.getElementById('sd-lock').value),
      location: 'Winston-Salem, NC',
      image: editStudImg || existing?.image || 'assets/images/tantrum.jpg',
      bio: document.getElementById('sd-bio').value.trim(),
      genetics: existing?.genetics || []
    });
    editStudImg = '';
    renderAdminProgram(document.getElementById('admin-body'));
  };

  window.deleteAdminStud = function (id) {
    if (!confirm('Remove this stud?')) return;
    window.FIRE_STORE.deleteStud(id);
    renderAdminProgram(document.getElementById('admin-body'));
  };

  window.saveAdminFemale = function (e) {
    e.preventDefault();
    const idx = Number(document.getElementById('fm-idx').value);
    const existing = idx >= 0 ? window.FIRE_STORE.getState().females[idx] : null;
    window.FIRE_STORE.saveFemale({
      name: document.getElementById('fm-name').value.trim(),
      breed: document.getElementById('fm-breed').value.trim(),
      color: document.getElementById('fm-color').value.trim(),
      weight: document.getElementById('fm-weight').value.trim(),
      status: document.getElementById('fm-status').value.trim(),
      testing: document.getElementById('fm-test').value.trim(),
      note: document.getElementById('fm-note').value.trim(),
      image: editFemaleImg || existing?.image || ''
    }, idx);
    editFemaleImg = '';
    renderAdminProgram(document.getElementById('admin-body'));
  };

  window.deleteAdminFemale = function (idx) {
    if (!confirm('Remove this female?')) return;
    window.FIRE_STORE.deleteFemale(idx);
    renderAdminProgram(document.getElementById('admin-body'));
  };

  window.saveAdminProduction = function (e) {
    e.preventDefault();
    const idx = Number(document.getElementById('pr-idx').value);
    const existing = idx >= 0 ? window.FIRE_STORE.getState().productions[idx] : null;
    window.FIRE_STORE.saveProduction({
      name: document.getElementById('pr-name').value.trim(),
      breed: document.getElementById('pr-breed').value.trim(),
      color: document.getElementById('pr-color').value.trim(),
      age: document.getElementById('pr-age').value.trim(),
      caption: document.getElementById('pr-cap').value.trim(),
      image: editProdImg || existing?.image || 'assets/images/doberman.jpg'
    }, idx);
    editProdImg = '';
    renderAdminProgram(document.getElementById('admin-body'));
  };

  window.deleteAdminProd = function (idx) {
    if (!confirm('Remove this past production?')) return;
    window.FIRE_STORE.deleteProduction(idx);
    renderAdminProgram(document.getElementById('admin-body'));
  };

  window.saveKennelSettings = function (e) {
    e.preventDefault();
    window.FIRE_STORE.updateSettings({
      depositAmount: Number(document.getElementById('ks-dep').value),
      starterKitPrice: Number(document.getElementById('ks-kit').value),
      cashApp: document.getElementById('ks-ca').value.trim(),
      venmo: document.getElementById('ks-ve').value.trim(),
      zelle: document.getElementById('ks-ze').value.trim()
    });
    alert('Kennel settings saved!');
  };

  window.saveAdminStud = function (e) {
    e.preventDefault();
    const stud = { ...window.FIRE_STORE.getState().studs[0] };
    stud.studFee = Number(document.getElementById('st-fee').value);
    stud.lockInFee = Number(document.getElementById('st-lock').value);
    stud.dna = document.getElementById('st-dna').value.trim();
    stud.bio = document.getElementById('st-bio').value.trim();
    window.FIRE_STORE.saveStud(stud);
    alert('Stud updated!');
  };

  window.saveSupabaseConn = function (e) {
    e.preventDefault();
    const url = document.getElementById('sb-url').value.trim();
    const key = document.getElementById('sb-key').value.trim();
    window.FIRE_SUPABASE.saveConfig(url, key);
  };

  window.saveKennelCamAndWindows = function (e) {
    e.preventDefault();
    window.FIRE_STORE.updateSettings({
      kennelCamActive: document.getElementById('kc-active').value === 'true',
      kennelCamUrl: document.getElementById('kc-url').value.trim(),
      studWindows: document.getElementById('kc-windows').value.split(',').map((s) => s.trim()).filter(Boolean)
    });
    alert('Fire Kennel Cam & Stud Windows updated!');
  };

  // --- FaceTime Recurring Weekly + Specific-Date Override Scheduler ---
  const ALL_FT_HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21];
  const DOW_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const fmtHr = (h) => `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`;

  function renderFaceTimeSchedulerHtml(s) {
    const sched = s.facetimeSchedule || { weekly: {}, overrides: {} };
    const weekly = sched.weekly || {};
    const overrides = sched.overrides || {};
    return `
      <h4>📅 FaceTime Calendar Availability (Recurring Weekly + Specific Date Overrides)</h4>
      <p style="font-size:0.83rem;color:var(--text-muted);margin-bottom:0.85rem;">
        Check the hourly slots you're available each day of the week (e.g. every Friday 10am–8pm), then add specific date overrides (e.g. 12/01 only 2 hours).
      </p>
      <div style="display:grid;gap:0.55rem;margin-bottom:1.1rem;">
        ${DOW_NAMES.map((dayName, dow) => {
          const activeHrs = weekly[dow] || [];
          return `
            <div style="padding:0.55rem 0.7rem;background:#0d0807;border:1px solid var(--border-ember);border-radius:10px;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.4rem;">
                <strong style="font-size:0.88rem;color:var(--fire-gold);">Every ${dayName}</strong>
                <div style="display:flex;gap:0.35rem;">
                  <button type="button" class="pill-btn" style="font-size:0.72rem;padding:0.18rem 0.5rem;" onclick="setWeeklyDayPreset(${dow}, [10,11,12,13,14,15,16,17,18,19,20])">10am–8pm</button>
                  <button type="button" class="pill-btn" style="font-size:0.72rem;padding:0.18rem 0.5rem;" onclick="setWeeklyDayPreset(${dow}, [])">Closed</button>
                </div>
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:0.45rem;">
                ${ALL_FT_HOURS.map((h) => `
                  <label style="display:inline-flex;align-items:center;gap:0.25rem;font-size:0.76rem;cursor:pointer;background:rgba(255,255,255,0.04);padding:0.22rem 0.45rem;border-radius:6px;">
                    <input type="checkbox" ${activeHrs.includes(h) ? 'checked' : ''} onchange="toggleWeeklyHour(${dow}, ${h}, this.checked)" />
                    <span>${fmtHr(h)}</span>
                  </label>
                `).join('')}
              </div>
            </div>
          `;
        }).join('')}
      </div>

      <div style="padding:0.85rem;background:#0d0807;border:1px solid var(--border-hot);border-radius:10px;">
        <strong style="font-size:0.9rem;">📌 Specific Date Override (Overrides Weekly Schedule)</strong>
        <div class="form-grid" style="margin:0.6rem 0;">
          <div class="form-field"><label for="ft-ov-date">Specific Date</label><input type="date" id="ft-ov-date" class="input-dark" /></div>
          <div class="form-field"><label>Check Available Hours (leave all unchecked to Block Date)</label>
            <div style="display:flex;flex-wrap:wrap;gap:0.35rem;" id="ft-ov-hours">
              ${ALL_FT_HOURS.map((h) => `
                <label style="display:inline-flex;align-items:center;gap:0.2rem;font-size:0.75rem;cursor:pointer;background:rgba(255,255,255,0.05);padding:0.2rem 0.4rem;border-radius:6px;">
                  <input type="checkbox" value="${h}" /> <span>${fmtHr(h)}</span>
                </label>
              `).join('')}
            </div>
          </div>
        </div>
        <button type="button" class="btn btn-fire btn-sm" onclick="saveDateOverride()">Save Specific Date Override</button>
        <div style="display:flex;flex-wrap:wrap;gap:0.45rem;margin-top:0.75rem;">
          ${Object.entries(overrides).map(([dt, hrs]) => `
            <span class="trait-tag" style="display:inline-flex;align-items:center;gap:0.4rem;">
              <strong>${dt}:</strong> ${hrs.length ? hrs.map(fmtHr).join(', ') : 'Blocked / Closed'}
              <button type="button" onclick="removeDateOverride('${dt}')" style="background:none;border:none;color:#ff5b3b;cursor:pointer;font-weight:bold;">×</button>
            </span>
          `).join('')}
        </div>
      </div>
    `;
  }

  window.toggleWeeklyHour = function (dow, hour, checked) {
    const s = window.FIRE_STORE.getState().settings;
    const sched = JSON.parse(JSON.stringify(s.facetimeSchedule || { weekly: {}, overrides: {} }));
    const cur = new Set(sched.weekly[dow] || []);
    if (checked) cur.add(hour); else cur.delete(hour);
    sched.weekly[dow] = [...cur].sort((a, b) => a - b);
    window.FIRE_STORE.updateSettings({ facetimeSchedule: sched });
  };

  window.setWeeklyDayPreset = function (dow, hours) {
    const s = window.FIRE_STORE.getState().settings;
    const sched = JSON.parse(JSON.stringify(s.facetimeSchedule || { weekly: {}, overrides: {} }));
    sched.weekly[dow] = [...hours];
    window.FIRE_STORE.updateSettings({ facetimeSchedule: sched });
    document.getElementById('admin-ft-scheduler').innerHTML = renderFaceTimeSchedulerHtml(window.FIRE_STORE.getState().settings);
  };

  window.saveDateOverride = function () {
    const dt = document.getElementById('ft-ov-date')?.value;
    if (!dt) { alert('Pick a specific date first.'); return; }
    const checked = [...document.querySelectorAll('#ft-ov-hours input:checked')].map((el) => Number(el.value));
    const s = window.FIRE_STORE.getState().settings;
    const sched = JSON.parse(JSON.stringify(s.facetimeSchedule || { weekly: {}, overrides: {} }));
    sched.overrides[dt] = checked.sort((a, b) => a - b);
    window.FIRE_STORE.updateSettings({ facetimeSchedule: sched });
    document.getElementById('admin-ft-scheduler').innerHTML = renderFaceTimeSchedulerHtml(window.FIRE_STORE.getState().settings);
  };

  window.removeDateOverride = function (dt) {
    const s = window.FIRE_STORE.getState().settings;
    const sched = JSON.parse(JSON.stringify(s.facetimeSchedule || { weekly: {}, overrides: {} }));
    delete sched.overrides[dt];
    window.FIRE_STORE.updateSettings({ facetimeSchedule: sched });
    document.getElementById('admin-ft-scheduler').innerHTML = renderFaceTimeSchedulerHtml(window.FIRE_STORE.getState().settings);
  };

  // --- 4B. DEDICATED BUYER PORTAL MANAGER TAB ---
  function renderAdminBuyerPortal(container) {
    const orders = window.FIRE_STORE.getState().orders;
    container.innerHTML = `
      <div class="admin-toolbar">
        <div>
          <h3>🐾 Buyer Portal Manager ("My Fire Exotics Pup")</h3>
          <p style="font-size:0.84rem;color:var(--text-muted);">Post weekly weight/shot milestones &amp; balance updates directly to each buyer's portal.</p>
        </div>
      </div>
      <div style="display:grid;gap:1rem;">
        ${orders.map((o) => `
          <div class="admin-panel">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.6rem;">
              <div><strong>${o.itemName}</strong> (${o.breed}) — <code>${o.refId}</code> • Buyer: <strong>${o.buyerName}</strong></div>
              <span class="trait-tag">Paid ${fmtMoney(o.amountPaid)} / ${fmtMoney(o.totalPrice)} • Bal: ${fmtMoney(o.balanceDue)}</span>
            </div>
            <div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.65rem;">
              <input id="pm-title-${o.refId}" class="input-dark" placeholder="Milestone title (e.g. Week 6 Shots & 5.2 lbs)" style="flex:1;min-width:200px;" />
              <input id="pm-note-${o.refId}" class="input-dark" placeholder="Details for buyer..." style="flex:1.5;min-width:220px;" />
              <button type="button" class="btn btn-fire btn-sm" onclick="postPortalMilestone('${o.refId}')">+ Post to Buyer Portal</button>
              ${o.balanceDue > 0 ? `<button type="button" class="btn btn-outline-fire btn-sm" onclick="recordPortalPay('${o.refId}')">Record $500 Pay</button>` : ''}
            </div>
            <div style="font-size:0.8rem;color:var(--text-muted);">
              Latest milestones: ${(o.milestones || []).map((m) => `<span class="trait-tag">${m.date}: ${m.title}</span>`).join(' ')}
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  window.postPortalMilestone = function (refId) {
    const title = document.getElementById(`pm-title-${refId}`).value.trim();
    const note = document.getElementById(`pm-note-${refId}`).value.trim();
    if (!title) return;
    const o = window.FIRE_STORE.findOrder(refId);
    if (!o) return;
    const milestones = [...(o.milestones || []), { date: new Date().toISOString().slice(0, 10), title, note }];
    window.FIRE_STORE.updateOrder(refId, { milestones });
    renderAdminBuyerPortal(document.getElementById('admin-body'));
  };

  window.recordPortalPay = function (refId) {
    const o = window.FIRE_STORE.findOrder(refId);
    if (!o || o.balanceDue <= 0) return;
    const pay = Math.min(500, o.balanceDue);
    window.FIRE_STORE.updateOrder(refId, {
      amountPaid: o.amountPaid + pay,
      balanceDue: o.balanceDue - pay,
      status: o.balanceDue - pay === 0 ? 'Paid in Full' : 'Milestone Payment Recorded'
    });
    renderAdminBuyerPortal(document.getElementById('admin-body'));
  };

  // --- 5. CLAUDE DAY-TO-DAY ADMIN COPILOT ---
  let copilotMsgs = [];
  function renderAdminCopilot(container) {
    container.innerHTML = `
      <div class="admin-panel">
        <h4>🤖 Claude Day-to-Day Fire Exotics Copilot</h4>
        <p style="font-size:0.84rem;color:var(--text-muted);margin-bottom:0.8rem;">
          Powered by Anthropic Claude via <code>/api/claude</code> (set <code>ANTHROPIC_API_KEY</code> in Vercel Environment Variables).
        </p>
        <div style="display:flex;flex-wrap:wrap;gap:0.45rem;margin-bottom:0.85rem;">
          <button type="button" class="pill-btn" onclick="askCopilot('Review our analytics against my weekly KPIs (25-40 leads, 3-5 deposits, 1-2 stud bookings, 5-10 FaceTimes) and give me 3 revenue-boosting actions for this week.')">📊 Weekly KPI Check</button>
          <button type="button" class="pill-btn" onclick="askCopilot('Write 3 viral TikTok/IG Reels hooks & captions promoting our available Micro Bullies and Toy Poodles with our preferred CTAs.')">📱 TikTok / IG Content</button>
          <button type="button" class="pill-btn" onclick="askCopilot('Draft a warm, non-pushy follow-up text for an interested buyer who asked about prices and wants to see more pics.')">💬 Buyer Follow-Up</button>
          <button type="button" class="pill-btn" onclick="askCopilot('List the exact stud requirements checklist for an outside breeder booking Tantrum or TTG.')">🧬 Stud Checklist</button>
        </div>
        <div id="copilot-log" style="background:#0d0807;border:1px solid var(--border-ember);border-radius:10px;padding:1rem;min-height:220px;max-height:380px;overflow-y:auto;display:grid;gap:0.65rem;margin-bottom:0.8rem;">
          ${copilotMsgs.length ? copilotMsgs.map((m) => `<div class="ai-msg ${m.role}">${m.content}</div>`).join('') : '<div style="color:var(--text-muted);font-size:0.86rem;">Ask Claude anything about your puppies, analytics, customer replies, or daily kennel operations.</div>'}
        </div>
        <form onsubmit="submitCopilotForm(event)" style="display:flex;gap:0.5rem;">
          <input id="copilot-input" class="input-dark" style="flex:1;" placeholder="Ask Claude to draft a reply, analyze sales, or help with day-to-day ops..." required />
          <button type="submit" class="btn btn-fire btn-sm">Ask Claude 🔥</button>
        </form>
      </div>
    `;
  }

  window.askCopilot = function (promptText) {
    const inp = document.getElementById('copilot-input');
    if (inp) inp.value = promptText;
    submitCopilotForm(new Event('submit'));
  };

  window.submitCopilotForm = async function (e) {
    e.preventDefault();
    const inp = document.getElementById('copilot-input');
    const text = inp.value.trim();
    if (!text) return;
    inp.value = '';
    copilotMsgs.push({ role: 'user', content: text });
    renderAdminCopilot(document.getElementById('admin-body'));

    const cleanHistory = copilotMsgs.filter((m) => !String(m.content || '').startsWith('⚠️'));
    try {
      const a = computeAnalytics();
      const pups = window.FIRE_STORE.getState().pups;
      const res = await fetch('/api/claude', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'admin_copilot',
          messages: cleanHistory,
          context: {
            pups,
            analyticsSummary: {
              totalRevenue: a.totalRevenue,
              busiestMonth: a.busiestMonth.month,
              busiestDay: a.busiestDay.day,
              peakHour: a.peakHourLabel,
              topStates: a.stateRows.slice(0, 4),
              topPup: a.pupRows[0]
            }
          }
        })
      });
      const data = await res.json();
      copilotMsgs.push({ role: 'assistant', content: res.ok && data.reply ? data.reply : `⚠️ ${data.error || 'Add ANTHROPIC_API_KEY in Vercel Environment Variables to activate live Claude responses.'}` });
    } catch (_) {
      copilotMsgs.push({ role: 'assistant', content: '⚠️ Live Claude API runs on Vercel (/api/claude). Deploy to Vercel and add ANTHROPIC_API_KEY in Project Settings → Environment Variables.' });
    }
    renderAdminCopilot(document.getElementById('admin-body'));
  };
})();
