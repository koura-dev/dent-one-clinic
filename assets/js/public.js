/* SMILE UP — public site renderers. Services, doctors, gallery and reviews come from Firestore; when a collection is empty the page shows an empty state. */
(function () {
  'use strict';
  var D = window.D, L = D.lang;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var ar = L === 'ar';
  var LIVE = { services: null, doctors: null, photos: null };
  var API = null;

  /* Firestore docs use flat bilingual fields; the demo seed nests them */
  function docShape(d) {
    if (d && d.ar && d.en) { return d; }
    return {
      id: d.id, photo: d.photo || '',
      ar: { name: d.nameAr || '', role: d.roleAr || '', bio: d.bioAr || d.roleAr || '' },
      en: { name: d.nameEn || d.nameAr || '', role: d.roleEn || d.roleAr || '', bio: d.bioEn || d.roleEn || d.roleAr || '' },
      tags: d.tags || { ar: [], en: [] }
    };
  }
  function photoShape(p) {
    if (p && p.img !== undefined) { return p; }
    return { id: p.id, img: p.url || '', ar: p.captionAr || '', en: p.captionEn || '' };
  }

  var ICON = {
    tooth: '<path d="M12 3.6c2.6 0 4.4 1.6 4.4 4.2 0 2-.7 3.2-1.1 4.8-.3 1.3-.4 3.2-.9 4.4-.4 1-1.4.9-1.7-.3-.4-1.6-.4-3.3-1.2-3.3s-.8 1.7-1.2 3.3c-.3 1.2-1.3 1.3-1.7.3-.5-1.2-.6-3.1-.9-4.4-.4-1.6-1.1-2.8-1.1-4.8 0-2.6 1.8-4.2 4.4-4.2Z"/>',
    sparkle: '<path d="M12 3.5l1.6 4.6 4.6 1.6-4.6 1.6L12 15.9l-1.6-4.6L5.8 9.7l4.6-1.6L12 3.5Z"/><path d="M18 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z"/>',
    shield: '<path d="M12 3.4l7 2.6v5.4c0 4.2-2.8 7.3-7 8.6-4.2-1.3-7-4.4-7-8.6V6l7-2.6Z"/><path d="M9.2 12.1l2 2 3.6-3.8"/>',
    align: '<path d="M4.5 8h15M4.5 12h15M4.5 16h9"/>',
    implant: '<path d="M12 4v9"/><path d="M9 7.5h6M9.5 10.5h5"/><path d="M8.5 16.5c1 2 2.2 3 3.5 3s2.5-1 3.5-3"/>',
    crown: '<path d="M5 16l-1-7 4 2.5L12 6l4 5.5 4-2.5-1 7H5Z"/>'
  };

  function svcCard(s) {
    var t = D.t(s), base = ar ? 'service.html' : 'service.html';
    return '<article class="card"><div class="ico-badge"><svg viewBox="0 0 24 24">' + (ICON[s.icon] || ICON.tooth) + '</svg></div>' +
      '<h3>' + D.esc(t.title) + '</h3><p>' + D.esc(t.desc) + '</p>' +
      '<a class="card__link" href="' + base + '?id=' + encodeURIComponent(s.id) + '">' + (ar ? 'التفاصيل' : 'Details') + '</a></article>';
  }

  function emptyBlock(text) {
    return '<div class="empty" style="grid-column:1/-1;padding:28px;border:1px dashed rgba(27,95,224,.35);border-radius:14px;color:var(--muted);font-size:14px;text-align:center">' + D.esc(text) + '</div>';
  }

  function render() {
    $$('[data-render="services-cards"]').forEach(function (el) {
      var list = LIVE.services || [];
      el.innerHTML = list.length ? list.map(svcCard).join('') : emptyBlock(ar ? 'لسه مفيش خدمات مضافة. الخدمات بتتضاف من لوحة الإدارة.' : 'No services added yet. Services are added from the dashboard.');
    });
    $$('[data-render="services-rows"]').forEach(function (el) {
      var rowsList = LIVE.services || [];
      if (!rowsList.length) {
        el.innerHTML = emptyBlock(ar ? 'لسه مفيش خدمات مضافة. الخدمات بتتضاف من لوحة الإدارة.' : 'No services added yet. Services are added from the dashboard.');
        return;
      }
      el.innerHTML = rowsList.map(function (s, i) {
        var t = D.t(s);
        return '<a class="row" href="service.html?id=' + encodeURIComponent(s.id) + '"><span class="row__n">' + String(i + 1).padStart(2, '0') + '</span>' +
          '<span><h3>' + D.esc(t.title) + '</h3><p>' + D.esc(t.desc) + '</p></span>' +
          '<span class="row__go" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></span></a>';
      }).join('');
    });
    $$('[data-render="service-detail"]').forEach(function (el) {
      var s = (LIVE.services || []).filter(function (x) { return x.id === D.q('id'); })[0] || (LIVE.services || [])[0];
      if (!s) {
        el.innerHTML = '<p class="kicker"><b>02</b>' + (ar ? 'الخدمات' : 'Services') + '</p>' +
          '<h1 class="display" style="margin-top:14px">' + (ar ? 'الخدمة غير متاحة' : 'Service not available') + '</h1>' +
          emptyBlock(ar ? 'لسه مفيش خدمات مضافة. الخدمات بتتضاف من لوحة الإدارة.' : 'No services added yet. Services are added from the dashboard.');
        return;
      }
      var t = D.t(s);
      document.title = t.title + ' — ' + (ar ? 'سمايل أب' : 'Smile UP');
      el.innerHTML = '<p class="kicker"><b>02</b>' + (ar ? 'الخدمات' : 'Services') + '</p>' +
        '<h1 class="display" style="margin-top:14px">' + D.esc(t.title) + '</h1>' +
        '<p class="lead" style="margin-top:16px;max-width:60ch">' + D.esc(t.detail || t.desc) + '</p>' +
        '<div class="hero__cta"><a class="btn btn--gold" href="booking.html?service=' + encodeURIComponent(s.id) + '">' + (ar ? 'احجز هذه الخدمة' : 'Book this service') + '</a>' +
        '<a class="btn btn--line" href="services.html">' + (ar ? 'كل الخدمات' : 'All services') + '</a></div>';
    });
    $$('[data-render="doctors"]').forEach(function (el) {
      var doctors = (LIVE.doctors || []).map(docShape);
      if (!doctors.length) {
        el.innerHTML = emptyBlock(ar ? 'لسه مفيش أطباء مضافين. الأطباء بيتضافوا من لوحة الإدارة.' : 'No doctors added yet. Doctors are added from the dashboard.');
        return;
      }
      el.innerHTML = doctors.map(function (d) {
        var t = D.t(d), tags = (d.tags && (d.tags[L] || d.tags.ar)) || [];
        var ph = d.photo ? '<img src="' + D.esc(d.photo) + '" alt="' + D.esc(t.name) + '" loading="lazy">' : (ar ? 'صورة الطبيب' : 'Doctor photo');
        return '<article class="doc"><div class="doc__ph">' + ph + '</div>' +
          '<div class="doc__b"><h3>' + D.esc(t.name) + '</h3><span>' + D.esc(t.role) + '</span>' +
          '<div class="tags">' + tags.map(function (x) { return '<span class="tag">' + D.esc(x) + '</span>'; }).join('') + '</div>' +
          '<a class="card__link" href="doctor.html?id=' + encodeURIComponent(d.id) + '">' + (ar ? 'الملف' : 'Profile') + '</a></div></article>';
      }).join('');
    });
    $$('[data-render="doctor-detail"]').forEach(function (el) {
      var d = (LIVE.doctors || []).map(docShape).filter(function (x) { return x.id === D.q('id'); })[0];
      if (!d) {
        el.innerHTML = '<p class="kicker"><b>03</b>' + (ar ? 'الأطباء' : 'Doctors') + '</p>' +
          '<h1 class="display" style="margin-top:14px">' + (ar ? 'الطبيب غير متاح' : 'Doctor not available') + '</h1>' +
          emptyBlock(ar ? 'لسه مفيش أطباء مضافين. الأطباء بيتضافوا من لوحة الإدارة.' : 'No doctors added yet. Doctors are added from the dashboard.');
        return;
      }
      var t = D.t(d), tags = (d.tags && (d.tags[L] || d.tags.ar)) || [];
      var photo = d.photo ? '<div class="doc__ph doc__ph--wide" style="margin-bottom:22px"><img src="' + D.esc(d.photo) + '" alt="' + D.esc(t.name) + '" loading="lazy"></div>' : '';
      el.innerHTML = photo + '<p class="kicker"><b>03</b>' + (ar ? 'الأطباء' : 'Doctors') + '</p>' +
        '<h1 class="display" style="margin-top:14px">' + D.esc(t.name) + '</h1>' +
        '<p class="lead" style="margin-top:10px">' + D.esc(t.role) + '</p>' +
        '<p style="margin-top:18px;color:var(--muted);max-width:60ch">' + D.esc(t.bio) + '</p>' +
        '<div class="tags" style="display:flex;gap:6px;margin-top:16px">' + tags.map(function (x) { return '<span class="tag">' + D.esc(x) + '</span>'; }).join('') + '</div>' +
        '<div class="hero__cta" style="margin-top:26px"><a class="btn btn--gold" href="booking.html?doctor=' + encodeURIComponent(d.id) + '">' + (ar ? 'احجز مع ' + t.name : 'Book with ' + t.name) + '</a></div>' +
        '<p class="hint" style="margin-top:16px;font-size:12.5px;color:var(--muted)">' + (ar ? 'بيانات الطبيب تُدار من لوحة الإدارة.' : 'Doctor details are managed from the dashboard.') + '</p>';
    });
    $$('[data-render="gallery"]').forEach(function (el) {
      var photos = (LIVE.photos || []).map(photoShape);
      if (!photos.length) {
        el.innerHTML = emptyBlock(ar ? 'لسه مفيش صور مضافة. الصور بتتضاف من لوحة الإدارة برابط.' : 'No photos added yet. Photos are added from the dashboard by URL.');
        return;
      }
      el.innerHTML = photos.map(function (g) {
        var cap = D.t({ ar: g.ar, en: g.en });
        if (g.img) {
          return '<figure data-img="' + D.esc(g.img) + '"><img src="' + D.esc(g.img) + '" alt="' + D.esc(cap) + '" loading="lazy"><figcaption>' + D.esc(cap) + '</figcaption></figure>';
        }
        return '<figure class="ph"><div style="padding:18px;text-align:center;color:#A9B6CC;font-size:12.5px">' + D.esc(cap) + '</div></figure>';
      }).join('');
      el.addEventListener('click', function (e) {
        var f = e.target.closest('figure[data-img]');
        if (!f) { return; }
        var lb = document.querySelector('.lightbox');
        if (!lb) { lb = document.createElement('div'); lb.className = 'lightbox'; document.body.appendChild(lb); }
        lb.innerHTML = '<img src="' + f.getAttribute('data-img') + '" alt="">';
        lb.classList.add('open');
        lb.addEventListener('click', function () { lb.classList.remove('open'); }, { once: true });
      });
    });
    $$('[data-render="reviews"]').forEach(function (el) {
      var list = D.state.reviews.filter(function (r) { return r.status === 'approved'; });
      el.innerHTML = list.length ? list.map(function (r) {
        var txt = D.t({ ar: r.ar, en: r.en });
        return '<article class="card"><div style="color:var(--gold);letter-spacing:3px;font-size:14px">' + '★'.repeat(r.rating) + '</div>' +
          '<p style="margin-top:10px">' + D.esc(txt) + '</p><p style="margin-top:12px;font-size:13px;color:var(--muted)">' + D.esc(r.name) + '</p></article>';
      }).join('') : '<div class="empty">' + (ar ? 'لا توجد آراء منشورة بعد.' : 'No reviews published yet.') + '</div>';
    });
    $$('[data-render="hours"]').forEach(function (el) {
      var s = D.settings();
      if (!(s.hours || []).length) { el.innerHTML = ''; var box = el.closest('[data-hours-block]') || el.parentElement; if (box) { box.setAttribute('hidden', ''); } return; }
      el.innerHTML = (s.hours || []).map(function (h) {
        return '<div><dt>' + D.esc(ar ? h.dAr : h.dEn) + '</dt><dd>' + D.esc(ar ? h.hAr : h.hEn) + '</dd></div>';
      }).join('');
    });
    $$('[data-render="contact-info"]').forEach(function (el) {
      var s = D.settings();
      var rows = [
        { k: ar ? 'الهاتف' : 'Phone', v: s.phone || (ar ? 'يُضاف من العيادة' : 'To be supplied') },
        { k: ar ? 'واتساب' : 'WhatsApp', v: s.whatsapp || (ar ? 'يُضاف من العيادة' : 'To be supplied') },
        { k: ar ? 'العنوان' : 'Address', v: s.address || (ar ? 'يُضاف من العيادة' : 'To be supplied') }
      ];
      el.innerHTML = rows.map(function (r) {
        return '<div><dt>' + D.esc(r.k) + '</dt><dd>' + D.esc(r.v) + '</dd></div>';
      }).join('');
    });
    $$('[data-render="demo-notice"]').forEach(function (el) {
      el.textContent = '';
      el.setAttribute('hidden', '');
    });
  }

  function wireForms() {
    var cf = document.querySelector('[data-form="contact"]');
    if (cf) {
      cf.addEventListener('submit', function (e) {
        e.preventDefault();
        var f = cf.elements;
        if (!f.name.value.trim() || !f.phone.value.trim()) {
          D.toast(ar ? 'اكتب الاسم ورقم الموبايل' : 'Add your name and phone'); return;
        }
        var msg = {
          name: f.name.value.trim(), phone: f.phone.value.trim(),
          email: f.email.value.trim(), body: f.body.value.trim()
        };
        if (API) {
          var btn = cf.querySelector('button[type="submit"]');
          if (btn) { btn.disabled = true; }
          API.sendMessage(msg).then(function () {
            if (btn) { btn.disabled = false; }
            cf.reset();
            D.toast(ar ? 'تم إرسال رسالتك' : 'Message sent');
          }).catch(function () {
            if (btn) { btn.disabled = false; }
            D.toast(ar ? 'مش قادر أبعت الرسالة دلوقتي — جرب تاني' : 'Could not send — try again');
          });
          return;
        }
        D.state.messages.unshift({
          id: 'm' + Date.now(), name: msg.name, phone: msg.phone,
          email: msg.email, body: msg.body, createdAt: new Date().toISOString(), read: false
        });
        D.save();
        cf.reset();
        D.toast(ar ? 'تم إرسال رسالتك — تظهر في لوحة الإدارة' : 'Message sent — it appears in the admin inbox');
      });
    }
  }


  /* the hero note was written for the local build; keep it true in both modes */
  function fixModeNote() { return;
    var live = !!API;
    var map = [
      ['نسخة عرض: بيانات تجريبية، والمواعيد محفوظة في المتصفح فقط.',
       live ? 'نسخة عرض: بيانات تجريبية، والمواعيد محفوظة في قاعدة بيانات العرض.' : 'نسخة عرض: بيانات تجريبية، والمواعيد محفوظة في المتصفح فقط.'],
      ['Demo build: sample data, stored in this browser only.',
       live ? 'Demo build: sample data, stored in the demo database.' : 'Demo build: sample data, stored in this browser only.']
    ];
    var walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
    var n;
    while ((n = walk.nextNode())) {
      for (var i = 0; i < map.length; i++) {
        if (n.nodeValue && n.nodeValue.indexOf(map[i][0]) > -1) { n.nodeValue = n.nodeValue.replace(map[i][0], map[i][1]); }
      }
    }
  }

  function liveSubs() {
    if (!API) { return; }
    if (API.watchServices) {
      API.watchServices(function (rows) {
        LIVE.services = rows.length ? rows : null;
        render();
      }, function () {});
    }
    API.watchDoctors(function (rows) {
      LIVE.doctors = rows.length ? rows : null;
      render();
    }, function () {});
    API.watchPhotos(function (rows) {
      LIVE.photos = rows.length ? rows : null;
      render();
    }, function () {});
  }

  var started = false, domReady = false, apiSettled = false;
  function start() {
    if (started || !domReady || !apiSettled) { return; }
    started = true;
    render();
    wireForms();
    fixModeNote();
    liveSubs();
  }
  document.addEventListener('DOMContentLoaded', function () { domReady = true; start(); });
  (window.DENT_FB ? window.DENT_FB.ready : Promise.resolve(null)).then(function (api) {
    API = api; apiSettled = true; start();
  });
  window.DentPublic = { render: render };
})();
