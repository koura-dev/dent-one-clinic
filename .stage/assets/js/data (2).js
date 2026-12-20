/* SMILE UP CLINIC — demo content model.
   Every clinic fact below is DEMO data. Nothing here was supplied by the clinic.
   Admin edits are stored in localStorage and override this seed. */
window.DENT_SEED = {
  version: 1,
  settings: {
    nameAr: "سمايل أب", nameEn: "Smile UP",
    taglineAr: "طب أسنان دقيق، بتجربة هادية.", taglineEn: "Precise dentistry, calmly delivered.",
    phone: "", whatsapp: "", address: "", mapUrl: "",
    hours: [
      { dAr: "السبت — الخميس", dEn: "Sat — Thu", hAr: "10:00 ص — 9:00 م", hEn: "10:00 — 21:00" },
      { dAr: "الجمعة", dEn: "Friday", hAr: "مغلق", hEn: "Closed" }
    ],
    slotMinutes: 30,
    bookingNoteAr: "الحجز طلب يُراجع من العيادة. مش بنأكد الموعد غير بعد موافقة الإدارة.",
    bookingNoteEn: "A booking is a request reviewed by the clinic. The slot is confirmed only after admin approval.",
    demoNoticeAr: "نسخة عرض للعميل — كل بيانات العيادة تجريبية.",
    demoNoticeEn: "Client demo — every clinic fact here is sample data."
  },
  services: [
    { id: "s1", icon: "tooth", ar: { title: "فحص وتشخيص", desc: "فحص كامل للفم والأسنان مع خطة علاج مكتوبة قبل أي خطوة.", detail: "بنبدأ بفحص شامل، وأشعة لو محتاجة، وبنشرح الحالة بالتفصيل وبنكتب خطة علاج بمراحلها وتكلفتها قبل ما نبدأ." }, en: { title: "Examination & diagnosis", desc: "A full oral examination with a written treatment plan before anything starts.", detail: "We start with a complete examination, imaging where it is needed, and a written plan with its stages explained before any treatment begins." } },
    { id: "s2", icon: "sparkle", ar: { title: "تنظيف وتلميع", desc: "إزالة الجير والتصبغات وتلميع للحفاظ على اللثة.", detail: "جلسة تنظيف بالموجات وإزالة جير وتلميع، مع تعليمات العناية اليومية المناسبة لحالة كل مريض." }, en: { title: "Cleaning & polishing", desc: "Scaling, stain removal and polishing to keep gums healthy.", detail: "An ultrasonic scaling session with stain removal and polishing, plus daily-care guidance suited to each patient." } },
    { id: "s3", icon: "shield", ar: { title: "حشو وعلاج جذور", desc: "حشو تجميلي وعلاج عصب بأحدث الأجهزة وبتخدير مريح.", detail: "حشو تجميلي بلون الأسنان، وعلاج جذور على مراحل، مع متابعة بعد الجلسة للتأكد إن النتيجة مستقرة." }, en: { title: "Fillings & root canal", desc: "Tooth-coloured fillings and root canal treatment, comfortably done.", detail: "Tooth-coloured restorations and staged root canal treatment, with a follow-up visit to confirm the result has settled." } },
    { id: "s4", icon: "align", ar: { title: "تقويم أسنان", desc: "تقويم ثابت وشفاف مع خطة واضحة ومدة متوقعة.", detail: "بنحدد نوع التقويم المناسب بعد الفحص، وبنشرح المدة المتوقعة وعدد الزيارات والنتيجة المتوقعة قبل البدء." }, en: { title: "Orthodontics", desc: "Fixed and clear aligners, with a clear plan and expected duration.", detail: "The right appliance is chosen after examination, and the expected duration, number of visits and outcome are explained before starting." } },
    { id: "s5", icon: "implant", ar: { title: "زراعة وتجميل", desc: "زراعة أسنان وابتسامة هوليوود بتصميم مسبق.", detail: "تخطيط للزراعة أو تصميم الابتسامة على صور ومقاسات، مع مراحل واضحة ومتابعة بعد التركيب." }, en: { title: "Implants & aesthetics", desc: "Dental implants and smile design, planned in advance.", detail: "Implant planning or smile design based on photographs and measurements, with clear stages and follow-up after fitting." } },
    { id: "s6", icon: "crown", ar: { title: "تركيبات وتيجان", desc: "تيجان زيركون وجسور بمعامل محلية معتمدة.", detail: "تركيبات زيركون وجسور بتجربة مقاس مؤقت، والتأكد من الإطباق والراحة قبل التسليم النهائي." }, en: { title: "Crowns & bridges", desc: "Zirconia crowns and bridges from accredited local labs.", detail: "Zirconia crowns and bridges with a temporary try-in, checking bite and comfort before the final fitting." } }
  ],
  doctors: [
    { id: "d1", ar: { name: "د. أحمد سامي", role: "أخصائي تقويم الأسنان", bio: "خبرة في التقويم الثابت والشفاف، ومتابعة الحالات من أول زيارة لحد آخر جلسة." }, en: { name: "Dr. Ahmed Samy", role: "Orthodontics specialist", bio: "Experience in fixed and clear aligner treatment, following each case from the first visit to the last." }, tags: { ar: ["تقويم", "أطفال"], en: ["Orthodontics", "Children"] }, photo: "https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=800&q=70" },
    { id: "d2", ar: { name: "د. مريم فؤاد", role: "أخصائية تجميل الأسنان", bio: "تجميل وابتسامة هوليوود وتلميع، بتركيز على النتيجة الطبيعية مش المصطنعة." }, en: { name: "Dr. Mariam Fouad", role: "Cosmetic dentistry", bio: "Cosmetic work and smile design, focused on a natural result rather than an artificial one." }, tags: { ar: ["تجميل", "ابتسامة"], en: ["Cosmetic", "Smile design"] }, photo: "https://images.unsplash.com/photo-1594824476967-48c8b964273f?auto=format&fit=crop&w=800&q=70" },
    { id: "d3", ar: { name: "د. كريم منصور", role: "أخصائي جراحة وزراعة", bio: "جراحة فم وزراعة أسنان وتخطيط للتركيبات قبل الجراحة." }, en: { name: "Dr. Karim Mansour", role: "Oral surgery & implants", bio: "Oral surgery, implants, and planning restorations before surgery." }, tags: { ar: ["زراعة", "جراحة"], en: ["Implants", "Surgery"] }, photo: "https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=800&q=70" }
  ],
  gallery: [
    { id: "g1", ar: "استقبال العيادة", en: "Reception", img: "https://images.unsplash.com/photo-1629909613654-28e377c37b09?auto=format&fit=crop&w=1000&q=70" },
    { id: "g2", ar: "غرفة الكشف", en: "Examination room", img: "https://images.unsplash.com/photo-1588776814546-1ffcf47267a5?auto=format&fit=crop&w=1000&q=70" },
    { id: "g3", ar: "جهاز الأشعة", en: "Imaging unit", img: "https://images.unsplash.com/photo-1606811841689-23dfddce3e95?auto=format&fit=crop&w=1000&q=70" },
    { id: "g4", ar: "غرفة التعقيم", en: "Sterilisation room", img: "https://images.unsplash.com/photo-1609840114035-3c981b782dfe?auto=format&fit=crop&w=1000&q=70" },
    { id: "g5", ar: "صالة الانتظار", en: "Waiting area", img: "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1000&q=70" },
    { id: "g6", ar: "غرفة العلاج", en: "Treatment room", img: "https://images.unsplash.com/photo-1571772996211-2f02c9727629?auto=format&fit=crop&w=1000&q=70" }
  ],
  reviews: [
    { id: "r1", name: "أ. منى", rating: 5, ar: "شرحوا كل خطوة قبل ما تبدأ، والمواعيد كانت مظبوطة.", en: "Everything was explained before it started, and appointments ran on time.", status: "approved" },
    { id: "r2", name: "م. طارق", rating: 5, ar: "التعامل هادي والنتيجة أحسن من اللي كنت متوقعها.", en: "Calm experience and a better result than I expected.", status: "approved" },
    { id: "r3", name: "س. هدى", rating: 4, ar: "العيادة نضيفة والاستقبال محترم.", en: "Clean clinic and a respectful reception.", status: "pending" }
  ],
  bookings: [
    { id: "b1", ref: "DO-4F2K", serviceId: "s2", doctorId: "d2", date: "", time: "11:00", name: "مريض تجريبي", phone: "01000000000", email: "", notes: "", status: "pending", createdAt: "" },
    { id: "b2", ref: "DO-7Q9M", serviceId: "s1", doctorId: "d1", date: "", time: "13:30", name: "مريض تجريبي 2", phone: "01100000000", email: "", notes: "", status: "approved", createdAt: "" },
    { id: "b3", ref: "DO-1Z3P", serviceId: "s4", doctorId: "d3", date: "", time: "16:00", name: "مريض تجريبي 3", phone: "01200000000", email: "", notes: "", status: "rejected", createdAt: "" }
  ],
  messages: [
    { id: "m1", name: "زائر تجريبي", phone: "01000000000", email: "", body: "عايز أعرف مواعيد العمل وأسعار الكشف.", createdAt: "", read: false }
  ]
};
