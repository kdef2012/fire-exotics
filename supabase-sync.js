(function () {
  const savedCfg = (() => {
    try { return JSON.parse(localStorage.getItem('fe_supabase_cfg') || '{}'); } catch (_) { return {}; }
  })();

  const cfg = {
    url: (window.FIRE_CONFIG && window.FIRE_CONFIG.supabaseUrl) || savedCfg.url || '',
    key: (window.FIRE_CONFIG && window.FIRE_CONFIG.supabaseAnonKey) || savedCfg.key || ''
  };

  let sb = null;
  if (cfg.url && cfg.key && window.supabase && typeof window.supabase.createClient === 'function') {
    sb = window.supabase.createClient(cfg.url, cfg.key);
  }

  function mapPupToRow(p) {
    return {
      id: p.id, name: p.name, breed: p.breed, breed_category: p.breedCategory,
      sex: p.sex, color: p.color, eyes: p.eyes, dob: p.dob, dob_display: p.dobDisplay,
      go_home: p.goHome, go_home_display: p.goHomeDisplay, price: p.price, deposit: p.deposit,
      status: p.status, image: p.image, gallery: p.gallery || [p.image],
      tagline: p.tagline, bio: p.bio, traits: p.traits || []
    };
  }

  function mapRowToPup(r) {
    return {
      id: r.id, name: r.name, breed: r.breed, breedCategory: r.breed_category,
      sex: r.sex, color: r.color, eyes: r.eyes, dob: r.dob, dobDisplay: r.dob_display,
      goHome: r.go_home, goHomeDisplay: r.go_home_display, price: r.price, deposit: r.deposit,
      status: r.status, image: r.image, gallery: r.gallery || [r.image],
      tagline: r.tagline, bio: r.bio, traits: r.traits || []
    };
  }

  window.FIRE_SUPABASE = {
    isConnected: () => !!sb,
    getConfig: () => ({ ...cfg }),
    saveConfig(url, key) {
      localStorage.setItem('fe_supabase_cfg', JSON.stringify({ url: url.trim(), key: key.trim() }));
      location.reload();
    },
    async bootstrap(store) {
      if (!sb) return;
      try {
        const [{ data: pups }, { data: studs }, { data: orders }, { data: vips }, { data: fts }, { data: evs }] = await Promise.all([
          sb.from('pups').select('*'),
          sb.from('studs').select('*'),
          sb.from('orders').select('*').order('created_at', { ascending: false }),
          sb.from('vip_leads').select('*').order('created_at', { ascending: false }),
          sb.from('facetime_requests').select('*').order('created_at', { ascending: false }),
          sb.from('analytics_events').select('*').order('created_at', { ascending: false }).limit(1500)
        ]);

        const state = store.getState();
        if (pups && pups.length > 0) {
          state.pups = pups.map(mapRowToPup);
        } else {
          await sb.from('pups').upsert(state.pups.map(mapPupToRow));
        }

        if (studs && studs.length > 0) {
          state.studs = studs.map((s) => ({
            id: s.id, name: s.name, subtitle: s.subtitle, breed: s.breed,
            color: s.color, coat: s.coat, dna: s.dna, studFee: s.stud_fee,
            lockInFee: s.lock_in_fee, location: s.location, image: s.image,
            bio: s.bio, genetics: s.genetics || []
          }));
        } else {
          await sb.from('studs').upsert(state.studs.map((s) => ({
            id: s.id, name: s.name, subtitle: s.subtitle, breed: s.breed,
            color: s.color, coat: s.coat, dna: s.dna, stud_fee: s.studFee,
            lock_in_fee: s.lockInFee, location: s.location, image: s.image,
            bio: s.bio, genetics: s.genetics || []
          })));
        }

        if (orders && orders.length > 0) {
          state.orders = orders.map((o) => ({
            refId: o.ref_id, type: o.type, itemId: o.item_id, itemName: o.item_name,
            breed: o.breed, buyerName: o.buyer_name, buyerPhone: o.buyer_phone,
            buyerEmail: o.buyer_email, buyerState: o.buyer_state, method: o.method,
            payType: o.pay_type, delivery: o.delivery, starterKit: o.starter_kit,
            totalPrice: o.total_price, amountPaid: o.amount_paid, balanceDue: o.balance_due,
            status: o.status, milestones: o.milestones || [], createdAt: o.created_at
          }));
        }
        if (vips) state.vip = vips;
        if (fts) state.facetime = fts;
        if (evs && evs.length > 0) {
          state.events = evs.map((e) => ({
            type: e.event_type,
            payload: e.payload || {},
            ts: e.created_at,
            month: e.month_idx,
            day: e.day_idx,
            hour: e.hour_idx
          }));
        }
        store.emit && store.emit();
      } catch (err) {
        console.warn('Supabase sync notice:', err.message);
      }
    },
    async upsertPup(p) { if (sb) await sb.from('pups').upsert(mapPupToRow(p)); },
    async deletePup(id) { if (sb) await sb.from('pups').delete().eq('id', id); },
    async upsertStud(s) {
      if (!sb) return;
      await sb.from('studs').upsert({
        id: s.id, name: s.name, subtitle: s.subtitle, breed: s.breed,
        color: s.color, coat: s.coat, dna: s.dna, stud_fee: s.studFee,
        lock_in_fee: s.lockInFee, location: s.location, image: s.image,
        bio: s.bio, genetics: s.genetics || []
      });
    },
    async deleteStud(id) { if (sb) await sb.from('studs').delete().eq('id', id); },
    async upsertOrder(o) {
      if (!sb) return;
      await sb.from('orders').upsert({
        ref_id: o.refId, type: o.type, item_id: o.itemId, item_name: o.itemName,
        breed: o.breed, buyer_name: o.buyerName, buyer_phone: o.buyerPhone,
        buyer_email: o.buyerEmail, buyer_state: o.buyerState, method: o.method,
        pay_type: o.payType, delivery: o.delivery, starter_kit: !!o.starterKit,
        total_price: o.totalPrice, amount_paid: o.amountPaid, balance_due: o.balanceDue,
        status: o.status, milestones: o.milestones || [], created_at: o.createdAt
      });
    },
    async insertVip(v) {
      if (sb) await sb.from('vip_leads').insert({ name: v.name, contact: v.contact, breed: v.breed, state: v.state, priority_pass: !!v.priorityPass });
    },
    async insertFaceTime(f) {
      if (sb) await sb.from('facetime_requests').insert({ name: f.name, phone: f.phone, pup: f.pup, preferred_time: f.time });
    },
    async insertEvent(ev) {
      if (sb) await sb.from('analytics_events').insert({ event_type: ev.type, payload: ev.payload, month_idx: ev.month, day_idx: ev.day, hour_idx: ev.hour });
    },
    async clearAllAnalytics() {
      if (sb) await sb.from('analytics_events').delete().neq('id', 0);
    }
  };
})();
