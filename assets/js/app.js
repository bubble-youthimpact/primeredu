// Shared header, footer, mobile menu, forms and login.
import * as api from "/assets/js/backend.js";
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const P = {
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', x: '<path d="M5 5l14 14M19 5 5 19"/>', bars: '<path d="M3 5h18M3 12h18M3 19h18"/>'
};
const ico = n => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;

/* light and dark mode: light until someone switches; the choice is kept in this browser (a tiny script in each page's head applies it before anything is drawn) */
const MOON = '<svg class="moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z"/></svg>', SUN = '<svg class="sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M18.700 5.300l-1.400 1.400M6.700 17.300l-1.400 1.400"/></svg>';
const isDark = () => document.documentElement.dataset.theme === "dark";
const markMode = () => $$("[data-mode]").forEach(b => b.setAttribute("aria-checked", isDark()));
const setMode = dark => { if (dark) document.documentElement.dataset.theme = "dark"; else delete document.documentElement.dataset.theme; markMode(); dispatchEvent(new Event("primer-theme")); };
const modeRow = (text, cls = "") => `<button type="button" role="switch" aria-checked="${isDark()}" class="moderow ${cls}" data-mode>${MOON}<span>${text}</span><span class="sw2"><i></i></span></button>`;
if (!window.primerMode) {
  window.primerMode = true;
  document.addEventListener("click", e => { if (!e.target.closest?.("[data-mode]")) return; const dark = !isDark(); try { localStorage.setItem("primer-theme", dark ? "dark" : "light"); } catch { /* storage is off */ } setMode(dark); });
  addEventListener("storage", e => { if (e.key === "primer-theme") setMode(e.newValue === "dark"); });   // other open tabs follow
}

/* header, menu, footer */
const nav = [["/process/", "컨설팅 절차"], ["/ec_consulting/", "퍼스널 브랜딩"], ["/consulting/", "원서 컨설팅"], ["/ec_rating/", "EC 평가 기준"]];
const links = [["/", "홈"], ...nav, ["https://youthimpact.com/kr", "EC 활동 전문 유스임팩트"], ["/schedule_meeting/", "상담 신청"]];
const authLinks = u => u ? [u.admin ? ["/admin/", "Admin"] : ["/dashboard/", "대시보드"]] : [["/login/", "로그인"]];
const head = $("#head");
if (head) {
  const draw = u => {
    head.innerHTML = `<div class="wrap"><a class="logo" href="/">Primer</a>
      <nav class="main" aria-label="주 메뉴">${nav.map(([h, t]) => `<a href="${h}"${location.pathname === h ? ' aria-current="page"' : ""}>${t}</a>`).join("")}</nav>
      <a class="yi" href="https://youthimpact.com/kr" target="_blank" rel="noopener">EC 활동 전문 유스임팩트</a>
      ${authLinks(u).map(([h, t]) => `<a class="in" href="${h}">${t}</a>`).join("")}
      <button type="button" role="switch" aria-checked="false" class="mode" data-mode aria-label="다크 모드">${MOON}${SUN}</button>
      <a class="btn cta-s" href="/schedule_meeting/">상담 신청</a>
      <button class="burger" aria-label="메뉴 열기" aria-expanded="false">${ico("bars")}</button></div>`;
  };
  // The header is already in the page. It is only drawn again for someone who is logged in; that is remembered in this browser, so Firebase is not needed here.
  const show = again => {
    const role = api.known(), u = role ? { admin: role === "admin" } : null;
    if (u || again || !head.firstElementChild) draw(u);
    $(".burger", head).onclick = () => siteMenu(u); markMode();
  };
  show(); addEventListener("primer-role", () => show(true));   // on pages that do check the account
}
// The full-screen menu on phones and tablets. rows: { href, text, icon, end, on, tab, out }; more: the second, smaller list.
// The bar on top is the site's own header, so nothing moves when the menu opens: only the three lines turn into an X.
const menuRow = r => r.href ? `<a href="${esc(r.href)}"${r.tab ? ` data-tab="${r.tab}"` : ""}${r.on ? ' aria-current="page"' : ""}${r.href[0] === "/" ? "" : ' target="_blank" rel="noopener"'}>${r.icon || ""}<span>${esc(r.text)}</span>${r.end || ""}${ico("arrow")}</a>`
  : `<button data-out>${r.icon || ""}<span>${esc(r.text)}</span>${ico("arrow")}</button>`;
