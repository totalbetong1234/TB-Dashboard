// TB Dashbord v0.1.0 – Trimble Connect prosjekt-extension (egen fane i prosjektmenyen), Total Betong.
// Forslag til dashbord. Tallene kommer fra øyeblikksbildet TB Planlegging lagrer i nettleseren
// (samme github.io-adresse). Finnes det ikke, vises tydelig merkede eksempeldata.
// All behandling skjer i nettleseren. Ingen data sendes ut av Trimble Connect.

const MENU_CMD = "tb_dashboard";
const STATUS = [
  ["stopt", "Støpt", "#2ea043"],
  ["planlagt", "Planlagt", "#da212c"],
  ["gjenstar", "Gjenstår", "#0063a3"],
];
const SCOL = Object.fromEntries(STATUS.map(([k, , c]) => [k, c]));
const SNAME = Object.fromEntries(STATUS.map(([k, n]) => [k, n]));

const el = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const natural = (a, b) => String(a).localeCompare(String(b), "no", { numeric: true });
const nf0 = new Intl.NumberFormat("no-NO", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("no-NO", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const pad = (n) => String(n).padStart(2, "0");
const DAYS = ["søn", "man", "tir", "ons", "tor", "fre", "lør"];

let api = null, project = null, rows = [], source = "demo";

// ---------- datoer ----------
function parseDate(v) {
  if (v === undefined || v === null || String(v).trim() === "" || String(v).trim() === "--") return null;
  if (typeof v === "number" || /^\d{9,}$/.test(String(v))) { let n = Number(v); if (n < 1e11) n *= 1000; const d = new Date(n); return isNaN(d) ? null : d; }
  const s = String(v).trim();
  let m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(s); if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
  m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  const t = Date.parse(s); return isNaN(t) ? null : new Date(t);
}
const day0 = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const mondayOf = (d) => addDays(day0(d), -((d.getDay() || 7) - 1));
const fmtDate = (d) => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
const fmtShort = (d) => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}`;
function isoWeek(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dd = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - dd);
  const y = t.getUTCFullYear();
  return { y, w: Math.ceil(((t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7) };
}
const TODAY = () => day0(new Date());

// ---------- data ----------
// Rad: { vol, del, ms (Date|null), date (Date|null: Støpe dato ellers Planlagt), status }
function statusOf(cast, planned) {
  const end = new Date(); end.setHours(23, 59, 59, 999);
  if (cast && cast <= end) return "stopt";
  if (cast || planned) return "planlagt";
  return "gjenstar";
}
function fromSnapshot(s) {
  const role = (r) => (s.fields || []).find((f) => f.role === r);
  const fd = role("del"), fm = role("milestone"), fp = role("planned"), fc = role("cast");
  return (s.rows || []).filter((r) => r.vol > 0).map((r) => {
    const v = r.v || {};
    const cast = fc ? parseDate(v[fc.fk]) : null;
    const planned = fp && fp.kind === "date" ? parseDate(v[fp.fk]) : null;
    const del = fd && v[fd.fk] !== undefined && String(v[fd.fk]).trim() !== "" ? String(v[fd.fk]).trim() : "(tom)";
    return { vol: r.vol, del, ms: fm ? parseDate(v[fm.fk]) : null, date: cast || planned, status: statusOf(cast, planned) };
  });
}
// Eksempeldata (fast, ikke tilfeldig mellom visninger) – bare for å vurdere oppsettet
function demoRows() {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const t = TODAY(), out = [];
  const dels = ["01", "02", "03", "04", "05"];
  dels.forEach((del, di) => {
    const ms = addDays(mondayOf(t), (di - 1) * 14 + 4);
    for (let i = 0; i < 50; i++) {
      const vol = Math.round((0.5 + rnd() * 5) * 10) / 10;
      const off = Math.round((di - 2) * 12 + rnd() * 30 - 8);
      const hasDate = rnd() > 0.15 || di < 2;
      const d = hasDate ? addDays(t, off) : null;
      const cast = d && d <= t ? d : (d && rnd() > 0.5 ? d : null);
      const planned = d && !cast ? d : null;
      out.push({ vol, del, ms, date: cast || planned, status: statusOf(cast, planned) });
    }
  });
  return out;
}
function cacheGet(k) { try { const s = localStorage.getItem(k); return s ? JSON.parse(s) : null; } catch (_) { return null; } }

function loadData() {
  const s = cacheGet("tcp1:snapshot");
  const notice = el("notice");
  notice.hidden = true;
  if (s && s.rows && s.rows.length) {
    if (project && s.projectId && project.id && s.projectId !== project.id) {
      source = "demo"; rows = demoRows();
      notice.hidden = false;
      notice.innerHTML = `Lagrede tall gjelder et annet prosjekt (${esc(s.projectName || s.projectId)}). Åpne <b>TB Planlegging</b> i 3D-visningen i dette prosjektet for å fylle dashbordet. Viser eksempeldata.`;
    } else {
      source = "live"; rows = fromSnapshot(s);
      el("sub").textContent = `${project && project.name ? project.name + " · " : ""}Tall fra TB Planlegging ${fmtDate(new Date(s.savedAt))} kl. ${pad(new Date(s.savedAt).getHours())}:${pad(new Date(s.savedAt).getMinutes())}`;
    }
  } else {
    source = "demo"; rows = demoRows();
    notice.hidden = false;
    notice.innerHTML = `Ingen tall fra modellen ennå. Åpne <b>TB Planlegging</b> i 3D-visningen én gang (samme nettleser), og trykk «Oppdater» her. Til da vises <b>eksempeldata</b> for å vurdere oppsettet.`;
  }
  if (source === "demo") el("sub").textContent = `${project && project.name ? project.name + " · " : ""}Eksempeldata – ikke prosjektets tall`;
  el("srcBadge").textContent = source === "live" ? "Tall fra modellen" : "Eksempeldata";
  el("srcBadge").classList.toggle("live", source === "live");
}

// ---------- visning ----------
const sum = (rs) => rs.reduce((a, r) => a + r.vol, 0);
function swatch(c) { return `<i class="sw" style="background:${c}"></i>`; }
function legendHtml(withCap, keys = ["stopt", "planlagt", "gjenstar"]) {
  return STATUS.filter(([k]) => keys.includes(k)).map(([k, n, c]) => `<span>${swatch(c)}${n}</span>`).join("") + (withCap ? `<span><i class="dash"></i>Kapasitet</span>` : "");
}

function renderKpis() {
  const tot = sum(rows), t = TODAY(), t14 = addDays(t, 14);
  const cast = rows.filter((r) => r.status === "stopt");
  const next = rows.filter((r) => r.date && r.status === "planlagt" && r.date >= t && r.date <= t14);
  const none = rows.filter((r) => !r.date);
  const pct = (v) => (tot > 0 ? Math.round((v / tot) * 100) : 0);
  el("kTotal").innerHTML = `${nf0.format(tot)} <small>m³</small>`;
  el("kTotalF").textContent = `${rows.length} elementer`;
  el("kCast").innerHTML = `${nf0.format(sum(cast))} <small>m³ · ${pct(sum(cast))} %</small>`;
  el("kCastF").innerHTML = `${swatch(SCOL.stopt)}${cast.length} elementer`;
  el("kNext").innerHTML = `${nf0.format(sum(next))} <small>m³</small>`;
  el("kNextF").innerHTML = `${swatch(SCOL.planlagt)}${next.length} elementer · ${fmtShort(t)}–${fmtShort(t14)}`;
  el("kNone").innerHTML = `${nf0.format(sum(none))} <small>m³ · ${pct(sum(none))} %</small>`;
  el("kNoneF").innerHTML = `${swatch(SCOL.gjenstar)}${none.length} elementer mangler dato`;
}

// Stablet søylediagram per uke (én akse: m³)
function renderWeeks() {
  const t = TODAY(), start = addDays(mondayOf(t), -28), N = 16;
  const weeks = Array.from({ length: N }, (_, i) => {
    const mon = addDays(start, i * 7);
    return { mon, ...isoWeek(mon), v: { stopt: 0, planlagt: 0, gjenstar: 0 }, n: 0 };
  });
  let outside = 0;
  for (const r of rows) {
    if (!r.date) continue;
    const i = Math.floor((mondayOf(r.date) - start) / (7 * 864e5) + 0.01);
    if (i < 0 || i >= N) { outside += r.vol; continue; }
    weeks[i].v[r.status] += r.vol; weeks[i].n++;
  }
  const cap = Number(el("cap").value) || 0;
  el("wkLegend").innerHTML = legendHtml(cap > 0, ["stopt", "planlagt"]); // med dato er alt støpt eller planlagt
  const totals = weeks.map((w) => w.v.stopt + w.v.planlagt + w.v.gjenstar);
  const maxV = Math.max(cap, ...totals, 1);
  const step = niceStep(maxV / 4), top = Math.ceil(maxV / step) * step;
  const W = 760, H = 240, L = 44, R = 8, T = 10, B = 34;
  const cw = (W - L - R) / N, bw = Math.min(28, cw * 0.62);
  const y = (v) => T + (H - T - B) * (1 - v / top);
  let svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Betong per uke">`;
  for (let v = 0; v <= top + 1e-9; v += step) {
    svg += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="${v === 0 ? "#c9ccd4" : "#eceef2"}" stroke-width="1"/>`;
    svg += `<text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" font-size="10" fill="#6a6e79">${nf0.format(v)}</text>`;
  }
  const nowW = isoWeek(t);
  weeks.forEach((w, i) => {
    const x = L + i * cw + (cw - bw) / 2;
    let base = 0;
    const segs = STATUS.map(([k]) => [k, w.v[k]]).filter(([, v]) => v > 0);
    segs.forEach(([k, v], si) => {
      const y1 = y(base + v), y0 = y(base);
      const h = Math.max(0, y0 - y1 - (si < segs.length - 1 ? 2 : 0)); // 2 px luft mellom segmenter
      const isTop = si === segs.length - 1;
      svg += isTop
        ? `<path d="${roundTop(x, y1, bw, Math.max(h, 0.5), 4)}" fill="${SCOL[k]}"/>`
        : `<rect x="${x}" y="${y1 + 2}" width="${bw}" height="${h}" fill="${SCOL[k]}"/>`;
      base += v;
    });
    const isNow = w.w === nowW.w && w.y === nowW.y;
    svg += `<text x="${x + bw / 2}" y="${H - B + 14}" text-anchor="middle" font-size="10" fill="${isNow ? "#252a2e" : "#6a6e79"}" font-weight="${isNow ? 700 : 400}">${w.w}</text>`;
    if (i === 0 || w.mon.getDate() <= 7) svg += `<text x="${x + bw / 2}" y="${H - B + 27}" text-anchor="middle" font-size="9" fill="#9aa1a8">${fmtShort(w.mon)}</text>`;
    svg += `<rect class="hit" data-i="${i}" x="${L + i * cw}" y="${T}" width="${cw}" height="${H - T - B}" fill="transparent"/>`;
  });
  if (cap > 0) svg += `<line x1="${L}" x2="${W - R}" y1="${y(cap)}" y2="${y(cap)}" stroke="#464b52" stroke-width="2" stroke-dasharray="6 4"/>`;
  svg += `<text x="${L - 6}" y="${H - B + 14}" text-anchor="end" font-size="10" fill="#9aa1a8">Uke</text></svg>`;
  const wrap = el("wkWrap");
  wrap.innerHTML = svg + `<div class="tip" id="tip" hidden></div>` +
    (outside > 0 ? `<div class="empty">${nf1.format(outside)} m³ har dato utenfor de viste ukene.</div>` : "");
  const tip = el("tip");
  wrap.querySelectorAll(".hit").forEach((r) => {
    r.addEventListener("mousemove", (e) => {
      const w = weeks[+r.dataset.i], tot = w.v.stopt + w.v.planlagt + w.v.gjenstar;
      tip.innerHTML = `<b>Uke ${w.w} (${w.y})</b> · fra ${fmtShort(w.mon)}<br>` +
        STATUS.map(([k, n, c]) => `<div class="r"><span>${swatch(c)} ${n}</span><span>${nf1.format(w.v[k])} m³</span></div>`).join("") +
        `<div class="r"><span>Sum (${w.n} stk)</span><span><b>${nf1.format(tot)} m³</b></span></div>` +
        (cap > 0 ? `<div class="r"><span>Kapasitet</span><span>${nf1.format(cap)} m³</span></div>` : "");
      tip.hidden = false;
      const b = wrap.getBoundingClientRect();
      let lx = e.clientX - b.left + 12; if (lx + 190 > b.width) lx = e.clientX - b.left - 200;
      tip.style.left = lx + "px"; tip.style.top = Math.max(0, e.clientY - b.top - 20) + "px";
    });
    r.addEventListener("mouseleave", () => { tip.hidden = true; });
  });
  // Tabellvisning
  el("wkTable").innerHTML = `<table><tr><th>Uke</th><th>Fra</th>${STATUS.map(([, n]) => `<th class="num">${n}</th>`).join("")}<th class="num">Sum m³</th></tr>` +
    weeks.map((w) => `<tr class="${w.w === nowW.w && w.y === nowW.y ? "now" : ""}"><td>${w.w}</td><td>${fmtShort(w.mon)}</td>${STATUS.map(([k]) => `<td class="num">${nf1.format(w.v[k])}</td>`).join("")}<td class="num">${nf1.format(w.v.stopt + w.v.planlagt + w.v.gjenstar)}</td></tr>`).join("") + `</table>`;
}
function niceStep(raw) {
  const p = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1e-9))));
  const f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}
