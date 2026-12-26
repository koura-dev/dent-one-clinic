/* SMILE UP — admin dashboard.
   Live mode (Firebase Auth + Firestore) when firebase-config.js holds a real
   project. Bookings, services, doctors, photos and messages all live in Firestore. */
(function () {
  'use strict';
  var D = window.D, ar = D.lang === 'ar';
  var AKEY = 'dentone:admin';
  var API = null, USER = null;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = D.esc;

  function authed() { return sessionStorage.getItem(AKEY) === '1'; }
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
  function countsOf(list) {
    return {
      all: list.length,
      pending: list.filter(function (x) { return D.normal(x.status) === 'pending'; }).length,
      approved: list.filter(function (x) { return D.normal(x.status) === 'approved'; }).length
    };
  }

  /* ---------- shared rendering ---------- */
  function watchBookings(cb, onErr) {
    if (!API || !API.watchAppointments) { if (onErr) { onErr(new Error('no api')); } return null; }
    return API.watchAppointments(cb, onErr);
  }
  function writeStatus(b, to) {
    var live = to === 'approved' ? 'confirmed' : to === 'rejected' ? 'cancelled' : to;
    if (API) { return API.setStatus(b.id, live); }
    b.status = to; D.save(); return Promise.resolve();
  }
  function removeBooking(b) {
    if (API) { return API.deleteBooking(b.id); }
    var arr = D.state.bookings, i = arr.findIndex(function (x) { return x.ref === b.ref; });
    if (i > -1) { arr.splice(i, 1); D.save(); }
    return Promise.resolve();
  }

  function bookingRow(b, withActions) {
    var st = D.status(b.status);
    var cells = '<tr><td><a href="booking.html?id=' + esc(b.id) + '" style="font-weight:600">' + esc(b.ref) + '</a></td>' +
      '<td>' + esc(b.name) + '</td><td class="hide-sm">' + esc(serviceName(b)) + '</td>' +
      '<td class="hide-sm">' + esc(D.date(b.date)) + '</td><td>' + esc(D.time(b.time)) + '</td>' +
      '<td><span class="' + st.cls + '">' + esc(st.label) + '</span></td>';
    if (withActions) {
      var s = D.normal(b.status);
      cells += '<td style="white-space:nowrap">' +
        (s === 'pending' || s === 'rejected'
          ? '<button class="btn btn--navy btn--sm" data-confirm="' + esc(b.ref) + '">' + (ar ? 'تأكيد' : 'Confirm') + '</button> '
          : '') +
        (s !== 'rejected' ? '<button class="btn btn--line btn--sm" data-cancel="' + esc(b.ref) + '">' + (ar ? 'إلغاء' : 'Cancel') + '</button> ' : '') +
        '<button class="btn btn--line btn--sm" data-delete="' + esc(b.ref) + '">' + (ar ? 'حذف' : 'Delete') + '</button> ' +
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

  /* ---------- pages ---------- */
  function pageLogin() {
    var f = $('form');
    var err = $('#err');
    var btn = f.querySelector('button[type="submit"]');
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (err) { err.textContent = ''; }
      var email = ((f.elements.email && f.elements.email.value) || '').trim();
      var pass = (f.elements.password && f.elements.password.value) || '';
      if (!email || !pass) {
        if (err) { err.textContent = ar ? 'اكتب البريد الإلكتروني وكلمة المرور' : 'Enter your email and password'; }
        return;
      }
      if (!API) {
        if (err) { err.textContent = ar ? 'لوحة الإدارة محتاجة اتصال بقاعدة البيانات' : 'The dashboard needs a database connection'; }
        return;
      }
      if (btn) { btn.disabled = true; }
      API.signIn(email, pass).then(function () {
        try { sessionStorage.setItem(AKEY, '1'); } catch (e2) {}
        location.replace('index.html');
      }).catch(function () {
        if (btn) { btn.disabled = false; }
        if (err) { err.textContent = ar ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة' : 'Wrong email or password'; }
      });
    });
  }

  function pageRecovery() {
    var rf = $('form');
    var input = rf.elements.email;
    var controls = $('#recovery-controls');
    var intro = $('#recovery-intro');
    var status = $('#done');
    var btn = rf.querySelector('button[type="submit"]');

    function showStatus(message, isError) {
      status.textContent = message;
      status.style.color = isError ? '#b3261e' : 'var(--ok)';
      status.hidden = false;
    }
    function showFallback() {
      if (intro) { intro.hidden = true; }
      if (controls) { controls.hidden = true; }
      showStatus('استعادة كلمة المرور من الموقع غير متاحة دلوقتي. تواصل مع مسؤول النظام.', false);
    }

    if (!API || typeof API.resetPassword !== 'function') {
      showFallback();
      return;
    }

    rf.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = (input && input.value || '').trim();
      if (!email || !input.checkValidity()) {
        if (input) { input.reportValidity(); }
        return;
      }
      status.hidden = true;
      if (btn) { btn.disabled = true; }
      API.resetPassword(email).then(function () {
        showStatus('لو البريد مسجل كحساب إدارة، هيوصلك رابط إعادة تعيين كلمة المرور. راجع الوارد والرسائل غير المرغوب فيها.', false);
      }).catch(function (err) {
        if (err && err.code === 'auth/operation-not-allowed') {
          showFallback();
          return;
        }
        showStatus('ماقدرناش نرسل الرابط دلوقتي. اتأكد من الاتصال وحاول تاني، أو تواصل مع مسؤول النظام.', true);
      }).finally(function () {
        if (btn) { btn.disabled = false; }
      });
    });
  }

  function pageOverview() {
    var paint = function (list) {
      var c = countsOf(list);
      if ($('[data-kpi="all"]')) { $('[data-kpi="all"]').textContent = c.all; }
      if ($('[data-kpi="pending"]')) { $('[data-kpi="pending"]').textContent = c.pending; }
      if ($('[data-kpi="approved"]')) { $('[data-kpi="approved"]').textContent = c.approved; }
      if ($('[data-kpi="messages"]')) {
        $('[data-kpi="messages"]').textContent = D.state.messages.filter(function (m) { return !m.read; }).length;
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
      var list = rows.filter(function (b) { return filter === 'all' || D.normal(b.status) === filter; });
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
      var del = e.target.closest('[data-delete]');
      if (del) {
        var dref = del.getAttribute('data-delete');
        var drow = rows.filter(function (x) { return x.ref === dref; })[0] || { id: dref, ref: dref };
        D.confirm({ title: ar ? 'حذف الحجز' : 'Delete booking', body: (ar ? 'حذف الطلب نهائيًا: ' : 'Delete permanently: ') + dref + '؟', ok: ar ? 'حذف' : 'Delete', cancel: ar ? 'إلغاء' : 'Cancel' })
          .then(function (yes) {
            if (!yes) { return; }
            removeBooking(drow).then(function () { D.toast(ar ? 'تم الحذف' : 'Deleted'); })
              .catch(function () { D.toast(ar ? 'تعذر الحذف' : 'Delete failed'); });
          });
        return;
      }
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
        var evs = rows.filter(function (b) { return b.date === iso && D.normal(b.status) !== 'rejected'; });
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
    /* services live in Firestore; the clinic adds them here */
    var rows = [];
    function shape(x) {
      return {
        id: x.id, icon: x.icon || 'tooth',
        ar: { title: x.titleAr || '', desc: x.descAr || '', detail: x.detailAr || x.descAr || '' },
        en: { title: x.titleEn || x.titleAr || '', desc: x.descEn || x.descAr || '', detail: x.detailEn || x.detailAr || x.descAr || '' }
      };
    }
    function paint() {
      $('[data-list]').innerHTML = rows.length ? rows.map(function (x) {
        var t = D.t(shape(x));
        return '<tr><td style="font-weight:600">' + esc(t.title) + '</td><td class="hide-sm">' + esc(t.desc) + '</td>' +
          '<td style="white-space:nowrap"><button class="btn btn--line btn--sm" data-edit="' + esc(x.id) + '">' + (ar ? 'تعديل' : 'Edit') + '</button> ' +
          '<button class="btn btn--line btn--sm" data-del="' + esc(x.id) + '">' + (ar ? 'حذف' : 'Delete') + '</button></td></tr>';
      }).join('') : emptyRow(3, ar ? 'لسه مفيش خدمات. أضف أول خدمة.' : 'No services yet. Add the first one.');
    }
    function ask() {
      var tAr = prompt(ar ? 'اسم الخدمة (عربي)' : 'Service name (Arabic)', '');
      if (!tAr) { return null; }
      var tEn = prompt(ar ? 'اسم الخدمة (إنجليزي)' : 'Service name (English)', '') || tAr;
      var dAr = prompt(ar ? 'وصف قصير (عربي)' : 'Short description (Arabic)', '') || '';
      var dEn = prompt(ar ? 'وصف قصير (إنجليزي)' : 'Short description (English)', '') || dAr;
      return { titleAr: tAr, titleEn: tEn, descAr: dAr, descEn: dEn, detailAr: dAr, detailEn: dEn, icon: 'tooth' };
    }
    paint();
    if (!API) {
      $('[data-list]').innerHTML = emptyRow(3, ar ? 'لوحة الإدارة محتاجة اتصال بقاعدة البيانات.' : 'The dashboard needs a database connection.');
      return;
    }
    API.watchServices(function (list) { rows = list; paint(); }, function () { D.toast(ar ? 'تعذر تحميل الخدمات' : 'Could not load services'); });
    $('[data-add]').addEventListener('click', function () {
      var doc = ask();
      if (!doc) { return; }
      API.addService(doc).then(function () { D.toast(ar ? 'تمت الإضافة' : 'Added'); })
        .catch(function () { D.toast(ar ? 'تعذر الحفظ' : 'Could not save'); });
    });
    $('[data-list]').addEventListener('click', function (e) {
      var ed = e.target.closest('[data-edit]'), del = e.target.closest('[data-del]');
      if (ed) {
        var cur = shape(rows.filter(function (i) { return i.id === ed.getAttribute('data-edit'); })[0] || {});
        var nt = prompt(ar ? 'اسم الخدمة (عربي)' : 'Service name (Arabic)', cur.ar.title);
        if (nt == null) { return; }
        var patch = { titleAr: nt, titleEn: prompt(ar ? 'اسم الخدمة (إنجليزي)' : 'Service name (English)', cur.en.title) || nt };
        API.updateService(ed.getAttribute('data-edit'), patch).then(function () { D.toast(ar ? 'تم التحديث' : 'Updated'); })
          .catch(function () { D.toast(ar ? 'تعذر التحديث' : 'Update failed'); });
      }
      if (del) {
        D.confirm({ title: ar ? 'حذف' : 'Delete', body: ar ? 'متأكد من حذف الخدمة؟' : 'Delete this service?', ok: ar ? 'حذف' : 'Delete', cancel: ar ? 'إلغاء' : 'Cancel' })
          .then(function (yes) {
            if (!yes) { return; }
            API.deleteService(del.getAttribute('data-del')).then(function () { D.toast(ar ? 'تم الحذف' : 'Deleted'); })
              .catch(function () { D.toast(ar ? 'تعذر الحذف' : 'Delete failed'); });
          });
      }
    });
  }

  /* ---------- phone photos: pick, shrink, inline ----------------------- */
  /* Firebase Storage needs the Blaze plan, so a picked photo is resized in
     the browser and stored as a JPEG data URL in the Firestore document.
     Keep each image under ~600 KB so the document stays well under 1 MB. */
  function compressPhoto(file, cb) {
    if (!file || !/^image\//.test(file.type || '')) { cb(null, 'type'); return; }
    var MAXW = 1200, HARD = 600 * 1024;
    var reader = new FileReader();
    reader.onerror = function () { cb(null, 'read'); };
    reader.onload = function () {
      var img = new Image();
      img.onerror = function () { cb(null, 'decode'); };
      img.onload = function () {
        function draw(w, h, q) {
          var c = document.createElement('canvas');
          c.width = w; c.height = h;
          c.getContext('2d').drawImage(img, 0, 0, w, h);
          return c.toDataURL('image/jpeg', q);
        }
        var w = img.width || MAXW, h = img.height || MAXW;
        if (w > MAXW) { h = Math.round(h * MAXW / w); w = MAXW; }
        var out = draw(w, h, 0.8);
        if (out.length > HARD) { out = draw(Math.round(w * 0.7), Math.round(h * 0.7), 0.7); }
        if (out.length > HARD) { out = draw(Math.round(w * 0.5), Math.round(h * 0.5), 0.6); }
        if (out.length > HARD) { out = draw(Math.round(w * 0.4), Math.round(h * 0.4), 0.55); }
        cb(out, out.length > HARD ? 'big' : null);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function wirePhotoInput(form, urlField, previewHost, note) {
    var input = form.querySelector('input[type="file"]');
    if (!input) { return; }
    input.addEventListener('change', function () {
      var f = input.files && input.files[0];
      if (!f) { return; }
      if (note) { note.textContent = ar ? 'بنجهّز الصورة…' : 'Preparing the photo…'; }
      compressPhoto(f, function (dataUrl, err) {
        if (!dataUrl) {
          if (note) { note.textContent = ar ? 'مش قادر أقرأ الصورة دي — جرّب صورة تانية.' : 'Could not read that image — try another one.'; }
          return;
        }
        form.elements[urlField].value = dataUrl;
        var kb = Math.round(dataUrl.length * 0.75 / 1024);
        if (previewHost) {
          previewHost.innerHTML = '<img src="' + dataUrl + '" alt="" style="max-width:180px;max-height:120px;border-radius:10px;border:1px solid var(--line)">';
        }
        if (note) {
          note.textContent = (err === 'big')
            ? (ar ? 'الصورة كبيرة شوية (' + kb + ' ك.ب) — ممكن ترفض. جرّب صورة أصغر.' : 'That image is still large (' + kb + ' KB) and may be rejected. Try a smaller one.')
            : (ar ? 'تم تجهيز الصورة (' + kb + ' ك.ب) — اضغط إضافة.' : 'Photo ready (' + kb + ' KB) — press Add.');
        }
      });
    });
  }

  /* the page has an "add" button; in live mode the form is injected, so the
     button has to open it - otherwise it looks dead */
  function wireAddToggle(form, onDone) {
    var btn = $('[data-add]');
    if (!btn) { form.hidden = false; return function () {}; }
    form.hidden = true;
    if (btn) {
      btn.addEventListener('click', function () {
        form.hidden = !form.hidden;
        if (!form.hidden) {
          try { form.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { form.scrollIntoView(); }
          var first = form.querySelector('input');
          if (first) { first.focus(); }
        }
      });
    }
    return function () { form.hidden = true; };
  }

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
      '<div class="field" style="grid-column:1/-1"><label>' + (ar ? 'صورة الطبيب من الموبايل' : 'Doctor photo from the phone') + '</label><input type="file" name="file" accept="image/*" capture="environment"><div data-note style="font-size:12.5px;color:var(--muted);margin-top:6px"></div><div data-preview style="margin-top:8px"></div></div>' +
      '<div class="field" style="grid-column:1/-1"><label>' + (ar ? 'أو رابط الصورة' : 'Or a photo URL') + '</label><input name="photo" placeholder="https://..."></div>' +
      '</div><button class="btn btn--gold" type="submit">' + (ar ? 'إضافة' : 'Add') + '</button>';
    var host = $('[data-list]');
    var docBox = host ? (host.closest('.panel') || host.parentNode) : null;
    if (docBox && docBox.parentNode) { docBox.parentNode.insertBefore(form, docBox); }
    var hideDocForm = wireAddToggle(form);
    wirePhotoInput(form, 'photo', form.querySelector('[data-preview]'), form.querySelector('[data-note]'));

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
        form.reset(); btn.disabled = false; hideDocForm(); D.toast(ar ? 'تمت الإضافة' : 'Added');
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
      '<div class="field" style="grid-column:1/-1"><label>' + (ar ? 'صورة من الموبايل' : 'Photo from the phone') + '</label><input type="file" name="file" accept="image/*" capture="environment"><div data-note style="font-size:12.5px;color:var(--muted);margin-top:6px"></div><div data-preview style="margin-top:8px"></div></div>' +
      '<div class="field" style="grid-column:1/-1"><label>' + (ar ? 'أو رابط الصورة' : 'Or an image URL') + '</label><input name="url" placeholder="https://..."></div>' +
      '<div class="field"><label>' + (ar ? 'الوصف (عربي)' : 'Caption (Arabic)') + '</label><input name="captionAr"></div>' +
      '<div class="field"><label>' + (ar ? 'الوصف (إنجليزي)' : 'Caption (English)') + '</label><input name="captionEn"></div>' +
      '</div><button class="btn btn--gold" type="submit">' + (ar ? 'إضافة' : 'Add') + '</button>';
    var host = $('[data-list]');
    var galBox = host ? (host.closest('.panel') || host.parentNode) : null;
    if (galBox && galBox.parentNode) { galBox.parentNode.insertBefore(form, galBox); }
    var hidePhotoForm = wireAddToggle(form);
    wirePhotoInput(form, 'url', form.querySelector('[data-preview]'), form.querySelector('[data-note]'));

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
      }).then(function () { form.reset(); btn.disabled = false; hidePhotoForm(); D.toast(ar ? 'تمت الإضافة' : 'Added'); })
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
  }

  function pages(page) {

    if (page === 'overview') { pageOverview(); }
    else if (page === 'bookings') { pageBookings(); }
    else if (page === 'booking-detail') { pageBookingDetail(); }
    else if (page === 'calendar') { pageCalendar(); }
    else if (page === 'services') { pageServices(); }
    else if (page === 'doctors') { pageDoctors(); }
    else if (page === 'gallery') { pageGallery(); }
    else if (page === 'reviews') { pageReviews(); }
    else if (page === 'messages') { pageMessages(); }
    else if (page === 'settings') { pageSettings(); }

    var out = $('[data-logout]');
    if (out) {
      out.addEventListener('click', function (e) {
        e.preventDefault();
        sessionStorage.removeItem(AKEY);
        if (API) { API.signOut().then(function () { location.href = 'login.html'; }, function () { location.href = 'login.html'; }); }
        else { location.href = 'login.html'; }
      });
    }
  }

  function boot() {
    var page = document.body.getAttribute('data-page');
    if (page === 'login') { pageLogin(); return; }
    if (page === 'recovery') { pageRecovery(); return; }

    if (API) {
      API.watchAuth(function (user) {
        USER = user;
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
