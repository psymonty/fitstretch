/* ===========================================================
   FitStretch booking prototype – shared demo data and logic
   -----------------------------------------------------------
   Everything here is EXAMPLE data for showing how a booking
   system could work. Class names, times and prices are
   placeholders to be replaced with Alex's real ones.
   State is kept in this browser only (localStorage), so the
   customer page (book.html) and coach page (coach.html) share it.
   =========================================================== */
const FS = (() => {
  const KEY = "fitstretch-booking-demo-v1";
  const DAY = 86400000;

  const LOCATION = "Flow State Fit Club, 9 Clapham Park Road, London SW4 7ST";

  const SERVICES = [
    { id: "foundations", name: "Kettlebell Sport Foundations", type: "class", level: "Beginner", category: "Group training",
      duration: 60, capacity: 10, price: 15, trialPrice: 5, plans: ["p5", "p10", "unl", "squad"],
      bell: "#3F8FE0",
      blurb: "The place to start. Learn the swing, clean, jerk and snatch with light bells, and how to breathe and rest in the rack so you can keep going." },
    { id: "technique", name: "Technique & Conditioning", type: "class", level: "Intermediate", category: "Group training",
      duration: 60, capacity: 12, price: 15, plans: ["p5", "p10", "unl", "squad"],
      bell: "#F6CF2E",
      blurb: "For lifters who know the basics. Timed sets, pacing work and technique drills to build the engine for longer sets." },
    { id: "squad", name: "Competition Squad", type: "class", level: "Advanced", category: "Competition preparation",
      duration: 90, capacity: 8, price: null, membersOnly: true, plans: ["squad"],
      bell: "#E2342B",
      blurb: "Structured training blocks for lifters with a target competition. Members of the Squad plan only." },
    { id: "juniors", name: "Juniors", type: "class", level: "All levels", category: "Juniors",
      duration: 45, capacity: 8, price: 10, juniors: true, plans: ["p5", "p10"],
      bell: "#F4A6C6",
      blurb: "Kettlebell sport for young lifters, with light bells and lots of technique. A parent or legal guardian must attend the session." },
    { id: "open", name: "Open Platform", type: "class", level: "All levels", category: "Group training",
      duration: 60, capacity: 12, price: 12, plans: ["p5", "p10", "unl", "squad"],
      bell: "#3DB35A",
      blurb: "Coached open session. Bring your programme, or work on your own sets with Alex on hand for feedback." },
    { id: "course", name: "Beginners' 4-week Course", type: "course", level: "Beginner", category: "Courses",
      duration: 75, capacity: 8, price: 60, plans: [],
      bell: "#8A55C9",
      blurb: "Four Saturday sessions that take you from your first swing to a full timed set. Book once for all four dates." }
  ];

  // Weekly timetable: day 0 = Monday
  const WEEKLY = [
    { serviceId: "foundations", day: 0, time: "19:00" },
    { serviceId: "technique", day: 1, time: "07:00" },
    { serviceId: "technique", day: 2, time: "19:00" },
    { serviceId: "squad", day: 3, time: "19:00" },
    { serviceId: "foundations", day: 5, time: "09:30" },
    { serviceId: "juniors", day: 5, time: "11:00" },
    { serviceId: "open", day: 6, time: "10:00" }
  ];

  const PLANS = [
    { id: "p5", name: "5-class pass", kind: "package", price: 65, sessions: 5, validDays: 60,
      blurb: "Five group sessions to use within two months." },
    { id: "p10", name: "10-class pass", kind: "package", price: 120, sessions: 10, validDays: 90,
      blurb: "Ten group sessions to use within three months." },
    { id: "unl", name: "Unlimited monthly", kind: "membership", price: 85, sessions: null, validDays: 30,
      blurb: "Come to as many Foundations, Technique and Open Platform sessions as you like. Renews monthly." },
    { id: "squad", name: "Competition Squad", kind: "membership", price: 95, sessions: null, validDays: 30,
      blurb: "Squad sessions plus all group classes. For lifters preparing for a competition. Renews monthly." }
  ];

  const COUPONS = [
    { code: "WELCOME10", percent: 10, note: "10% off single sessions", active: true, uses: 3 }
  ];

  const FIRST = ["Sam", "Priya", "Tom", "Ella", "Kwame", "Lucia", "Ben", "Aisha", "Josh", "Mei", "Callum", "Nadia", "Oli", "Rosa", "Dev", "Hannah", "Marek", "Zoe", "Luca", "Imogen"];
  const LAST = ["H.", "K.", "B.", "M.", "O.", "R.", "T.", "S.", "W.", "L.", "D.", "P."];

  /* ---------- helpers ---------- */
  const uid = (p = "") => p + Math.random().toString(36).slice(2, 8).toUpperCase();
  const pad = n => String(n).padStart(2, "0");
  const startOfDay = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const mondayOf = d => { const x = startOfDay(d); const wd = (x.getDay() + 6) % 7; x.setDate(x.getDate() - wd); return x; };
  const at = (date, hhmm) => { const [h, m] = hhmm.split(":").map(Number); const x = new Date(date); x.setHours(h, m, 0, 0); return x; };
  let seed = 7;
  const rand = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };

  const money = n => "£" + (Math.round(n * 100) / 100).toFixed(2).replace(/\.00$/, "");
  const fmtTime = d => { d = new Date(d); let h = d.getHours(), m = d.getMinutes(); const ap = h >= 12 ? "pm" : "am"; h = h % 12 || 12; return m ? `${h}:${pad(m)}${ap}` : `${h}${ap}`; };
  const fmtDay = d => new Date(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  const fmtLong = d => new Date(d).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  /* ---------- seed ---------- */
  function seedState() {
    seed = 7;
    const now = new Date();
    const firstMonday = new Date(mondayOf(now).getTime() - 7 * DAY);
    const sessions = [];
    for (let w = 0; w < 5; w++) {
      WEEKLY.forEach(slot => {
        const date = new Date(firstMonday.getTime() + (w * 7 + slot.day) * DAY);
        const svc = SERVICES.find(s => s.id === slot.serviceId);
        sessions.push({ id: uid("S"), serviceId: svc.id, start: at(date, slot.time).toISOString(), duration: svc.duration, capacity: svc.capacity, cancelled: false });
      });
    }
    // Course: 4 Saturdays starting the Saturday after next
    const courseStart = new Date(mondayOf(now).getTime() + (7 + 5) * DAY);
    for (let i = 0; i < 4; i++) {
      sessions.push({ id: uid("S"), serviceId: "course", start: at(new Date(courseStart.getTime() + i * 7 * DAY), "12:30").toISOString(), duration: 75, capacity: 8, cancelled: false });
    }
    sessions.sort((a, b) => new Date(a.start) - new Date(b.start));

    // Seed bookings so the demo has life in it
    const bookings = [];
    const person = () => `${FIRST[Math.floor(rand() * FIRST.length)]} ${LAST[Math.floor(rand() * LAST.length)]}`;
    const tickets = ["dropin", "dropin", "pass", "membership"];
    sessions.forEach(s => {
      if (s.serviceId === "course") return;
      const svc = SERVICES.find(x => x.id === s.serviceId);
      const future = new Date(s.start) > now;
      let n = Math.floor(rand() * (svc.capacity * (future ? 0.8 : 0.95)));
      if (svc.id === "squad") n = Math.min(n, 6);
      const used = new Set();
      for (let i = 0; i < n; i++) {
        let name = person(); while (used.has(name)) name = person(); used.add(name);
        const ticket = svc.membersOnly ? "membership" : tickets[Math.floor(rand() * tickets.length)];
        const created = new Date(new Date(s.start).getTime() - Math.floor(rand() * 10 + 1) * DAY);
        const junior = !!svc.juniors;
        bookings.push({
          id: uid("B"), ref: uid(""), sessionId: s.id, serviceId: s.serviceId,
          customer: { name: junior ? `${name.split(" ")[0]}'s parent` : name, email: "demo@example.com" },
          participants: [{ name, junior, age: junior ? 10 + Math.floor(rand() * 7) : null }],
          ticket, amount: ticket === "dropin" ? svc.price : 0,
          status: "confirmed", attended: future ? null : rand() > 0.12, health: true,
          createdAt: (created > now ? new Date(now.getTime() - DAY) : created).toISOString(), source: "seed"
        });
      }
    });
    // Make the next Thursday Squad session full to show the waitlist
    const nextSquad = sessions.find(s => s.serviceId === "squad" && new Date(s.start) > now);
    if (nextSquad) {
      const have = bookings.filter(b => b.sessionId === nextSquad.id).length;
      for (let i = have; i < nextSquad.capacity; i++) {
        const name = person();
        bookings.push({ id: uid("B"), ref: uid(""), sessionId: nextSquad.id, serviceId: "squad", customer: { name, email: "demo@example.com" }, participants: [{ name, junior: false }], ticket: "membership", amount: 0, status: "confirmed", attended: null, health: true, createdAt: new Date(now.getTime() - 2 * DAY).toISOString(), source: "seed" });
      }
    }
    // A couple of course sign-ups
    const firstCourse = sessions.find(s => s.serviceId === "course");
    for (let i = 0; i < 3; i++) {
      const name = person();
      bookings.push({ id: uid("B"), ref: uid(""), sessionId: firstCourse.id, serviceId: "course", customer: { name, email: "demo@example.com" }, participants: [{ name, junior: false }], ticket: "course", amount: 60, status: "confirmed", attended: null, health: true, createdAt: new Date(now.getTime() - (i + 1) * 3 * DAY).toISOString(), source: "seed" });
    }

    return {
      version: 1,
      services: JSON.parse(JSON.stringify(SERVICES)),
      plans: JSON.parse(JSON.stringify(PLANS)),
      coupons: JSON.parse(JSON.stringify(COUPONS)),
      sessions, bookings,
      waitlist: [],
      planSales: [
        { id: uid("P"), planId: "p5", customer: "Ella M.", amount: 65, createdAt: new Date(now.getTime() - 4 * DAY).toISOString() },
        { id: uid("P"), planId: "unl", customer: "Kwame O.", amount: 85, createdAt: new Date(now.getTime() - 9 * DAY).toISOString() },
        { id: uid("P"), planId: "squad", customer: "Lucia R.", amount: 95, createdAt: new Date(now.getTime() - 12 * DAY).toISOString() }
      ],
      giftCards: [{ code: "GIFT-DEMO50", balance: 50, amount: 50, to: "Demo", from: "FitStretch", createdAt: new Date(now.getTime() - 20 * DAY).toISOString() }],
      notices: [],
      me: { name: "", email: "", plans: [], trialUsed: false }
    };
  }

  /* ---------- persistence ---------- */
  let state;
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { const s = JSON.parse(raw); if (s && s.version === 1) { state = s; return; } }
    } catch (e) { /* storage unavailable: run in memory */ }
    state = seedState();
    save();
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  function reset() { state = seedState(); save(); }
  load();

  /* ---------- queries ---------- */
  const svc = id => state.services.find(s => s.id === id);
  const plan = id => state.plans.find(p => p.id === id);
  const session = id => state.sessions.find(s => s.id === id);
  const live = b => b.status === "confirmed";

  function bookedCount(s) {
    const service = svc(s.serviceId);
    const list = service.type === "course"
      ? state.bookings.filter(b => b.serviceId === service.id && live(b))
      : state.bookings.filter(b => b.sessionId === s.id && live(b));
    return list.reduce((n, b) => n + b.participants.length, 0);
  }
  const spacesLeft = s => Math.max(0, s.capacity - bookedCount(s));
  function participantsFor(s) {
    const service = svc(s.serviceId);
    return state.bookings.filter(b => live(b) && (service.type === "course" ? b.serviceId === service.id : b.sessionId === s.id));
  }
  function upcoming(from = new Date()) {
    return state.sessions.filter(s => new Date(s.start) >= from && !s.cancelled).sort((a, b) => new Date(a.start) - new Date(b.start));
  }
  // Courses appear once in the timetable, at their first date
  function courseDates(serviceId) { return state.sessions.filter(s => s.serviceId === serviceId).sort((a, b) => new Date(a.start) - new Date(b.start)); }

  function myActivePlans() {
    const now = Date.now();
    return state.me.plans.filter(p => new Date(p.expires).getTime() > now && (p.remaining === null || p.remaining > 0));
  }
  function usablePlanFor(serviceId) {
    return myActivePlans().find(p => plan(p.planId).kind === "membership" && svc(serviceId).plans.includes(p.planId))
      || myActivePlans().find(p => svc(serviceId).plans.includes(p.planId));
  }

  function checkCode(code, subtotal, { isPlan = false } = {}) {
    code = (code || "").trim().toUpperCase();
    if (!code) return { ok: false };
    const c = state.coupons.find(x => x.code === code && x.active);
    if (c) {
      if (isPlan) return { ok: false, msg: "Discount codes can’t be used on passes or memberships." };
      return { ok: true, kind: "coupon", code, off: Math.round(subtotal * c.percent) / 100, label: `${c.code} (${c.percent}% off)` };
    }
    const g = state.giftCards.find(x => x.code === code);
    if (g) {
      if (isPlan) return { ok: false, msg: "Gift cards can’t be used on passes or memberships." };
      if (g.balance <= 0) return { ok: false, msg: "This gift card has no balance left." };
      return { ok: true, kind: "gift", code, off: Math.min(g.balance, subtotal), label: `Gift card ${g.code}` };
    }
    return { ok: false, msg: "That code isn’t recognised." };
  }

  /* ---------- actions (customer) ---------- */
  function book({ sessionId, ticket, participants, customer, codes = [], health }) {
    const s = session(sessionId); const service = svc(s.serviceId);
    if (spacesLeft(s) < participants.length) throw new Error("Not enough spaces left.");
    let unit = ticket === "trial" ? service.trialPrice : ticket === "course" ? service.price : ticket === "dropin" ? service.price : 0;
    let amount = unit * participants.length;
    codes.forEach(c => {
      const r = checkCode(c, amount);
      if (r.ok) {
        amount = Math.max(0, amount - r.off);
        if (r.kind === "gift") { const g = state.giftCards.find(x => x.code === r.code); g.balance -= r.off; }
        if (r.kind === "coupon") { const cp = state.coupons.find(x => x.code === r.code); cp.uses++; }
      }
    });
    if (ticket === "pass" || ticket === "membership") {
      const p = usablePlanFor(service.id);
      if (!p) throw new Error("No pass or membership covers this class.");
      if (p.remaining !== null) {
        if (p.remaining < participants.length) throw new Error("Not enough sessions left on your pass.");
        p.remaining -= participants.length;
      }
    }
    if (ticket === "trial") state.me.trialUsed = true;
    state.me.name = customer.name; state.me.email = customer.email;
    const b = { id: uid("B"), ref: uid(""), sessionId, serviceId: service.id, customer, participants, ticket, amount, status: "confirmed", attended: null, health, createdAt: new Date().toISOString(), source: "you" };
    state.bookings.push(b); save();
    return b;
  }
  function joinWaitlist(sessionId, name, email) {
    state.waitlist.push({ id: uid("W"), sessionId, name, email, createdAt: new Date().toISOString() }); save();
  }
  function myBookings() {
    return state.bookings.filter(b => b.source === "you").sort((a, b) => new Date(session(a.sessionId).start) - new Date(session(b.sessionId).start));
  }
  function cancelBooking(id) {
    const b = state.bookings.find(x => x.id === id); const s = session(b.sessionId);
    const hours = (new Date(s.start) - Date.now()) / 3600000;
    const late = hours < 24;
    b.status = "cancelled"; b.cancelledAt = new Date().toISOString();
    let outcome;
    if (late) outcome = "Cancelled inside 24 hours, so this session isn’t refunded or credited (per the cancellation policy).";
    else if (b.ticket === "pass") { const p = state.me.plans.find(p => plan(p.planId).kind === "package" && svc(b.serviceId).plans.includes(p.planId)); if (p) p.remaining += b.participants.length; outcome = "Session credited back to your pass."; }
    else if (b.amount > 0) outcome = `Refund of ${money(b.amount)} issued to your original payment method.`;
    else outcome = "Booking cancelled.";
    save(); return outcome;
  }
  function rescheduleBooking(id, newSessionId) {
    const b = state.bookings.find(x => x.id === id); const ns = session(newSessionId);
    if (spacesLeft(ns) < b.participants.length) throw new Error("That session is full.");
    b.sessionId = newSessionId; b.rescheduledAt = new Date().toISOString(); save();
  }
  function buyPlan(planId, customer) {
    const p = plan(planId);
    state.me.plans.push({ id: uid("M"), planId, remaining: p.sessions, expires: new Date(Date.now() + p.validDays * DAY).toISOString(), bought: new Date().toISOString() });
    if (customer && customer.name) { state.me.name = customer.name; state.me.email = customer.email; }
    state.planSales.push({ id: uid("P"), planId, customer: customer?.name || state.me.name || "You", amount: p.price, createdAt: new Date().toISOString() });
    save();
  }
  function buyGiftCard({ amount, to, from, message, sendOn }) {
    const code = "GIFT-" + uid("").slice(0, 6);
    state.giftCards.push({ code, amount, balance: amount, to, from, message, sendOn, createdAt: new Date().toISOString() });
    save(); return code;
  }

  /* ---------- actions (coach) ---------- */
  function setAttendance(bookingId, val) { const b = state.bookings.find(x => x.id === bookingId); b.attended = val; save(); }
  function moveSession(sessionId, newStartISO, notify) {
    const s = session(sessionId); const old = s.start; s.start = newStartISO; save();
    const n = participantsFor(s).length;
    if (notify.email || notify.sms) state.notices.push({ at: new Date().toISOString(), text: `${svc(s.serviceId).name} moved from ${fmtDay(old)} ${fmtTime(old)} to ${fmtDay(s.start)} ${fmtTime(s.start)}. ${n} booking${n === 1 ? "" : "s"} notified by ${[notify.email && "email", notify.sms && "SMS"].filter(Boolean).join(" and ")}.` });
    save(); return n;
  }
  function cancelSession(sessionId, { refund, notify }) {
    const s = session(sessionId); s.cancelled = true;
    const list = participantsFor(s);
    list.forEach(b => { b.status = "cancelled"; b.cancelledBy = "coach"; });
    state.notices.push({ at: new Date().toISOString(), text: `${svc(s.serviceId).name} on ${fmtDay(s.start)} cancelled. ${list.length} booking${list.length === 1 ? "" : "s"} ${refund ? "refunded or credited back" : "cancelled"}${notify ? " and notified" : ""}.` });
    save(); return list.length;
  }
  function addParticipant(sessionId, name) {
    const s = session(sessionId);
    state.bookings.push({ id: uid("B"), ref: uid(""), sessionId, serviceId: s.serviceId, customer: { name, email: "" }, participants: [{ name, junior: false }], ticket: "manual", amount: 0, status: "confirmed", attended: null, health: false, createdAt: new Date().toISOString(), source: "coach" });
    save();
  }
  function addService(service, slots, weeks) {
    service.id = service.id || uid("svc");
    state.services.push(service);
    const base = mondayOf(new Date());
    for (let w = 0; w < weeks; w++) slots.forEach(sl => {
      const date = new Date(base.getTime() + (w * 7 + sl.day) * DAY);
      const start = at(date, sl.time);
      if (start > new Date()) state.sessions.push({ id: uid("S"), serviceId: service.id, start: start.toISOString(), duration: service.duration, capacity: service.capacity, cancelled: false });
    });
    state.sessions.sort((a, b) => new Date(a.start) - new Date(b.start));
    save(); return service;
  }
  function addCoupon(c) { state.coupons.push({ ...c, code: c.code.toUpperCase(), active: true, uses: 0 }); save(); }
  function addPlan(p) { p.id = uid("plan"); state.plans.push(p); save(); return p; }

  /* ---------- reporting ---------- */
  function stats(days = 30) {
    const since = Date.now() - days * DAY;
    const recent = state.bookings.filter(b => new Date(b.createdAt).getTime() >= since);
    const bookings = recent.filter(live).length;
    const cancelled = recent.filter(b => b.status === "cancelled").length;
    const revenue = recent.filter(live).reduce((n, b) => n + b.amount, 0)
      + state.planSales.filter(p => new Date(p.createdAt).getTime() >= since).reduce((n, p) => n + p.amount, 0)
      + state.giftCards.filter(g => g.code !== "GIFT-DEMO50" && new Date(g.createdAt).getTime() >= since).reduce((n, g) => n + g.amount, 0);
    const attended = state.bookings.filter(b => live(b) && b.attended === true && new Date(session(b.sessionId).start).getTime() >= since).length;
    return { bookings, cancelled, revenue, attended };
  }

  /* ---------- calendar file ---------- */
  function ics(b) {
    const s = session(b.sessionId); const service = svc(s.serviceId);
    const dates = service.type === "course" ? courseDates(service.id) : [s];
    const f = d => new Date(d).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const events = dates.map(x => `BEGIN:VEVENT\r\nUID:${b.ref}-${x.id}@fitstretch\r\nDTSTAMP:${f(new Date())}\r\nDTSTART:${f(x.start)}\r\nDTEND:${f(new Date(new Date(x.start).getTime() + x.duration * 60000))}\r\nSUMMARY:FitStretch: ${service.name}\r\nLOCATION:${LOCATION.replace(/,/g, "\\,")}\r\nEND:VEVENT`).join("\r\n");
    return `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//FitStretch//Booking demo//EN\r\n${events}\r\nEND:VCALENDAR`;
  }

  return {
    get state() { return state; }, LOCATION, save, reset,
    svc, plan, session, bookedCount, spacesLeft, participantsFor, upcoming, courseDates,
    myActivePlans, usablePlanFor, checkCode, book, joinWaitlist, myBookings, cancelBooking, rescheduleBooking, buyPlan, buyGiftCard,
    setAttendance, moveSession, cancelSession, addParticipant, addService, addCoupon, addPlan, stats, ics,
    money, fmtTime, fmtDay, fmtLong, uid
  };
})();

/* Wix notes toggle shared by the prototype pages */
(() => {
  const KEY = "fitstretch-wix-notes";
  const apply = on => {
    document.documentElement.classList.toggle("show-wix", on);
    document.querySelectorAll("[data-wix-toggle]").forEach(b => { b.setAttribute("aria-pressed", String(on)); });
  };
  let on = true;
  try { on = localStorage.getItem(KEY) !== "off"; } catch (e) {}
  document.addEventListener("DOMContentLoaded", () => {
    apply(on);
    document.querySelectorAll("[data-wix-toggle]").forEach(b => b.addEventListener("click", () => {
      on = !on; apply(on); try { localStorage.setItem(KEY, on ? "on" : "off"); } catch (e) {}
    }));
    document.querySelectorAll("[data-reset-demo]").forEach(b => b.addEventListener("click", () => {
      if (confirm("Reset the demo? This clears test bookings and restores the example timetable.")) { FS.reset(); location.reload(); }
    }));
  });
})();
