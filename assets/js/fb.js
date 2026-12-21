/* ============================================================================
   SMILE UP — Firebase bridge (Firestore + Auth, modular SDK v10 via CDN).
   A plain <script>, so every page stays static. It loads the SDK with a dynamic
   import and hands pages one API object. If firebase-config.js has no real
   values, or the project cannot be reached, DENT_FB.ready resolves to null and
   every page keeps running on the localStorage demo store.
   ========================================================================== */
(function () {
  'use strict';
  var V = '10.12.2';
  var BASE = 'https://www.gstatic.com/firebasejs/' + V + '/';
  var cfg = window.DENT_FIREBASE || {};
  var LANG = (document.documentElement.lang || 'ar').slice(0, 2);

  function hasConfig() {
    var need = ['apiKey', 'authDomain', 'projectId', 'appId'];
    for (var i = 0; i < need.length; i++) {
      var v = cfg[need[i]];
      if (!v || /PASTE_|YOUR_/.test(String(v))) { return false; }
    }
    return true;
  }

  var resolveReady;
  var FB = {
    configured: hasConfig(),
    mode: 'local',
    lang: LANG,
    error: '',
    ready: new Promise(function (res) { resolveReady = res; })
  };
  window.DENT_FB = FB;

  /* the "live database" strip only ever appears once Firestore really answers */
  function liveBar(on) {
    var bars = document.querySelectorAll('[data-livebar]');
    for (var i = 0; i < bars.length; i++) {
      var el = bars[i];
      var txt = el.querySelector('[data-livebar-text]');
      if (txt) {
        txt.textContent = '';
      }
      el.setAttribute('hidden', '');
    }
  }
  FB.liveBar = liveBar;
  liveBar(false);

  function fail(err) {
    FB.mode = 'local';
    FB.error = (err && (err.code || err.message)) || 'error';
    liveBar(false);
    resolveReady(null);
  }

  if (!hasConfig()) { resolveReady(null); return; }

  function phoneKey(phone) {
    var d = String(phone || '').replace(/[^0-9]/g, '');
    var h = 5381;
    for (var i = 0; i < d.length; i++) { h = ((h << 5) + h + d.charCodeAt(i)) >>> 0; }
    return 'p' + h.toString(36) + '-' + d.length;
  }

  function normBooking(id, d) {
    return {
      id: id, ref: d.bookingId || id, name: d.patientName || '', phone: d.phone || '',
      service: d.service || '', doctor: d.doctor || '', serviceId: d.serviceId || '',
      doctorId: d.doctorId || '', date: d.date || '', time: d.timeSlot || '',
      status: d.status || 'pending', notes: d.notes || '', email: d.email || '',
      createdAt: d.createdAt && d.createdAt.toDate ? d.createdAt.toDate().toISOString() : (d.createdAt || '')
    };
  }

  (async function boot() {
    var appMod, fs, au;
    try {
      var mods = await Promise.all([
        import(BASE + 'firebase-app.js'),
        import(BASE + 'firebase-firestore.js'),
        import(BASE + 'firebase-auth.js')
      ]);
      appMod = mods[0]; fs = mods[1]; au = mods[2];
    } catch (e) { return fail(e); }

    var app, db, auth;
    try {
      app = appMod.initializeApp(cfg);
      db = fs.getFirestore(app);
      auth = au.getAuth(app);
    } catch (e) { return fail(e); }

    /* one real read decides whether this build is live */
    try {
      await fs.getDocs(fs.query(fs.collection(db, 'doctors'), fs.limit(1)));
    } catch (e) { return fail(e); }

    var api = { projectId: cfg.projectId };

    /* ---- bookings ------------------------------------------------------- */
    api.takenSlots = async function (date) {
      var snap = await fs.getDocs(fs.query(fs.collection(db, 'slot_locks'), fs.where('date', '==', date)));
      var out = [];
      snap.forEach(function (d) { out.push(d.data().timeSlot); });
      return out;
    };

    api.createBooking = async function (rec) {
      for (var attempt = 0; attempt < 4; attempt++) {
        var bookingId = 'SMILE-' + String(Math.floor(1000 + Math.random() * 9000));
        try {
          await fs.runTransaction(db, async function (tx) {
            var lockRef = fs.doc(db, 'slot_locks', rec.date + '_' + rec.timeSlot);
            var apptRef = fs.doc(db, 'appointments', bookingId);
            var lockSnap = await tx.get(lockRef);
            if (lockSnap.exists()) { throw new Error('SLOT_TAKEN'); }
            var dupSnap = await tx.get(apptRef);
            if (dupSnap.exists()) { throw new Error('REF_TAKEN'); }
            tx.set(lockRef, { date: rec.date, timeSlot: rec.timeSlot, createdAt: fs.serverTimestamp() });
            tx.set(apptRef, {
              bookingId: bookingId, patientName: rec.patientName, phone: rec.phone,
              service: rec.service, doctor: rec.doctor, serviceId: rec.serviceId || '',
              doctorId: rec.doctorId || '', date: rec.date, timeSlot: rec.timeSlot,
              email: rec.email || '', notes: rec.notes || '', lang: rec.lang || LANG,
              status: 'pending', createdAt: fs.serverTimestamp()
            });
          });
          return { bookingId: bookingId };
        } catch (e) {
          if (e && e.message === 'REF_TAKEN') { continue; }
          throw e;
        }
      }
      throw new Error('REF_TAKEN');
    };

    api.findBooking = async function (ref) {
      var id = String(ref || '').trim().toUpperCase();
      if (!id) { return null; }
      var snap = await fs.getDoc(fs.doc(db, 'appointments', id));
      return snap.exists() ? normBooking(snap.id, snap.data()) : null;
    };

    /* a reference alone must not open someone else's appointment: the phone on
       the booking has to match too. */
    api.findBookingForPatient = async function (ref, phone) {
      var b = await api.findBooking(ref);
      if (!b) { return null; }
      var a = String(b.phone || '').replace(/[^0-9]/g, '');
      var c = String(phone || '').replace(/[^0-9]/g, '');
      if (!a || a !== c) { return null; }
      return b;
    };

    /* ---- admin: appointments ------------------------------------------- */
    api.watchAppointments = function (cb, onErr) {
      var q = fs.query(fs.collection(db, 'appointments'), fs.orderBy('createdAt', 'desc'), fs.limit(200));
      return fs.onSnapshot(q, function (snap) {
        var rows = [];
        snap.forEach(function (d) { rows.push(normBooking(d.id, d.data())); });
        cb(rows);
      }, function (err) { if (onErr) { onErr(err); } });
    };

    api.deleteBooking = async function (ref) {
      var snap = await fs.getDoc(fs.doc(db, 'appointments', ref));
      var d = snap.data();
      await fs.deleteDoc(fs.doc(db, 'appointments', ref));
      if (d && d.date && d.timeSlot) {
        try { await fs.deleteDoc(fs.doc(db, 'slot_locks', d.date + '_' + d.timeSlot)); } catch (e) {}
      }
      return true;
    };

    api.setStatus = async function (ref, status) {
      var patch = { status: status, updatedAt: fs.serverTimestamp() };
      if (status === 'cancelled') { patch.cancelledAt = fs.serverTimestamp(); }
      await fs.updateDoc(fs.doc(db, 'appointments', ref), patch);
      if (status === 'cancelled') {
        var snap = await fs.getDoc(fs.doc(db, 'appointments', ref));
        var d = snap.data();
        if (d && d.date && d.timeSlot) {
          try { await fs.deleteDoc(fs.doc(db, 'slot_locks', d.date + '_' + d.timeSlot)); } catch (e) {}
        }
      }
      return true;
    };

    /* ---- catalogue: services + doctors --------------------------------- */
    /* One collection holds both, because the published rules already allow
       public read and admin write on `doctors`. Every doc carries a `kind`.
       To move services to their own collection later, change `collection`
       here (and the rules) - nothing else in the site refers to the name. */
    var CATALOG = { collection: 'doctors', serviceKind: 'service', doctorKind: 'doctor' };

    api.watchServices = function (cb, onErr) {
      return fs.onSnapshot(fs.query(fs.collection(db, CATALOG.collection)), function (snap) {
        var rows = [];
        snap.forEach(function (d) {
          var o = Object.assign({ id: d.id }, d.data());
          if (o.kind === CATALOG.serviceKind) { rows.push(o); }
        });
        cb(rows);
      }, function (err) { if (onErr) { onErr(err); } });
    };
    api.addService = function (doc) { return fs.addDoc(fs.collection(db, CATALOG.collection), Object.assign({ kind: CATALOG.serviceKind, createdAt: fs.serverTimestamp() }, doc)); };
    api.updateService = function (id, patch) { return fs.updateDoc(fs.doc(db, CATALOG.collection, id), patch); };
    api.deleteService = function (id) { return fs.deleteDoc(fs.doc(db, CATALOG.collection, id)); };

    api.watchDoctors = function (cb, onErr) {
      return fs.onSnapshot(fs.query(fs.collection(db, CATALOG.collection)), function (snap) {
        var rows = [];
        snap.forEach(function (d) {
          var o = Object.assign({ id: d.id }, d.data());
          if (o.kind !== CATALOG.serviceKind) { rows.push(o); }
        });
        cb(rows);
      }, function (err) { if (onErr) { onErr(err); } });
    };
    api.addDoctor = function (doc) { return fs.addDoc(fs.collection(db, CATALOG.collection), Object.assign({ kind: CATALOG.doctorKind, createdAt: fs.serverTimestamp() }, doc)); };
    api.deleteDoctor = function (id) { return fs.deleteDoc(fs.doc(db, CATALOG.collection, id)); };

    api.watchPhotos = function (cb, onErr) {
      return fs.onSnapshot(fs.query(fs.collection(db, 'photos')), function (snap) {
        var rows = [];
        snap.forEach(function (d) { rows.push(Object.assign({ id: d.id }, d.data())); });
        cb(rows);
      }, function (err) { if (onErr) { onErr(err); } });
    };
    api.addPhoto = function (doc) { return fs.addDoc(fs.collection(db, 'photos'), Object.assign({ createdAt: fs.serverTimestamp() }, doc)); };
    api.deletePhoto = function (id) { return fs.deleteDoc(fs.doc(db, 'photos', id)); };

    /* ---- messages ------------------------------------------------------- */
    api.sendMessage = function (m) { return fs.addDoc(fs.collection(db, 'messages'), Object.assign({ read: false, createdAt: fs.serverTimestamp() }, m)); };
    api.watchMessages = function (cb, onErr) {
      return fs.onSnapshot(fs.query(fs.collection(db, 'messages'), fs.orderBy('createdAt', 'desc'), fs.limit(100)), function (snap) {
        var rows = [];
        snap.forEach(function (d) { rows.push(Object.assign({ id: d.id }, d.data())); });
        cb(rows);
      }, function (err) { if (onErr) { onErr(err); } });
    };
    api.markMessageRead = function (id) { return fs.updateDoc(fs.doc(db, 'messages', id), { read: true }); };

    /* ---- auth ----------------------------------------------------------- */
    api.signIn = function (email, password) { return au.signInWithEmailAndPassword(auth, email, password); };
    api.signOut = function () { return au.signOut(auth); };
    api.currentUser = function () { return auth.currentUser; };
    api.watchAuth = function (cb) { return au.onAuthStateChanged(auth, cb); };
    api.resetPassword = function (email) { return au.sendPasswordResetEmail(auth, email); };

    FB.mode = 'live';
    FB.api = api;
    liveBar(true);
    resolveReady(api);
  })();
})();
