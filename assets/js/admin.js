/* SMILE UP — admin dashboard.
   Live mode (Firebase Auth + Firestore) when firebase-config.js holds a real
   project; otherwise the localStorage demo store. Same screens either way. */
(function () {
  'use strict';
  var D = window.D, ar = D.lang === 'ar';
  var AKEY = 'dentone:admin';
  var API = null, USER = null, IS_DEMO = false;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = D.esc;

  function authed() { return sessionStorage.getItem(AKEY) === '1'; }
  function demoEmail() {
    var c = window.DENT_FIREBASE || {};
    return (c.demoAdmin && c.demoAdmin.email) || 'demo@dentone.clinic';
  }
  function unsub(fn) { try { if (fn) { fn(); } } catch (e) {} }

  /* ---------- normalisation: one shape for both data sources ---------- */
  function normLocal(b) {
    return {
      id: b.id, ref: b.ref, name: b.name, phone: b.phone, email: b.email,
      serviceId: b.serviceId, doctorId: b.doctorId, service: '', doctor: '',
      date: b.date, time: b.time, status: b.status, notes: b.notes, createdAt: b.createdAt
    };
  }
  function serviceName(b) {
    if (b.service) { return b.service; }
    var s = D.service(b.serviceId);
    return s ? D.t(s).title : '—';
  }
  function doctorName(b) {
    if (b.doctor) { return b.doctor; }
    var d = D.doctor(b.doctorId);
    return d ? D.t(d).name : (ar ? 'أي طبيب متاح' : 'Any available');
  }
  /* demo session = anonymous visitor: it may only touch the synthetic rows */
  function watchBookings(cb, err) {
    return IS_DEMO ? API.watchDemoAppointments(cb, err) : API.watchAppointments(cb, err);
  }
  function writeStatus(b, to) {
    return IS_DEMO ? API.setDemoStatus(b.id, to) : API.setStatus(b.ref, to);
  }
  function countsOf(list) {
    return {
      all: list.length,
      pending: list.filter(function (x) { return D.state(x.status) === 'pending'; }).length,
      approved: list.filter(function (x) { return D.state(x.status) === 'approved'; }).length
    };
  }

  /* ---------- shared rendering ---------- */
  function bookingRow(b, withActions) {
    var st = D.status(b.status);
    var cells = '<tr><td><a href="booking.html?id=' + esc(b.id) + '" style="font-weight:600">' + esc(b.ref) + '</a></td>' +
      '<td>' + esc(b.name) + '</td><td class="hide-sm">' + esc(serviceName(b)) + '</td>' +
      '<td class="hide-sm">' + esc(D.date(b.date)) + '</td><td>' + esc(D.time(b.time)) + '</td>' +
      '<td><span class="' + st.cls + '">' + esc(st.label) + '</span></td>';
    if (withActions) {
      var s = D.state(b.status);
      cells += '<td style="white-space:nowrap">' +
        (s === 'pending' || s === 'rejected'
          ? '<button class="btn btn--navy btn--sm" data-confirm="' + esc(b.ref) + '">' + (ar ? 'تأكيد' : 'Confirm') + '</button> '
          : '') +
        (s !== 'rejected' ? '<button class="btn btn--line btn--sm" data-cancel="' + esc(b.ref) + '">' + (ar ? 'إلغاء' : 'Cancel') + '</button> ' : '') +
        '<a class="btn btn--line btn--sm" target="_blank" rel="noopener" href="' +
          esc(D.wa(b.phone, ar
            ? 'أهلاً ' + b.name + '، موعدك في سمايل أب مؤكد: ' + D.date(b.date) + ' الساعة ' + D.time(b.time) + '. رقم الحجز ' + b.ref + '.'
            : 'Hello ' + b.name + ', your Smile UP appointment is confirmed: ' + D.date(b.date) + ' at ' + D.time(b.time) + '. Reference ' + b.ref + '.')) +
          '">' + (ar ? 'واتساب' : 'WhatsApp') + '</a></td>';
    }
    return cells + '</tr>';
  }
  function emptyRow(cols, text) {
    return '<tr><td colspan="' + cols + '"><div class="empty">' + esc(text) + '</div></td></tr>';
  }

  /* the demo account gets a visible, honest banner and no other sections */
  function demoBanner() {
    var main = $('.main');
    if (!main || $('[data-demo-banner]')) { return; }
    var div = document.createElement('div');
    div.setAttribute('data-demo-banner', '');
    div.className = 'demo-note';
    div.innerHTML = '<b>' + (ar ? 'حساب تجريبي' : 'Demo account') + '</b> ' +
      (ar ? 'أنت داخل بحساب العرض العام: تشوف الحجوزات وتغيّر حالتها فقط، وكل البيانات تجريبية. باقي الأقسام مقفولة على الحساب ده.'
          : 'You are signed in with the public demo account: you can see bookings and change their status only. All data is sample data. Other sections are closed to this account.');
    main.insertBefore(div, main.firstChild);
  }

  function lockedSection(what) {
    var main = $('.main');
    if (!main) { return; }
    var list = $('[data-list]');
    var html = '<div class="panel" style="padding:26px"><h3>' + esc(what) + '</h3><p style="color:var(--muted);margin-top:8px;font-size:13.5px">' +
      (ar ? 'القسم ده مش متاح لحساب العرض التجريبي. سجّل بحساب العيادة عشان تديره.'
          : 'This section is not available to the demo account. Sign in with the clinic account to manage it.') + '</p></div>';
    if (list) { list.innerHTML = html; } else { main.insertAdjacentHTML('beforeend', html); }
  }

  /* ---------- pages ---------- */
  function pageLogin() {
    var f = $('form');
    var err = $('#err');
    var cfg = window.DENT_FIREBASE || {};
    var demo = cfg.demoAdmin || {};

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn--line btn--block';
    btn.style.marginTop = '10px';
    btn.textContent = ar ? 'دخول سريع للتجربة (Demo Admin)' : 'One-click demo login (Demo Admin)';
    f.appendChild(btn);

    var note = document.createElement('p');
    note.style.cssText = 'color:var(--muted);font-size:12px;margin-top:10px;text-align:center';
    note.textContent = API
      ? (demo.email ? (ar ? 'حساب عرض عام — بيانات تجريبية فقط.' : 'Public demo account — sample data only.') : (ar ? 'الدخول السريع غير مهيأ بعد.' : 'One-click demo is not configured yet.'))
      : (ar ? 'وضع محلي: بيانات المتصفح التجريبية.' : 'Local mode: browser demo data.');
    f.appendChild(note);

    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = (f.elements.email.value || '').trim();
      var pass = f.elements.password.value;
      if (!API) {
        if (pass !== 'demo1234') { err.textContent = ar ? 'كلمة المرور التجريبية: demo1234' : 'Demo password: demo1234'; return; }
        sessionStorage.setItem(AKEY, '1');
        location.href = 'index.html';
        return;
      }
      btn.disabled = true; f.querySelector('button[type="submit"]').disabled = true;
      API.signIn(email, pass).then(function () {
        location.href = 'index.html';
      }).catch(function (e2) {
        btn.disabled = false; f.querySelector('button[type="submit"]').disabled = false;
        err.textContent = (e2 && e2.code === 'auth/invalid-credential')
          ? (ar ? 'البريد أو كلمة المرور غير صحيحة' : 'Wrong email or password')
          : (ar ? 'تعذر تسجيل الدخول — جرب تاني' : 'Sign-in failed — try again');
      });
    });

    btn.addEventListener('click', function () {
      if (!API) {
        /* local demo: the same demo1234 that the placeholder box already shows */
        sessionStorage.setItem(AKEY, '1');
        location.href = 'index.html';
        return;
      }
      if (!demo.email || !demo.password) {
        D.toast(ar ? 'الدخول السريع غير مهيأ بعد' : 'One-click demo is not configured yet');
        return;
      }
      f.elements.email.value = demo.email;
      f.elements.password.value = demo.password;
      btn.disabled = true;
      API.signIn(demo.email, demo.password).then(function () {
        location.href = 'index.html';
      }).catch(function () {
        btn.disabled = false;
        err.textContent = ar ? 'تعذر الدخول التجريبي — جرب تاني' : 'Demo sign-in failed — try again';
      });
    });
  }

  function pageRecovery() {
    var rf = $('form');
    rf.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = (rf.elements.email && rf.elements.email.value || '').trim();
      if (API && email) {
        API.resetPassword(email).then(function () {
          $('#done').hidden = false;
        }).catch(function () {
          $('#done').hidden = false;
        });
        return;
      }
      $('#done').hidden = false;
    });
  }

  function pageOverview() {
    var paint = function (list) {
      var c = countsOf(list);
      if ($('[data-kpi="all"]')) { $('[data-kpi="all"]').textContent = c.all; }
      if ($('[data-kpi="pending"]')) { $('[data-kpi="pending"]').textContent = c.pending; }
      if ($('[data-kpi="approved"]')) { $('[data-kpi="approved"]').textContent = c.approved; }
      if ($('[data-kpi="messages"]')) {
        $('[data-kpi="messages"]').textContent = IS_DEMO ? '—' : D.state.messages.filter(function (m) { return !m.read; }).length;
      }
      var badge = $('[data-pending-count]');
      if (badge) { badge.textContent = c.pending ? '(' + c.pending + ')' : ''; }
      if ($('[data-recent]')) {
        $('[data-recent]').innerHTML = list.length ? list.slice(0, 5).map(function (b) { return bookingRow(b, false); }).join('')
          : emptyRow(6, ar ? 'لا توجد طلبات بعد.' : 'No requests yet.');
      }
    };
    if (API) { watchBookings(paint, function () { D.toast(ar ? 'تعذر تحميل الحجوزات' : 'Could not load bookings'); }); }
    else { paint(D.state.bookings.map(normLocal)); }
  }

  function pageBookings() {
    var withActions = true;
    var thead = $('.tbl thead tr');
    if (thead && !thead.querySelector('[data-actions-col]')) {
      thead.insertAdjacentHTML('beforeend', '<th data-actions-col>' + (ar ? 'إجراءات' : 'Actions') + '</th>');
    }
    var cols = thead ? thead.children.length : 7;
    var filter = 'all', rows = [];

    function paint() {
      var list = rows.filter(function (b) { return filter === 'all' || D.state(b.status) === filter; });
      $('[data-rows]').innerHTML = list.length ? list.map(function (b) { return bookingRow(b, withActions); }).join('')
        : emptyRow(cols, ar ? 'لا توجد طلبات في هذا التصنيف.' : 'No requests in this filter.');
    }

    function reload() {
      if (API) { return; } /* live mode paints from the snapshot */
      rows = D.state.bookings.map(normLocal);
      paint();
    }

    $$('[data-filter]').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('[data-filter]').forEach(function (x) { x.classList.remove('btn--navy'); x.classList.add('btn--line'); });
        b.classList.add('btn--navy'); b.classList.remove('btn--line');
        filter = b.getAttribute('data-filter');
        paint();
      });
    });

    $('[data-rows]').addEventListener('click', function (e) {
      var c = e.target.closest('[data-confirm]'), x = e.target.closest('[data-cancel]');
      if (!c && !x) { return; }
      var ref = (c || x).getAttribute(c ? 'data-confirm' : 'data-cancel');
      var to = c ? 'confirmed' : 'cancelled';
      D.confirm({
        title: ar ? 'تأكيد الإجراء' : 'Confirm action',
        body: (c ? (ar ? 'تأكيد الطلب ' : 'Confirm booking ') : (ar ? 'إلغاء الطلب ' : 'Cancel booking ')) + ref + '؟',
        ok: ar ? 'تأكيد' : 'Confirm', cancel: ar ? 'إلغاء' : 'Cancel'
      }).then(function (yes) {
        if (!yes) { return; }
        if (API) {
          var row = rows.filter(function (x) { return x.ref === ref; })[0] || { id: ref, ref: ref };
          writeStatus(row, to).then(function () { D.toast(ar ? 'تم التحديث' : 'Updated'); })
            .catch(function () { D.toast(ar ? 'تعذر التحديث' : 'Update failed'); });
        } else {
          D.state.bookings.forEach(function (b) {
            if (b.ref === ref) { b.status = to === 'confirmed' ? 'approved' : 'rejected'; }
          });
          D.save(); reload();
          D.toast(ar ? 'تم التحديث' : 'Updated');
        }
      });
    });

    if (API) { watchBookings(function (list) { rows = list; paint(); }, function () { D.toast(ar ? 'تعذر تحميل الحجوزات' : 'Could not load bookings'); }); }
    else { reload(); }
  }

  function pageBookingDetail() {
    var id = D.q('id');
    var body = $('[data-body]');

    function paint(b) {
      if (!b) { body.innerHTML = '<div class="empty">' + (ar ? 'الطلب غير موجود.' : 'Request not found.') + '</div>'; return; }
      var st = D.status(b.status);
      $('[data-ref]').textContent = b.ref;
      $('[data-status]').innerHTML = '<span class="' + st.cls + '">' + esc(st.label) + '</span>';
      body.innerHTML = [
        [ar ? 'الاسم' : 'Name', b.name], [ar ? 'الموبايل' : 'Phone', b.phone], [ar ? 'الإيميل' : 'Email', b.email || '—'],
        [ar ? 'الخدمة' : 'Service', serviceName(b)], [ar ? 'الطبيب' : 'Doctor', doctorName(b)],
        [ar ? 'التاريخ' : 'Date', D.date(b.date)], [ar ? 'الوقت' : 'Time', D.time(b.time)],
        [ar ? 'ملاحظات' : 'Notes', b.notes || '—'],
        [ar ? 'تاريخ الطلب' : 'Requested', b.createdAt ? new Date(b.createdAt).toLocaleString(ar ? 'ar-EG' : 'en-GB') : '—']
      ].map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('');

      var wa = $('#wa');
      if (wa) {
        wa.href = D.wa(b.phone, ar
          ? 'أهلاً ' + b.name + '، موعدك في سمايل أب مؤكد: ' + D.date(b.date) + ' الساعة ' + D.time(b.time) + '. رقم الحجز ' + b.ref + '.'
          : 'Hello ' + b.name + ', your Smile UP appointment is confirmed: ' + D.date(b.date) + ' at ' + D.time(b.time) + '. Reference ' + b.ref + '.');
      }
    }

    function setStatus(to) {
      D.confirm({
        title: ar ? 'تأكيد الإجراء' : 'Confirm action',
        body: ar ? 'هل تريد تغيير حالة الطلب؟' : 'Change this booking status?',
        ok: ar ? 'تأكيد' : 'Confirm', cancel: ar ? 'إلغاء' : 'Cancel'
      }).then(function (yes) {
        if (!yes) { return; }
        if (API) {
          writeStatus(current, to).then(function () { D.toast(ar ? 'تم التحديث' : 'Updated'); })
            .catch(function () { D.toast(ar ? 'تعذر التحديث' : 'Update failed'); });
          return;
        }
        D.state.bookings.forEach(function (b) {
          if (b.ref === current.ref) { b.status = to === 'confirmed' ? 'approved' : 'rejected'; }
        });
        D.save();
        current = normLocal(D.state.bookings.filter(function (b) { return b.ref === current.ref; })[0] || current);
        paint(current);
        D.toast(ar ? 'تم التحديث' : 'Updated');
      });
    }

    var current = null;
    if (API) {
      if (!id) { body.innerHTML = '<div class="empty">' + (ar ? 'الطلب غير موجود.' : 'Request not found.') + '</div>'; return; }
      API.findBooking(id).then(function (b) { current = b; paint(b); });
      watchBookings(function (list) {
        var hit = list.filter(function (x) { return x.id === id || x.ref === id; })[0];
        if (hit) { current = hit; paint(hit); }
      });
    } else {
      current = normLocal(D.state.bookings.filter(function (x) { return x.id === id; })[0] || D.state.bookings[0] || {});
      paint(D.state.bookings.length ? current : null);
    }

    if ($('#approve')) { $('#approve').addEventListener('click', function () { setStatus('confirmed'); }); }
    if ($('#reject')) { $('#reject').addEventListener('click', function () { setStatus('cancelled'); }); }
    if ($('#done')) { $('#done').addEventListener('click', function () { setStatus('done'); }); }
  }

  function pageCalendar() {
    var cur = new Date(), rows = [];
    function paintCal() {
      var y = cur.getFullYear(), m = cur.getMonth();
      var first = new Date(y, m, 1), start = first.getDay(), daysIn = new Date(y, m + 1, 0).getDate();
      $('[data-month]').textContent = cur.toLocaleDateString(ar ? 'ar-EG' : 'en-GB', { month: 'long', year: 'numeric' });
      var cells = [];
      for (var i = 0; i < start; i++) { cells.push('<td class="off"></td>'); }
      for (var d = 1; d <= daysIn; d++) {
        var iso = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
        var evs = rows.filter(function (b) { return b.date === iso && D.state(b.status) !== 'rejected'; });
        var today = new Date().toISOString().slice(0, 10) === iso ? ' today' : '';
        cells.push('<td class="' + today + '"><span class="d">' + d + '</span>' +
          evs.slice(0, 3).map(function (b) { return '<a class="ev" href="booking.html?id=' + esc(b.id) + '" title="' + esc(b.name) + '">' + esc(D.time(b.time)) + ' · ' + esc(b.name) + '</a>'; }).join('') +
          (evs.length > 3 ? '<span class="ev">+' + (evs.length - 3) + '</span>' : '') + '</td>');
      }
      while (cells.length % 7) { cells.push('<td class="off"></td>'); }
      var out = [];
      for (var i2 = 0; i2 < cells.length; i2 += 7) { out.push('<tr>' + cells.slice(i2, i2 + 7).join('') + '</tr>'); }
      $('[data-grid]').innerHTML = out.join('');
    }
    $('#prev').addEventListener('click', function () { cur.setMonth(cur.getMonth() - 1); paintCal(); });
    $('#next').addEventListener('click', function () { cur.setMonth(cur.getMonth() + 1); paintCal(); });
    if (API) { watchBookings(function (list) { rows = list; paintCal(); }); }
    else { rows = D.state.bookings.map(normLocal); }
    paintCal();
  }

  function pageServices() {
    /* services stay demo content (localStorage) — see SETUP.md */
    var list = function () { return D.state.services; };
    function paint() {
      $('[data-list]').innerHTML = list().map(function (x) {
        var t = D.t(x);
        return '<tr><td style="font-weight:600">' + esc(t.title) + '</td><td class="hide-sm">' + esc(t.desc) + '</td>' +
          '<td style="white-space:nowrap"><button class="btn btn--line btn--sm" data-edit="' + x.id + '">' + (ar ? 'تعديل' : 'Edit') + '</button> ' +
          '<button class="btn btn--line btn--sm" data-del="' + x.id + '">' + (ar ? 'حذف' : 'Delete') + '</button></td></tr>';
      }).join('') || '<tr><td colspan="3"><div class="empty">' + (ar ? 'لا يوجد عناصر.' : 'No items.') + '</div></td></tr>';
    }
    paint();
    $('[data-add]').addEventListener('click', function () {
      var title = prompt(ar ? 'الاسم' : 'Name', '');
      if (!title) { return; }
      var sub = prompt(ar ? 'وصف قصير' : 'Short description', '') || '';
      list().push({ id: 's' + Date.now(), icon: 'tooth', ar: { title: title, desc: sub, detail: sub }, en: { title: title, desc: sub, detail: sub } });
      D.save(); paint();
    });
    $('[data-list]').addEventListener('click', function (e) {
      var ed = e.target.closest('[data-edit]'), del = e.target.closest('[data-del]');
      if (ed) {
        var x = list().filter(function (i) { return i.id === ed.getAttribute('data-edit'); })[0];
        var nt = prompt(ar ? 'الاسم' : 'Name', D.t(x).title);
        if (nt == null) { return; }
        x.ar.title = x.en.title = nt; D.save(); paint();
      }
      if (del) {
        D.confirm({ title: ar ? 'حذف' : 'Delete', body: ar ? 'متأكد من الحذف؟' : 'Delete this item?', ok: ar ? 'حذف' : 'Delete', cancel: ar ? 'إلغاء' : 'Cancel' })
          .then(function (yes) {
            if (!yes) { return; }
            var arr = list(), id = del.getAttribute('data-del');
            for (var i = arr.length - 1; i >= 0; i--) { if (arr[i].id === id) { arr.splice(i, 1); } }
            D.save(); paint();
          });
      }
    });
  }

  /* doctors: live collection in Firebase mode, demo store otherwise */
  function pageDoctors() {
    function paintLocal() {
      $('[data-list]').innerHTML = D.state.doctors.map(function (x) {
        var t = D.t(x);
        return '<tr><td style="font-weight:600">' + esc(t.name) + '</td><td class="hide-sm">' + esc(t.role) + '</td>' +
          '<td style="white-space:nowrap"><button class="btn btn--line btn--sm" data-del="' + x.id + '">' + (ar ? 'حذف' : 'Delete') + '</button></td></tr>';
      }).join('') || '<tr><td colspan="3"><div class="empty">' + (ar ? 'لا يوجد أطباء.' : 'No doctors.') + '</div></td></tr>';
    }

    if (!API) {
      paintLocal();
      $('[data-add]').addEventListener('click', function () {
        var name = prompt(ar ? 'اسم الطبيب' : 'Doctor name', '');
        if (!name) { return; }
        var role = prompt(ar ? 'التخصص' : 'Specialty', '') || '';
        var photo = prompt(ar ? 'رابط الصورة (اختياري)' : 'Photo URL (optional)', '') || '';
        D.state.doctors.push({ id: 'd' + Date.now(), ar: { name: name, role: role, bio: role }, en: { name: name, role: role, bio: role }, tags: { ar: [], en: [] }, photo: photo });
        D.save(); paintLocal();
      });
      $('[data-list]').addEventListener('click', function (e) {
        var del = e.target.closest('[data-del]');
        if (!del) { return; }
        D.confirm({ title: ar ? 'حذف' : 'Delete', body: ar ? 'متأكد؟' : 'Are you sure?', ok: ar ? 'حذف' : 'Delete', cancel: ar ? 'إلغاء' : 'Cancel' })
          .then(function (yes) {
            if (!yes) { return; }
            var id = del.getAttribute('data-del');
            D.state.doctors = D.state.doctors.filter(function (d) { return d.id !== id; });
            D.save(); paintLocal();
          });
      });
      return;
    }

    /* live */
    var form = document.createElement('form');
    form.className = 'panel admin-form';
    form.setAttribute('data-doc-form', '');
    form.innerHTML =
      '<h3>' + (ar ? 'إضافة طبيب' : 'Add a doctor') + '</h3>' +
      '<div class="admin-form__grid">' +
      '<div class="field"><label>' + (ar ? 'الاسم (عربي)' : 'Name (Arabic)') + '</label><input name="nameAr" required></div>' +
      '<div class="field"><label>' + (ar ? 'الاسم (إنجليزي)' : 'Name (English)') + '</label><input name="nameEn"></div>' +
      '<div class="field"><label>' + (ar ? 'التخصص (عربي)' : 'Specialty (Arabic)') + '</label><input name="roleAr"></div>' +
      '<div class="field"><label>' + (ar ? 'التخصص (إنجليزي)' : 'Specialty (English)') + '</label><input name="roleEn"></div>' +
      '<div class="field" style="grid-column:1/-1"><label>' + (ar ? 'رابط الصورة' : 'Photo URL') + '</label><input name="photo" placeholder="https://images.unsplash.com/..."></div>' +
      '</div><button class="btn btn--gold" type="submit">' + (ar ? 'إضافة' : 'Add') + '</button>';
    var host = $('[data-list]');
    if (host && host.parentNode) { host.parentNode.insertBefore(form, host); }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = form.elements;
      if (!f.nameAr.value.trim()) { return; }
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      API.addDoctor({
        nameAr: f.nameAr.value.trim(), nameEn: (f.nameEn.value || f.nameAr.value).trim(),
        roleAr: f.roleAr.value.trim(), roleEn: (f.roleEn.value || f.roleAr.value).trim(),
        photo: f.photo.value.trim()
      }).then(function () {
        form.reset(); btn.disabled = false; D.toast(ar ? 'تمت الإضافة' : 'Added');
      }).catch(function () { btn.disabled = false; D.toast(ar ? 'تعذر الحفظ' : 'Could not save'); });
    });

    API.watchDoctors(function (rows) {
      $('[data-list]').innerHTML = rows.map(function (d) {
        var name = (ar ? d.nameAr : d.nameEn) || d.nameAr || d.nameEn || '—';
        var role = (ar ? d.roleAr : d.roleEn) || d.roleAr || d.roleEn || '';
        return '<tr><td style="font-weight:600">' + esc(name) + '</td><td class="hide-sm">' + esc(role) + '</td>' +
          '<td style="white-space:nowrap"><button class="btn btn--line btn--sm" data-del="' + esc(d.id) + '">' + (ar ? 'حذف' : 'Delete') + '</button></td></tr>';
      }).join('') || '<tr><td colspan="3"><div class="empty">' + (ar ? 'لا يوجد أطباء بعد.' : 'No doctors yet.') + '</div></td></tr>';
    }, function () { D.toast(ar ? 'تعذر تحميل الأطباء' : 'Could not load doctors'); });

    $('[data-list]').addEventListener('click', function (e) {
      var del = e.target.closest('[data-del]');
      if (!del) { return; }
      var id = del.getAttribute('data-del');
      D.confirm({ title: ar ? 'حذف' : 'Delete', body: ar ? 'متأكد من حذف الطبيب؟' : 'Delete this doctor?', ok: ar ? 'حذف' : 'Delete', cancel: ar ? 'إلغاء' : 'Cancel' })
        .then(function (yes) {
          if (!yes) { return; }
          API.deleteDoctor(id).then(function () { D.toast(ar ? 'تم الحذف' : 'Deleted'); })
            .catch(function () { D.toast(ar ? 'تعذر الحذف' : 'Delete failed'); });
        });
    });
  }

  function pageGallery() {
    function paintLocal() {
      $('[data-list]').innerHTML = D.state.gallery.map(function (g) {
        var cap = D.t({ ar: g.ar, en: g.en });
        return '<div class="card" style="padding:0;overflow:hidden"><div style="aspect-ratio:4/3;background:var(--navy-2);display:grid;place-items:center">' +
          (g.img ? '<img src="' + esc(g.img) + '" alt="" style="width:100%;height:100%;object-fit:cover">' : '<span style="color:#A9B6CC;font-size:12px">' + (ar ? 'لا صورة' : 'No image') + '</span>') +
          '</div><div style="padding:12px"><b style="font-size:13.5px">' + esc(cap) + '</b>' +
          '<div style="display:flex;gap:6px;margin-top:10px"><button class="btn btn--line btn--sm" data-del="' + g.id + '">' + (ar ? 'حذف' : 'Delete') + '</button></div></div></div>';
      }).join('');
    }

    if (!API) {
      paintLocal();
      $('[data-add]') && $('[data-add]').addEventListener('click', function () {
        var url = prompt(ar ? 'رابط الصورة' : 'Image URL', 'https://images.unsplash.com/...');
        if (!url) { return; }
        var cap = prompt(ar ? 'الوصف' : 'Caption', '') || '';
        D.state.gallery.push({ id: 'g' + Date.now(), ar: cap, en: cap, img: url });
        D.save(); paintLocal();
      });
      $('[data-list]').addEventListener('click', function (e) {
        var del = e.target.closest('[data-del]');
        if (!del) { return; }
        var id = del.getAttribute('data-del');
        D.state.gallery = D.state.gallery.filter(function (g) { return g.id !== id; });
        D.save(); paintLocal();
      });
      return;
    }

    var form = document.createElement('form');
    form.className = 'panel admin-form';
    form.innerHTML =
      '<h3>' + (ar ? 'إضافة صورة برابط' : 'Add a photo by URL') + '</h3>' +
      '<div class="admin-form__grid">' +
      '<div class="field" style="grid-column:1/-1"><label>' + (ar ? 'رابط الصورة' : 'Image URL') + '</label><input name="url" required placeholder="https://images.unsplash.com/..."></div>' +
      '<div class="field"><label>' + (ar ? 'الوصف (عربي)' : 'Caption (Arabic)') + '</label><input name="captionAr"></div>' +
      '<div class="field"><label>' + (ar ? 'الوصف (إنجليزي)' : 'Caption (English)') + '</label><input name="captionEn"></div>' +
      '</div><button class="btn btn--gold" type="submit">' + (ar ? 'إضافة' : 'Add') + '</button>';
    var host = $('[data-list]');
    if (host && host.parentNode) { host.parentNode.insertBefore(form, host); }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = form.elements;
      if (!f.url.value.trim()) { return; }
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      API.addPhoto({
        url: f.url.value.trim(),
        captionAr: f.captionAr.value.trim() || (ar ? 'صورة العيادة' : 'Clinic photo'),
        captionEn: f.captionEn.value.trim() || f.captionAr.value.trim() || 'Clinic photo'
      }).then(function () { form.reset(); btn.disabled = false; D.toast(ar ? 'تمت الإضافة' : 'Added'); })
        .catch(function () { btn.disabled = false; D.toast(ar ? 'تعذر الحفظ' : 'Could not save'); });
    });

    API.watchPhotos(function (rows) {
      $('[data-list]').innerHTML = rows.map(function (p) {
        var cap = (ar ? p.captionAr : p.captionEn) || p.captionAr || p.captionEn || '';
        return '<div class="card" style="padding:0;overflow:hidden"><div style="aspect-ratio:4/3;background:var(--navy-2)">' +
          '<img src="' + esc(p.url) + '" alt="" style="width:100%;height:100%;object-fit:cover" loading="lazy"></div>' +
          '<div style="padding:12px"><b style="font-size:13.5px">' + esc(cap) + '</b>' +
          '<div style="display:flex;gap:6px;margin-top:10px"><button class="btn btn--line btn--sm" data-del="' + esc(p.id) + '">' + (ar ? 'حذف' : 'Delete') + '</button></div></div></div>';
      }).join('') || '<div class="empty">' + (ar ? 'لا صور بعد — ضيف رابط صورة فوق.' : 'No photos yet — add a URL above.') + '</div>';
    }, function () { D.toast(ar ? 'تعذر تحميل الصور' : 'Could not load photos'); });

    $('[data-list]').addEventListener('click', function (e) {
      var del = e.target.closest('[data-del]');
      if (!del) { return; }
      var id = del.getAttribute('data-del');
      D.confirm({ title: ar ? 'حذف صورة' : 'Delete image', body: ar ? 'متأكد؟' : 'Are you sure?', ok: ar ? 'حذف' : 'Delete', cancel: ar ? 'إلغاء' : 'Cancel' })
        .then(function (yes) {
          if (!yes) { return; }
          API.deletePhoto(id).catch(function () { D.toast(ar ? 'تعذر الحذف' : 'Delete failed'); });
        });
    });
  }

  function pageReviews() {
    function paintR() {
      $('[data-list]').innerHTML = D.state.reviews.map(function (r) {
        var txt = D.t({ ar: r.ar, en: r.en });
        var st = r.status === 'approved'
          ? '<span class="pill pill--approved">' + (ar ? 'منشور' : 'Published') + '</span>'
          : '<span class="pill pill--pending">' + (ar ? 'بانتظار المراجعة' : 'Pending') + '</span>';
        return '<tr><td style="font-weight:600">' + esc(r.name) + '</td><td class="hide-sm">' + esc(txt) + '</td><td>' + st + '</td>' +
          '<td style="white-space:nowrap"><button class="btn btn--line btn--sm" data-tog="' + r.id + '">' + (r.status === 'approved' ? (ar ? 'إخفاء' : 'Hide') : (ar ? 'نشر' : 'Publish')) + '</button> ' +
          '<button class="btn btn--line btn--sm" data-del="' + r.id + '">' + (ar ? 'حذف' : 'Delete') + '</button></td></tr>';
      }).join('') || '<tr><td colspan="4"><div class="empty">' + (ar ? 'لا توجد آراء.' : 'No reviews.') + '</div></td></tr>';
    }
    paintR();
    $('[data-list]').addEventListener('click', function (e) {
      var tog = e.target.closest('[data-tog]'), del = e.target.closest('[data-del]');
      if (tog) {
        var id = tog.getAttribute('data-tog');
        D.state.reviews.forEach(function (r) { if (r.id === id) { r.status = r.status === 'approved' ? 'pending' : 'approved'; } });
        D.save(); paintR();
      }
      if (del) {
        var id2 = del.getAttribute('data-del');
        D.confirm({ title: ar ? 'حذف رأي' : 'Delete review', body: ar ? 'متأكد؟' : 'Are you sure?', ok: ar ? 'حذف' : 'Delete', cancel: ar ? 'إلغاء' : 'Cancel' })
          .then(function (yes) {
            if (!yes) { return; }
            D.state.reviews = D.state.reviews.filter(function (r) { return r.id !== id2; });
            D.save(); paintR();
          });
      }
    });
  }

  function pageMessages() {
    function paintLocal() {
      $('[data-list]').innerHTML = D.state.messages.map(function (m) {
        return '<tr><td style="font-weight:600">' + esc(m.name) + '<br><span style="font-weight:400;color:var(--muted);font-size:12px">' + esc(m.phone) + '</span></td>' +
          '<td>' + esc(m.body) + '</td><td class="hide-sm">' + esc(new Date(m.createdAt || Date.now()).toLocaleDateString(ar ? 'ar-EG' : 'en-GB')) + '</td>' +
          '<td>' + (m.read ? '<span class="pill pill--done">' + (ar ? 'مقروءة' : 'Read') + '</span>'
            : '<button class="btn btn--line btn--sm" data-read="' + m.id + '">' + (ar ? 'تعليم كمقروءة' : 'Mark read') + '</button>') + '</td></tr>';
      }).join('') || '<tr><td colspan="4"><div class="empty">' + (ar ? 'لا توجد رسائل.' : 'No messages.') + '</div></td></tr>';
    }

    if (!API) {
      paintLocal();
      $('[data-list]').addEventListener('click', function (e) {
        var rd = e.target.closest('[data-read]');
        if (!rd) { return; }
        var id = rd.getAttribute('data-read');
        D.state.messages.forEach(function (m) { if (m.id === id) { m.read = true; } });
        D.save(); paintLocal();
      });
      return;
    }

    API.watchMessages(function (rows) {
      $('[data-list]').innerHTML = rows.map(function (m) {
        var when = m.createdAt && m.createdAt.toDate ? m.createdAt.toDate() : null;
        return '<tr><td style="font-weight:600">' + esc(m.name || '') + '<br><span style="font-weight:400;color:var(--muted);font-size:12px">' + esc(m.phone || '') + '</span></td>' +
          '<td>' + esc(m.body || '') + '</td><td class="hide-sm">' + esc(when ? when.toLocaleDateString(ar ? 'ar-EG' : 'en-GB') : '—') + '</td>' +
          '<td>' + (m.read ? '<span class="pill pill--done">' + (ar ? 'مقروءة' : 'Read') + '</span>'
            : '<button class="btn btn--line btn--sm" data-read="' + esc(m.id) + '">' + (ar ? 'تعليم كمقروءة' : 'Mark read') + '</button>') + '</td></tr>';
      }).join('') || '<tr><td colspan="4"><div class="empty">' + (ar ? 'لا توجد رسائل.' : 'No messages.') + '</div></td></tr>';
    }, function () { D.toast(ar ? 'تعذر تحميل الرسائل' : 'Could not load messages'); });

    $('[data-list]').addEventListener('click', function (e) {
      var rd = e.target.closest('[data-read]');
      if (!rd) { return; }
      API.markMessageRead(rd.getAttribute('data-read')).catch(function () {});
    });
  }

  function pageSettings() {
    var s = D.settings(), f2 = $('form');
    ['nameAr', 'nameEn', 'phone', 'whatsapp', 'address', 'slotMinutes'].forEach(function (k) {
      if (f2.elements[k]) { f2.elements[k].value = s[k] == null ? '' : s[k]; }
    });
    f2.addEventListener('submit', function (e) {
      e.preventDefault();
      ['nameAr', 'nameEn', 'phone', 'whatsapp', 'address'].forEach(function (k) {
        if (f2.elements[k]) { s[k] = f2.elements[k].value.trim(); }
      });
      s.slotMinutes = Math.max(15, parseInt(f2.elements.slotMinutes.value, 10) || 30);
      D.save(); D.toast(ar ? 'تم حفظ الإعدادات' : 'Settings saved');
    });
    if ($('#reset')) {
      $('#reset').addEventListener('click', function () {
        D.confirm({
          title: ar ? 'إعادة ضبط البيانات التجريبية' : 'Reset demo data',
          body: ar ? 'هيتم حذف البيانات المحلية والرجوع للأصل.' : 'Local demo data will be reset.',
          ok: ar ? 'إعادة الضبط' : 'Reset', cancel: ar ? 'إلغاء' : 'Cancel'
        }).then(function (yes) {
          if (!yes) { return; }
          D.reset(); D.toast(ar ? 'تمت إعادة الضبط' : 'Demo reset');
          setTimeout(function () { location.reload(); }, 700);
        });
      });
    }
  }

  function pages(page) {
    if (IS_DEMO) {
      demoBanner();
      if (API && API.seedDemo) { API.seedDemo().catch(function () {}); }
    }
    var demoLocked = { doctors: 1, gallery: 1, messages: 1, settings: 1, services: 1, reviews: 1 };

    if (page === 'overview') { pageOverview(); }
    else if (page === 'bookings') { pageBookings(); }
    else if (page === 'booking-detail') { pageBookingDetail(); }
    else if (page === 'calendar') { pageCalendar(); }
    else if (page === 'services') { IS_DEMO ? lockedSection(ar ? 'الخدمات' : 'Services') : pageServices(); }
    else if (page === 'doctors') { IS_DEMO ? lockedSection(ar ? 'الأطباء' : 'Doctors') : pageDoctors(); }
    else if (page === 'gallery') { IS_DEMO ? lockedSection(ar ? 'الصور' : 'Gallery') : pageGallery(); }
    else if (page === 'reviews') { IS_DEMO ? lockedSection(ar ? 'الآراء' : 'Reviews') : pageReviews(); }
    else if (page === 'messages') { IS_DEMO ? lockedSection(ar ? 'الرسائل' : 'Messages') : pageMessages(); }
    else if (page === 'settings') { IS_DEMO ? lockedSection(ar ? 'الإعدادات' : 'Settings') : pageSettings(); }

    var out = $('[data-logout]');
    if (out) {
      out.addEventListener('click', function (e) {
        e.preventDefault();
        sessionStorage.removeItem(AKEY);
        if (API) { API.signOut().then(function () { location.href = 'login.html'; }, function () { location.href = 'login.html'; }); }
        else { location.href = 'login.html'; }
      });
    }
    void demoLocked;
  }

  function boot() {
    var page = document.body.getAttribute('data-page');
    if (page === 'login') { pageLogin(); return; }
    if (page === 'recovery') { pageRecovery(); return; }

    if (API) {
      API.watchAuth(function (user) {
        USER = user;
        IS_DEMO = !!user && String(user.email || '').toLowerCase() === String(demoEmail()).toLowerCase();
        if (!user) { location.replace('login.html'); return; }
        pages(page);
      });
      return;
    }
    if (!authed()) { location.replace('login.html'); return; }
    pages(page);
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
})();
