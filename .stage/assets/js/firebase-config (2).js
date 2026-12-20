/* ============================================================================
   SMILE UP — Firebase configuration
   ----------------------------------------------------------------------------
   Fill these values from the Firebase console:
   Project settings (⚙️) → Your apps → Web app → SDK setup and configuration →
   "Config". Paste each value between the quotes. Nothing else needs editing:
   the moment apiKey + projectId + appId are real, every page switches from the
   localStorage demo store to Firestore + Auth on its own.
   Leave them empty (or as the PASTE_… placeholders) and the site behaves exactly
   as before — the demo never breaks.

   AR: الصق قيم مشروعك هنا. لو سبتها فاضية الموقع يشتغل بالوضع المحلي زي الأول.
   ========================================================================== */
window.DENT_FIREBASE = {
  apiKey: "AIzaSyDYj-8jBtRfBF0n_DPzdJqXo8LftH6ppZ0",
  authDomain: "dent-one-clinic.firebaseapp.com",
  projectId: "dent-one-clinic",
  storageBucket: "dent-one-clinic.firebasestorage.app",
  messagingSenderId: "336986647818",
  appId: "1:336986647818:web:1fc92544eaf9f7a4499ef3",

  /* Optional: the one-click demo admin button on admin/login.html.
     Put the Email/Password user you created in Authentication → Users here.
     While these are empty the button stays disabled and says so.
     NOTE: this file is public on GitHub Pages, so treat this account as a
     read-only portfolio demo account (see SETUP.md). */
  demoAdmin: {
    email: "",
    password: ""
  }
};
