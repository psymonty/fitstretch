/* ===========================================================
   FitStretch – site script
   -----------------------------------------------------------
   CONTACT FORM SETUP (edit these two values):
   - formspreeId: create a free form at https://formspree.io,
     then paste the ID from its endpoint (https://formspree.io/f/XXXXXXX).
     Messages are then emailed to Alex directly from the page.
   - email: used instead if there is no Formspree ID. The form
     opens the visitor's email app with the message filled in.
   If both are empty, the form shows the message ready to copy
   and send on Instagram.
   =========================================================== */
const CONFIG = {
  formspreeId: "",
  email: "",
  instagram: "https://www.instagram.com/alexmauro.fitstretch/"
};

/* ---------- Mobile menu ---------- */
(() => {
  const toggle = document.querySelector(".menu-toggle");
  const nav = document.getElementById("site-nav");
  if (!toggle || !nav) return;
  const close = () => { nav.classList.remove("open"); toggle.setAttribute("aria-expanded", "false"); };
  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
  });
  nav.querySelectorAll("a").forEach(a => a.addEventListener("click", close));
  document.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
})();

/* ---------- Footer year ---------- */
document.getElementById("year").textContent = new Date().getFullYear();

/* ---------- Pace planner ---------- */
(() => {
  const el = id => document.getElementById(id);
  const lift = el("pace-lift"), minutesSel = el("pace-minutes"), repsIn = el("pace-reps"), switchIn = el("pace-switch");
  const outRpm = el("out-rpm"), outSpr = el("out-spr"), outHand = el("out-hand"), handWrap = el("out-hand-wrap");
  const splits = el("out-splits"), msg = el("pace-msg");
  const clock = el("clock"), clockReps = el("clock-reps"), btn = el("beeper-btn");

  let plan = null;
  let audio = null, running = false, startTime = 0, timer = null, nextBeep = 0, beepIndex = 0;

  const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

  function cellsFor(minutes) {
    // Ten markers for 10 and 5 minute sets, finer markers for short sets
    const totalSec = minutes * 60;
    const step = minutes >= 5 ? totalSec / 10 : minutes === 3 ? 20 : 10;
    const out = [];
    for (let t = step; t <= totalSec + 0.001; t += step) out.push(Math.round(t));
    return out;
  }

  function calc() {
    const minutes = Number(minutesSel.value);
    const reps = Math.round(Number(repsIn.value));
    if (!Number.isFinite(reps) || reps < 1 || reps > 400) {
      msg.textContent = "Enter a target between 1 and 400 reps.";
      return null;
    }
    msg.textContent = "";
    const totalSec = minutes * 60;
    const rpm = reps / minutes;
    const spr = totalSec / reps;
    const hasSwitch = switchIn.checked;

    outRpm.textContent = Number.isInteger(rpm) ? rpm : rpm.toFixed(1);
    outSpr.textContent = spr.toFixed(1);
    handWrap.hidden = !hasSwitch;
    outHand.textContent = reps % 2 === 0 ? reps / 2 : `${Math.ceil(reps / 2)}/${Math.floor(reps / 2)}`;

    const cells = cellsFor(minutes);
    const half = totalSec / 2;
    splits.innerHTML = cells.map(t => {
      const isSwitch = hasSwitch && t === Math.round(half);
      return `<li class="${isSwitch ? "switch" : ""}" data-t="${t}"><b>${Math.round(reps * t / totalSec)}</b><span>${fmt(t)}</span></li>`;
    }).join("");

    if (hasSwitch && lift.value !== "snatch") {
      msg.textContent = "Pink outline marks the halfway hand switch.";
    } else if (hasSwitch) {
      msg.textContent = "Snatch sets allow one hand switch. Pink outline marks halfway.";
    }
    return { minutes, reps, totalSec, spr, hasSwitch };
  }

  function update() {
    if (running) stop();
    plan = calc();
  }

  [lift, minutesSel, switchIn].forEach(i => i.addEventListener("change", update));
  repsIn.addEventListener("input", update);
  lift.addEventListener("change", () => {
    // Snatch and one-arm long cycle use a hand switch; two-bell jerk usually does not
    switchIn.checked = lift.value !== "jerk";
    update();
  });

  /* Beeper */
  function beep(at, freq = 880, dur = 0.08, gain = 0.25) {
    const osc = audio.createOscillator();
    const g = audio.createGain();
    osc.frequency.value = freq;
    osc.type = "square";
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(g).connect(audio.destination);
    osc.start(at);
    osc.stop(at + dur + 0.02);
  }

  function tick() {
    const now = audio.currentTime;
    const elapsed = now - startTime;
    // schedule beeps up to 0.25s ahead
    while (beepIndex < plan.reps && startTime + nextBeep < now + 0.25) {
      const at = startTime + nextBeep;
      const isSwitch = plan.hasSwitch && beepIndex + 1 === Math.ceil(plan.reps / 2);
      beep(at, isSwitch ? 1320 : 880, isSwitch ? 0.18 : 0.08);
      beepIndex++;
      nextBeep = beepIndex * plan.spr + plan.spr;
    }
    const shown = Math.min(elapsed, plan.totalSec);
    clock.textContent = fmt(shown);
    clockReps.textContent = Math.min(plan.reps, Math.floor(shown / plan.spr));
    splits.querySelectorAll("li").forEach(li => {
      const t = Number(li.dataset.t);
      li.classList.toggle("now", shown <= t && shown > t - (plan.totalSec / splits.children.length));
    });
    if (elapsed >= plan.totalSec) {
      beep(startTime + plan.totalSec + 0.05, 440, 0.6, 0.3);
      msg.textContent = `Set complete: ${plan.reps} reps in ${plan.minutes} minute${plan.minutes > 1 ? "s" : ""}.`;
      stop(true);
    }
  }

  function start() {
    plan = calc();
    if (!plan) return;
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    audio.resume();
    // 3-second count-in
    const countIn = 3;
    for (let i = 0; i < countIn; i++) beep(audio.currentTime + i, 660, 0.12, 0.2);
    startTime = audio.currentTime + countIn;
    beepIndex = 0;
    nextBeep = plan.spr;
    running = true;
    btn.textContent = "Stop beeper";
    msg.textContent = "Starting in 3 seconds. One beep per rep, a higher beep at the hand switch.";
    timer = setInterval(() => {
      if (audio.currentTime < startTime) { clock.textContent = `-${Math.ceil(startTime - audio.currentTime)}`; return; }
      tick();
    }, 100);
  }

  function stop(finished = false) {
    running = false;
    clearInterval(timer);
    btn.textContent = "Start pace beeper";
    if (!finished) { clock.textContent = "0:00"; clockReps.textContent = "0"; }
    splits.querySelectorAll(".now").forEach(li => li.classList.remove("now"));
    if (audio && !finished) { audio.close(); audio = null; }
  }

  btn.addEventListener("click", () => (running ? stop() : start()));
  plan = calc();
})();

