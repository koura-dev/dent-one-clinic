/* DENT ONE — admin dashboard (demo only, state in localStorage). */
(function () {
  'use strict';
  var D = window.D, ar = D.lang === 'ar';
  var AKEY = 'dentone:admin';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = D.esc;

  function authed() { return sessionStorage.getItem(AKEY) === '1'; }
  function guard() {
    var page = document.body.getAttribute('data-page');
    if (page !== 'login' && page !== 'recovery' && !authed()) {
      location.replace('login.html'); return false;
    }
    return true;
  }
  function counts() {
    var b = D.state.bookings;
    return {
      all: b.length,
      pending: b.filter(function (x) { return x.status === 'pending'; }).length,
      approved: b.filter(function (x) { return x.status === 'approved'; }).length,
      messages: D.state.messages.filter(function (m) { return !m.read; }).length
    };
  }
  function bookingRow(b) {
    var st = D.status(b.status), svc = D.service(b.serviceId);
    return '<tr><td><a href="booking.html?id=' + esc(b.id) + '" style="font-weight:600">' + esc(b.ref) + '</a></td>' +
      '<td>' + esc(b.name) + '</td><td class="hide-sm">' + esc(svc ? D.t(svc).title : '—') + '</td>' +
      '<td class="hide-sm">' + esc(D.date(b.date)) + '</td><td>' + esc(D.time(b.time)) + '</td>' +
      '<td><span class="' + st.cls + '">' + esc(st.label) + '</span></td></tr>';
  }

  document.addEventListener('DOMContentLoaded', function () {
    var page = document.body.getAttribute('data-page');
    if (!guard()) { return; }

    /* nav badge for pending count */
    var badge = $('[data-pending-count]');
    if (badge) { var c = counts(); badge.textContent = c.pending ? '(' + c.pending + ')' : ''; }

    if (page === 'login') {
      var f = $('form');
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        if (f.elements.password.value !== 'demo1234') { $('#err').textContent = ar ? 'كلمة المرور التجريبية: demo1234' : 'Demo password: demo1234'; return; }
        sessionStorage.setItem(AKEY, '1');
        location.href = 'index.html';
      });
    }

    if (page === 'recovery') {
      var rf = $('form');
      rf.addEventListener('submit', function (e) {
        e.preventDefault();
        $('#done').hidden = false;
      });
    }

    if (page === 'overview') {
      var c2 = counts();
      $('[data-kpi="all"]').textContent = c2.all;
      $('[data-kpi="pending"]').textContent = c2.pending;
      $('[data-kpi="approved"]').textContent = c2.approved;
      $('[data-kpi="messages"]').textContent = c2.messages;
      var recent = D.state.bookings.slice(0, 5);
      $('[data-recent]').innerHTML = recent.length ? recent.map(bookingRow).join('') :
        '<tr><td colspan="6"><div class="empty">' + (ar ? 'لا توجد طلبات بعد.' : 'No requests yet.') + '</div></td></tr>';
    }

    if (page === 'bookings') {
      function paint(filter) {
        var list = D.state.bookings.filter(function (b) { return filter === 'all' || b.status === filter; });
        $('[data-rows]').innerHTML = list.length ? list.map(bookingRow).join('') :
          '<tr><td colspan="6"><div class="empty">' + (ar ? 'لا توجد طلبات في هذا التصنيف.' : 'No requests in this filter.') + '</div></td></tr>';
      }
      paint('all');
      $$('[data-filter]').forEach(function (b) {
        b.addEventListener('click', function () {
          $$('[data-filter]').forEach(function (x) { x.classList.remove('btn--navy'); x.classList.add('btn--line'); });
          b.classList.add('btn--navy'); b.classList.remove('btn--line');
          paint(b.getAttribute('data-filter'));
        });
      });
    }

    if (page === 'booking-detail') {
      var b = D.state.bookings.filter(function (x) { return x.id === D.q('id'); })[0] || D.state.bookings[0];
      if (!b) { $('[data-body]').innerHTML = '<div class="empty">' + (ar ? 'الطلب غير موجود.' : 'Request not found.') + '</div>'; return; }
      var svc = D.service(b.serviceId), doc = D.doctor(b.doctorId);
      var st = D.status(b.status);
      $('[data-ref]').textContent = b.ref;
      $('[data-status]').innerHTML = '<span class="' + st.cls + '">' + esc(st.label) + '</span>';
      $('[data-body]').innerHTML = [
        [ar ? 'الاسم' : 'Name', b.name], [ar ? 'الموبايل' : 'Phone', b.phone], [ar ? 'الإيميل' : 'Email', b.email || '—'],
        [ar ? 'الخدمة' : 'Service', svc ? D.t(svc).title : '—'],
        [ar ? 'الطبيب' : 'Doctor', doc ? D.t(doc).name : (ar ? 'أي طبيب متاح' : 'Any available')],
        [ar ? 'التاريخ' : 'Date', D.date(b.date)], [ar ? 'الوقت' : 'Time', D.time(b.time)],
        [ar ? 'ملاحظات' : 'Notes', b.notes || '—'],
        [ar ? 'تاريخ الطلب' : 'Requested', new Date(b.createdAt || Date.now()).toLocaleString(ar ? 'ar-EG' : 'en-GB')]
      ].map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('');

      function setStatus(s) {
        D.confirm({
          title: ar ? 'تأكيد الإجراء' : 'Confirm action',
          body: ar ? 'هل تريد تغيير حالة الطلب ' + b.ref + '؟' : 'Change the status of ' + b.ref + '?',
          ok: ar ? 'تأكيد' : 'Confirm', cancel: ar ? 'إلغاء' : 'Cancel'
        }).then(function (yes) {
          if (!yes) { return; }
          b.status = s; D.save();
          var st2 = D.status(s);
          $('[data-status]').innerHTML = '<span class="' + st2.cls + '">' + esc(st2.label) + '</span>';
          D.toast(ar ? 'تم التحديث' : 'Updated');
        });
      }
      $('#approve').addEventListener('click', function () { setStatus('approved'); });
      $('#reject').addEventListener('click', function () { setStatus('rejected'); });
      $('#done').addEventListener('click', function () { setStatus('done'); });
    }

    if (page === 'calendar') {
      var cur = new Date();
      function paintCal() {
        var y = cur.getFullYear(), m = cur.getMonth();
        var first = new Date(y, m, 1), start = first.getDay(), daysIn = new Date(y, m + 1, 0).getDate();
        var label = cur.toLocaleDateString(ar ? 'ar-EG' : 'en-GB', { month: 'long', year: 'numeric' });
        $('[data-month]').textContent = label;
        var cells = [];
        for (var i = 0; i < start; i++) { cells.push('<td class="off"></td>'); }
        for (var d = 1; d <= daysIn; d++) {
          var iso = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
          var evs = D.state.bookings.filter(function (b) { return b.date === iso; });
          var today = new Date().toISOString().slice(0, 10) === iso ? ' today' : '';
          cells.push('<td class="' + today + '"><span class="d">' + d + '</span>' +
            evs.slice(0, 3).map(function (b) { return '<a class="ev" href="booking.html?id=' + esc(b.id) + '" title="' + esc(b.name) + '">' + esc(D.time(b.time)) + ' · ' + esc(b.name) + '</a>'; }).join('') +
            (evs.length > 3 ? '<span class="ev">+' + (evs.length - 3) + '</span>' : '') + '</td>');
        }
        while (cells.length % 7) { cells.push('<td class="off"></td>'); }
        var rows = [];
        for (var i2 = 0; i2 < cells.length; i2 += 7) { rows.push('<tr>' + cells.slice(i2, i2 + 7).join('') + '</tr>'); }
        $('[data-grid]').innerHTML = rows.join('');
      }
      $('#prev').addEventListener('click', function () { cur.setMonth(cur.getMonth() - 1); paintCal(); });
      $('#next').addEventListener('click', function () { cur.setMonth(cur.getMonth() + 1); paintCal(); });
      paintCal();
    }

    if (page === 'services' || page === 'doctors') {
      var isSvc = page === 'services';
      var list = function () { return isSvc ? D.state.services : D.state.doctors; };
      function paint() {
        $('[data-list]').innerHTML = list().map(function (x) {
          var t = D.t(x);
          return '<tr><td style="font-weight:600">' + esc(t.title || t.name) + '</td>' +
            '<td class="hide-sm">' + esc(t.desc || t.role) + '</td>' +
            '<td style="white-space:nowrap"><button class="btn btn--line btn--sm" data-edit="' + x.id + '">' + (ar ? 'تعديل' : 'Edit') + '</button> ' +
            '<button class="btn btn--line btn--sm" data-del="' + x.id + '">' + (ar ? 'حذف' : 'Delete') + '</button></td></tr>';
        }).join('') || '<tr><td colspan="3"><div class="empty">' + (ar ? 'لا يوجد عناصر.' : 'No items.') + '</div></td></tr>';
      }
      paint();
      $('[data-add]').addEventListener('click', function () {
        var t = D.t(list()[0] || { ar: { title: '' } });
        var title = prompt(ar ? 'الاسم' : 'Name', '');
        if (!title) { return; }
        var sub = prompt(ar ? 'وصف قصير' : 'Short description', '') || '';
        var id = (isSvc ? 's' : 'd') + Date.now();
        var item = isSvc
          ? { id: id, icon: 'tooth', ar: { title: title, desc: sub, detail: sub }, en: { title: title, desc: sub, detail: sub } }
          : { id: id, ar: { name: title, role: sub, bio: sub }, en: { name: title, role: sub, bio: sub }, tags: { ar: [], en: [] } };
        list().push(item); D.save(); paint();
      });
      $('[data-list]').addEventListener('click', function (e) {
        var ed = e.target.closest('[data-edit]'), del = e.target.closest('[data-del]');
        if (ed) {
          var x = list().filter(function (i) { return i.id === ed.getAttribute('data-edit'); })[0];
          var cur = D.t(x);
          var nt = prompt(ar ? 'الاسم' : 'Name', cur.title || cur.name);
          if (nt == null) { return; }
          if (isSvc) { x.ar.title = x.en.title = nt; } else { x.ar.name = x.en.name = nt; }
          D.save(); paint(); D.toast(ar ? 'تم الحفظ' : 'Saved');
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

    if (page === 'gallery') {
      function paintG() {
        $('[data-list]').innerHTML = D.state.gallery.map(function (g) {
          var cap = D.t({ ar: g.ar, en: g.en });
          return '<div class="card" style="padding:0;overflow:hidden"><div style="aspect-ratio:4/3;background:var(--navy-2);display:grid;place-items:center">' +
            (g.img ? '<img src="' + esc(g.img) + '" alt="" style="width:100%;height:100%;object-fit:cover">' : '<span style="color:#A9B6CC;font-size:12px">' + (ar ? 'لا صورة' : 'No image') + '</span>') +
            '</div><div style="padding:12px"><b style="font-size:13.5px">' + esc(cap) + '</b>' +
            '<div style="display:flex;gap:6px;margin-top:10px"><label class="btn btn--line btn--sm" style="cursor:pointer">' + (ar ? 'رفع صورة' : 'Upload') +
            '<input type="file" accept="image/*" hidden data-up="' + g.id + '"></label>' +
            '<button class="btn btn--line btn--sm" data-del="' + g.id + '">' + (ar ? 'حذف' : 'Delete') + '</button></div></div></div>';
        }).join('');
      }
      paintG();
      $('[data-list]').addEventListener('change', function (e) {
        var up = e.target.closest('[data-up]');
        if (!up || !e.target.files[0]) { return; }
        var fr = new FileReader();
        var id = up.getAttribute('data-up');
        fr.onload = function () {
          D.state.gallery.forEach(function (g) { if (g.id === id) { g.img = fr.result; } });
          D.save(); paintG(); D.toast(ar ? 'تم رفع الصورة' : 'Image uploaded');
        };
        fr.readAsDataURL(e.target.files[0]);
      });
      $('[data-list]').addEventListener('click', function (e) {
        var del = e.target.closest('[data-del]');
        if (!del) { return; }
        D.confirm({ title: ar ? 'حذف صورة' : 'Delete image', body: ar ? 'متأكد؟' : 'Are you sure?', ok: ar ? 'حذف' : 'Delete', cancel: ar ? 'إلغاء' : 'Cancel' })
          .then(function (yes) {
            if (!yes) { return; }
            var id = del.getAttribute('data-del');
            D.state.gallery = D.state.gallery.filter(function (g) { return g.id !== id; });
            D.save(); paintG();
          });
      });
    }

    if (page === 'reviews') {
      function paintR() {
        $('[data-list]').innerHTML = D.state.reviews.map(function (r) {
          var txt = D.t({ ar: r.ar, en: r.en }), st = r.status === 'approved'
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

    if (page === 'messages') {
      function paintM() {
        $('[data-list]').innerHTML = D.state.messages.map(function (m) {
          return '<tr><td style="font-weight:600">' + esc(m.name) + '<br><span style="font-weight:400;color:var(--muted);font-size:12px">' + esc(m.phone) + '</span></td>' +
            '<td>' + esc(m.body) + '</td><td class="hide-sm">' + esc(new Date(m.createdAt || Date.now()).toLocaleDateString(ar ? 'ar-EG' : 'en-GB')) + '</td>' +
            '<td>' + (m.read ? '<span class="pill pill--done">' + (ar ? 'مقروءة' : 'Read') + '</span>' : '<button class="btn btn--line btn--sm" data-read="' + m.id + '">' + (ar ? 'تعليم كمقروءة' : 'Mark read') + '</button>') + '</td></tr>';
        }).join('') || '<tr><td colspan="4"><div class="empty">' + (ar ? 'لا توجد رسائل.' : 'No messages.') + '</div></td></tr>';
      }
      paintM();
      $('[data-list]').addEventListener('click', function (e) {
        var rd = e.target.closest('[data-read]');
        if (!rd) { return; }
        var id = rd.getAttribute('data-read');
        D.state.messages.forEach(function (m) { if (m.id === id) { m.read = true; } });
        D.save(); paintM();
      });
    }

    if (page === 'settings') {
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
      $('#reset').addEventListener('click', function () {
        D.confirm({
          title: ar ? 'إعادة ضبط البيانات التجريبية' : 'Reset demo data',
          body: ar ? 'هيتم حذف كل الحجوزات والرسائل والتعديلات والرجوع للبيانات الأصلية.' : 'All bookings, messages and edits will be removed and the seed data restored.',
          ok: ar ? 'إعادة الضبط' : 'Reset', cancel: ar ? 'إلغاء' : 'Cancel'
        }).then(function (yes) {
          if (!yes) { return; }
          D.reset(); D.toast(ar ? 'تمت إعادة الضبط' : 'Demo reset'); setTimeout(function () { location.reload(); }, 700);
        });
      });
    }

    var out = $('[data-logout]');
    if (out) {
      out.addEventListener('click', function (e) {
        e.preventDefault(); sessionStorage.removeItem(AKEY); location.href = 'login.html';
      });
    }
  });
})();
