/* ShivDhara prototype — screens follow the "Shiv Kund (TIED Assignment 2)" Figma file.
   The "AI" is simulated: a fixed crowd curve plus simple rules ranks the slots.
   No model, no server, no real payment. Bookings live in this browser's localStorage. */
(() => {
  "use strict";

  // ---------- simulated data ----------
  const PRICE = 100, LOCKER = 50, MAX = 10, CAP = 10, HOLD_MIN = 10;
  const STORE = "shivdhara-proto-v2";
  const PERIODS = {             // 30 slots a day, start times in minutes
    early:     { from: 300,  to: 480 },
    morning:   { from: 480,  to: 720 },
    afternoon: { from: 720,  to: 960 },
    evening:   { from: 1020, to: 1260 }
  };
  const CROWD = { 5: 15, 6: 22, 7: 30, 8: 45, 9: 60, 10: 75, 11: 85, 12: 88, 13: 78, 14: 62, 15: 55, 16: 58, 17: 62, 18: 70, 19: 60, 20: 45 };
  const NEEDS = ["elderly", "children", "nostand", "wheelchair"];
  const TEXT = window.SHIVDHARA_TEXT;

  const days = Array.from({ length: 8 }, (_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i); return d; });
  const key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const byKey = k => days.find(d => key(d) === k) || days[1];
  const FULL_DAY = key(days.find(d => d.getDay() === 1));   // the coming Monday is fully booked
  const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const slotsIn = p => { const out = []; for (let m = PERIODS[p].from; m < PERIODS[p].to; m += 30) out.push(m); return out; };
  const periodOf = m => Object.keys(PERIODS).find(p => m >= PERIODS[p].from && m < PERIODS[p].to) || "early";
  const allSlots = () => Object.keys(PERIODS).flatMap(slotsIn);
  const factor = d => ({ 0: 1.15, 6: 1.1 }[d.getDay()] ?? 0.85);
  const crowd = (d, m, busy) => Math.min(100, Math.round(CROWD[Math.floor(m / 60)] * factor(d) * (busy && m >= 420 && m < 720 ? 1.6 : 1)));
  function isPast(d, m) { const n = new Date(); return key(d) === key(n) && m < n.getHours() * 60 + n.getMinutes() + 60; }
  function left(d, m) {
    if (key(d) === FULL_DAY) return 0;
    const v = CAP - Math.round(crowd(d, m) / 10) + (hash(key(d) + m) % 3) - 1;
    return Math.max(0, Math.min(CAP, v));
  }

  // ---------- state ----------
  const blank = () => ({ lang: "en", date: key(days[1]), party: 4, period: "early", slot: null, locker: true, agree: false, step: 1,
    pay: "upi", upiFailed: false, holdUntil: 0, booking: null, busy: false, moved: false, needs: [], pref: "early", planShown: false, qDate: key(days[1]) });
  let S = load();
  function load() {
    try { const raw = JSON.parse(localStorage.getItem(STORE)); if (raw) { const s = Object.assign(blank(), raw); if (!days.some(d => key(d) === s.date)) s.date = key(days[1]); return s; } } catch (e) {}
    return blank();
  }
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(S)); } catch (e) {} };

  // ---------- text + formats ----------
  const t = (k, v) => { let s = (TEXT[S.lang] || TEXT.en)[k] ?? TEXT.en[k] ?? k; if (v) for (const n in v) s = s.split("{" + n + "}").join(v[n]); return s; };
  const loc = () => (S.lang === "hi" ? "hi-IN" : "en-GB");
  const part = (d, o) => d.toLocaleDateString(loc(), o);
  const dLabel = d => `${part(d, { weekday: "short" })}, ${part(d, { day: "numeric" })} ${part(d, { month: "short" })}`;
  const clock = m => `${((Math.floor(m / 60) + 11) % 12) + 1}:${String(m % 60).padStart(2, "0")}`;
  const hiPart = m => (m < 720 ? "सुबह" : m < 960 ? "दोपहर" : "शाम");
  const fmt = m => (S.lang === "hi" ? `${hiPart(m)} ${clock(m)}` : `${clock(m)} ${m < 720 ? "AM" : "PM"}`);
  const range = m => (S.lang === "hi" ? `${hiPart(m)} ${clock(m)}–${clock(m + 30)}` : `${clock(m)}–${clock(m + 30)} ${m + 30 <= 720 ? "AM" : "PM"}`);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const total = () => S.party * PRICE + (S.locker ? LOCKER : 0);
  const bathers = n => (n === 1 ? t("bather1") : t("bathersN", { n }));

  // ---------- icons ----------
  const I = {
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    chev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    minus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    spark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2 7 7 3-7 3-2 7-2-7-7-3 7-3z"/></svg>',
    sparkLine: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 6.2L20 11l-6.2 1.8L12 19l-1.8-6.2L4 11l6.2-1.8zM19 3v4M17 5h4"/></svg>',
    calX: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4M10 13.5l4 4M14 13.5l-4 4"/></svg>',
    phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/></svg>',
    card: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h3"/></svg>',
    info: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
    warn: '<svg class="warnic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3L2 21h20z" fill="#0A0A0A"/><path d="M12 10v5M12 17.5v.5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg>',
    hourglass: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9"/></svg>',
    retry: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5"/></svg>',
    calPlus: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4M12 13v5M9.5 15.5h5"/></svg>',
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>',
    drop: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/></svg>',
    clockI: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    qrIcon: '<svg class="qr" viewBox="0 0 24 24" aria-hidden="true" fill="#fff"><path d="M3 3h7v7H3zM5 5v3h3V5zM14 3h7v7h-7zM16 5v3h3V5zM3 14h7v7H3zM5 16v3h3v-3zM14 14h2v2h-2zM18 14h3v2h-3zM14 18h3v3h-3zM19 18h2v3h-2z"/></svg>'
  };
  const mandala = `<svg viewBox="0 0 120 120" aria-hidden="true" fill="none" stroke="currentColor" stroke-width=".8">${
    Array.from({ length: 12 }, (_, i) => `<ellipse cx="60" cy="60" rx="56" ry="22" transform="rotate(${i * 15} 60 60)"/>`).join("")}<circle cx="60" cy="60" r="10" fill="currentColor" stroke="none"/></svg>`;
  const temple = `<svg class="art" viewBox="0 0 300 150" aria-hidden="true">
    <path d="M150 6v22" stroke="#fff" stroke-width="2"/><path d="M151 7l16 5-16 5z" fill="#fff"/>
    <path d="M150 26c-22 14-34 36-36 64h72c-2-28-14-50-36-64z" fill="#fff"/>
    <path d="M150 26c-6 18-8 40-8 64" stroke="#0A0A0A" stroke-width="1.5" fill="none"/><path d="M150 26c6 18 8 40 8 64" stroke="#0A0A0A" stroke-width="1.5" fill="none"/>
    <path d="M100 90c0-16 6-28 18-36 12 8 18 20 18 36z" fill="#d4d4d8"/><path d="M164 90c0-16 6-28 18-36 12 8 18 20 18 36z" fill="#d4d4d8"/>
    <path d="M138 90v-14a12 12 0 0 1 24 0v14z" fill="#0A0A0A"/><path d="M110 90v-9a8 8 0 0 1 16 0v9zM174 90v-9a8 8 0 0 1 16 0v9z" fill="#0A0A0A"/>
    <rect x="84" y="90" width="132" height="7" fill="#fff"/><rect x="74" y="97" width="152" height="7" fill="#e4e4e7"/><rect x="64" y="104" width="172" height="6" fill="#fff"/>
    <g stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"><path d="M40 122q10-6 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0"/><path d="M60 136q10-6 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0"/></g></svg>`;
  function qr(text, size = 84) {   // decorative pass code, not a scannable QR
    const n = 21, c = 100 / n; let r = "", h = hash(text);
    const fin = (x, y) => `<rect x="${x * c}" y="${y * c}" width="${7 * c}" height="${7 * c}"/><rect x="${(x + 1) * c}" y="${(y + 1) * c}" width="${5 * c}" height="${5 * c}" fill="#fff"/><rect x="${(x + 2) * c}" y="${(y + 2) * c}" width="${3 * c}" height="${3 * c}"/>`;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if ((x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12)) continue;
      h = Math.imul(h ^ (x * 31 + y), 2654435761) >>> 0; if (h % 2) r += `<rect x="${x * c}" y="${y * c}" width="${c}" height="${c}"/>`;
    }
    return `<svg class="qr" viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true" fill="#0A0A0A">${r}${fin(0, 0)}${fin(14, 0)}${fin(0, 14)}</svg>`;
  }

  // ---------- simulated AI ----------
  function quietestOn(d, slots) {
    return slots.filter(m => !isPast(d, m) && left(d, m) >= S.party).sort((a, b) => crowd(d, a) - crowd(d, b) || a - b);
  }
  function alternatives(fullKey) {   // nearest days first, the quietest open slot on each
    const i = days.findIndex(d => key(d) === fullKey);
    return days.map((d, j) => ({ d, dist: Math.abs(j - i) + (j < i ? 0.5 : 0) }))
      .filter(x => key(x.d) !== fullKey).sort((a, b) => a.dist - b.dist)
      .map(({ d }) => { const m = quietestOn(d, allSlots())[0]; return m == null ? null : { d, m }; })
      .filter(Boolean).slice(0, 3);
  }
  function planSuggestions() {
    const d = byKey(S.date);
    return quietestOn(d, slotsIn(S.pref)).slice(0, 3).map(m => ({ d, m }));
  }
  const altButton = (a, top) => { const n = left(a.d, a.m), quiet = crowd(a.d, a.m) < 50;
    return `<button type="button" class="alt${top ? " top" : ""}" data-alt="${key(a.d)}|${a.m}"><span><b>${esc(dLabel(a.d))} · ${range(a.m)}</b><small>${t(quiet ? "quietLeft" : "busyLeft", { n })}</small></span>${I.chev}</button>`; };

  // ---------- pieces of the booking page ----------
  const banner = title => `<section class="banner"><h1>${title}</h1>${mandala}</section>`;
  function stepsBar() {
    return `<ol class="steps" aria-label="Steps">${[1, 2, 3].map(n => `<li class="${S.step === n ? "on" : S.step > n ? "done" : ""}"${S.step === n ? ' aria-current="step"' : ""}><i>${S.step > n ? I.check : n}</i>${t("step" + n)}</li>`).join("")}</ol>`;
  }
  function dateChips(attr, sel, markFull) {
    return `<div class="dates" role="group" aria-label="${t("date")}">${days.map(d => { const k = key(d), full = markFull && k === FULL_DAY;
      return `<button type="button" class="dchip${full ? " full" : ""}" ${attr}="${k}" aria-pressed="${sel === k}" aria-label="${esc(dLabel(d))}${full ? ", " + t("full") : ""}"><small>${part(d, { weekday: "short" })}</small><b>${part(d, { day: "numeric" })}</b><small>${full ? t("full") : part(d, { month: "short" })}</small></button>`; }).join("")}</div>`;
  }
  const counter = () => `<div class="counter"><button type="button" data-party="-1" aria-label="${t("fewer")}" ${S.party <= 1 ? "disabled" : ""}>${I.minus}</button><output aria-live="polite">${S.party}</output><button type="button" data-party="1" aria-label="${t("more")}" ${S.party >= MAX ? "disabled" : ""}>${I.plus}</button><span class="muted">${t("people")}</span></div>`;

  function cardDate() {
    return `<section class="card"><h2 class="h3">${t("date")}</h2>${dateChips("data-date", S.date, true)}
      <span class="label">${t("bathers")}</span>${counter()}
      <p class="small muted" style="margin-top:10px">${t("perBooking", { p: PRICE })}</p>
      <div class="note"><b>${t("beforeTitle")}</b><ul><li>${t("before1")}</li><li>${t("before2")}</li><li>${t("before3")}</li></ul></div></section>`;
  }
  function cardSlot() {
    const d = byKey(S.date);
    if (S.date === FULL_DAY) {
      return `<section class="card"><h2 class="h3">${t("timeSlot")}</h2>
        <div class="empty">${I.calX}<h3>${t("noSlotsT", { d: esc(dLabel(d)) })}</h3><p>${t("noSlotsP", { n: S.party })}</p></div>
        <div class="aibox"><span class="aitag">${I.spark}${t("aiSuggests")}</span>${alternatives(FULL_DAY).map((a, i) => altButton(a, i === 0)).join("")}<p class="simnote">${t("simulated")}</p></div></section>`;
    }
    return `<section class="card"><h2 class="h3">${t("timeSlot")}</h2>
      <div class="grid2" role="group" aria-label="${t("timeSlot")}">${Object.keys(PERIODS).map(p => `<button type="button" class="opt" data-period="${p}" aria-pressed="${S.period === p}"><b>${t("p_" + p)}</b><small>${t("r_" + p)}</small></button>`).join("")}</div>
      <p class="hint">${t("timesNote")}</p>
      <div class="grid2">${slotsIn(S.period).map(m => { const past = isPast(d, m), n = past ? 0 : left(d, m), off = past || n === 0;
        const sub = past ? t("closed") : n === 0 ? t("full") : n <= 2 ? `<span class="warn">${t("onlyLeft", { n })}</span>` : t("left", { n });
        return `<button type="button" class="opt slot" data-slot="${m}" aria-pressed="${S.slot === m}" ${off ? "disabled" : ""}><b>${range(m)}</b><small>${sub}</small></button>`; }).join("")}</div></section>`;
  }
  function cardReview(withPay) {
    const d = byKey(S.date), ready = S.slot != null && S.agree;
    return `<section class="card"><h2 class="h3">${t("step3")}</h2>
      <div class="rows"><div class="r"><span>${t("date")}</span><b>${esc(dLabel(d))}</b></div>
        <div class="r"><span>${t("timeSlot")}</span><b>${S.slot != null ? range(S.slot) : "—"}</b></div>
        <div class="r"><span>${t("bathers")}</span><b>${S.party} × ₹${PRICE}</b></div>
        <div class="r"><span>${t("locker")}</span><b>${S.locker ? "₹" + LOCKER : "—"}</b></div>
        <div class="r total"><span>${t("total")}</span><b>₹${total()}</b></div></div>
      <button type="button" class="toggle" role="checkbox" aria-checked="${S.locker}" data-act="locker"><span class="check">${I.check}</span><span class="tx"><b>${t("addLocker")}</b><small>${t("lockerSub")}</small></span><span class="pr">+₹${LOCKER}</span></button>
      <button type="button" class="agree" role="checkbox" aria-checked="${S.agree}" data-act="agree"><span class="check">${I.check}</span><span>${t("agree")}</span></button>
      ${withPay ? `<div style="margin-top:16px"><button type="button" class="btn" data-act="pay" aria-disabled="${!ready}">${t("payN", { t: total() })}</button></div>` : ""}</section>`;
  }

  // ---------- screens ----------
  const wide = () => matchMedia("(min-width:700px)").matches;
  const views = {
    home() {
      const b = S.booking;
      return `<div class="stack homegrid">
        ${b ? `<button type="button" class="card nextbath wide" data-act="showpass" style="text-align:left;width:100%"><span><span class="eyebrow">${t("nextBath")}</span>
            <h2>${esc(dLabel(byKey(b.date)))}</h2><div class="tm">${range(b.slot)}</div>
            <div class="small muted">${bathers(b.party)}${b.locker ? " · " + t("lockerTag") : ""} · ${esc(b.id)}</div>
            <span class="pill"><i>${I.check}</i>${t("offline")}</span></span>${qr(b.id)}</button>` : ""}
        <section class="hero wide">${temple}<span class="eyebrow">${t("eyebrow")}</span><h1>${t("kund")}</h1><p>${t("region")}</p>
          <a class="btn inverse" href="#/book">${I.drop}${t("bookSlot")}</a><a class="btn outline-w" href="#/plan">${I.sparkLine}${t("planAI")}</a></section>
        <div class="card nextat"><span><span class="eyebrow">${t("nextAtTemple")}</span><b>${t("abhishek")}</b></span><span class="timechip">${fmt(360)}</span></div>
        <a class="card linkcard" href="#/updates"><span class="ic">${I.clockI}</span><span class="tx"><b>${t("quietCard")}</b><span class="small muted">${t("quietCardSub")}</span></span><svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></a>
      </div>`;
    },

    book() {
      if (wide()) {
        const left = `${cardDate()}${cardSlot()}`;
        return `${banner(t("bookTitle"))}<div class="split" style="margin-top:16px"><div class="stack">${left}</div><div class="side">${cardReview(true)}</div></div>`;
      }
      const body = S.step === 1 ? cardDate() : S.step === 2 ? cardSlot() : cardReview(false);
      const ready = S.slot != null && S.agree;
      const backBtn = `<button type="button" class="icbtn" data-act="stepback" aria-label="${t("back")}">${I.back}</button>`;
      const bar = S.step === 1 ? `<button type="button" class="btn" data-act="next">${t("continue")}</button>`
        : S.step === 2 ? `${backBtn}${S.date === FULL_DAY ? "" : `<button type="button" class="btn" data-act="next" aria-disabled="${S.slot == null}">${t("continue")}</button>`}`
        : `${backBtn}<button type="button" class="btn" data-act="pay" aria-disabled="${!ready}">${t("payN", { t: total() })}</button>`;
      return `${banner(t("bookTitle"))}${stepsBar()}${body}<div class="actionbar">${bar}</div>`;
    },

    plan() {
      const sug = S.planShown ? planSuggestions() : null, d = byKey(S.date);
      const careful = S.needs.some(n => n !== "children");
      const conf = d.getDay() === 1 ? "low" : d.getDay() === 0 || d.getDay() === 6 ? "medium" : "high";
      return `${banner(t("planTitle"))}<div class="split" style="margin-top:16px"><div class="stack">
        <section class="card"><p class="muted small" style="margin-bottom:6px">${t("planIntro")}</p>
          <span class="label">${t("date")}</span>${dateChips("data-pdate", S.date, false)}
          <span class="label">${t("bathers")}</span>${counter()}
          <span class="label">${t("needs")}</span><div class="chips">${NEEDS.map(n => `<button type="button" class="chip" data-need="${n}" aria-pressed="${S.needs.includes(n)}">${t("need_" + n)}</button>`).join("")}</div>
          <p class="small muted" style="margin-top:8px">${t("needsNote")}</p>
          <span class="label">${t("prefTime")}</span><div class="grid2">${Object.keys(PERIODS).map(p => `<button type="button" class="opt" data-pref="${p}" aria-pressed="${S.pref === p}"><b>${t("p_" + p)}</b><small>${t("r_" + p)}</small></button>`).join("")}</div>
          <div style="margin-top:16px"><button type="button" class="btn" data-act="suggest">${I.sparkLine}${t("suggest")}</button></div></section></div>
        <div class="side">${sug ? `<section class="card" aria-live="polite"><div class="aibox">
            <span class="aitag">${I.spark}${t("aiSuggests")}</span>
            ${sug.length ? sug.map((a, i) => altButton(a, i === 0)).join("") : `<p class="small">${t("noneFound")}</p>`}
            <p class="simnote">${t("simulated")}</p></div>
          ${sug.length ? `<div class="why"><b>${t("whyT")}</b><span>· ${t("why_quiet")}</span>${careful ? `<span>· ${t("why_access")}</span>` : ""}${conf === "low" ? `<span>· ${t("why_mon")}</span>` : ""}</div>
          <p style="margin-top:10px"><span class="conf">${t("conf", { c: t("c_" + conf) })}</span></p>
          <p class="small muted" style="margin-top:10px">${t("forecastNote")}</p>` : ""}</section>` : ""}</div></div>`;
    },

    updates() {
      const b = S.booking, qd = byKey(S.qDate), mon = S.qDate === FULL_DAY || qd.getDay() === 1;
      const rows = mon ? [[t("allDay"), "vbusy"]] : [["5:00–8:00", "quiet"], ["8:00–1:00", "busy"], ["1:00–4:00", "quiet"], ["5:00–9:00", "busy"]];
      let visit = `<section class="card"><h2 class="h3">${t("todayVisit")}</h2><p class="muted">${t("noBookingYet")}</p><div style="margin-top:12px"><a class="btn" href="#/book">${t("bookSlot")}</a></div></section>`;
      if (b) {
        const d = byKey(b.date), next = nextQuiet(d, b.slot);
        visit = `<section class="card stack"><h2 class="h3" style="margin:0">${t("todayVisit")}</h2>
          <div><b>${esc(dLabel(d))} · ${range(b.slot)}</b><div class="small muted">${bathers(b.party)} · ${esc(b.id)}</div></div>
          ${S.moved ? `<p class="okmsg" role="status">${t("moved", { t: range(b.slot) })}</p>` : ""}
          <button type="button" class="switchrow" role="switch" aria-checked="${S.busy}" data-act="busy"><span><b>${t("simBusy")}</b><br><span class="small muted">${t("simBusySub")}</span></span><span class="switch"></span></button>
          ${S.busy ? `<div class="alert" role="alert"><b>${t("alertT")}</b><span>${t("alertP", { t: fmt(b.slot) })}</span>
            ${next != null ? `<button type="button" class="btn" data-act="move" data-to="${next}">${t("moveTo", { t: range(next) })}</button>` : ""}
            <button type="button" class="btn ghost" data-act="report">${t("reportT")}</button></div>` : ""}</section>`;
      }
      return `${banner(t("updatesTitle"))}<div class="split" style="margin-top:16px"><div class="stack">${visit}
        <section class="card tt"><h2 class="h3">${t("quietTitle")}</h2><p class="small muted">${t("quietNote")}</p>
          <div style="margin-top:12px">${dateChips("data-qdate", S.qDate, false)}</div>
          <div class="rows">${rows.map(([tm, l]) => `<div class="r"><span>${tm}</span>${l === "quiet" ? `<b>${t("l_quiet")}</b>` : `<em>${t("l_" + l)}</em>`}</div>`).join("")}</div></section></div>
        <div class="side"><section class="card"><h2 class="h3">${t("reportT")}</h2><p class="small muted" style="margin-bottom:12px">${t("reportNote")}</p><button type="button" class="btn ghost" data-act="report">${t("reportQ")}</button></section></div></div>`;
    },

    more() {
      return `${banner(t("moreTitle"))}<div class="stack" style="margin-top:16px;max-width:640px">
        <section class="card"><h2 class="h3">${t("langLabel")}</h2><div class="seg"><button type="button" data-lang="en" lang="en">English</button><button type="button" data-lang="hi" lang="hi">हिन्दी</button></div></section>
        <section class="card"><h2 class="h3">${t("aboutT")}</h2><p class="small muted">${t("aboutP")}</p></section>
        <button type="button" class="btn ghost" data-act="reset">${t("reset")}</button></div>`;
    }
  };

  function nextQuiet(d, from) {   // first open slot after the event clears (noon) that is not crowded
    const later = allSlots().filter(m => m >= Math.max(from + 60, 720) && !isPast(d, m) && left(d, m) >= S.party);
    return later.find(m => crowd(d, m, true) < 70) ?? later[0] ?? null;
  }

  // ---------- sheets ----------
  const sheet = document.getElementById("sheet"), scrim = document.getElementById("scrim");
  let sheetKind = null, holdTimer = null;
  const sheets = {
    pay() {
      const d = byKey(S.date);
      return `<h2>${t("payTitle")}</h2><div class="rows">
        <div class="r"><span>${t("date")}</span><b>${esc(dLabel(d))}</b></div><div class="r"><span>${t("timeSlot")}</span><b>${range(S.slot)}</b></div>
        <div class="r"><span>${t("bathers")}</span><b>${S.party} × ₹${PRICE}</b></div><div class="r"><span>${t("locker")}</span><b>${S.locker ? "₹" + LOCKER : "—"}</b></div>
        <div class="r total"><span>${t("total")}</span><b>₹${total()}</b></div></div>
        <span class="label">${t("payWith")}</span>
        <div class="seg"><button type="button" data-paywith="upi" aria-pressed="${S.pay === "upi"}">${I.phone}${t("upi")}</button><button type="button" data-paywith="card" aria-pressed="${S.pay === "card"}">${I.card}${t("card")}</button></div>
        <p class="info">${I.info}${t("testBuild")}</p>
        <div class="stack" style="gap:8px"><button type="button" class="btn" data-act="dopay">${t("payN", { t: total() })}</button><button type="button" class="btn ghost" data-act="close">${t("cancel")}</button></div>`;
    },
    fail() {
      return `<div class="center">${I.warn}<h2>${t("failT")}</h2><p class="small muted">${t("failP")}</p></div>
        <div class="hold">${I.hourglass}<span class="tx"><b>${t("held")}</b><small>${esc(dLabel(byKey(S.date)))} · ${range(S.slot)}</small></span><time id="hold" aria-live="off">10:00</time></div>
        <div class="stack" style="gap:8px"><button type="button" class="btn" data-act="retry">${I.retry}${t("tryUPI")}</button><button type="button" class="btn ghost" data-act="paycard">${I.card}${t("payCard")}</button></div>
        <button type="button" class="textbtn" data-act="cancelbooking">${t("cancelBooking")}</button>`;
    },
    booked() {
      const b = S.booking, d = byKey(b.date);
      return `<div class="center"><div class="bigtick">${I.check}</div><h2>${t("bookedT")}</h2><p class="small muted">${t("bookedP")}</p></div>
        <div class="pass"><div class="top"><div><div class="k">${t("pass")}</div><div class="id">${esc(b.id)}</div></div>${I.qrIcon}</div>
          <dl><div><dt class="k">${t("date")}</dt><dd>${esc(dLabel(d))}</dd></div><div><dt class="k">${t("timeSlot")}</dt><dd>${range(b.slot)}</dd></div>
          <div><dt class="k">${t("bathers")}</dt><dd>${b.party}${b.locker ? " · " + t("lockerTag") : ""}</dd></div><div><dt class="k">${t("total")}</dt><dd>₹${b.total}</dd></div></dl></div>
        <div class="row2"><button type="button" class="btn ghost" data-act="cal">${I.calPlus}${t("addCal")}</button><a class="btn ghost" href="https://www.google.com/maps/search/?api=1&query=Shiv+Kund+Sohna" target="_blank" rel="noopener">${I.pin}${t("directions")}</a></div>
        <div style="margin-top:8px"><button type="button" class="btn" data-act="done">${t("done")}</button></div>`;
    },
    report() {
      return `<h2>${t("reportT")}</h2><p class="small muted" style="margin-bottom:12px">${t("reportQ")}</p>
        <div class="chips" style="margin-bottom:16px">${["quiet", "busy", "vbusy"].map(l => `<button type="button" class="chip" data-level="${l}" aria-pressed="${S.level === l}">${t("l_" + l)}</button>`).join("")}</div>
        <p class="small muted" style="margin-bottom:12px">${t("reportNote")}</p>
        <button type="button" class="btn" data-act="sendreport" aria-disabled="${!S.level}">${t("sendReport")}</button>`;
    }
  };
  function openSheet(kind) {
    sheetKind = kind; sheet.innerHTML = sheets[kind](); sheet.hidden = scrim.hidden = false;
    sheet.setAttribute("aria-label", sheet.querySelector("h2")?.textContent || "");
    clearInterval(holdTimer);
    if (kind === "fail") { const tick = () => { const s = Math.max(0, Math.round((S.holdUntil - Date.now()) / 1000)), el = document.getElementById("hold"); if (el) el.textContent = `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; }; tick(); holdTimer = setInterval(tick, 1000); }
    (sheet.querySelector(".btn") || sheet).focus();
  }
  function closeSheet() { sheetKind = null; sheet.hidden = scrim.hidden = true; sheet.innerHTML = ""; clearInterval(holdTimer); }
  scrim.addEventListener("click", () => { if (sheetKind !== "fail") closeSheet(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && sheetKind && sheetKind !== "fail") closeSheet(); });

  // ---------- render ----------
  const main = document.getElementById("main");
  let toastT;
  function toast(msg) { const el = document.getElementById("toast"); el.textContent = msg; el.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("show"), 2800); }
  const route = () => { const r = location.hash.replace(/^#\/?/, ""); return views[r] ? r : "home"; };
  function render(focus) {
    const r = route();
    document.documentElement.lang = S.lang;
    document.body.classList.toggle("booking", r === "book" && !wide());
    main.innerHTML = views[r]();
    document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll("[data-lang]").forEach(el => el.setAttribute("aria-pressed", el.dataset.lang === S.lang));
    document.querySelectorAll("[data-tab]").forEach(el => el.removeAttribute("aria-current"));
    document.querySelectorAll(`[data-tab="${r}"]`).forEach(el => el.setAttribute("aria-current", "page"));
    document.title = `ShivDhara · ${main.querySelector("h1")?.textContent || "Shiv Kund"}`;
    if (sheetKind) sheet.innerHTML = sheets[sheetKind]();
    if (focus) { window.scrollTo(0, 0); main.focus({ preventScroll: true }); }
    save();
  }
  window.addEventListener("hashchange", () => { closeSheet(); render(true); });
  matchMedia("(min-width:700px)").addEventListener("change", () => render());

  function confirmBooking() {
    const id = "SK" + (100000 + hash(S.date + S.slot + Date.now()) % 900000);
    S.booking = { id, date: S.date, slot: S.slot, party: S.party, locker: S.locker, total: total(), method: S.pay };
    S.step = 1; S.slot = null; S.agree = false; S.upiFailed = false; S.busy = false; S.moved = false; S.needs = []; S.planShown = false;
    openSheet("booked"); render();
  }

  // ---------- interactions ----------
  document.addEventListener("click", e => {
    const el = e.target.closest("button"); if (!el) return;
    const ds = el.dataset;
    if (ds.lang) { S.lang = ds.lang; render(); return toast(t("langSet")); }
    if (ds.date) { S.date = ds.date; S.slot = null; return render(); }
    if (ds.pdate) { S.date = ds.pdate; S.slot = null; return render(); }
    if (ds.qdate) { S.qDate = ds.qdate; return render(); }
    if (ds.party) { S.party = Math.min(MAX, Math.max(1, S.party + +ds.party)); if (S.slot != null && left(byKey(S.date), S.slot) < S.party) S.slot = null; return render(); }
    if (ds.period) { S.period = ds.period; return render(); }
    if (ds.pref) { S.pref = ds.pref; return render(); }
    if (ds.need) { S.needs = S.needs.includes(ds.need) ? S.needs.filter(n => n !== ds.need) : [...S.needs, ds.need]; return render(); }
    if (ds.slot) { const m = +ds.slot, n = left(byKey(S.date), m); if (n < S.party) return toast(t("tooFew", { n })); S.slot = m; return render(); }
    if (ds.alt) { const [k, m] = ds.alt.split("|"); S.date = k; S.slot = +m; S.period = periodOf(+m); S.step = 2; if (location.hash !== "#/book") location.hash = "#/book"; else render(); return; }
    if (ds.paywith) { S.pay = ds.paywith; return openSheet("pay"); }
    if (ds.level) { S.level = ds.level; return openSheet("report"); }
    switch (ds.act) {
      case "next":
        if (S.step === 2 && S.slot == null) return toast(t("pickSlotFirst"));
        S.step = Math.min(3, S.step + 1); if (S.step === 2 && S.slot != null) S.period = periodOf(S.slot); window.scrollTo(0, 0); return render();
      case "stepback": S.step = Math.max(1, S.step - 1); window.scrollTo(0, 0); return render();
      case "locker": S.locker = !S.locker; return render();
      case "agree": S.agree = !S.agree; return render();
      case "pay":
        if (S.slot == null) return toast(t("pickSlotFirst"));
        if (!S.agree) return toast(t("agreeFirst"));
        return openSheet("pay");
      case "dopay":
        if (S.pay === "upi" && !S.upiFailed) { S.upiFailed = true; S.holdUntil = Date.now() + HOLD_MIN * 60000; save(); return openSheet("fail"); }
        return confirmBooking();
      case "retry": return confirmBooking();
      case "paycard": S.pay = "card"; return confirmBooking();
      case "cancelbooking": S.slot = null; S.agree = false; S.upiFailed = false; S.step = 1; closeSheet(); render(); return toast(t("released"));
      case "close": return closeSheet();
      case "done": closeSheet(); if (location.hash !== "#/home") location.hash = "#/home"; else render(); return;
      case "cal": return toast(t("calToast"));
      case "showpass": return openSheet("booked");
      case "suggest": S.planShown = true; render(); main.querySelector(".side .card")?.scrollIntoView({ behavior: "smooth", block: "nearest" }); return;
      case "busy": S.busy = !S.busy; S.moved = false; return render();
      case "move": S.booking.slot = +ds.to; S.busy = false; S.moved = true; render(); return toast(t("moved", { t: range(+ds.to) }));
      case "report": S.level = null; return openSheet("report");
      case "sendreport": if (!S.level) return; closeSheet(); return toast(t("thanks"));
      case "reset": { const lang = S.lang; localStorage.removeItem(STORE); S = blank(); S.lang = lang; closeSheet(); toast(t("resetDone")); if (location.hash !== "#/home") location.hash = "#/home"; else render(); return; }
    }
  });

  if (!location.hash) location.replace("#/home");
  render(false);
})();
