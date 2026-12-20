/* DENT ONE — booking request wizard (pending until admin approval). */
(function () {
  'use strict';
  var D = window.D, ar = D.lang === 'ar';
  var KEY = 'dentone:draft';
  var $ = function (s, r) { return (r || document).querySelector(s); };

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
    var steps = $$('.steps li');
    steps.forEach(function (li, i) { li.removeAttribute('aria-current'); if (i === n) { li.setAttribute('aria-current', 'step'); } });
  }
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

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
  function taken(date) {
    return D.state.bookings.filter(function (b) {
      return b.date === date && b.status !== 'rejected';
    }).map(function (b) { return b.time; });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var page = document.body.getAttribute('data-page');

    if (page === 'booking-service') {
      stepMark(0);
      var d = draft();
      var wrap = $('[data-list]');
      wrap.innerHTML = D.state.services.map(function (s) {
        var t = D.t(s);
        return '<label class="choice__item' + (d.serviceId === s.id ? ' sel' : '') + '"><input type="radio" name="service" value="' + s.id + '"' + (d.serviceId === s.id ? ' checked' : '') + '>' +
          '<span><strong>' + D.esc(t.title) + '</strong><span>' + D.esc(t.desc) + '</span></span></label>';
      }).join('');
      wrap.addEventListener('change', function (e) {
        if (e.target.name !== 'service') { return; }
        $$('.choice__item', wrap).forEach(function (l) { l.classList.remove('sel'); });
        e.target.closest('.choice__item').classList.add('sel');
        setDraft({ serviceId: e.target.value });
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
      var opts = [{ id: '', ar: 'أي طبيب متاح', en: 'Any available doctor', arSub: 'نحدد الطبيب حسب الموعد', enSub: 'We assign the doctor by slot' }]
        .concat(D.state.doctors.map(function (x) { var t = D.t(x); return { id: x.id, ar: t.name, en: t.name, arSub: t.role, enSub: t.role }; }));
      wrap2.innerHTML = opts.map(function (o) {
        var sel = (d2.doctorId || '') === o.id;
        return '<label class="choice__item' + (sel ? ' sel' : '') + '"><input type="radio" name="doctor" value="' + o.id + '"' + (sel ? ' checked' : '') + '>' +
          '<span><strong>' + D.esc(ar ? o.ar : o.en) + '</strong><span>' + D.esc(ar ? o.arSub : o.enSub) + '</span></span></label>';
      }).join('');
      wrap2.addEventListener('change', function (e) {
        if (e.target.name !== 'doctor') { return; }
        $$('.choice__item', wrap2).forEach(function (l) { l.classList.remove('sel'); });
        e.target.closest('.choice__item').classList.add('sel');
        setDraft({ doctorId: e.target.value });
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
      function paintSlots(date) {
        var busy = taken(date);
        slotWrap.innerHTML = slots().map(function (t) {
          var off = busy.indexOf(t) > -1;
          return '<label class="choice__item' + (d3.time === t && !off ? ' sel' : '') + '" style="padding:10px 12px;' + (off ? 'opacity:.45;cursor:not-allowed' : '') + '">' +
            '<input type="radio" name="time" value="' + t + '"' + (off ? ' disabled' : (d3.time === t ? ' checked' : '')) + '><span><strong>' + D.time(t) + '</strong></span></label>';
        }).join('');
      }
      if (d3.date) { paintSlots(d3.date); } else { slotWrap.innerHTML = '<p class="hint" style="color:var(--muted);font-size:13px">' + (ar ? 'اختر يوم الأول.' : 'Pick a day first.') + '</p>'; }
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
        if (d4[k]) { f.elements[k].value = d4[k]; }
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
        [ar ? 'الخدمة' : 'Service', svc ? D.t(svc).title : '—'],
        [ar ? 'الطبيب' : 'Doctor', doc ? D.t(doc).name : (ar ? 'أي طبيب متاح' : 'Any available')],
        [ar ? 'التاريخ' : 'Date', D.date(d5.date)],
        [ar ? 'الوقت' : 'Time', D.time(d5.time)],
        [ar ? 'الاسم' : 'Name', d5.name],
        [ar ? 'الموبايل' : 'Phone', d5.phone]
      ];
      $('[data-summary]').innerHTML = rows.map(function (r) {
        return '<div><dt>' + D.esc(r[0]) + '</dt><dd>' + D.esc(r[1]) + '</dd></div>';
      }).join('');
      $('#submit').addEventListener('click', function () {
        var busy = D.state.bookings.filter(function (b) {
          return b.date === d5.date && b.time === d5.time && b.status !== 'rejected';
        }).length;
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
        location.href = 'booking-done.html?ref=' + b.ref;
      });
    }

    if (page === 'booking-done') {
      var ref = D.q('ref'), b2 = D.booking(ref);
      $('[data-ref]').textContent = ref || '—';
      if (b2) {
        $('[data-detail]').innerHTML =
          '<div><dt>' + (ar ? 'الخدمة' : 'Service') + '</dt><dd>' + D.esc(D.t(D.service(b2.serviceId)).title) + '</dd></div>' +
          '<div><dt>' + (ar ? 'الموعد' : 'Slot') + '</dt><dd>' + D.esc(D.date(b2.date) + ' · ' + D.time(b2.time)) + '</dd></div>' +
          '<div><dt>' + (ar ? 'الحالة' : 'Status') + '</dt><dd><span class="' + D.status(b2.status).cls + '">' + D.esc(D.status(b2.status).label) + '</span></dd></div>';
      }
    }

    if (page === 'booking-status') {
      var form = $('form');
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var refv = form.elements.ref.value.trim().toUpperCase();
        var b3 = D.booking(refv);
        var out = $('#result');
        if (!b3) {
          out.innerHTML = '<div class="empty">' + (ar ? 'مفيش طلب بالرقم ده. راجع الرقم من رسالة التأكيد.' : 'No request with that reference. Check the number from your confirmation.') + '</div>';
          return;
        }
        var st = D.status(b3.status);
        out.innerHTML = '<div class="panel"><div class="panel__head"><h3>' + D.esc(b3.ref) + '</h3><span class="' + st.cls + '">' + D.esc(st.label) + '</span></div>' +
          '<dl class="spec"><div><dt>' + (ar ? 'الاسم' : 'Name') + '</dt><dd>' + D.esc(b3.name) + '</dd></div>' +
          '<div><dt>' + (ar ? 'الخدمة' : 'Service') + '</dt><dd>' + D.esc(D.t(D.service(b3.serviceId)).title) + '</dd></div>' +
          '<div><dt>' + (ar ? 'الطبيب' : 'Doctor') + '</dt><dd>' + D.esc(b3.doctorId ? D.t(D.doctor(b3.doctorId)).name : (ar ? 'أي طبيب متاح' : 'Any available')) + '</dd></div>' +
          '<div><dt>' + (ar ? 'الموعد' : 'Slot') + '</dt><dd>' + D.esc(D.date(b3.date) + ' · ' + D.time(b3.time)) + '</dd></div></dl>' +
          '<p class="hint" style="margin-top:14px;font-size:12.5px;color:var(--muted)">' + (ar ? 'ده عرض تجريبي: الحالة بتتغير من لوحة الإدارة.' : 'Demo only: the status changes from the admin dashboard.') + '</p></div>';
      });
    }
  });
})();
