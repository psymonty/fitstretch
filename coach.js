/* FitStretch booking prototype – coach dashboard */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const { money, fmtTime, fmtDay, fmtLong } = FS;
  const bell = c => `<svg viewBox="0 0 608 790" style="--bell:${c}" aria-hidden="true"><use href="#bell"/></svg>`;
  const main = $("#main");
  const note = (html, cls = "") => `<p class="wix-note ${cls}">${html}</p>`;

  let toastTimer;
  const toast = m => { const t = $("#toast"); t.textContent = m; t.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 4000); };

  const sheet = $("#sheet");
  $("#sheet-close").addEventListener("click", () => sheet.close());
  sheet.addEventListener("click", e => { if (e.target === sheet) sheet.close(); });
  const openSheet = (html, label = "") => { $("#sheet-content").innerHTML = html; $("#sheet-steps").textContent = label; if (!sheet.open) sheet.showModal(); };

  /* ---------- routing ---------- */
  const views = { dashboard, schedule, classes, plans, discounts, customers };
  let current = "dashboard", selected = null;
  function go(view, opts = {}) {
    current = view; if (opts.select) selected = opts.select;
    $$("#side-nav button").forEach(b => b.dataset.view === view ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
    views[view](opts);
    if (!opts.keepScroll) { window.scrollTo(0, 0); main.focus({ preventScroll: true }); }
    history.replaceState(null, "", "#" + view);
  }
  $$("#side-nav button").forEach(b => b.addEventListener("click", () => go(b.dataset.view)));

  /* ---------- overview ---------- */
  function dashboard() {
    const st = FS.stats(30);
    const up = FS.upcoming().slice(0, 7);
    const s = FS.state;
    const activity = [
      ...s.bookings.map(b => ({ at: b.createdAt, kind: "booking", b })),
      ...s.planSales.map(p => ({ at: p.createdAt, kind: "plan", p })),
      ...s.giftCards.filter(g => g.code !== "GIFT-DEMO50").map(g => ({ at: g.createdAt, kind: "gift", g }))
    ].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 8);

    main.innerHTML = `
      <div class="page-head"><div><h1>Overview</h1><p>Last 30 days</p></div>
        <button type="button" class="btn" data-go="classes-new">Create a class</button></div>
      ${s.notices.slice(-3).reverse().map(n => `<div class="notice">${esc(n.text)}</div>`).join("")}
      <div class="stats">
        <div class="stat"><b>${st.bookings}</b><span>Bookings</span></div>
        <div class="stat"><b>${money(st.revenue)}</b><span>Takings (sessions, passes, gift cards)</span></div>
        <div class="stat"><b>${st.attended}</b><span>Places attended</span></div>
        <div class="stat"><b>${st.cancelled}</b><span>Cancellations</span></div>
      </div>
      ${note("<b>In Wix:</b> the dashboard home and <b>Analytics</b> show bookings, sales and attendance, and booking reports can be exported. The layout won’t look exactly like this, but the numbers are all there.")}
      <div class="grid-2">
        <section class="panel-box"><h2>Coming up</h2>
          ${up.map(x => { const sv = FS.svc(x.serviceId); const n = FS.bookedCount(x); const pct = Math.min(100, Math.round(n / x.capacity * 100));
            return `<div class="fill" role="button" tabindex="0" data-open="${x.id}" style="cursor:pointer"><span class="nm">${esc(sv.name)}</span><span class="num">${n}/${x.capacity}</span><span class="dt">${esc(fmtDay(x.start))} · ${fmtTime(x.start)}</span><span class="meter"><i class="${pct >= 100 ? "full" : ""}" style="width:${pct}%"></i></span></div>`; }).join("")}
        </section>
        <section class="panel-box"><h2>Latest activity</h2><ul class="activity">
          ${activity.map(a => {
            if (a.kind === "booking") { const b = a.b, x = FS.session(b.sessionId), sv = FS.svc(b.serviceId);
              return `<li><span><strong>${esc(b.customer.name)}</strong> ${b.status === "confirmed" ? "booked" : "cancelled"} ${esc(sv.name)}<br><small>${esc(fmtDay(x.start))} ${fmtTime(x.start)} · ${ticketLabel(b.ticket)}${b.source === "you" ? " · from this demo" : ""}</small></span><span class="amt">${b.amount ? money(b.amount) : ""}</span></li>`; }
            if (a.kind === "plan") { const p = FS.plan(a.p.planId); return `<li><span><strong>${esc(a.p.customer)}</strong> bought ${esc(p.name)}<br><small>${esc(fmtDay(a.at))}</small></span><span class="amt">${money(a.p.amount)}</span></li>`; }
            return `<li><span><strong>${esc(a.g.from)}</strong> bought a gift card for ${esc(a.g.to)}<br><small>${esc(fmtDay(a.at))}</small></span><span class="amt">${money(a.g.amount)}</span></li>`;
          }).join("")}
        </ul></section>
      </div>`;
    $$("[data-open]", main).forEach(el => { const f = () => go("schedule", { select: el.dataset.open }); el.addEventListener("click", f); el.addEventListener("keydown", e => e.key === "Enter" && f()); });
    $("[data-go]", main).addEventListener("click", () => go("classes", { create: true }));
  }
  const ticketLabel = t => ({ dropin: "Single session", trial: "First-session offer", pass: "Class pass", membership: "Membership", course: "Course ticket", manual: "Added by coach" }[t] || t);

  /* ---------- schedule ---------- */
  function schedule() {
    const from = new Date(); from.setHours(0, 0, 0, 0);
    const list = FS.state.sessions.filter(s => new Date(s.start) >= from).sort((a, b) => new Date(a.start) - new Date(b.start));
    if (!selected || !FS.session(selected)) selected = (list.find(s => !s.cancelled) || list[0])?.id;
    let lastMonth = "", lastDay = "";
    const rows = list.map(s => {
      const d = new Date(s.start), sv = FS.svc(s.serviceId), n = FS.bookedCount(s);
      const month = d.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
      const dayKey = d.toDateString();
      const out = (month !== lastMonth ? `<tr class="month"><td colspan="4">${month}</td></tr>` : "")
        + `<tr data-s="${s.id}" class="${s.id === selected ? "sel" : ""} ${s.cancelled ? "cancelled" : ""}" tabindex="0">
          <td class="day">${dayKey !== lastDay ? d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric" }) : ""}</td>
          <td>${fmtTime(d)} – ${fmtTime(new Date(d.getTime() + s.duration * 60000))}</td>
          <td>${esc(sv.name)}</td>
          <td class="cap ${n >= s.capacity ? "full" : ""}">${s.cancelled ? "Cancelled" : `${n} / ${s.capacity}`}</td></tr>`;
      lastMonth = month; lastDay = dayKey; return out;
    }).join("");

    main.innerHTML = `
      <div class="page-head"><div><h1>Schedule</h1><p>Click a session to see who’s coming, take attendance or make changes.</p></div>
        <button type="button" class="btn" id="new-class">Create a class</button></div>
      <div class="sched-grid">
        <section class="panel-box sched-scroll"><table class="sched-table"><thead><tr><th>Day</th><th>Time</th><th>Class</th><th style="text-align:right">Booked</th></tr></thead><tbody>${rows}</tbody></table>
          ${note("<b>In Wix:</b> this is the <b>Booking Calendar</b> (day, week or list view). It can sync both ways with Alex’s Google Calendar.")}
        </section>
        <section class="panel-box detail" id="detail"></section>
      </div>`;
    $$("tr[data-s]", main).forEach(tr => {
      const f = () => { selected = tr.dataset.s; $$("tr.sel", main).forEach(x => x.classList.remove("sel")); tr.classList.add("sel"); renderDetail(); if (innerWidth < 1100) $("#detail").scrollIntoView({ behavior: "smooth" }); };
      tr.addEventListener("click", f); tr.addEventListener("keydown", e => e.key === "Enter" && f());
    });
    $("#new-class").addEventListener("click", () => go("classes", { create: true }));
    renderDetail();
    if (selected) $(`tr[data-s="${selected}"]`, main)?.scrollIntoView({ block: "nearest" });
  }

  function renderDetail() {
    const el = $("#detail"); const s = FS.session(selected);
    if (!s) { el.innerHTML = "<p>No sessions scheduled.</p>"; return; }
    const sv = FS.svc(s.serviceId), roster = FS.participantsFor(s), n = FS.bookedCount(s);
    const wl = FS.state.waitlist.filter(w => w.sessionId === s.id);
    const end = new Date(new Date(s.start).getTime() + s.duration * 60000);
    el.innerHTML = `
      <h2>${esc(sv.name)}</h2>
      <p class="sub">${esc(fmtLong(s.start))}, ${fmtTime(s.start)} – ${fmtTime(end)} · ${s.cancelled ? "<strong>Cancelled</strong>" : `${n} of ${s.capacity} booked`}</p>
      ${s.cancelled ? "" : `<div class="toolbar">
        <button type="button" class="btn-tool" id="t-move">Change date/time</button>
        <button type="button" class="btn-tool" id="t-add">Add person</button>
        <button type="button" class="btn-tool" id="t-email">Email everyone</button>
        <button type="button" class="btn-tool danger" id="t-cancel">Cancel session</button>
      </div>`}
      <ul class="roster">${roster.flatMap(b => b.participants.map(p => `
        <li><input type="checkbox" aria-label="Mark ${esc(p.name)} as attended" data-att="${b.id}" ${b.attended ? "checked" : ""}>
          <span><span class="who">${esc(p.name)}</span><br><span class="info">${p.junior ? `Age ${p.age} · guardian: ${esc(b.customer.name)}` : esc(ticketLabel(b.ticket))}${b.amount ? " · " + money(b.amount) : ""}</span></span>
          <span class="badges">${b.source === "you" ? '<span class="badge you">Demo booking</span>' : ""}${p.junior ? '<span class="badge">Junior</span>' : ""}${b.health ? '<span class="badge ok">Health form ✓</span>' : '<span class="badge warn">No health form</span>'}</span></li>`)).join("") || '<li style="grid-template-columns:1fr"><span class="info">No bookings yet.</span></li>'}
      </ul>
      ${wl.length ? `<h3 style="font-size:1.05rem;margin-top:1.25rem">Waitlist (${wl.length})</h3><ul class="roster">${wl.map((w, i) => `<li style="grid-template-columns:auto 1fr"><span class="badge">${i + 1}</span><span class="who">${esc(w.name)}</span></li>`).join("")}</ul>` : ""}
      ${note("<b>In Wix:</b> tick off attendance from the participant list, or use the <b>Check-in</b> app on a tablet at the door. Booking-form answers (health tick-box, injuries, junior ages) are visible on each booking.")}`;
    $$("[data-att]", el).forEach(c => c.addEventListener("change", () => { FS.setAttendance(c.dataset.att, c.checked); toast(c.checked ? "Marked as attended." : "Attendance removed."); }));
    if (s.cancelled) return;
    $("#t-move").addEventListener("click", () => moveSession(s));
    $("#t-cancel").addEventListener("click", () => cancelSession(s));
    $("#t-add").addEventListener("click", () => {
      const nm = prompt("Name of the person to add (e.g. someone who paid in person):");
      if (nm && nm.trim()) { if (FS.spacesLeft(s) < 1) { toast("This session is full."); return; } FS.addParticipant(s.id, nm.trim()); schedule(); toast(`${nm.trim()} added.`); }
    });
    $("#t-email").addEventListener("click", () => openSheet(`<div class="sheet-body form-grid"><h2 id="sheet-title">Email everyone booked</h2>
      <p>To ${roster.length} booking${roster.length === 1 ? "" : "s"} for ${esc(sv.name)}, ${esc(fmtDay(s.start))}.</p>
      <div class="field"><label for="em-sub">Subject</label><input id="em-sub" value="${esc(sv.name)} this ${esc(new Date(s.start).toLocaleDateString("en-GB", { weekday: "long" }))}"></div>
      <div class="field"><label for="em-body">Message</label><textarea id="em-body" rows="5">Hi all, quick note before the session…</textarea></div>
      ${note("<b>In Wix:</b> message a session’s participants from the calendar, or send branded newsletters with <b>Wix Email Marketing</b> to any group of contacts.")}
      </div><div class="sheet-foot"><span></span><button type="button" class="btn" id="em-send">Send</button></div>`, "Message"));
    $("#t-email").addEventListener("click", () => setTimeout(() => $("#em-send")?.addEventListener("click", () => { sheet.close(); toast(`Email sent to ${roster.length} booking${roster.length === 1 ? "" : "s"} (demo).`); }), 0));
  }

  function moveSession(s) {
    const d = new Date(s.start); const pad = n => String(n).padStart(2, "0");
    const n = FS.participantsFor(s).length;
    openSheet(`<div class="sheet-body form-grid">
      <h2 id="sheet-title">Change date/time</h2>
      <p><strong>${esc(FS.svc(s.serviceId).name)}</strong>, currently ${esc(fmtLong(s.start))} at ${fmtTime(s.start)}.</p>
      <div class="two"><div class="field"><label for="mv-date">New date</label><input type="date" id="mv-date" value="${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}"></div>
      <div class="field"><label for="mv-time">Start time</label><input type="time" id="mv-time" step="900" value="${pad(d.getHours())}:${pad(d.getMinutes())}"></div></div>
      <p>Everyone booked (${n}) moves with the session.</p>
      <label class="check-row"><input type="checkbox" id="mv-email" checked> Email everyone booked about the change</label>
      <label class="check-row"><input type="checkbox" id="mv-sms"> Also send a text message</label>
      ${note("<b>Better than Bookwhen:</b> Bookwhen’s change date/time doesn’t notify attendees (its own screen says so). In Wix, rescheduling a session from the calendar offers <b>email and SMS notifications</b> in the same step.", "plus")}
    </div><div class="sheet-foot"><button type="button" class="btn-plain" id="mv-cancel">Cancel</button><button type="button" class="btn" id="mv-save">Save change</button></div>`, "Reschedule");
    $("#mv-cancel").addEventListener("click", () => sheet.close());
    $("#mv-save").addEventListener("click", () => {
      const v = $("#mv-date").value, t = $("#mv-time").value; if (!v || !t) { toast("Choose a date and time."); return; }
      const nd = new Date(`${v}T${t}`);
      const cnt = FS.moveSession(s.id, nd.toISOString(), { email: $("#mv-email").checked, sms: $("#mv-sms").checked });
      sheet.close(); schedule(); toast(cnt ? `Session moved with ${cnt} booking${cnt === 1 ? "" : "s"}.` : "Session moved.");
    });
  }

  function cancelSession(s) {
    const n = FS.participantsFor(s).length;
    openSheet(`<div class="sheet-body form-grid">
      <h2 id="sheet-title">Cancel this session?</h2>
      <p><strong>${esc(FS.svc(s.serviceId).name)}</strong>, ${esc(fmtLong(s.start))} at ${fmtTime(s.start)}. ${n} booking${n === 1 ? "" : "s"}.</p>
      <label class="check-row"><input type="checkbox" id="cs-refund" checked> Refund card payments and credit sessions back to passes</label>
      <label class="check-row"><input type="checkbox" id="cs-notify" checked> Email everyone booked</label>
      <div class="field"><label for="cs-msg">Message</label><textarea id="cs-msg" rows="3">Sorry, this session can’t go ahead. Your payment has been refunded or your session credited back.</textarea></div>
      ${note("<b>In Wix:</b> cancelling a session from the Booking Calendar can notify everyone by email or text, refund payments, and credit sessions back to a pass, all from one screen.")}
    </div><div class="sheet-foot"><button type="button" class="btn-plain" id="cs-keep">Keep session</button><button type="button" class="btn" id="cs-go">Cancel session</button></div>`, "Cancel session");
    $("#cs-keep").addEventListener("click", () => sheet.close());
    $("#cs-go").addEventListener("click", () => { const c = FS.cancelSession(s.id, { refund: $("#cs-refund").checked, notify: $("#cs-notify").checked }); sheet.close(); schedule(); toast(`Session cancelled. ${c} booking${c === 1 ? "" : "s"} handled.`); });
  }

  /* ---------- classes ---------- */
  function classes(opts = {}) {
    if (opts.create) return createClass();
    const sv = FS.state.services;
    main.innerHTML = `
      <div class="page-head"><div><h1>Classes</h1><p>Everything people can book.</p></div><button type="button" class="btn" id="new-class">Create a class</button></div>
      <div class="list-rows">${sv.map(s => { const next = FS.upcoming().find(x => x.serviceId === s.id);
        return `<article class="row-card">${bell(s.bell)}<div><h3>${esc(s.name)}</h3><p>${s.type === "course" ? "Course" : "Class"} · ${esc(s.level)} · ${s.duration} min · up to ${s.capacity}${next ? " · next " + esc(fmtDay(next.start)) : ""}</p></div>
        <div class="r">${s.membersOnly ? "Members only" : s.price != null ? money(s.price) + (s.type === "course" ? " course" : " / session") : ""}</div></article>`; }).join("")}</div>
      ${note("<b>In Wix:</b> each of these is a <b>service</b> in Wix Bookings, set up as a Class, a Course or an Appointment (1:1 coaching would be an Appointment that people book into Alex’s free slots).")}`;
    $("#new-class").addEventListener("click", () => createClass());
  }

  function createClass() {
    const tabs = ["Information", "Schedule", "Pricing", "Booking form", "Policies"];
    let tab = 0;
    const draft = { name: "", blurb: "", type: "class", level: "Beginner", category: "Group training", duration: 60, capacity: 10, price: 15, plans: ["p5", "p10", "unl", "squad"], bell: "#F28A1E", slots: [{ day: 4, time: "18:30" }], weeks: 4, fields: { exp: true, inj: true, health: true, guardian: false, phone: true }, cancelHrs: 24, waitlist: 5 };
    const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    const colors = [["#F4A6C6", "Pink"], ["#3F8FE0", "Blue"], ["#F6CF2E", "Yellow"], ["#8A55C9", "Purple"], ["#3DB35A", "Green"], ["#F28A1E", "Orange"], ["#E2342B", "Red"]];

    function read() {
      const v = id => $("#" + id, main)?.value;
      if ($("#cc-name", main)) { draft.name = v("cc-name").trim(); draft.blurb = v("cc-blurb"); draft.type = v("cc-type"); draft.level = v("cc-level"); draft.bell = v("cc-bell"); }
      if ($("#cc-dur", main)) { draft.duration = Number(v("cc-dur")) || 60; draft.weeks = Number(v("cc-weeks")) || 4; draft.slots = $$(".slot-row", main).map(r => ({ day: Number($("select", r).value), time: $("input", r).value })); }
      if ($("#cc-cap", main)) { draft.capacity = Number(v("cc-cap")) || 10; draft.price = v("cc-price") === "" ? null : Number(v("cc-price")); draft.plans = $$("[data-plan]:checked", main).map(c => c.dataset.plan); }
      if ($("[data-field]", main)) $$("[data-field]", main).forEach(c => draft.fields[c.dataset.field] = c.checked);
      if ($("#cc-cancel", main)) { draft.cancelHrs = Number(v("cc-cancel")); draft.waitlist = Number(v("cc-wl")); }
    }
    const sw = (field, label, hint, on) => `<div class="toggle-row"><span class="lbl">${label}${hint ? `<small>${hint}</small>` : ""}</span><span class="switch"><input type="checkbox" data-field="${field}" ${on ? "checked" : ""} aria-label="${label}"><span></span></span></div>`;

    function draw() {
      const body = [
        () => `<div class="form-grid" style="max-width:640px">
          <div class="field"><label for="cc-name">Class name</label><input id="cc-name" value="${esc(draft.name)}" placeholder="e.g. Long Cycle Clinic"></div>
          <div class="field"><label for="cc-blurb">Description</label><textarea id="cc-blurb" rows="4" placeholder="What happens in this session and who it’s for">${esc(draft.blurb)}</textarea></div>
          <div class="two"><div class="field"><label for="cc-type">Type</label><select id="cc-type"><option value="class" ${draft.type === "class" ? "selected" : ""}>Class (book one session at a time)</option><option value="course" ${draft.type === "course" ? "selected" : ""}>Course (book all dates at once)</option></select></div>
          <div class="field"><label for="cc-level">Level</label><select id="cc-level">${["Beginner", "Intermediate", "Advanced", "All levels"].map(l => `<option ${draft.level === l ? "selected" : ""}>${l}</option>`).join("")}</select></div></div>
          <div class="field"><label for="cc-bell">Bell colour on the timetable</label><select id="cc-bell">${colors.map(([c, n]) => `<option value="${c}" ${draft.bell === c ? "selected" : ""}>${n}</option>`).join("")}</select></div>
          ${note("<b>In Wix:</b> name, description, image, category and staff member are on the service’s <b>General info</b> tab. Location is set once and reused.")}</div>`,
        () => `<div class="form-grid" style="max-width:640px">
          <div class="two"><div class="field"><label for="cc-dur">Length (minutes)</label><input id="cc-dur" type="number" min="15" step="15" value="${draft.duration}"></div>
          <div class="field"><label for="cc-weeks">Repeat for (weeks)</label><input id="cc-weeks" type="number" min="1" max="12" value="${draft.weeks}"></div></div>
          <p class="section-label" style="margin:0">Weekly times</p>
          <div class="slots-list">${draft.slots.map((s, i) => `<div class="slot-row"><div class="field"><label>Day</label><select>${days.map((d, j) => `<option value="${j}" ${s.day === j ? "selected" : ""}>${d}</option>`).join("")}</select></div>
            <div class="field"><label>Start</label><input type="time" step="900" value="${s.time}"></div><button type="button" class="btn-tool" data-rm="${i}" aria-label="Remove this time">Remove</button></div>`).join("")}</div>
          <button type="button" class="btn-tool" id="add-slot" style="justify-self:start">+ Add another time</button>
          ${note("<b>In Wix:</b> class sessions are scheduled on the <b>Booking Calendar</b> as repeating sessions, and single sessions can then be moved or cancelled one at a time.")}</div>`,
        () => `<div class="form-grid" style="max-width:640px">
          <div class="two"><div class="field"><label for="cc-cap">Spaces per session</label><input id="cc-cap" type="number" min="1" value="${draft.capacity}"></div>
          <div class="field"><label for="cc-price">Single-session price (£)</label><input id="cc-price" type="number" min="0" step="0.5" value="${draft.price ?? ""}" placeholder="Leave empty for members only"></div></div>
          <fieldset class="field" style="border:0;padding:0;margin:0"><legend>Passes and memberships that cover this class</legend>
            ${FS.state.plans.map(p => `<label class="check-row"><input type="checkbox" data-plan="${p.id}" ${draft.plans.includes(p.id) ? "checked" : ""}> ${esc(p.name)}</label>`).join("")}</fieldset>
          ${note("<b>In Wix:</b> the <b>Price &amp; payment</b> section sets a fixed price, varied prices (e.g. adult and junior), or “plan only”. Ticking plans here is the same as connecting <b>pricing plans</b> to the service.")}
          ${note("<b>Courses:</b> Wix won’t let passes or memberships pay for a Course, so leave plans unticked for courses.", "warn")}</div>`,
        () => `<div style="max-width:640px">
          <p>Name and email are always asked for. Choose the extra questions for this class.</p>
          ${sw("phone", "Mobile number", "So Alex can text about last-minute changes", draft.fields.phone)}
          ${sw("exp", "Kettlebell experience", "New / trains / has competed", draft.fields.exp)}
          ${sw("inj", "Injuries or health conditions", "Free text", draft.fields.inj)}
          ${sw("health", "Health questionnaire tick-box", "Required, links to the PAR-Q", draft.fields.health)}
          ${sw("guardian", "Parent or guardian will attend", "Required tick-box, for Juniors sessions", draft.fields.guardian)}
          ${note("<b>In Wix:</b> booking forms are built in <b>Wix Forms</b>: add fields, make them required, and attach a different form to each service.")}</div>`,
        () => `<div class="form-grid" style="max-width:640px">
          <div class="two"><div class="field"><label for="cc-cancel">Free cancellation up to</label><select id="cc-cancel">${[2, 12, 24, 48].map(h => `<option value="${h}" ${draft.cancelHrs === h ? "selected" : ""}>${h} hours before</option>`).join("")}</select></div>
          <div class="field"><label for="cc-wl">Waitlist size when full</label><input id="cc-wl" type="number" min="0" value="${draft.waitlist}"></div></div>
          ${note("<b>In Wix:</b> a <b>booking policy</b> holds these rules: cancellation and rescheduling windows, late-cancel and no-show fees, how far ahead people can book, waitlists, and whether a parent can book several children separately. One policy can be shared by many classes.")}</div>`
      ][tab]();

      main.innerHTML = `
        <div class="page-head"><div><h1>Create a class</h1><p>Five short sections, like Bookwhen’s “new entry”.</p></div>
          <div style="display:flex;gap:.5rem"><button type="button" class="btn btn-ghost" id="cc-back">Cancel</button><button type="button" class="btn" id="cc-save">Save &amp; publish</button></div></div>
        <div class="subtabs" role="tablist">${tabs.map((t, i) => `<button type="button" role="tab" aria-selected="${i === tab}" data-tab="${i}">${t}</button>`).join("")}</div>
        ${body}
        <p class="error-msg" id="cc-err" role="alert" style="margin-top:1rem"></p>
        <div style="display:flex;gap:.5rem;margin-top:.5rem">${tab > 0 ? `<button type="button" class="btn-tool" id="cc-prev">Back</button>` : ""}${tab < tabs.length - 1 ? `<button type="button" class="btn-tool" id="cc-next">Next: ${tabs[tab + 1]}</button>` : ""}</div>`;

      $$("[data-tab]", main).forEach(b => b.addEventListener("click", () => { read(); tab = Number(b.dataset.tab); draw(); }));
      $("#cc-next", main)?.addEventListener("click", () => { read(); tab++; draw(); });
      $("#cc-prev", main)?.addEventListener("click", () => { read(); tab--; draw(); });
      $("#add-slot", main)?.addEventListener("click", () => { read(); draft.slots.push({ day: 2, time: "18:00" }); draw(); });
      $$("[data-rm]", main).forEach(b => b.addEventListener("click", () => { read(); if (draft.slots.length > 1) draft.slots.splice(Number(b.dataset.rm), 1); draw(); }));
      $("#cc-back").addEventListener("click", () => go("classes"));
      $("#cc-save").addEventListener("click", () => {
        read();
        if (!draft.name) { tab = 0; draw(); $("#cc-err").textContent = "Give the class a name."; return; }
        if (!draft.slots.length || draft.slots.some(s => !s.time)) { tab = 1; draw(); $("#cc-err").textContent = "Add at least one weekly time."; return; }
        const svc = FS.addService({ name: draft.name, blurb: draft.blurb || "New class.", type: draft.type, level: draft.level, category: "Group training", duration: draft.duration, capacity: draft.capacity, price: draft.price, membersOnly: draft.price == null, plans: draft.type === "course" ? [] : draft.plans, bell: draft.bell, juniors: draft.fields.guardian }, draft.slots, draft.weeks);
        const first = FS.upcoming().find(s => s.serviceId === svc.id);
        toast(`${svc.name} is published. Open the customer view to see it on the timetable.`);
        go("schedule", { select: first?.id });
      });
    }
    $$("#side-nav button").forEach(b => b.dataset.view === "classes" ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
    draw();
  }

  /* ---------- plans ---------- */
  function plans() {
    const sold = id => FS.state.planSales.filter(p => p.planId === id).length;
    main.innerHTML = `
      <div class="page-head"><div><h1>Passes &amp; memberships</h1><p>Sell blocks of sessions or a monthly membership.</p></div><button type="button" class="btn" id="new-plan">New plan</button></div>
      <div class="list-rows">${FS.state.plans.map(p => `<article class="row-card">${bell(p.kind === "membership" ? "#FFD84A" : "#F28A1E")}<div><h3>${esc(p.name)}</h3>
        <p>${p.kind === "membership" ? "Membership · renews monthly" : `Pass · ${p.sessions} sessions · valid ${p.validDays} days`} · covers ${FS.state.services.filter(s => s.plans.includes(p.id)).map(s => esc(s.name)).join(", ") || "no classes yet"}</p></div>
        <div class="r">${money(p.price)}${p.kind === "membership" ? "/mo" : ""}<br><small style="font-weight:500;color:var(--muted)">${sold(p.id)} sold</small></div></article>`).join("")}</div>
      ${note("<b>In Wix:</b> these are made in the <b>Pricing Plans</b> app: <b>packages</b> (a set number of sessions) and <b>memberships</b> (unlimited for a period, with automatic renewal). Bookwhen’s “customer groups” are covered by making a class bookable only with a particular plan.")}
      ${note("Plans can’t be paid for with gift cards, and coupons don’t apply to them. Plans don’t work with Courses.", "warn")}`;
    $("#new-plan").addEventListener("click", () => {
      openSheet(`<form id="np" class="sheet-body form-grid" novalidate><h2 id="sheet-title">New plan</h2>
        <div class="field"><label for="np-name">Name</label><input id="np-name" placeholder="e.g. 3-class starter pass"></div>
        <div class="two"><div class="field"><label for="np-kind">Type</label><select id="np-kind"><option value="package">Pass (set number of sessions)</option><option value="membership">Membership (monthly)</option></select></div>
        <div class="field"><label for="np-price">Price (£)</label><input id="np-price" type="number" min="0" value="35"></div></div>
        <div class="two"><div class="field"><label for="np-sess">Sessions</label><input id="np-sess" type="number" min="1" value="3"></div>
        <div class="field"><label for="np-valid">Valid for (days)</label><input id="np-valid" type="number" min="1" value="30"></div></div>
        <fieldset class="field" style="border:0;padding:0;margin:0"><legend>Covers</legend>${FS.state.services.filter(s => s.type !== "course").map(s => `<label class="check-row"><input type="checkbox" data-cov="${s.id}" ${s.price != null ? "checked" : ""}> ${esc(s.name)}</label>`).join("")}</fieldset>
        <p class="error-msg" id="np-err"></p>
        <button class="btn" type="submit" style="justify-self:start">Create plan</button></form>`, "Pricing plan");
      $("#np").addEventListener("submit", e => {
        e.preventDefault(); const name = $("#np-name").value.trim(); if (!name) { $("#np-err").textContent = "Give the plan a name."; return; }
        const kind = $("#np-kind").value;
        const p = FS.addPlan({ name, kind, price: Number($("#np-price").value) || 0, sessions: kind === "package" ? Number($("#np-sess").value) || 1 : null, validDays: Number($("#np-valid").value) || 30, blurb: kind === "package" ? `${$("#np-sess").value} sessions.` : "Monthly membership." });
        $$("[data-cov]:checked").forEach(c => FS.svc(c.dataset.cov).plans.push(p.id)); FS.save();
        sheet.close(); plans(); toast(`${name} created and on sale.`);
      });
    });
  }

  /* ---------- discounts ---------- */
  function discounts() {
    main.innerHTML = `
      <div class="page-head"><div><h1>Coupons &amp; gift cards</h1><p>Discount codes and gift cards for bookings.</p></div><button type="button" class="btn" id="new-coupon">New coupon</button></div>
      <div class="grid-2">
        <section class="panel-box"><h2>Coupons</h2><div class="list-rows">${FS.state.coupons.map(c => `<article class="row-card" style="grid-template-columns:1fr auto"><div><h3>${esc(c.code)}</h3><p>${esc(c.note)}</p></div><div class="r">${c.percent}% off<br><small style="font-weight:500;color:var(--muted)">used ${c.uses}×</small></div></article>`).join("")}</div>
          ${note("<b>In Wix:</b> <b>Coupons</b> can be a fixed amount or a percentage, for all services or one, with start and end dates and usage limits. A one-use FIRSTTIME coupon is the closest match to Bookwhen’s trial ticket.")}
          ${note("Bookwhen’s “5 for 4” bulk-booking deal has no direct Wix equivalent. A 5-class pass priced like 4 sessions does the same job.", "warn")}</section>
        <section class="panel-box"><h2>Gift cards</h2><div class="list-rows">${FS.state.giftCards.slice().reverse().map(g => `<article class="row-card" style="grid-template-columns:1fr auto"><div><h3>${esc(g.code)}</h3><p>For ${esc(g.to)} from ${esc(g.from)}</p></div><div class="r">${money(g.balance)} left<br><small style="font-weight:500;color:var(--muted)">of ${money(g.amount)}</small></div></article>`).join("")}</div>
          ${note("<b>In Wix:</b> <b>Wix Gift Cards</b> tracks every card’s balance. Alex can also issue one by hand, for a prize or an apology.")}</section>
      </div>`;
    $("#new-coupon").addEventListener("click", () => {
      openSheet(`<form id="nc" class="sheet-body form-grid" novalidate><h2 id="sheet-title">New coupon</h2>
        <div class="two"><div class="field"><label for="nc-code">Code</label><input id="nc-code" placeholder="FIRSTTIME" style="text-transform:uppercase"></div>
        <div class="field"><label for="nc-pct">Percent off</label><input id="nc-pct" type="number" min="1" max="100" value="50"></div></div>
        <div class="field"><label for="nc-note">Description</label><input id="nc-note" value="Half price first session"></div>
        <label class="check-row"><input type="checkbox" checked> Limit to one use per customer</label>
        <p class="error-msg" id="nc-err"></p>
        <button class="btn" type="submit" style="justify-self:start">Create coupon</button></form>`, "Coupon");
      $("#nc").addEventListener("submit", e => {
        e.preventDefault(); const code = $("#nc-code").value.trim().toUpperCase();
        if (!code) { $("#nc-err").textContent = "Add a code."; return; }
        if (FS.state.coupons.some(c => c.code === code)) { $("#nc-err").textContent = "That code already exists."; return; }
        FS.addCoupon({ code, percent: Number($("#nc-pct").value) || 10, note: $("#nc-note").value });
        sheet.close(); discounts(); toast(`${code} created. Try it at checkout in the customer view.`);
      });
    });
  }

  /* ---------- customers ---------- */
  function customers() {
    const map = new Map();
    FS.state.bookings.forEach(b => {
      const k = b.customer.name; const c = map.get(k) || { name: k, bookings: 0, attended: 0, last: null, junior: false, demo: false };
      if (b.status === "confirmed") c.bookings++;
      if (b.attended) c.attended++;
      const st = FS.session(b.sessionId).start; if (new Date(st) < new Date() && (!c.last || new Date(st) > new Date(c.last))) c.last = st;
      if (b.participants.some(p => p.junior)) c.junior = true; if (b.source === "you") c.demo = true;
      map.set(k, c);
    });
    const rows = [...map.values()].sort((a, b) => b.bookings - a.bookings);
    main.innerHTML = `
      <div class="page-head"><div><h1>Customers</h1><p>${rows.length} people have booked.</p></div></div>
      <section class="panel-box sched-scroll"><table class="cust-table"><thead><tr><th>Name</th><th>Bookings</th><th>Attended</th><th>Last visit</th><th></th></tr></thead><tbody>
        ${rows.map(c => `<tr><td><strong>${esc(c.name)}</strong></td><td>${c.bookings}</td><td>${c.attended}</td><td>${c.last ? esc(fmtDay(c.last)) : "–"}</td><td>${c.junior ? '<span class="badge">Junior parent</span> ' : ""}${c.demo ? '<span class="badge you">Demo</span>' : ""}</td></tr>`).join("")}
      </tbody></table></section>
      ${note("<b>In Wix:</b> everyone who books becomes a <b>contact</b> with their booking history, plans and form answers. Contacts can be labelled (e.g. “Squad”, “Juniors”) and emailed in groups with Wix Email Marketing.")}`;
  }

  /* ---------- start ---------- */
  const start = location.hash.replace("#", "");
  go(views[start] ? start : "dashboard");
})();