function roundTop(x, y, w, h, r) {
  r = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

function renderNext() {
  const t = TODAY(), t14 = addDays(t, 14);
  const up = rows.filter((r) => r.date && r.date >= t && r.date <= t14 && r.status === "planlagt");
  const byDay = new Map();
  for (const r of up) {
    const k = day0(r.date).getTime();
    if (!byDay.has(k)) byDay.set(k, []);
    byDay.get(k).push(r);
  }
  const days = [...byDay.entries()].sort((a, b) => a[0] - b[0]);
  el("nextList").innerHTML = days.length
    ? `<table><tr><th>Dag</th><th>Konstr. del</th><th class="num">Stk</th><th class="num">m³</th></tr>` +
      days.map(([k, rs]) => { const d = new Date(k); return `<tr><td>${DAYS[d.getDay()]} ${fmtShort(d)}</td><td>${esc([...new Set(rs.map((r) => r.del))].sort(natural).join(", "))}</td><td class="num">${rs.length}</td><td class="num">${nf1.format(sum(rs))}</td></tr>`; }).join("") + `</table>`
    : `<div class="empty">Ingen planlagte støp de neste 14 dagene.</div>`;
}

function renderDel() {
  el("delLegend").innerHTML = legendHtml(false);
  const by = new Map();
  for (const r of rows) { if (!by.has(r.del)) by.set(r.del, []); by.get(r.del).push(r); }
  const dels = [...by.keys()].sort((a, b) => (a === "(tom)") - (b === "(tom)") || natural(a, b));
  el("delList").innerHTML = dels.map((d) => {
    const rs = by.get(d), tot = sum(rs);
    const part = (k) => sum(rs.filter((r) => r.status === k));
    const segs = STATUS.map(([k, n, c]) => [k, n, c, part(k)]).filter((s) => s[3] > 0);
    const pct = tot > 0 ? Math.round((part("stopt") / tot) * 100) : 0;
    return `<div class="prow" title="${esc(d)}: ${STATUS.map(([k, n]) => `${n} ${nf1.format(part(k))} m³`).join(" · ")}">` +
      `<span class="name">${esc(d)}</span>` +
      `<span class="hbar">${segs.map(([, , c, v]) => `<i style="flex:${v};background:${c}"></i>`).join("")}</span>` +
      `<span class="pct">${pct} % · ${nf0.format(tot)} m³</span></div>`;
  }).join("") || `<div class="empty">Ingen Konstruksjons del registrert.</div>`;
}

function renderMilestones() {
  const by = new Map();
  for (const r of rows) { if (!r.ms) continue; const k = day0(r.ms).getTime(); if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
  const t = TODAY().getTime();
  const list = [...by.entries()].sort((a, b) => a[0] - b[0]);
  el("msList").innerHTML = list.length
    ? `<table><tr><th>Milepæl</th><th>Konstr. del</th><th class="num">Stk</th><th class="num">m³</th><th class="num">Støpt</th></tr>` +
      list.map(([k, rs]) => {
        const d = new Date(k), tot = sum(rs), c = sum(rs.filter((r) => r.status === "stopt"));
        const days = Math.round((k - t) / 864e5);
        const when = days === 0 ? "i dag" : days > 0 ? `om ${days} d` : `${-days} d siden`;
        return `<tr class="${k < t ? "past" : ""}"><td>${fmtDate(d)} <span style="color:#9aa1a8">(${when})</span></td><td>${esc([...new Set(rs.map((r) => r.del))].sort(natural).join(", "))}</td>` +
          `<td class="num">${rs.length}</td><td class="num">${nf1.format(tot)}</td><td class="num">${tot > 0 ? Math.round((c / tot) * 100) : 0} %</td></tr>`;
      }).join("") + `</table>`
    : `<div class="empty">Ingen milepæler registrert.</div>`;
}

function renderAll() {
  loadData();
  renderKpis(); renderWeeks(); renderNext(); renderDel(); renderMilestones();
}

// ---------- oppstart ----------
async function init() {
  try { const c = localStorage.getItem("tbd:cap"); if (c) el("cap").value = c; } catch (_) { /* ingen lagring */ }
  el("cap").addEventListener("input", () => { try { localStorage.setItem("tbd:cap", el("cap").value); } catch (_) { /* ingen lagring */ } renderWeeks(); });
  el("reload").addEventListener("click", renderAll);
  if (typeof TrimbleConnectWorkspace !== "undefined" && window.parent !== window) {
    try {
      api = await TrimbleConnectWorkspace.connect(window.parent, (event) => {
        if (event === "extension.command") renderAll(); // menyvalget klikket
      }, 30000);
      // Menypunkt i prosjektmenyen til venstre
      await api.ui.setMenu({ title: "Dashbord", icon: new URL("icon.svg", location.href).href, command: MENU_CMD });
      try { await api.ui.setActiveMenuItem(MENU_CMD); } catch (_) { /* valgfritt */ }
      try { project = await api.project.getCurrentProject(); } catch (_) { try { project = await api.project.getProject(); } catch (_) { /* uten prosjektinfo */ } }
      if (project && project.name) el("title").textContent = "TB Dashbord – " + project.name;
    } catch (err) {
      console.warn("Fikk ikke kontakt med Trimble Connect", err);
    }
  }
  renderAll();
}
init();
