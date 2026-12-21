/* SMILE UP — booking request wizard.
   Services and doctors come from Firestore. When the clinic has not added any
   yet, the step shows an empty state instead of an invented list. */
(function () {
  'use strict';
  var D = window.D, ar = D.lang === 'ar';
  var KEY = 'dentone:draft';
  var API = null;
  var LIVE = { services: [], doctors: [] };
  var repaint = {};
  function svcShape(s) {
    if (s && s.ar && s.en) { return s; }
    return { id: s.id, icon: s.icon || 'tooth', ar: { title: s.titleAr || '', desc: s.descAr || '', detail: s.detailAr || s.descAr || '' }, en: { title: s.titleEn || s.titleAr || '', desc: s.descEn || s.descAr || '', detail: s.detailEn || s.descEn || s.descAr || '' } };
  }
  function docShape2(d) {
    if (d && d.ar && d.en) { return d; }
    return { id: d.id, ar: { name: d.nameAr || '', role: d.roleAr || '' }, en: { name: d.nameEn || d.nameAr || '', role: d.roleEn || d.roleAr || '' } };
  }
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function draft() {
    try { return JSON.parse(sessionStorage.getItem(KEY) || '{}'); } catch (e) { return {}; }
  }
  function setDraft(p) {
    var d = draft();
    Object.keys(p).forEach(function (k) { d[k] = p[k]; });
    sessionStorage.setItem(KEY, JSON.stringify(d));
    return d;
  }
  function need(cond, back) {
    if (!cond) { location.replace(back); return false; }
    return true;
  }
  function stepMark(n) {
    $$('.steps li').forEach(function (li, i) {
      li.removeAttribute('aria-current');
      if (i === n) { li.setAttribute('aria-current', 'step'); }
    });
  }
  function slots() {
    var out = [], s = D.settings().slotMinutes || 30;
    for (var m = 10 * 60; m <= 20 * 60; m += s) {
      out.push(String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'));
    }
    return out;
  }
  function days(n) {
    var out = [], t = new Date();
    for (var i = 0; i < n; i++) {
      var d = new Date(t.getTime() + i * 86400000);
      if (d.getDay() === 5) { continue; } /* Friday closed (demo hours) */
      out.push(d.toISOString().slice(0, 10));
    }
    return out;
  }
  function takenLocal(date) {
    return D.state.bookings.filter(function (b) {
      return b.date === date && b.status !== 'rejected' && b.status !== 'cancelled';
    }).map(function (b) { return b.time; });
  }
  function uniq(a) {
    return a.filter(function (v, i) { return a.indexOf(v) === i; });
  }
  function label(btn, text, busy) {
    if (!btn.dataset.label) { btn.dataset.label = btn.textContent; }
    btn.textContent = text;
    btn.disabled = !!busy;
    btn.classList[busy ? 'add' : 'remove']('is-busy');
  }

  var started = false, domReady = false, apiSettled = false;
  function start() {
    if (started || !domReady || !apiSettled) { return; }
    started = true;
    try { boot(); } catch (e) { if (window.console) { console.error(e); } }
  }
  document.addEventListener('DOMContentLoaded', function () { domReady = true; start(); });
  (window.DENT_FB ? window.DENT_FB.ready : Promise.resolve(null)).then(function (api) {
    API = api; apiSettled = true; start();
  });

  function boot() {
    var page = document.body.getAttribute('data-page');
    if (API && API.watchServices && !boot.wired) {
      boot.wired = true;
      API.watchServices(function (rows) { LIVE.services = rows.map(svcShape); if (repaint.services) { repaint.services(); } }, function () {});
      API.watchDoctors(function (rows) { LIVE.doctors = rows.map(docShape2); if (repaint.doctors) { repaint.doctors(); } }, function () {});
    }

    if (page === 'booking-service') {
      stepMark(0);
      var d = draft();
      var wrap = $('[data-list]');
      repaint.services = function () {
        var dd = draft();
        if (!LIVE.services.length) {
          wrap.innerHTML = '<div class="empty" style="padding:26px;border:1px dashed rgba(27,95,224,.35);border-radius:14px;color:var(--muted);font-size:14px;text-align:center">' +
            (ar ? 'لسه مفيش خدمات مضافة، فالحجز مش متاح دلوقتي. الخدمات بتتضاف من لوحة الإدارة.' : 'No services have been added yet, so booking is not open. Services are added from the dashboard.') + '</div>';
          var nx = $('#next'); if (nx) { nx.setAttribute('disabled', ''); }
          return;
        }
        var nxOn = $('#next'); if (nxOn) { nxOn.removeAttribute('disabled'); }
        wrap.innerHTML = LIVE.services.map(function (s) {
          var t = D.t(s);
          return '<label class="choice__item' + (dd.serviceId === s.id ? ' sel' : '') + '"><input type="radio" name="service" value="' + s.id + '"' + (dd.serviceId === s.id ? ' checked' : '') + '>' +
            '<span><strong>' + D.esc(t.title) + '</strong><span>' + D.esc(t.desc) + '</span></span></label>';
        }).join('');
      };
      repaint.services();
      wrap.addEventListener('change', function (e) {
        if (e.target.name !== 'service') { return; }
        $$('.choice__item', wrap).forEach(function (l) { l.classList.remove('sel'); });
        e.target.closest('.choice__item').classList.add('sel');
        var chosen = LIVE.services.filter(function (x) { return x.id === e.target.value; })[0];
        setDraft({ serviceId: e.target.value, serviceTitle: chosen ? D.t(chosen).title : '' });
      });
      $('#next').addEventListener('click', function () {
        if (!draft().serviceId) { D.toast(ar ? 'اختر الخدمة الأول' : 'Choose a service first'); return; }
        location.href = 'booking-doctor.html';
      });
    }

    if (page === 'booking-doctor') {
      stepMark(1);
      if (!need(draft().serviceId, 'booking.html')) { return; }
      var d2 = draft();
      var wrap2 = $('[data-list]');
      repaint.doctors = function () {
      var d3 = draft();
      var opts = [{ id: '', ar: 'أي طبيب متاح', en: 'Any available doctor', arSub: 'نحدد الطبيب حسب الموعد', enSub: 'We assign the doctor by slot' }]
        .concat(LIVE.doctors.map(function (x) { var t = D.t(x); return { id: x.id, ar: t.name, en: t.name, arSub: t.role, enSub: t.role }; }));
      wrap2.innerHTML = opts.map(function (o) {
        var sel = (d3.doctorId || '') === o.id;
        return '<label class="choice__item' + (sel ? ' sel' : '') + '"><input type="radio" name="doctor" value="' + o.id + '"' + (sel ? ' checked' : '') + '>' +
          '<span><strong>' + D.esc(ar ? o.ar : o.en) + '</strong><span>' + D.esc(ar ? o.arSub : o.enSub) + '</span></span></label>';
      }).join('');
      };
      repaint.doctors();
      wrap2.addEventListener('change', function (e) {
        if (e.target.name !== 'doctor') { return; }
        $$('.choice__item', wrap2).forEach(function (l) { l.classList.remove('sel'); });
        e.target.closest('.choice__item').classList.add('sel');
        var chosenDoc = LIVE.doctors.filter(function (x) { return x.id === e.target.value; })[0];
        setDraft({ doctorId: e.target.value, doctorName: chosenDoc ? D.t(chosenDoc).name : '' });
      });
      $('#next').addEventListener('click', function () { location.href = 'booking-time.html'; });
    }

    if (page === 'booking-time') {
      stepMark(2);
      if (!need(draft().serviceId, 'booking.html')) { return; }
      var dayList = days(10), d3 = draft();
      var dayWrap = $('[data-days]'), slotWrap = $('[data-slots]');
      dayWrap.innerHTML = dayList.map(function (iso) {
        return '<label class="choice__item' + (d3.date === iso ? ' sel' : '') + '" style="padding:12px 14px"><input type="radio" name="date" value="' + iso + '"' + (d3.date === iso ? ' checked' : '') + '><span><strong>' + D.date(iso) + '</strong></span></label>';
      }).join('');

      function paint(list, note) {
        var sel = draft().time;
        slotWrap.innerHTML = slots().map(function (t) {
          var off = list.indexOf(t) > -1;
          return '<label class="choice__item' + (sel === t && !off ? ' sel' : '') + '" style="padding:10px 12px;' + (off ? 'opacity:.45;cursor:not-allowed' : '') + '">' +
            '<input type="radio" name="time" value="' + t + '"' + (off ? ' disabled' : (sel === t ? ' checked' : '')) + '><span><strong>' + D.time(t) + '</strong></span></label>';
        }).join('') + (note ? '<p class="hint" style="grid-column:1/-1;margin-top:6px;font-size:12.5px;color:var(--muted)">' + D.esc(note) + '</p>' : '');
      }

      function paintSlots(date) {
        var local = takenLocal(date);
        if (!API) { paint(local, ''); return; }
        slotWrap.innerHTML = '<p class="hint" style="grid-column:1/-1;color:var(--muted);font-size:13px">' + (ar ? 'بنجيب المواعيد المتاحة…' : 'Checking availability…') + '</p>';
        API.takenSlots(date).then(function (live) {
          paint(uniq(local.concat(live)), '');
        }).catch(function () {
          paint(local, ar ? 'تعذر تحديث المواعيد المحجوزة — الأوقات المعروضة محلية.' : 'Could not refresh taken slots — showing local availability.');
        });
      }

      if (d3.date) { paintSlots(d3.date); }
      else { slotWrap.innerHTML = '<p class="hint" style="color:var(--muted);font-size:13px">' + (ar ? 'اختر يوم الأول.' : 'Pick a day first.') + '</p>'; }

      dayWrap.addEventListener('change', function (e) {
        if (e.target.name !== 'date') { return; }
        $$('.choice__item', dayWrap).forEach(function (l) { l.classList.remove('sel'); });
        e.target.closest('.choice__item').classList.add('sel');
        setDraft({ date: e.target.value, time: '' });
        paintSlots(e.target.value);
      });
      slotWrap.addEventListener('change', function (e) {
        if (e.target.name !== 'time') { return; }
        $$('.choice__item', slotWrap).forEach(function (l) { l.classList.remove('sel'); });
        e.target.closest('.choice__item').classList.add('sel');
        setDraft({ time: e.target.value });
      });
      $('#next').addEventListener('click', function () {
        var dd = draft();
        if (!dd.date || !dd.time) { D.toast(ar ? 'اختر اليوم والوقت' : 'Pick a day and a time'); return; }
        location.href = 'booking-info.html';
      });
    }

    if (page === 'booking-info') {
      stepMark(3);
      var d4 = draft();
      if (!need(d4.date && d4.time, 'booking-time.html')) { return; }
      var f = $('form');
      ['name', 'phone', 'email', 'notes'].forEach(function (k) {
        if (d4[k] && f.elements[k]) { f.elements[k].value = d4[k]; }
      });
      $('#next').addEventListener('click', function () {
        var name = f.elements.name.value.trim(), phone = f.elements.phone.value.trim();
        var err = $('#err');
        if (name.length < 3) { err.textContent = ar ? 'اكتب الاسم بالكامل' : 'Enter your full name'; return; }
        if (!/^[0-9+\s-]{8,}$/.test(phone)) { err.textContent = ar ? 'رقم الموبايل مش صحيح' : 'Enter a valid phone number'; return; }
        err.textContent = '';
        setDraft({ name: name, phone: phone, email: f.elements.email.value.trim(), notes: f.elements.notes.value.trim() });
        location.href = 'booking-review.html';
      });
    }

    if (page === 'booking-review') {
      stepMark(4);
      var d5 = draft();
      if (!need(d5.serviceId && d5.date && d5.time && d5.name, 'booking.html')) { return; }
      var svc = D.service(d5.serviceId), doc = D.doctor(d5.doctorId);
      var rows = [
        [ar ? 'الخدمة' : 'Service', svc ? D.t(svc).title : (d5.serviceTitle || '—')],
        [ar ? 'الطبيب' : 'Doctor', doc ? D.t(doc).name : (d5.doctorName || (ar ? 'أي طبيب متاح' : 'Any available'))],
        [ar ? 'التاريخ' : 'Date', D.date(d5.date)],
        [ar ? 'الوقت' : 'Time', D.time(d5.time)],
        [ar ? 'الاسم' : 'Name', d5.name],
        [ar ? 'الموبايل' : 'Phone', d5.phone]
      ];
      $('[data-summary]').innerHTML = rows.map(function (r) {
        return '<div><dt>' + D.esc(r[0]) + '</dt><dd>' + D.esc(r[1]) + '</dd></div>';
      }).join('');

      var submitBtn = $('#submit');
      submitBtn.addEventListener('click', function () {
        var busy = D.state.bookings.filter(function (b) {
          return b.date === d5.date && b.time === d5.time && b.status !== 'rejected' && b.status !== 'cancelled';
        }).length;

        if (!API) {
          if (busy) {
            D.toast(ar ? 'الموعد ده اتحجز للتو — اختر وقت تاني' : 'That slot was just taken — pick another time');
            setTimeout(function () { location.href = 'booking-time.html'; }, 1200);
            return;
          }
          var b = {
            id: 'b' + Date.now(), ref: D.ref(), serviceId: d5.serviceId, doctorId: d5.doctorId || '',
            date: d5.date, time: d5.time, name: d5.name, phone: d5.phone, email: d5.email || '',
            notes: d5.notes || '', status: 'pending', createdAt: new Date().toISOString()
          };
          D.state.bookings.unshift(b);
          D.save();
          sessionStorage.removeItem(KEY);
          location.href = 'booking-done.html?ref=' + encodeURIComponent(b.ref);
          return;
        }

        label(submitBtn, ar ? 'بيتم إرسال الطلب…' : 'Sending…', true);
        API.createBooking({
          serviceId: d5.serviceId, service: svc ? D.t(svc).title : (d5.serviceTitle || ''),
          doctorId: d5.doctorId || '', doctor: doc ? D.t(doc).name : (d5.doctorName || (ar ? 'أي طبيب متاح' : 'Any available')),
          date: d5.date, timeSlot: d5.time, patientName: d5.name, phone: d5.phone,
          email: d5.email || '', notes: d5.notes || '', lang: ar ? 'ar' : 'en'
        }).then(function (res) {
          sessionStorage.removeItem(KEY);
          location.href = 'booking-done.html?ref=' + encodeURIComponent(res.bookingId);
        }).catch(function (err) {
          label(submitBtn, ar ? 'تأكيد الطلب' : 'Confirm request', false);
          var msg = err && err.message === 'SLOT_TAKEN'
            ? (ar ? 'الموعد ده اتحجز للتو — اختر وقت تاني' : 'That slot was just taken — pick another time')
            : (ar ? 'مش قادر أرسل الطلب دلوقتي — جرب تاني' : 'Could not send the request — try again');
          D.toast(msg);
          if (err && err.message === 'SLOT_TAKEN') {
            setTimeout(function () { location.href = 'booking-time.html'; }, 1400);
          }
        });
      });
    }

    if (page === 'booking-done') {
      var ref = D.q('ref');
      $('[data-ref]').textContent = ref || '—';
      var copyBtn = $('[data-copy-ref]');
      if (copyBtn) {
        copyBtn.addEventListener('click', function () {
          var text = ref || '';
          var done = function () { D.toast(ar ? 'تم نسخ رقم الحجز' : 'Reference copied'); };
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(done, done);
          } else {
            var ta = document.createElement('textarea');
            ta.value = text; document.body.appendChild(ta); ta.select();
            try { document.execCommand('copy'); } catch (e) {}
            ta.remove(); done();
          }
        });
      }
      var paintDone = function (b2) {
        if (!b2) { return; }
        $('[data-detail]').innerHTML =
          '<div><dt>' + (ar ? 'الخدمة' : 'Service') + '</dt><dd>' + D.esc(b2.service || (D.service(b2.serviceId) ? D.t(D.service(b2.serviceId)).title : '—')) + '</dd></div>' +
          '<div><dt>' + (ar ? 'الطبيب' : 'Doctor') + '</dt><dd>' + D.esc(b2.doctor || (ar ? 'أي طبيب متاح' : 'Any available')) + '</dd></div>' +
          '<div><dt>' + (ar ? 'الموعد' : 'Slot') + '</dt><dd>' + D.esc(D.date(b2.date) + ' · ' + D.time(b2.time)) + '</dd></div>' +
          '<div><dt>' + (ar ? 'الحالة' : 'Status') + '</dt><dd><span class="' + D.status(b2.status).cls + '">' + D.esc(D.status(b2.status).label) + '</span></dd></div>';
      };
      if (API && ref) { API.findBooking(ref).then(paintDone).catch(function () {}); }
      else { paintDone(D.booking(ref)); }
    }

    if (page === 'booking-status') {
      var form = $('form');
      var out = $('#result');
      var btn = form.querySelector('button[type="submit"]');

      function show(list) {
        if (!list.length) {
          out.innerHTML = '<div class="empty">' + (ar ? 'مفيش طلب بالبيانات دي. راجع رقم الحجز أو رقم الموبايل.' : 'No request matches that. Check the reference or the phone number.') + '</div>';
          return;
        }
        out.innerHTML = list.map(function (b3) {
          var st = D.status(b3.status);
          var svcName = b3.service || (D.service(b3.serviceId) ? D.t(D.service(b3.serviceId)).title : '—');
          var docName = b3.doctor || (b3.doctorId && D.doctor(b3.doctorId) ? D.t(D.doctor(b3.doctorId)).name : (ar ? 'أي طبيب متاح' : 'Any available'));
          return '<div class="panel" style="margin-bottom:14px"><div class="panel__head"><h3>' + D.esc(b3.ref) + '</h3><span class="' + st.cls + '">' + D.esc(st.label) + '</span></div>' +
            '<dl class="spec"><div><dt>' + (ar ? 'الاسم' : 'Name') + '</dt><dd>' + D.esc(b3.name) + '</dd></div>' +
            '<div><dt>' + (ar ? 'الخدمة' : 'Service') + '</dt><dd>' + D.esc(svcName) + '</dd></div>' +
            '<div><dt>' + (ar ? 'الطبيب' : 'Doctor') + '</dt><dd>' + D.esc(docName) + '</dd></div>' +
            '<div><dt>' + (ar ? 'الموعد' : 'Slot') + '</dt><dd>' + D.esc(D.date(b3.date) + ' · ' + D.time(b3.time)) + '</dd></div></dl></div>';
        }).join('') + '<p class="hint" style="margin-top:4px;font-size:12.5px;color:var(--muted)">' +
          (ar ? 'الحالة بتتحدّث من العيادة. لو محتاج تعديل، كلمنا من صفحة التواصل.' : 'The clinic updates this status. Need a change? Use the contact page.') + '</p>';
      }

      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var refv = (form.elements.ref.value || '').trim().toUpperCase();
        var phone = (form.elements.phone ? form.elements.phone.value : '').trim();
        if (!refv || !phone) {
          out.innerHTML = '<div class="empty">' + (ar ? 'اكتب رقم الحجز ورقم الموبايل اللي حجزت بيه — الاتنين مع بعض.' : 'Enter both your booking reference and the phone number you booked with.') + '</div>';
          return;
        }
        if (!API) {
          var list = D.state.bookings.filter(function (b) {
            return refv && b.ref.toUpperCase() === refv && b.phone.replace(/\s/g, '') === phone.replace(/\s/g, '');
          });
          show(list);
          return;
        }
        label(btn, ar ? 'بندور…' : 'Searching…', true);
        var job = API.findBookingForPatient(refv, phone).then(function (b) { return b ? [b] : []; });
        job.then(function (rows) { label(btn, '', false); show(rows); })
          .catch(function () { label(btn, '', false); D.toast(ar ? 'تعذر البحث دلوقتي — جرب تاني' : 'Search failed — try again'); });
      });
    }
  }
})();