function openMenu({ rows, more, cta, mode = "다크 모드" }) {
  const m = document.createElement("div");
  m.className = "menu"; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); m.setAttribute("aria-label", "메뉴");
  m.tabIndex = -1;
  m.innerHTML = `<div class="head"><div class="wrap"><a class="logo" href="/">Primer</a>${cta ? '<a class="btn cta-s" href="/schedule_meeting/">상담 신청</a>' : ""}<button class="menu-x" aria-label="메뉴 닫기">${ico("x")}</button></div></div>
    <nav>${rows.map(menuRow).join("")}</nav><nav class="more">${modeRow(mode)}${more.map(menuRow).join("")}</nav>`;
  const wide = matchMedia("(min-width:1181px)");
  const close = e => { m.remove(); document.body.style.overflow = ""; removeEventListener("keydown", key); wide.removeEventListener("change", close); if (!e?.detail) $(".burger")?.focus(); };   // after a mouse click or a tap there is no need for the focus ring
  const key = e => {
    if (e.key === "Escape") return close();
    if (e.key !== "Tab") return;
    const f = $$("a,button", m), a = document.activeElement === m ? f[0] : document.activeElement;
    if (e.shiftKey && a === f[0]) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && a === f.at(-1)) { e.preventDefault(); f[0].focus(); }
  };
  $(".menu-x", m).onclick = close; addEventListener("keydown", key); wide.addEventListener("change", close);
  document.body.append(m); document.body.style.overflow = "hidden"; m.focus();
  return { el: m, close };
}
const person = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 20c.8-3.700 3.800-5.500 7.500-5.500s6.700 1.800 7.500 5.500"/></svg>';
const talk = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H11l-4.500 4v-4H4zM8 9h8M8 12.500h5"/></svg>';
const siteMenu = u => openMenu({
  cta: true,
  rows: [["/", "홈"], ...nav].map(([href, text]) => ({ href, text, on: location.pathname === href })),
  more: [{ href: "/schedule_meeting/", text: "상담 신청", icon: talk, on: location.pathname === "/schedule_meeting/" }, ...authLinks(u).map(([href, text]) => ({ href, text, icon: person, on: location.pathname === href })), { href: "https://youthimpact.com/kr", text: "EC 활동 전문 유스임팩트", icon: '<img src="/assets/img/ui/process-logo-orange.webp" alt="" width="24" height="24">' }]
});
const foot = $("#foot");
if (foot && !foot.firstElementChild) foot.innerHTML = `<div class="wrap"><a class="logo" href="/">Primer</a><nav aria-label="하단 메뉴">${[...links.slice(1), ["/login/", "로그인"]].map(([h, t]) => `<a href="${h}"${h[0] === "/" ? "" : ' target="_blank" rel="noopener"'}>${t}</a>`).join("")}</nav><p>© PrimerEdu. All rights reserved.<span class="docs"><a href="/terms/">이용약관</a><a href="/privacy/">개인정보 처리방침</a></span></p></div>`;

