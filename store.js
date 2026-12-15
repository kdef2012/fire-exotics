(function () {
  const DATA = window.FIRE_DATA;
  const KEYS = {
    pups: 'fe_v2_pups',
    studs: 'fe_v2_studs',
    females: 'fe_v2_females',
    productions: 'fe_v2_productions',
    orders: 'fe_v2_orders',
    vip: 'fe_v2_vip',
    facetime: 'fe_v2_facetime',
    events: 'fe_v2_events',
    settings: 'fe_v2_settings'
  };

  function load(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return JSON.parse(JSON.stringify(fallback));
  }

  function save(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) {
      console.warn('Storage quota warning:', e);
    }
  }

  const defaultSettings = {
    depositAmount: 500,
    vipDiscountDeposit: 400,
    vipMonthlyPrice: 2,
    starterKitPrice: 125,
    kennelCamActive: false,
    kennelCamUrl: '',
    studWindows: ['Dec 12 – Dec 22, 2026', 'Jan 4 – Jan 18, 2027', 'Feb 1 – Feb 14, 2027'],
    facetimeSchedule: {
      weekly: {
        0: [12, 13, 14, 15, 16, 17], // Sun
        1: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19], // Mon
        2: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19], // Tue
        3: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19], // Wed
        4: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19], // Thu
        5: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20], // Fri (10am-8pm)
        6: [10, 11, 12, 13, 14, 15, 16, 17, 18] // Sat
      },
      overrides: {} // e.g. { '2026-12-01': [12, 13] } or [] for blocked
    },
    cashApp: '$FireExoticsNC',
    venmo: '@FireExoticsNC',
    zelle: 'payments@fireexotic.com',
    phone: '(336) 555-FIRE',
    email: 'info@fireexotic.com'
  };

  const state = {
    pups: load(KEYS.pups, DATA.PUPS.map((p) => ({ ...p, gallery: [p.image] }))),
    studs: load(KEYS.studs, DATA.STUDS),
    females: load(KEYS.females, DATA.FEMALES),
    productions: load(KEYS.productions, DATA.PAST_PRODUCTIONS),
    orders: load(KEYS.orders, []).filter((o) => o.refId !== 'FE-2026-7621'),
    vip: load(KEYS.vip, []),
    facetime: load(KEYS.facetime, []),
    events: load(KEYS.events, []),
    settings: load(KEYS.settings, defaultSettings)
  };

  const listeners = new Set();
  function notify() {
    listeners.forEach((fn) => fn(state));
  }

  window.FIRE_STORE = {
    getState: () => state,
    emit: notify,
    subscribe: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    // --- Pups CRUD ---
    savePup(pup) {
      const idx = state.pups.findIndex((p) => p.id === pup.id);
      if (idx >= 0) state.pups[idx] = pup;
      else state.pups.unshift(pup);
      save(KEYS.pups, state.pups);
      window.FIRE_SUPABASE?.upsertPup(pup);
      notify();
    },
    deletePup(id) {
      state.pups = state.pups.filter((p) => p.id !== id);
      save(KEYS.pups, state.pups);
      window.FIRE_SUPABASE?.deletePup(id);
      notify();
    },

    // --- Studs CRUD ---
    saveStud(stud) {
      const idx = state.studs.findIndex((s) => s.id === stud.id);
      if (idx >= 0) state.studs[idx] = stud;
      else state.studs.push(stud);
      save(KEYS.studs, state.studs);
      window.FIRE_SUPABASE?.upsertStud(stud);
      notify();
    },
    deleteStud(id) {
      state.studs = state.studs.filter((s) => s.id !== id);
      save(KEYS.studs, state.studs);
      window.FIRE_SUPABASE?.deleteStud(id);
      notify();
    },

    // --- Females & Productions ---
    saveFemale(fem, idx) {
      if (typeof idx === 'number' && idx >= 0) state.females[idx] = fem;
      else state.females.push(fem);
      save(KEYS.females, state.females);
      notify();
    },
    deleteFemale(idx) {
      state.females.splice(idx, 1);
      save(KEYS.females, state.females);
      notify();
    },
    saveProduction(prod, idx) {
      if (typeof idx === 'number' && idx >= 0) state.productions[idx] = prod;
      else state.productions.unshift(prod);
      save(KEYS.productions, state.productions);
      notify();
    },
    deleteProduction(idx) {
      state.productions.splice(idx, 1);
      save(KEYS.productions, state.productions);
      notify();
    },

    // --- Settings ---
    updateSettings(patch) {
      state.settings = { ...state.settings, ...patch };
      save(KEYS.settings, state.settings);
      notify();
    },

    // --- Orders / Buyer Portal ---
    addOrder(order) {
      state.orders.unshift(order);
      save(KEYS.orders, state.orders);
      window.FIRE_SUPABASE?.upsertOrder(order);
      this.trackEvent('order', {
        itemId: order.itemId,
        breed: order.breed,
        state: order.buyerState,
        amount: order.amountPaid,
        totalPrice: order.totalPrice,
        method: order.method,
        starterKit: !!order.starterKit,
        buyerName: order.buyerName
      });
      notify();
    },
    updateOrder(refId, patch) {
      const o = state.orders.find((x) => x.refId.toUpperCase() === refId.toUpperCase());
      if (!o) return null;
      Object.assign(o, patch);
      save(KEYS.orders, state.orders);
      window.FIRE_SUPABASE?.upsertOrder(o);
      notify();
      return o;
    },
    findOrder(refId) {
      if (!refId) return null;
      return state.orders.find((x) => x.refId.toUpperCase() === refId.trim().toUpperCase()) || null;
    },

    // --- VIP & FaceTime ---
    addVip(entry) {
      state.vip.unshift({ ...entry, createdAt: new Date().toISOString() });
      save(KEYS.vip, state.vip);
      window.FIRE_SUPABASE?.insertVip(entry);
      this.trackEvent('vip_signup', { breed: entry.breed, state: entry.state, priorityPass: !!entry.priorityPass });
      notify();
    },
    addFaceTime(entry) {
      state.facetime.unshift({ ...entry, createdAt: new Date().toISOString() });
      save(KEYS.facetime, state.facetime);
      window.FIRE_SUPABASE?.insertFaceTime(entry);
      this.trackEvent('facetime', { pup: entry.pup, state: entry.state || 'Unknown' });
      notify();
    },

    getFaceTimeSlotsForDate(dateStr) {
      if (!dateStr) return [];
      const sched = state.settings.facetimeSchedule || defaultSettings.facetimeSchedule;
      const overrides = sched.overrides || {};
      let hours = [];
      if (Object.prototype.hasOwnProperty.call(overrides, dateStr)) {
        hours = overrides[dateStr] || [];
      } else {
        const d = new Date(dateStr + 'T12:00:00');
        const dow = d.getDay();
        hours = (sched.weekly && sched.weekly[dow]) || [];
      }
      // Exclude already-booked slots for that date
      const booked = new Set(
        state.facetime
          .filter((f) => f.date === dateStr && typeof f.hour === 'number')
          .map((f) => f.hour)
      );
      return hours.filter((h) => !booked.has(h));
    },

    // --- Live Telemetry & Auto Visitor State/Geo ---
    getVisitorMeta() {
      let vid = localStorage.getItem('fe_visitor_id');
      if (!vid) {
        vid = 'v_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
        localStorage.setItem('fe_visitor_id', vid);
      }
      let geo = {};
      try { geo = JSON.parse(sessionStorage.getItem('fe_visitor_geo') || '{}'); } catch (_) {}
      const device = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? 'Mobile' : 'Desktop';
      return {
        visitorId: vid,
        state: geo.state || 'Unknown',
        city: geo.city || '',
        device
      };
    },

    async initVisitorGeo() {
      if (sessionStorage.getItem('fe_visitor_geo')) {
        this.trackEvent('pageview', { path: location.pathname });
        return;
      }
      let resolved = null;
      // 1. Try Vercel edge geolocation (/api/geo)
      try {
        const r = await fetch('/api/geo');
        if (r.ok) {
          const g = await r.json();
          if (g && g.state) resolved = { state: g.state, city: g.city || '' };
        }
      } catch (_) {}
      // 2. If not on Vercel, try ipwho.is
      if (!resolved) {
        try {
          const res = await fetch('https://ipwho.is/?fields=region_code,city,country_code');
          const g = await res.json();
          if (g && g.region_code) resolved = { state: g.region_code, city: g.city || '' };
        } catch (_) {}
      }
      if (resolved) {
        sessionStorage.setItem('fe_visitor_geo', JSON.stringify(resolved));
      }
      this.trackEvent('pageview', { path: location.pathname });
    },

    trackEvent(type, payload = {}) {
      const now = new Date();
      const meta = this.getVisitorMeta();
      const mergedPayload = { ...meta, ...payload };
      const evObj = {
        type,
        payload: mergedPayload,
        ts: now.toISOString(),
        month: now.getMonth(),
        day: now.getDay(), // 0=Sun..6=Sat
        hour: now.getHours()
      };
      state.events.push(evObj);
      if (state.events.length > 2000) state.events = state.events.slice(-2000);
      save(KEYS.events, state.events);
      window.FIRE_SUPABASE?.insertEvent(evObj);
    },

    resetDemoData() {
      Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
      location.reload();
    }
  };

  // Detect visitor state & track initial page view + sync with Supabase
  window.FIRE_STORE.initVisitorGeo();
  window.FIRE_SUPABASE?.bootstrap(window.FIRE_STORE);
})();
