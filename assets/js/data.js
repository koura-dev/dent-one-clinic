/* SMILE UP CLINIC — empty content model.
   Nothing here is clinic data. Services, doctors, gallery photos, reviews,
   bookings and messages are all created by the clinic from the admin panel
   and stored in Firestore. Until the clinic adds them, every list renders
   an empty state. */
window.DENT_SEED = {
  version: 2,
  settings: {
    nameAr: "سمايل أب", nameEn: "Smile UP",
    phone: "", whatsapp: "", address: "", mapUrl: "",
    hours: [],
    slotMinutes: 30,
    bookingNoteAr: "الحجز طلب يُراجع من العيادة. مش بنأكد الموعد غير بعد موافقة الإدارة.",
    bookingNoteEn: "A booking is a request reviewed by the clinic. The slot is confirmed only after admin approval."
  },
  services: [],
  doctors: [],
  gallery: [],
  reviews: [],
  bookings: [],
  messages: []
};
