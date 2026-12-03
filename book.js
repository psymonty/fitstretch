/* FitStretch booking prototype – customer side */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const { money, fmtTime, fmtDay, fmtLong } = FS;
  const bellSvg = (color, cls = "") => `<svg class="${cls}" viewBox="0 0 608 790" style="--bell:${color}" aria-hidden="true"><use href="#bell"/></svg>`;
  const icon = {
    cal: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 2v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2H7Zm12 8H5v10h14V10Z"/></svg>',
    pin: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z"/></svg>',
    people: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM9 13c-3.3 0-7 1.7-7 4v3h14v-3c0-2.3-3.7-4-7-4Zm7 0c-.6 0-1.2.1-1.8.2A5 5 0 0 1 18 17v3h4v-3c0-2.3-3-4-6-4Z"/></svg>',
    coach: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0 2c-4.4 0-8 2.2-8 5v3h16v-3c0-2.8-3.6-5-8-5Z"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 10.4 3.5 2.1-.8 1.3L11 13V7h2v5.4Z"/></svg>'
  };

  /* ---------- menu ---------- */
  const toggle = $(".menu-toggle"), nav = $("#site-nav");
  toggle?.addEventListener("click", () => { const o = nav.classList.toggle("open"); toggle.setAttribute("aria-expanded", String(o)); });

  /* ---------- toast ---------- */
  let toastTimer;
  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 3800); }

  /* ---------- tabs ---------- */
  const tabs = $$('[role="tab"]');
  function showTab(id) {
    tabs.forEach(t => { const on = t.id === id; t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1; $("#" + t.getAttribute("aria-controls")).hidden = !on; });
    if (id === "tab-plans") renderPlans();
    if (id === "tab-mine") renderMine();
  }
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => showTab(t.id));
    t.addEventListener("keydown", e => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const n = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length]; n.focus(); showTab(n.id);
    });
  });

  /* ---------- timetable ---------- */
  const filters = { cls: "all", level: "all" };
  let weekOffset = 0;
  const DAY = 86400000;
  const mondayOf = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };

  /* Filters live in a panel: classes grouped by type, levels in a grid */
  const GROUPS = [
    ["Group training", "For everyone, from first session to regular lifter"],
    ["Competition preparation", "For lifters with a competition in mind"],
    ["Juniors", "Ages 8 to 17, with a parent or guardian"],
    ["Courses", "Book once for every date"]
  ];
  const LEVELS = [["all", "Any level"], ["Beginner", "Beginner"], ["Intermediate", "Intermediate"], ["Advanced", "Advanced"]];
  const shortName = s => s.name.replace("Kettlebell Sport ", "");
  const passes = (svc, f) => (f.cls === "all" || svc.id === f.cls) && (f.level === "all" || svc.level === f.level || svc.level === "All levels");
  const countFor = f => FS.upcoming().filter(s => { const v = FS.svc(s.serviceId); return passes(v, f) && (v.type !== "course" || FS.courseDates(v.id)[0].id === s.id); }).length;
  let draftF = null;

  function buildFilters() {
    const panel = $("#filter-panel");
    $("#filter-open").addEventListener("click", () => { draftF = { ...filters }; drawPanel(); panel.showModal(); });
    $("#fp-close").addEventListener("click", () => panel.close());
    panel.addEventListener("click", e => { if (e.target === panel) panel.close(); });
    $("#fp-reset").addEventListener("click", () => { draftF = { cls: "all", level: "all" }; drawPanel(); });
    $("#fp-apply").addEventListener("click", () => { Object.assign(filters, draftF); panel.close(); renderTimetable(); updateSummary(); });
    $("#filter-clear").addEventListener("click", () => { filters.cls = "all"; filters.level = "all"; renderTimetable(); updateSummary(); });
    updateSummary();
  }
  function updateSummary() {
    const cls = filters.cls === "all" ? "All classes" : shortName(FS.svc(filters.cls));
    const lvl = LEVELS.find(l => l[0] === filters.level)[1];
    $("#filter-summary").textContent = `${cls} · ${lvl}`;
    const active = filters.cls !== "all" || filters.level !== "all";
    $("#filter-open").classList.toggle("active", active);
    $("#filter-clear").hidden = !active;
  }
  function drawPanel() {
    const services = FS.state.services;
    const tile = (id, label, color, sub) => `<button type="button" class="fp-tile" data-cls="${id}" aria-pressed="${draftF.cls === id}">
        ${color ? `<svg viewBox="0 0 608 790" style="--bell:${color}" aria-hidden="true"><use href="#bell"/></svg>` : `<span class="fp-all" aria-hidden="true">All</span>`}
        <span><span class="fp-name">${esc(label)}</span>${sub ? `<span class="fp-sub">${esc(sub)}</span>` : ""}</span></button>`;
    const known = GROUPS.map(g => g[0]);
    const groups = [...GROUPS, ...[...new Set(services.map(s => s.category))].filter(c => !known.includes(c)).map(c => [c, ""])];
    $("#fp-body").innerHTML = `
      <section class="fp-section"><h3>Level</h3>
        <div class="fp-levels" role="group" aria-label="Level">${LEVELS.map(([v, l]) => `<button type="button" data-level="${v}" aria-pressed="${draftF.level === v}">${l}</button>`).join("")}</div></section>
      <section class="fp-section"><h3>Class</h3>
        <div class="fp-grid">${tile("all", "Full timetable", null, "Every class")}</div>
        ${groups.map(([g, d]) => { const list = services.filter(s => s.category === g); if (!list.length) return "";
          return `<div class="fp-group"><h4>${esc(g)}${d ? `<small>${esc(d)}</small>` : ""}</h4><div class="fp-grid">${list.map(s => tile(s.id, shortName(s), s.bell, s.level)).join("")}</div></div>`; }).join("")}
      </section>`;
    $$("[data-level]", $("#fp-body")).forEach(b => b.addEventListener("click", () => { draftF.level = b.dataset.level; drawPanel(); }));
    $$("[data-cls]", $("#fp-body")).forEach(b => b.addEventListener("click", () => { draftF.cls = b.dataset.cls; drawPanel(); }));
    const n = countFor(draftF);
    const btn = $("#fp-apply"); btn.textContent = n ? `Show ${n} upcoming session${n === 1 ? "" : "s"}` : "No sessions match"; btn.disabled = !n;
  }

  function renderTimetable() {
    const now = new Date();
    const wStart = new Date(mondayOf(now).getTime() + weekOffset * 7 * DAY);
    const wEnd = new Date(wStart.getTime() + 7 * DAY);
    $("#week-label").textContent = weekOffset === 0 ? "This week" : weekOffset === 1 ? "Next week" : `Week of ${wStart.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`;
    $("#week-prev").disabled = weekOffset <= 0;
    const lastSession = FS.state.sessions.reduce((m, s) => Math.max(m, new Date(s.start)), 0);
    $("#week-next").disabled = wEnd.getTime() > lastSession;

    const list = FS.state.sessions.filter(s => {
      const t = new Date(s.start); if (t < now || t < wStart || t >= wEnd || s.cancelled) return false;
      const svc = FS.svc(s.serviceId);
      if (svc.type === "course" && FS.courseDates(svc.id)[0].id !== s.id) return false;
      if (!passes(svc, filters)) return false;
      return true;
    }).sort((a, b) => new Date(a.start) - new Date(b.start));

    const out = $("#timetable");
    if (!list.length) { out.innerHTML = `<p class="empty">No sessions match these filters this week. Try another week or clear the filters.</p>`; return; }
    const byDay = {};
    list.forEach(s => { const k = new Date(s.start).toDateString(); (byDay[k] ||= []).push(s); });
    out.innerHTML = Object.entries(byDay).map(([k, ss]) => `
      <div class="day-group"><h3>${esc(fmtLong(k))}</h3>
        ${ss.map(s => {
          const svc = FS.svc(s.serviceId); const left = FS.spacesLeft(s); const pct = Math.round((1 - left / s.capacity) * 100);
          const end = new Date(new Date(s.start).getTime() + s.duration * 60000);
          const status = left === 0 ? `<span class="spaces full">Full<br><small>Join waitlist</small></span>` : `<span class="spaces ${left <= 2 ? "low" : ""}">${left} of ${s.capacity} left<span class="bar"><i style="width:${pct}%"></i></span></span>`;
          return `<button type="button" class="slot" data-session="${s.id}">
            <span class="time">${fmtTime(s.start)}<small>to ${fmtTime(end)}</small></span>
            ${bellSvg(svc.bell)}
            <span><span class="name">${esc(svc.name)}</span>
              <span class="meta"><span class="tag level-${esc(svc.level.split(" ")[0])}">${esc(svc.level)}</span>
              ${svc.membersOnly ? '<span class="tag members">Members</span>' : ""}
              ${svc.type === "course" ? `<span class="tag course">${FS.courseDates(svc.id).length}-week course</span>` : ""}
              ${svc.juniors ? '<span class="tag">Parent/guardian attends</span>' : ""}</span></span>
            ${status}</button>`;
        }).join("")}
      </div>`).join("");
    $$(".slot", out).forEach(b => b.addEventListener("click", () => openClass(b.dataset.session)));
  }
  $("#week-prev").addEventListener("click", () => { weekOffset = Math.max(0, weekOffset - 1); renderTimetable(); });
  $("#week-next").addEventListener("click", () => { weekOffset++; renderTimetable(); });

  /* ---------- sheet ---------- */
  const sheet = $("#sheet"), content = $("#sheet-content"), steps = $("#sheet-steps");
  $("#sheet-close").addEventListener("click", () => sheet.close());
  sheet.addEventListener("click", e => { if (e.target === sheet) sheet.close(); });
  function openSheet(html, stepLabel) {
    content.innerHTML = html; steps.textContent = stepLabel || "";
    if (!sheet.open) sheet.showModal();
    sheet.scrollTop = 0; content.scrollIntoView?.({ block: "start" });
    const first = content.querySelector("h2"); first?.setAttribute("tabindex", "-1"); first?.focus({ preventScroll: true }); sheet.scrollTop = 0;
  }

  /* ---------- class detail & tickets ---------- */
  let flow = null;
  function openClass(sessionId) {
    const s = FS.session(sessionId), svc = FS.svc(s.serviceId), left = FS.spacesLeft(s);
    const end = new Date(new Date(s.start).getTime() + s.duration * 60000);
    const plan = FS.usablePlanFor(svc.id);
    const me = FS.state.me;
    flow = { sessionId, ticket: null, qty: 1 };

    const tickets = [];
    if (svc.type === "course") tickets.push({ id: "course", name: "Course ticket", desc: `All ${FS.courseDates(svc.id).length} dates`, price: svc.price });
    else {
      if (svc.price != null) tickets.push({ id: "dropin", name: "Single session", desc: svc.juniors ? "Per junior. The parent or guardian attending doesn’t need a ticket." : "Pay as you go", price: svc.price });
      if (svc.trialPrice != null) tickets.push({ id: "trial", name: "First-session offer", desc: me.trialUsed ? "Already used on this account" : "New to FitStretch? Your first session is reduced.", price: svc.trialPrice, disabled: me.trialUsed, single: true });
      if (plan) { const p = FS.plan(plan.planId); tickets.push({ id: p.kind === "membership" ? "membership" : "pass", name: `Use your ${p.name}`, desc: plan.remaining === null ? "Included in your membership" : `${plan.remaining} session${plan.remaining === 1 ? "" : "s"} left`, price: 0, max: plan.remaining ?? 4 }); }
      else if (svc.membersOnly) tickets.push({ id: "members", name: "Squad members only", desc: "Book with a Competition Squad membership.", price: null, disabled: true, link: true });
    }
    const firstOk = tickets.find(t => !t.disabled);
    flow.ticket = firstOk?.id || null; flow.tickets = tickets;

    const datesHtml = svc.type === "course" ? `<div class="course-dates"><h4>Course dates</h4><ol>${FS.courseDates(svc.id).map(d => `<li>${fmtLong(d.start)}, ${fmtTime(d.start)}</li>`).join("")}</ol></div>` : "";

    const full = left === 0;
    const body = `
      <div class="sheet-body">
        ${bellSvg(svc.bell, "")}
        <h2 id="sheet-title">${esc(svc.name)}</h2>
        <ul class="facts">
          <li>${icon.cal}<span>${esc(fmtLong(s.start))}, ${fmtTime(s.start)} – ${fmtTime(end)}</span></li>
          <li>${icon.pin}<span>${esc(FS.LOCATION)}</span></li>
          <li>${icon.coach}<span>Coached by Alex Mauro</span></li>
          <li>${icon.people}<span>${full ? "Fully booked" : `${left} space${left === 1 ? "" : "s"} available`}</span></li>
        </ul>
        <p>${esc(svc.blurb)}</p>
        ${datesHtml}
        <details><summary style="font-size:1rem;padding:.6rem 2.5rem .6rem 0">What to bring and booking policy</summary>
          <p>Comfortable clothes, flat shoes or bare feet, chalk if you have it, and water. Bells are provided.</p>
          <p>Cancel or move your booking free of charge up to 24 hours before the session. Later cancellations aren’t refunded or credited.</p>
        </details>

        ${full ? waitlistHtml() : `
        <p class="section-label">Choose a ticket</p>
        <div class="tickets" role="radiogroup" aria-label="Tickets">
          ${tickets.map(t => `<label class="ticket ${t.disabled ? "disabled" : ""}">
            <input type="radio" name="ticket" value="${t.id}" ${t.disabled ? "disabled" : ""} ${t.id === flow.ticket ? "checked" : ""}>
            <span><span class="t-name">${esc(t.name)}</span><br><span class="t-desc">${esc(t.desc)}</span>
              ${t.link ? `<br><button type="button" class="btn-plain" data-goto-plans>See memberships</button>` : ""}</span>
            <span class="t-price">${t.price == null ? "" : t.price === 0 ? "Included" : money(t.price)}</span></label>`).join("")}
        </div>
        ${svc.type === "course" || !firstOk ? "" : `
        <p class="section-label">${svc.juniors ? "Juniors attending" : "How many people?"}</p>
        <div class="stepper" aria-label="Number of people"><button type="button" data-q="-1" aria-label="One fewer">−</button><span id="qty" aria-live="polite">1</span><button type="button" data-q="1" aria-label="One more">+</button></div>`}
        `}
      </div>
      ${full || !firstOk ? "" : `<div class="sheet-foot"><span class="total" id="detail-total"></span><button type="button" class="btn" id="to-details">Continue</button></div>`}`;
    openSheet(body, "Step 1 of 3 · Choose");

    $$("[data-goto-plans]", content).forEach(b => b.addEventListener("click", () => { sheet.close(); showTab("tab-plans"); }));
    if (full) { wireWaitlist(sessionId); return; }
    if (!firstOk) return;
    $$('input[name="ticket"]', content).forEach(r => r.addEventListener("change", () => { flow.ticket = r.value; flow.qty = 1; updateDetailTotal(); }));
    $$("[data-q]", content).forEach(b => b.addEventListener("click", () => {
      const t = flow.tickets.find(x => x.id === flow.ticket);
      const max = Math.min(left, t?.single ? 1 : (t?.max ?? 4), 4);
      flow.qty = Math.max(1, Math.min(max, flow.qty + Number(b.dataset.q))); updateDetailTotal();
    }));
    $("#to-details").addEventListener("click", detailsStep);
    updateDetailTotal();
  }
  function ticketPrice() { const t = flow.tickets.find(x => x.id === flow.ticket); return t ? (t.price || 0) * (t.id === "course" ? 1 : flow.qty) : 0; }
  function updateDetailTotal() {
    const q = $("#qty"); if (q) q.textContent = flow.qty;
    const tot = ticketPrice();
    const el = $("#detail-total"); if (el) el.innerHTML = `${tot ? money(tot) : "£0"}<small>${flow.qty > 1 ? flow.qty + " people" : "1 person"}</small>`;
  }

  /* ---------- waitlist ---------- */
  function waitlistHtml() {
    return `<p class="section-label">This session is full</p>
      <p>Join the waitlist and you’ll be emailed if a place opens up. You’ll have a few hours to claim it.</p>
      <form id="wl-form" class="form-grid" novalidate>
        <div class="two"><div class="field"><label for="wl-name">Name</label><input id="wl-name" autocomplete="name" value="${esc(FS.state.me.name)}"></div>
        <div class="field"><label for="wl-email">Email</label><input id="wl-email" type="email" autocomplete="email" value="${esc(FS.state.me.email)}"></div></div>
        <p class="error-msg" id="wl-err" role="alert"></p>
        <button class="btn" type="submit">Join the waitlist</button>
      </form>`;
  }
  function wireWaitlist(sessionId) {
    $("#wl-form").addEventListener("submit", e => {
      e.preventDefault();
      const n = $("#wl-name").value.trim(), em = $("#wl-email");
      if (!n || !em.value.trim() || !em.validity.valid) { $("#wl-err").textContent = "Add your name and a valid email."; return; }
      FS.joinWaitlist(sessionId, n, em.value.trim()); FS.state.me.name = n; FS.state.me.email = em.value.trim(); FS.save();
      sheet.close(); toast("You’re on the waitlist. We’ll email you if a place opens.");
    });
  }

  /* ---------- details form ---------- */
  function detailsStep() {
    const s = FS.session(flow.sessionId), svc = FS.svc(s.serviceId), me = FS.state.me;
    const n = flow.ticket === "course" ? 1 : flow.qty;
    const parts = Array.from({ length: n }, (_, i) => svc.juniors ? `
      <div class="participant"><h4>Junior ${n > 1 ? i + 1 : ""}</h4>
        <div class="two"><div class="field"><label for="p-name-${i}">Junior’s full name</label><input id="p-name-${i}" data-p="${i}" required></div>
        <div class="field"><label for="p-age-${i}">Age</label><input id="p-age-${i}" type="number" min="8" max="17" inputmode="numeric" required></div></div>
      </div>` : n > 1 ? `
      <div class="participant"><h4>Person ${i + 1}</h4>
        <div class="field"><label for="p-name-${i}">Full name</label><input id="p-name-${i}" data-p="${i}" ${i === 0 ? `value="${esc(me.name)}"` : ""} required></div>
      </div>` : "").join("");

    openSheet(`
      <form id="details-form" novalidate>
      <div class="sheet-body form-grid">
        <h2 id="sheet-title">Your details</h2>
        <div class="two">
          <div class="field"><label for="c-name">${svc.juniors ? "Parent or guardian’s name" : "Full name"}</label><input id="c-name" autocomplete="name" value="${esc(me.name)}" required></div>
          <div class="field"><label for="c-email">Email</label><input id="c-email" type="email" autocomplete="email" value="${esc(me.email)}" required></div>
        </div>
        <div class="field"><label for="c-phone">Mobile (for session changes)</label><input id="c-phone" type="tel" autocomplete="tel"></div>
        ${parts}
        ${svc.juniors ? `<label class="check-row"><input type="checkbox" id="c-guardian"> I’m the parent or legal guardian and I’ll stay for the whole session.</label>` : ""}
        <div class="field"><label for="c-exp">Kettlebell experience</label>
          <select id="c-exp"><option>New to kettlebells</option><option>I train with kettlebells</option><option>I’ve competed before</option></select></div>
        <div class="field"><label for="c-inj">Injuries or health conditions Alex should know about</label><textarea id="c-inj" rows="2" placeholder="Optional"></textarea></div>
        <label class="check-row"><input type="checkbox" id="c-health"> I’ve read and completed the <a href="#" id="parq-link">health questionnaire</a>${svc.juniors ? " for each junior" : ""}.</label>
        <label class="check-row"><input type="checkbox" id="c-privacy"> I agree to the privacy policy and booking terms.</label>
        <label class="check-row"><input type="checkbox" id="c-news"> Send me news about events and competitions (optional).</label>
        <p class="error-msg" id="details-err" role="alert"></p>
      </div>
      <div class="sheet-foot"><button type="button" class="btn-plain" id="back-1">Back</button><button type="submit" class="btn">Continue to payment</button></div>
      </form>`, "Step 2 of 3 · Details");

    $("#parq-link").addEventListener("click", e => { e.preventDefault(); alert("In the live site this opens the PAR-Q health questionnaire."); });
    $("#back-1").addEventListener("click", () => openClass(flow.sessionId));
    $("#details-form").addEventListener("submit", e => {
      e.preventDefault();
      const err = m => { $("#details-err").textContent = m; };
      const name = $("#c-name").value.trim(), email = $("#c-email");
      if (!name) return err("Add your name.");
      if (!email.value.trim() || !email.validity.valid) return err("Add a valid email address so we can send your confirmation.");
      const participants = [];
      for (let i = 0; i < n; i++) {
        const pn = $(`#p-name-${i}`);
        if (svc.juniors) {
          const age = Number($(`#p-age-${i}`).value);
          if (!pn.value.trim()) return err(`Add the name for junior ${i + 1}.`);
          if (!age || age < 8 || age > 17) return err("Juniors’ sessions are for ages 8 to 17.");
          participants.push({ name: pn.value.trim(), junior: true, age });
        } else participants.push({ name: pn ? pn.value.trim() || `Guest ${i + 1}` : name, junior: false });
      }
      if (svc.juniors && !$("#c-guardian").checked) return err("A parent or legal guardian needs to attend Juniors sessions.");
      if (!$("#c-health").checked) return err("Please confirm you’ve completed the health questionnaire.");
      if (!$("#c-privacy").checked) return err("Please agree to the privacy policy to book.");
      flow.customer = { name, email: email.value.trim(), phone: $("#c-phone").value.trim() };
      flow.participants = participants;
      payStep();
    });
  }

  /* ---------- payment (shared) ---------- */
  function checkout({ title, stepLabel, lines, subtotal, allowCodes, isPlan, back, payLabel, onPay, note }) {
    const codes = [];
    const totals = () => {
      let t = subtotal; const rows = [];
      codes.forEach(c => { const r = FS.checkCode(c, t, { isPlan }); if (r.ok) { t = Math.max(0, t - r.off); rows.push([r.label, -r.off]); } });
      return { t, rows };
    };
    openSheet(`
      <div class="sheet-body form-grid">
        <h2 id="sheet-title">${esc(title)}</h2>
        <div class="summary" id="summary"></div>
        ${allowCodes !== false ? `<div class="field"><label for="code">Discount code or gift card</label>
          <div class="code-row"><input id="code" autocomplete="off" placeholder="e.g. WELCOME10"><button type="button" class="btn btn-ghost btn-small" id="apply">Apply</button></div>
          <p class="error-msg" id="code-msg" role="status"></p></div>` : ""}
        <div class="fake-card" id="card-block">
          <p class="section-label" style="margin:0">Payment</p>
          <div class="field"><label for="card">Card number</label><input id="card" value="4242 4242 4242 4242" disabled></div>
          <div class="two"><div class="field"><label for="exp">Expiry</label><input id="exp" value="12 / 29" disabled></div><div class="field"><label for="cvc">CVC</label><input id="cvc" value="123" disabled></div></div>
          <p class="demo-note">Demo only. No card details are collected and nothing is charged.</p>
        </div>
        ${note || ""}
      </div>
      <div class="sheet-foot">${back ? `<button type="button" class="btn-plain" id="pay-back">Back</button>` : "<span></span>"}<button type="button" class="btn" id="pay"></button></div>`, stepLabel);

    function draw() {
      const { t, rows } = totals();
      $("#summary").innerHTML = lines.map(([l, a]) => `<div class="row"><span>${esc(l)}</span><span>${a == null ? "" : money(a)}</span></div>`).join("")
        + rows.map(([l, a]) => `<div class="row"><span>${esc(l)}</span><span>−${money(-a)}</span></div>`).join("")
        + `<div class="row total"><span>Total</span><span>${money(t)}</span></div>`;
      $("#pay").textContent = t > 0 ? `${payLabel || "Pay"} ${money(t)}` : "Confirm booking";
      $("#card-block").hidden = t === 0;
    }
    $("#apply")?.addEventListener("click", () => {
      const v = $("#code").value.trim().toUpperCase(); const msg = $("#code-msg");
      if (!v) return;
      if (codes.includes(v)) { msg.textContent = "Already applied."; return; }
      const r = FS.checkCode(v, totals().t, { isPlan });
      if (!r.ok) { msg.classList.remove("ok"); msg.textContent = r.msg || "That code isn’t recognised."; return; }
      codes.push(v); msg.classList.add("ok"); msg.textContent = `${r.label} applied.`; $("#code").value = ""; draw();
    });
    $("#pay-back")?.addEventListener("click", back);
    $("#pay").addEventListener("click", () => {
      const btn = $("#pay"); btn.disabled = true; btn.textContent = "Processing…";
      setTimeout(() => { try { onPay(codes, totals().t); } catch (e) { btn.disabled = false; draw(); toast(e.message); } }, 700);
    });
    draw();
  }

  function payStep() {
    const s = FS.session(flow.sessionId), svc = FS.svc(s.serviceId);
    const t = flow.tickets.find(x => x.id === flow.ticket);
    const n = flow.participants.length;
    const unit = t.price || 0;
    const lines = [[`${svc.name} · ${fmtDay(s.start)} ${fmtTime(s.start)}`, null], [`${t.name}${n > 1 ? " × " + n : ""}`, unit * (t.id === "course" ? 1 : n)]];
    checkout({
      title: "Review and pay", stepLabel: "Step 3 of 3 · Pay", lines, subtotal: unit * (t.id === "course" ? 1 : n),
      allowCodes: unit > 0, back: detailsStep,
      onPay: codes => {
        const b = FS.book({ sessionId: flow.sessionId, ticket: t.id, participants: flow.participants, customer: flow.customer, codes, health: true });
        confirmStep(b);
      }
    });
  }

  function confirmStep(b) {
    const s = FS.session(b.sessionId), svc = FS.svc(s.serviceId);
    openSheet(`
      <div class="sheet-body">
        <div class="confirm-hero">
          ${bellSvg(svc.bell)}
          <h2 id="sheet-title">You’re booked in!</h2>
          <p>Booking reference <span class="ref">${esc(b.ref)}</span></p>
          <p><strong>${esc(svc.name)}</strong><br>${esc(fmtLong(s.start))}, ${fmtTime(s.start)}<br>${b.participants.map(p => esc(p.name)).join(", ")}</p>
          <p>A confirmation is on its way to ${esc(b.customer.email)}.</p>
          <div class="actions">
            <button type="button" class="btn btn-sun" id="ics">Add to calendar</button>
            <button type="button" class="btn btn-ghost" id="go-mine">View my bookings</button>
          </div>
        </div>
      </div>`, "Booked");
    $("#ics").addEventListener("click", () => {
      const blob = new Blob([FS.ics(b)], { type: "text/calendar" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `fitstretch-${b.ref}.ics`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    });
    $("#go-mine").addEventListener("click", () => { sheet.close(); showTab("tab-mine"); });
    renderTimetable(); updateMineCount();
  }

  /* ---------- plans ---------- */
  function balanceChips(el) {
    const active = FS.myActivePlans();
    el.innerHTML = active.map(p => { const pl = FS.plan(p.planId); return `<span>${esc(pl.name)}: ${p.remaining === null ? "active until " + new Date(p.expires).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : p.remaining + " left"}</span>`; }).join("");
  }
  function renderPlans() {
    balanceChips($("#plan-balance"));
    $("#plan-cards").innerHTML = FS.state.plans.map(p => `
      <article class="card ${p.id === "p10" ? "featured" : ""}">
        <span class="kind">${p.kind === "membership" ? "Membership" : "Class pass"}</span>
        <h3>${esc(p.name)}</h3>
        <div class="price">${money(p.price)}<small>${p.kind === "membership" ? " / month" : ""}</small></div>
        ${p.sessions ? `<p style="margin:0;font-weight:600">${money(p.price / p.sessions)} per session</p>` : ""}
        <p style="color:var(--muted);margin:0">${esc(p.blurb)}</p>
        <button type="button" class="btn ${p.kind === "membership" ? "btn-sun" : ""}" data-buy="${p.id}">${p.kind === "membership" ? "Join" : "Buy pass"}</button>
      </article>`).join("");
    $$("[data-buy]").forEach(b => b.addEventListener("click", () => buyPlanFlow(b.dataset.buy)));
  }
  function buyPlanFlow(planId) {
    const p = FS.plan(planId), me = FS.state.me;
    openSheet(`
      <form id="plan-form" novalidate><div class="sheet-body form-grid">
        <h2 id="sheet-title">${esc(p.name)}</h2>
        <p>${esc(p.blurb)}</p>
        <div class="two"><div class="field"><label for="pl-name">Full name</label><input id="pl-name" autocomplete="name" value="${esc(me.name)}"></div>
        <div class="field"><label for="pl-email">Email</label><input id="pl-email" type="email" autocomplete="email" value="${esc(me.email)}"></div></div>
        <p class="error-msg" id="pl-err" role="alert"></p>
      </div>
      <div class="sheet-foot"><span class="total">${money(p.price)}<small>${p.kind === "membership" ? "per month, cancel anytime" : `valid ${p.validDays} days`}</small></span><button class="btn" type="submit">Continue</button></div></form>`, "Pass or membership");
    $("#plan-form").addEventListener("submit", e => {
      e.preventDefault();
      const n = $("#pl-name").value.trim(), em = $("#pl-email");
      if (!n || !em.value.trim() || !em.validity.valid) { $("#pl-err").textContent = "Add your name and a valid email."; return; }
      const customer = { name: n, email: em.value.trim() };
      checkout({
        title: "Review and pay", stepLabel: "Pay", lines: [[p.name + (p.kind === "membership" ? " (first month)" : ""), p.price]], subtotal: p.price, isPlan: true,
        back: () => buyPlanFlow(planId),
        onPay: () => {
          FS.buyPlan(planId, customer);
          openSheet(`<div class="sheet-body"><div class="confirm-hero">${bellSvg("#FFD84A")}<h2 id="sheet-title">${p.kind === "membership" ? "Welcome to the club!" : "Your pass is ready"}</h2>
            <p>${esc(p.name)} is now on your account. It’ll be offered automatically when you book a class it covers.</p>
            <div class="actions"><button type="button" class="btn" id="go-tt">Book a class</button></div></div></div>`, "Done");
          $("#go-tt").addEventListener("click", () => { sheet.close(); showTab("tab-timetable"); });
          renderPlans();
        }
      });
    });
  }

  /* ---------- gift cards ---------- */
  let giftAmt = 50;
  const amtWrap = $("#gift-amounts");
  [25, 50, 75, 100].forEach(a => {
    const b = document.createElement("button"); b.type = "button"; b.className = "pill"; b.textContent = money(a);
    b.setAttribute("aria-pressed", String(a === giftAmt));
    b.addEventListener("click", () => { giftAmt = a; $$(".pill", amtWrap).forEach(x => x.setAttribute("aria-pressed", String(x === b))); $("#gift-amt").textContent = money(a); });
    amtWrap.appendChild(b);
  });
  $("#g-to").addEventListener("input", e => { $("#gift-to-preview").textContent = e.target.value ? `For ${e.target.value}` : "For someone strong"; });
  $("#g-date").valueAsDate = new Date();
  $("#gift-form").addEventListener("submit", e => {
    e.preventDefault();
    const to = $("#g-to").value.trim(), em = $("#g-email"), from = $("#g-from").value.trim();
    if (!to || !from || !em.value.trim() || !em.validity.valid) { $("#gift-error").textContent = "Add the recipient’s name and email, and who it’s from."; return; }
    $("#gift-error").textContent = "";
    checkout({
      title: "Gift card", stepLabel: "Pay", lines: [[`${money(giftAmt)} gift card for ${to}`, giftAmt]], subtotal: giftAmt, allowCodes: false,
      onPay: () => {
        const code = FS.buyGiftCard({ amount: giftAmt, to, from, message: $("#g-msg").value, sendOn: $("#g-date").value });
        openSheet(`<div class="sheet-body"><div class="confirm-hero">${bellSvg("#EE5A0F")}<h2 id="sheet-title">Gift card sent</h2>
          <p>${esc(to)} will get an email with code <span class="ref">${esc(code)}</span> on the date you chose.</p>
          <p style="color:var(--muted)">In this demo you can use the code yourself at checkout.</p></div></div>`, "Done");
        $("#gift-form").reset(); $("#g-date").valueAsDate = new Date();
      }
    });
  });

  /* ---------- my bookings ---------- */
  function updateMineCount() {
    const n = FS.myBookings().filter(b => b.status === "confirmed" && new Date(FS.session(b.sessionId).start) > new Date()).length;
    const c = $("#mine-count"); c.textContent = n; c.hidden = !n;
  }
  function renderMine() {
    balanceChips($("#mine-balance"));
    const list = FS.myBookings();
    const el = $("#mine-list");
    if (!list.length) { el.innerHTML = `<p class="empty">No bookings yet. Book a session from the timetable and it’ll appear here, ready to move or cancel.</p>`; return; }
    el.innerHTML = list.map(b => {
      const s = FS.session(b.sessionId), svc = FS.svc(s.serviceId);
      const past = new Date(s.start) < new Date();
      const cancelled = b.status !== "confirmed";
      return `<article class="my-booking ${cancelled ? "cancelled" : ""}">
        <div><div class="when">${esc(fmtLong(s.start))}, ${fmtTime(s.start)}</div>
          <div>${esc(svc.name)} · ${b.participants.map(p => esc(p.name)).join(", ")}</div>
          <div style="color:var(--muted);font-size:.9rem">Ref ${esc(b.ref)} · ${cancelled ? (b.cancelledBy === "coach" ? "Session cancelled by FitStretch" : "Cancelled") : past ? "Completed" : b.rescheduledAt ? "Moved" : "Confirmed"}</div></div>
        <div class="btns">${!cancelled && !past ? `
          ${svc.type !== "course" ? `<button type="button" class="btn btn-small btn-ghost" data-move="${b.id}">Change date</button>` : ""}
          <button type="button" class="btn btn-small btn-ghost" data-cancel="${b.id}">Cancel</button>` : ""}</div>
      </article>`;
    }).join("");
    $$("[data-move]", el).forEach(x => x.addEventListener("click", () => moveFlow(x.dataset.move)));
    $$("[data-cancel]", el).forEach(x => x.addEventListener("click", () => cancelFlow(x.dataset.cancel)));
    updateMineCount();
  }
  function moveFlow(id) {
    const b = FS.state.bookings.find(x => x.id === id), cur = FS.session(b.sessionId), svc = FS.svc(cur.serviceId);
    const options = FS.upcoming().filter(s => s.serviceId === svc.id && s.id !== cur.id).slice(0, 8);
    openSheet(`<div class="sheet-body">
      <h2 id="sheet-title">Change date</h2>
      <p>Currently: <strong>${esc(fmtLong(cur.start))}, ${fmtTime(cur.start)}</strong>. Pick another ${esc(svc.name)} session.</p>
      <div class="tickets">${options.map(s => { const l = FS.spacesLeft(s); return `<label class="ticket ${l < b.participants.length ? "disabled" : ""}"><input type="radio" name="mv" value="${s.id}" ${l < b.participants.length ? "disabled" : ""}><span><span class="t-name">${esc(fmtLong(s.start))}</span><br><span class="t-desc">${fmtTime(s.start)}</span></span><span class="t-desc">${l ? l + " left" : "Full"}</span></label>`; }).join("") || "<p class='empty'>No other sessions available.</p>"}</div>
    </div><div class="sheet-foot"><span></span><button type="button" class="btn" id="do-move">Move booking</button></div>`, "Manage booking");
    $("#do-move").addEventListener("click", () => {
      const v = $('input[name="mv"]:checked', content); if (!v) { toast("Choose a new session first."); return; }
      try { FS.rescheduleBooking(id, v.value); sheet.close(); toast("Booking moved. A new confirmation is on its way."); renderMine(); renderTimetable(); } catch (e) { toast(e.message); }
    });
  }
  function cancelFlow(id) {
    const b = FS.state.bookings.find(x => x.id === id), s = FS.session(b.sessionId), svc = FS.svc(s.serviceId);
    const hrs = (new Date(s.start) - Date.now()) / 3600000;
    openSheet(`<div class="sheet-body">
      <h2 id="sheet-title">Cancel booking?</h2>
      <p><strong>${esc(svc.name)}</strong>, ${esc(fmtLong(s.start))} at ${fmtTime(s.start)}.</p>
      <p>${hrs < 24 ? "This session starts within 24 hours, so cancelling now won’t be refunded or credited." : b.ticket === "pass" ? "Your session will be credited back to your pass." : b.amount > 0 ? `You’ll be refunded ${money(b.amount)}.` : "Your place will be released."}</p>
    </div><div class="sheet-foot"><button type="button" class="btn-plain" id="keep">Keep booking</button><button type="button" class="btn" id="do-cancel">Cancel booking</button></div>`, "Manage booking");
    $("#keep").addEventListener("click", () => sheet.close());
    $("#do-cancel").addEventListener("click", () => { const out = FS.cancelBooking(id); sheet.close(); toast(out); renderMine(); renderTimetable(); });
  }

  /* ---------- start ---------- */
  buildFilters(); renderTimetable(); updateMineCount();
  const hash = location.hash.replace("#", "");
  if (["plans", "gift", "mine"].includes(hash)) showTab("tab-" + hash);
})();
