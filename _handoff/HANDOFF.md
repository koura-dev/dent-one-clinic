# Smile UP — setup and handover / الإعداد والتسليم

Live site / الموقع:
- Arabic (default): https://qoura12.github.io/dent-one-clinic/
- English: https://qoura12.github.io/dent-one-clinic/en/
- Admin dashboard: https://qoura12.github.io/dent-one-clinic/admin/

Repo: https://github.com/qoura12/dent-one-clinic — GitHub Pages serves `main` directly. There is no build step: the HTML in the repo is the site.

---

## 1. What the site does

- Public pages: home, services, doctors, gallery, about, contact, plus a five-step booking request.
- Every booking is written to Firestore and only the clinic sees it. A request is **not** a confirmed appointment until the clinic confirms it in the dashboard.
- Each request gets a reference like `SMILE-4821`. The patient can follow it on "متابعة الحجز" with **the reference and the phone number together**.
- The slot a patient books is locked in `slot_locks` inside the same transaction, so the same time cannot be booked twice.
- The contact form writes to the `messages` collection and appears in the dashboard.
- Nothing on the site is sample content. Services, doctors, photos and messages all start empty and are added from the dashboard.

## 2. Firebase

| Item | Value |
| --- | --- |
| Project | `dent-one-clinic` |
| Plan | Spark (free) — no billing, no card |
| Firestore | database `(default)`, region `europe-west1` |
| Auth | Email/Password, one user: `koura.software@gmail.com` |
| Config | `assets/js/firebase-config.js` (public web config, safe to be in the repo) |

Collections:

| Collection | Who writes | Notes |
| --- | --- | --- |
| `appointments` | public create, admin read/update/delete | document id is the reference (`SMILE-4821`) |
| `slot_locks` | public create, admin delete | one document per booked date + slot |
| `doctors` | admin write, public read | holds **both** doctors and services, told apart by the `kind` field: `doctor` or `service` |
| `photos` | admin write, public read | gallery photos, either an uploaded image (stored inline, resized in the browser) or a URL |
| `messages` | public create, admin read/update/delete | contact form |

The collection name and the `kind` values live in one place: `CATALOG` in `assets/js/fb.js`. To move services into their own collection later, change that line and add a matching rules block.

Rules live in `firestore.rules` in the repo. They are published by hand in the Firebase console (Firestore → Rules). Current shape: public read of doctors and photos, public create of appointments, slot locks and messages, and everything else admin-only.

## 3. The dashboard

Sign in at `/admin/` with `koura.software@gmail.com`. The password is kept in the vault entry **"Smile UP admin (koura.software@gmail.com)"** and is never written into the site or into this file.

- **Overview** — totals and the latest requests.
- **Bookings** — filter by status, open a request, confirm it, cancel it, delete it, or send the patient a WhatsApp confirmation (opens `wa.me` with the patient's number and a ready Arabic message).
- **Calendar** — bookings by day.
- **Services** — add, rename and delete services. The booking form reads this list; while it is empty the booking page says so and booking is closed.
- **Doctors** — add a doctor with name, role and a photo from the phone or by URL (same compression as the gallery).
- **Gallery** — add photos from the phone (camera or gallery) or by URL. A picked photo is resized in the browser to 1200px wide at JPEG 0.8 and stored inside the Firestore document, so no image hosting is needed and the free plan stays free. Keep each photo under about 600 KB; the admin re-compresses automatically. Firebase Storage is not used because it requires the paid Blaze plan.
- **Messages** — the contact form inbox.
- **Settings** — clinic name, phone, WhatsApp, address and slot length.

## 4. Changing the site

Edit the HTML/CSS/JS in the repo directly. After changing `assets/css/style.css` or any file in `assets/js/`, bump the `?v=` string on the pages (`?v=20261222e` today) so visitors' browsers do not keep the old copy. GitHub Pages caches assets for about ten minutes even after a commit.

## 5. Notes

- There is no demo mode, no sample data and no demo login. If Firebase cannot be reached, lists show their empty state rather than placeholder content.
- Arabic is the default language; the English pages live under `en/` and are `dir="ltr"`.

---

## بالعربي — ملخص سريع

- الموقع على GitHub Pages بدون build، وأي تعديل في الملفات يظهر بعد دقيقة تقريبًا.
- كل حجز بيتسجل في Firestore ومحدش بيشوفه غير العيادة من لوحة الإدارة. الحجز طلب، مش موعد مؤكد، لحد ما العيادة تأكده.
- رقم الحجز بالشكل `SMILE-4821`، والمريض يتابع بـ **الرقم ورقم الموبايل مع بعض**.
- الوقت المحجوز بيتقفل في `slot_locks` في نفس العملية، فمستحيل نفس الوقت يتحجز مرتين.
- الخدمات والأطباء والصور كلها بتتضاف من لوحة الإدارة، ومفيش أي بيانات تجريبية على الموقع.
- الخدمات والأطباء في نفس الـ collection (`doctors`) وبيفرق بينهم حقل `kind`، والمكان الوحيد اللي فيه الاسم هو `CATALOG` في `assets/js/fb.js`.
- كلمة سر الإدارة في الـ vault فقط، مش مكتوبة في الموقع ولا في الملف ده.
- أي تعديل في `assets/css/style.css` أو ملفات `assets/js/` لازم معاه تغيير رقم `?v=` في الصفحات عشان المتصفح ما يفضلش شايل النسخة القديمة.