/* forms */
const say = (f, t, ok) => { let m = $(".msg", f); if (!m) { m = document.createElement("p"); m.className = "msg"; m.setAttribute("role", "alert"); f.append(m); } m.textContent = t; m.classList.toggle("ok", !!ok); };
const run = (f, fn) => f && (f.onsubmit = async e => {
  e.preventDefault(); const b = $("button:not([type=button])", f); b.disabled = true;
  try { await fn(Object.fromEntries(new FormData(f)), f); } catch (err) { say(f, err.say || api.explain(err)); } finally { b.disabled = false; }
});
const done = {
  consultation: `<div class="thanks" tabindex="-1"><img src="/assets/img/ui/schedule_meeting-thankyou.webp" alt="" width="170" height="170"><h2>감사합니다</h2>
    <p>상담 신청 해주셔서 감사합니다.<br>빠른 시일 내에 연락드리겠습니다.</p>
    <dl><div><dt>Primer 번호</dt><dd><a href="tel:010-7696-2108">010-7696-2108</a><a href="tel:010-3242-2108">010-3242-2108</a></dd></div>
    <div><dt>Primer 사무실 주소</dt><dd>서울특별시 서초구 강남대로 589<br>멀버리힐스 메디컬빌딩 10층</dd></div></dl>
    <a class="btn" href="/">돌아가기</a></div>`,
  other: `<div class="done"><img src="/assets/img/ui/schedule_meeting-thankyou.webp" alt=""><b style="font-size:24px">신청이 완료되었습니다.</b><p>확인 후 연락드리겠습니다.</p><a class="btn" href="/">홈으로</a></div>`
};
$$("form[data-request]").forEach(f => f.addEventListener("focusin", api.warm, { once: true }));   // gets Firebase ready while the form is being filled in
$$("form[data-request]").forEach(f => run(f, async d => {
  await api.submit(f.dataset.request, d);
  f.innerHTML = done[f.dataset.request] || done.other;
  scrollTo({ top: 0, behavior: "smooth" }); $(".thanks", f)?.focus({ preventScroll: true });
}));
const next = () => { try { const n = new URL(new URLSearchParams(location.search).get("next") || "/dashboard/", location.origin); if (n.origin === location.origin) return n.pathname + n.search; } catch { /* not an address */ } return "/dashboard/"; };   // only ever a page of this website
run($("#login"), async d => { await api.login(d.email, d.password); location.href = next(); });
const authForm = $("#login") || $("#signup");
if (authForm) {
  const joining = authForm.id === "signup", g = $("#google");
  api.user().then(u => u && location.replace(next())).catch(() => {});   // also loads Firebase early, so the Google window opens right on the click
  $$(".acct a").forEach(a => a.setAttribute("href", a.getAttribute("href") + location.search));
  g.onclick = async () => {
    if (joining && !$("#agree").checked) return $("#agree").reportValidity();
    g.disabled = true; $(".msg")?.remove();
    try { await api.google(joining); location.href = next(); }
    catch (err) { if (!/popup-closed|cancelled-popup/.test(err.code)) say(authForm, api.explain(err)); }
    finally { g.disabled = false; }
  };
  $$(".eye").forEach(eye => eye.onclick = () => { const pw = eye.previousElementSibling, on = pw.type === "password"; pw.type = on ? "text" : "password"; eye.setAttribute("aria-pressed", on); eye.setAttribute("aria-label", on ? "비밀번호 숨기기" : "비밀번호 보기"); });
  if (joining) {
    const a = $("#password"), b = $("#password2"), note = $(".pwnote");
    const same = () => { const ok = a.value === b.value; b.setCustomValidity(ok || !b.value ? "" : "비밀번호가 일치하지 않습니다."); note.textContent = !b.value ? "" : ok ? "비밀번호가 일치합니다." : "비밀번호가 일치하지 않습니다."; note.classList.toggle("ok", ok); };
    a.oninput = b.oninput = same;
    run(authForm, async d => { await api.signup(d.email, d.password, d.name.trim()); location.href = next(); });
  }
}
const waiting = $("#waiting");
if (waiting) api.account().then(a => !a ? location.replace("/login/") : a.member || a.admin || a.children?.length ? location.replace("/dashboard/") : $(".as", waiting).textContent = a.email).catch(e => console.error(e));
if ($("#admin")) import("/assets/js/admin.js").then(m => m.start());
document.querySelector(".panel")?.addEventListener("click", async e => { if (e.target.closest("[data-logout]")) { await api.logout(); location.href = "/"; } });
$("#forgot")?.addEventListener("click", async e => {
  const f = e.target.closest(".panel").querySelector("form"), m = f.email.value.trim();
  if (!m) { say(f, "이메일을 먼저 입력해 주세요."); return f.email.focus(); }
  try { await api.resetPassword(m); say(f, "가입된 이메일이라면 비밀번호 재설정 메일이 발송됩니다.", true); } catch (err) { say(f, api.explain(err)); }
});
if (location.pathname.startsWith("/commonapp")) location.replace("/dashboard/"); // old Bubble address
if ($(".hero")) requestAnimationFrame(() => setTimeout(() => import("/assets/js/hero.js").then(m => $(".hero") && m.start($(".hero")))));   // after the text is on the screen
if ($("#dash")) import("/assets/js/dashboard.js").then(m => m.start(openMenu, modeRow));
if (matchMedia("(prefers-reduced-motion: reduce)").matches) $$("video").forEach(v => { v.pause(); v.removeAttribute("autoplay"); v.controls = true; });
// Videos start after the page itself, and the ones further down just before they are needed.
const videos = () => $$("video[data-src]").forEach(v => new IntersectionObserver((seen, io) => { if (!seen.some(x => x.isIntersecting)) return; io.disconnect(); if (v.dataset.poster) v.poster = v.dataset.poster; v.src = v.dataset.src; }, { rootMargin: "700px 0px" }).observe(v));
document.readyState === "complete" ? videos() : addEventListener("load", videos, { once: true });
// Header menu: one thin line stretches from link to link, and rests under the current page (the look is in style.css).
document.addEventListener("pointerover", e => {
  const bar = document.querySelector(".head .main"); if (!bar || e.pointerType !== "mouse") return;
  const over = e.target.closest?.(".head .main a"), home = bar.querySelector("[aria-current]");
  if (!over && (bar.contains(e.target) || !bar.classList.contains("ul-live"))) return;
  const edges = a => { const p = 14; return [a.offsetLeft + p, bar.offsetWidth - a.offsetLeft - a.offsetWidth + p]; };
  const put = ([l, r]) => { bar.style.setProperty("--l", l + "px"); bar.style.setProperty("--r", r + "px"); };
  const middle = ([l, r]) => { const h = (bar.offsetWidth - l - r) / 2; return [l + h, r + h]; };
  const jump = v => { bar.classList.add("ul-snap"); put(v); bar.offsetWidth; bar.classList.remove("ul-snap"); };
  if (over) {
    if (bar.at === over) return;
    if (!bar.at) jump(home ? edges(home) : middle(edges(over)));
    bar.classList.toggle("ul-back", !!bar.at && over.offsetLeft < bar.at.offsetLeft);
    bar.classList.add("ul-live"); put(edges(over)); bar.at = over;
  } else if (bar.at) {
    bar.classList.toggle("ul-back", !!home && home.offsetLeft < bar.at.offsetLeft);
    put(home ? edges(home) : middle(edges(bar.at))); bar.at = home;
  }
}, { passive: true });
// The arrow in the bottom banner: drawn one time, when the banner scrolls into view, then it stays.
document.querySelectorAll(".finale").forEach(box => {
  const h = box.querySelector("h2"), btn = box.querySelector(".btn");
  // Second arrow: a squiggle from the end of the headline down to the button, shaped from where the two really are.
  btn.insertAdjacentHTML("afterend", '<svg class="to-btn" aria-hidden="true"><path pathLength="1"/><path pathLength="1"/></svg>');
  const svg = btn.nextElementSibling, [line, tip] = svg.children, n = v => Math.round(v * 10) / 10;
  const shape = () => {
    const end = document.createRange(); end.selectNodeContents(h.lastChild);
    const t = end.getBoundingClientRect(), b = box.getBoundingClientRect(), f = parseFloat(getComputedStyle(h).fontSize);
    const bx = btn.offsetLeft + btn.offsetWidth, by = btn.offsetTop + btn.offsetHeight / 2;   // everything below is measured from the middle of the button's right edge
    const x = Math.max(t.right - b.left - bx + f * .42, 10), y = t.top - b.top + t.height / 2 - by, r = 12 + f * .09, s = 9 + f * .16, k = .62;
    let L = Math.max(x - 2, 58), o = Math.min(Math.max(x + f * 1.5, L + r + 26), box.clientWidth - bx - 16); L = Math.min(L, o - r - 10);
    const c = .58 * r, m = -10 - r, w = r * 1.16, l = r * .3;   // swing out to the right, one loose loop past the end of the sentence, then dip along to the button
    Object.assign(svg.style, { left: bx + "px", top: by + "px", strokeWidth: n(Math.max(f * .1, 3)) });
    line.setAttribute("d", "M" + [[x, y], [x + (o - x) * .62, y - 9, o + 3, y + 16, o, y * .46], [o - 4, -12, L + (o - L) * .55, -3, L, -9], [L - c * 1.1, -12, L - w - l, m + c, L - w - l * .6, m - 2], [L - w, m - c - 2, L - c - l, m - r, L - l * .2, m - r],
      [L + c, m - r, L + w, m - c, L + w * .92, m], [L + w * .8, 14, 15 + (L - 15) * .5, 13, 15, 1]].map(a => a.map(n).join(" ")).join("C"));
    const at = Math.atan2(10, (L - 15) * .5), q = d => `${n(15 + s * Math.cos(at + d))} ${n(1 + s * Math.sin(at + d))}`;
    tip.setAttribute("d", `M${q(-k)}L15 1L${q(k)}`);
  };
  shape(); document.fonts?.ready.then(shape); new ResizeObserver(shape).observe(box);
  const draw = () => box.classList.add("led");
  new IntersectionObserver((seen, io) => { if (seen[0].isIntersecting) { io.disconnect(); draw(); } }, { threshold: .6 }).observe(box);
});
// Marker drawings on the home page (the X and the star): drawn one time, when they scroll into view.
document.querySelectorAll(".once").forEach(x => {
  x.classList.add("wait");
  new IntersectionObserver((seen, io) => { if (seen[0].isIntersecting) { io.disconnect(); x.classList.remove("wait"); } }, { threshold: .8, rootMargin: "0px 0px -12% 0px" }).observe(x);
});

// Personal branding: the report row (arrows, and a click opens a page large).
const row = $(".reports");
if (row) {
  const go = $$(".arrows button"), mark = () => { go[0].disabled = row.scrollLeft < 8; go[1].disabled = row.scrollLeft > row.scrollWidth - row.clientWidth - 8; };
  go.forEach(b => b.onclick = () => row.scrollBy({ left: b.dataset.go * Math.max(300, row.clientWidth * .6), behavior: "smooth" }));
  row.addEventListener("scroll", mark, { passive: true }); addEventListener("resize", mark); mark();
  row.onclick = e => {
    const img = e.target.closest("button")?.querySelector("img"); if (!img) return;
    const d = document.createElement("dialog"); d.className = "zoom"; d.setAttribute("aria-label", img.alt);
    d.innerHTML = `<button class="menu-x" aria-label="닫기">${ico("x")}</button>`; const big = img.cloneNode(); big.loading = "eager"; d.append(big);
    d.onclick = ev => { if (ev.target !== big) d.close(); }; d.onclose = () => d.remove();
    document.body.append(d); d.showModal();
  };
}