/* ---------- Gallery lightbox ---------- */
(() => {
  const dialog = document.getElementById("lightbox");
  if (!dialog || typeof dialog.showModal !== "function") return;
  const img = dialog.querySelector("img");
  document.querySelectorAll(".gallery button").forEach(b => {
    b.addEventListener("click", () => {
      const thumb = b.querySelector("img");
      img.src = b.dataset.full;
      img.alt = thumb.alt;
      dialog.showModal();
    });
  });
  dialog.querySelector(".lightbox-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });
})();

/* ---------- Copy address ---------- */
(() => {
  const btn = document.getElementById("copy-address");
  const out = document.getElementById("copy-msg");
  const address = "Flow State Fit Club, 9 Clapham Park Road, London SW4 7ST";
  btn?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(address);
      out.textContent = "Address copied.";
    } catch {
      out.textContent = address;
    }
  });
})();

/* ---------- Contact form ---------- */
(() => {
  const form = document.getElementById("contact-form");
  const out = document.getElementById("form-msg");
  if (!form) return;

  const setMsg = (text, isError = false) => {
    out.textContent = text;
    out.classList.toggle("error", isError);
  };

  function composeText(data) {
    const interests = data.getAll("interest");
    return [
      `Hi Alex, I'm ${data.get("name")}.`,
      `Experience: ${data.get("experience")}`,
      interests.length ? `Interested in: ${interests.join(", ")}` : "",
      data.get("message") ? `\n${data.get("message")}` : "",
      `\nEmail: ${data.get("email")}`
    ].filter(Boolean).join("\n");
  }

  form.addEventListener("submit", async e => {
    e.preventDefault();
    const name = form.elements.name, email = form.elements.email;
    if (!name.value.trim()) { setMsg("Add your name so Alex knows who to reply to.", true); name.focus(); return; }
    if (!email.validity.valid || !email.value.trim()) { setMsg("Add a valid email address so Alex can reply.", true); email.focus(); return; }

    const data = new FormData(form);
    const existing = form.querySelector(".form-fallback");
    existing?.remove();

    if (CONFIG.formspreeId) {
      setMsg("Sending…");
      try {
        const res = await fetch(`https://formspree.io/f/${CONFIG.formspreeId}`, {
          method: "POST", body: data, headers: { Accept: "application/json" }
        });
        if (!res.ok) throw new Error();
        form.reset();
        setMsg("Message sent. Alex will reply by email.");
      } catch {
        setMsg("The message didn’t send. Check your connection and try again, or message Alex on Instagram.", true);
      }
      return;
    }

    const text = composeText(data);

    if (CONFIG.email) {
      const subject = encodeURIComponent("FitStretch enquiry");
      window.location.href = `mailto:${CONFIG.email}?subject=${subject}&body=${encodeURIComponent(text)}`;
      setMsg("Your email app should open with the message ready to send.");
      return;
    }

    // Fallback: show the message ready to copy for Instagram
    const box = document.createElement("div");
    box.className = "form-fallback";
    box.innerHTML = `<strong>Your message is ready.</strong> Copy it and send it to Alex on Instagram.
      <textarea rows="6" readonly></textarea>
      <button type="button" class="btn btn-small btn-sun">Copy message</button>
      <a href="${CONFIG.instagram}" target="_blank" rel="noopener" style="margin-left:.75rem">Open Instagram</a>`;
    box.querySelector("textarea").value = text;
    box.querySelector("button").addEventListener("click", async ev => {
      try { await navigator.clipboard.writeText(text); ev.target.textContent = "Copied"; }
      catch { box.querySelector("textarea").select(); }
    });
    form.appendChild(box);
    setMsg("");
  });
})();
