/* SMILE UP — core: local state cache, language helpers, small UI utilities. */
(function () {
  'use strict';
  var KEY = 'smileup:state:v2';
  var LANG = (document.documentElement.lang || 'ar').slice(0, 2);

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) { return JSON.parse(raw); }
    } catch (e) {}
    var s = clone(window.DENT_SEED);
    var today = new Date();
    s.bookings.forEach(function (b, i) {
      var d = new Date(today.getTime() + (i - 1) * 86400000);
      b.date = d.toISOString().slice(0, 10);
      b.createdAt = new Date(today.getTime() - i * 3600000).toISOString();
    });
    s.messages.forEach(function (m) { m.createdAt = new Date().toISOString(); });
    save(s);
    return s;
  }
  function save(s) {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
    return s;
  }

  var state = load();

  var D = {
    lang: LANG,
    get state() { return state; },
    save: function () { save(state); },
    reset: function () { try { localStorage.removeItem(KEY); } catch (e) {} state = load(); return state; },
    /* pick the right language string out of {ar,en} objects */
    t: function (obj) {
      if (obj == null) { return ''; }
      if (typeof obj === 'string') { return obj; }
      return obj[LANG] || obj.ar || obj.en || '';
    },
    settings: function () { return state.settings; },
    service: function (id) { return state.services.filter(function (x) { return x.id === id; })[0]; },
    doctor: function (id) { return state.doctors.filter(function (x) { return x.id === id; })[0]; },
    booking: function (ref) { return state.bookings.filter(function (x) { return x.ref === ref; })[0]; },
    ref: function () {
      var s = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', out = 'SMILE-';
      for (var i = 0; i < 4; i++) { out += s[Math.floor(Math.random() * s.length)]; }
      return out;
    },
    esc: function (v) {
      return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    },
    q: function (k) { return new URLSearchParams(location.search).get(k) || ''; },
    money: function (v) { return v ? v + (LANG === 'ar' ? ' ج.م' : ' EGP') : (LANG === 'ar' ? 'يُحدد بعد الكشف' : 'Quoted after examination'); },
    date: function (iso) {
      if (!iso) { return '—'; }
      var d = new Date(iso + 'T00:00:00');
      try {
        return d.toLocaleDateString(LANG === 'ar' ? 'ar-EG' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
      } catch (e) { return iso; }
    },
    time: function (hm) {
      if (!hm) { return '—'; }
      var p = hm.split(':'), h = +p[0], m = p[1];
      if (LANG === 'ar') { var ap = h < 12 ? 'ص' : 'م'; var hh = h % 12 || 12; return hh + ':' + m + ' ' + ap; }
      var ap2 = h < 12 ? 'AM' : 'PM'; return (h % 12 || 12) + ':' + m + ' ' + ap2;
    },
    status: function (s) {
      /* the demo store says approved/rejected, Firestore says confirmed/cancelled */
      var map = {
        pending: { ar: 'بانتظار الموافقة', en: 'Pending' },
        approved: { ar: 'مؤكد', en: 'Confirmed' },
        confirmed: { ar: 'مؤكد', en: 'Confirmed' },
        rejected: { ar: 'ملغي', en: 'Cancelled' },
        cancelled: { ar: 'ملغي', en: 'Cancelled' },
        done: { ar: 'تم', en: 'Completed' }
      };
      var v = map[s] || map.pending;
      var cls = (s === 'approved' || s === 'confirmed') ? 'approved' : (s === 'rejected' || s === 'cancelled') ? 'rejected' : s;
      return { label: v[LANG] || v.ar, cls: 'pill pill--' + cls };
    },
    /* confirm/cancel state in one word, whichever vocabulary wrote it */
    normal: function (s) {
      if (s === 'confirmed' || s === 'approved') { return 'approved'; }
      if (s === 'cancelled' || s === 'rejected') { return 'rejected'; }
      return s || 'pending';
    },
    /* wa.me link; Egyptian numbers stored as 01xxxxxxxxx need the 20 prefix */
    wa: function (phone, text) {
      var d = String(phone || '').replace(/[^0-9]/g, '');
      if (d.indexOf('00') === 0) { d = d.slice(2); }
      else if (d.charAt(0) === '0') { d = '20' + d.slice(1); }
      return 'https://wa.me/' + d + (text ? '?text=' + encodeURIComponent(text) : '');
    },
    toast: function (msg) {
      var el = document.querySelector('.toast');
      if (!el) { el = document.createElement('div'); el.className = 'toast'; document.body.appendChild(el); }
      el.textContent = msg; el.classList.add('show');
      clearTimeout(el._t); el._t = setTimeout(function () { el.classList.remove('show'); }, 2600);
    },
    confirm: function (opts) {
      return new Promise(function (resolve) {
        var m = document.createElement('div');
        m.className = 'modal open';
        m.innerHTML = '<div class="modal__box" role="dialog" aria-modal="true">' +
          '<h3>' + D.esc(opts.title) + '</h3><p>' + D.esc(opts.body) + '</p>' +
          '<div class="modal__act"><button class="btn btn--navy" data-y>' + D.esc(opts.ok || 'OK') + '</button>' +
          '<button class="btn btn--line" data-n>' + D.esc(opts.cancel || 'Cancel') + '</button></div></div>';
        document.body.appendChild(m);
        m.addEventListener('click', function (e) {
          var y = e.target.closest('[data-y]'), n = e.target.closest('[data-n]');
          if (y || n || e.target === m) { m.remove(); resolve(!!y); }
        });
      });
    },
    /* language switch keeps you on the same page */
    wireChrome: function () {
      var burger = document.querySelector('.burger');
      if (burger) {
        burger.addEventListener('click', function () {
          var open = document.body.classList.toggle('menu-open');
          burger.setAttribute('aria-expanded', open ? 'true' : 'false');
        });
      }
      document.querySelectorAll('[data-lang-switch]').forEach(function (a) {
        var path = location.pathname;
        var file = path.split('/').pop() || 'index.html';
        var isEn = /\/en\//.test(path);
        a.setAttribute('href', (isEn ? '../' : 'en/') + file + location.search);
      });
      var y = document.querySelector('[data-year]');
      if (y) { y.textContent = new Date().getFullYear(); }
    }
  };

  window.D = D;
  document.addEventListener('DOMContentLoaded', D.wireChrome);
})();
