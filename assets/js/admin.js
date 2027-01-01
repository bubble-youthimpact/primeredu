// Admin page: everyone who signed up, and the switch that makes someone a consulting member.
// Who may open it is decided in Firebase: Firestore > users > (your account) > admin: true. The database rules enforce it too.
import * as api from "/assets/js/backend.js";
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const VIEWS = { all: ["All", () => true], wait: ["Pending", u => !u.member && !u.admin && !u.children], member: ["Members", u => u.member], parent: ["Parents", u => u.children && !u.member], leave: ["Deletion requests", u => u.leaveAt && !u.admin] };
const EMPTY = { wait: "No one is waiting for approval.", member: "No consulting members yet.", parent: "No parents yet. Open a student's dashboard and press Parents to add one.", all: "No one has signed up yet.", leave: "No deletion requests." };
const LOGINS = "https://console.firebase.google.com/project/primer-a797e/authentication/users";
const day = d => d ? d.toLocaleDateString("en-US", { timeZone: "Asia/Seoul", year: "numeric", month: "short", day: "numeric" }) : "";

export async function start() {
  const root = $("#admin"), note = t => root.innerHTML = `<p class="none">${t}</p><a class="btn" href="/">Back to home</a>`;
  onpageshow = e => { if (e.persisted) location.reload(); };
  let ending = "", list, view = "wait", word = "";
  try {
    const me = await api.account(); if (!me) return location.replace("/login/?next=/admin/");
    if (!me.admin) return note("Only admins can open this page.");
    list = await api.loadUsers();
  } catch (e) { console.error(e); return note("Could not load the member list. Please refresh the page."); }

  root.innerHTML = `<div class="mtools"><div class="mviews" role="group" aria-label="Show">${Object.entries(VIEWS).map(([k, [t]]) => `<button type="button" data-view="${k}">${t} <b></b></button>`).join("")}</div>
    <input class="inp" type="search" placeholder="Search name or email" aria-label="Search name or email"></div>
    <p class="msg" role="alert" hidden></p><ul class="mlist"></ul><a class="forgot" href="/admin/import/">Import from Bubble</a><button type="button" class="forgot" data-logout>Log out</button>`;
  const who = u => u.member ? `<a href="/admin/student/?id=${encodeURIComponent(u.uid)}">${esc(u.name || u.email)}</a>` : `<span>${esc(u.name || u.email)}</span>`;   // only consulting members have a dashboard to open
  const kids = u => u.children.map(id => list.find(x => x.uid === id)).filter(Boolean).map(who).join(", ");
  const count = () => $$("[data-view]", root).forEach(b => { b.setAttribute("aria-pressed", b.dataset.view === view); const n = list.filter(VIEWS[b.dataset.view][1]).length; $("b", b).textContent = n; if (b.dataset.view === "leave") b.hidden = !n && view !== "leave"; });
  const draw = () => {
    count();
    const rows = list.filter(VIEWS[view][1]).filter(u => (u.email + " " + u.name).toLowerCase().includes(word));
    $(".mlist", root).innerHTML = rows.map(u => `<li><div><b>${who(u)}${u.admin ? "<i>Admin</i>" : u.leaveAt ? '<i class="asks">Deletion requested</i>' : ""}</b><span>${u.name ? esc(u.email) + "<br>" : ""}${u.children && !u.member ? (kids(u) ? "Parent of " + kids(u) : "No student linked") : "Joined " + day(u.date)}${view === "leave" ? "<br>Requested " + day(u.leaveAt) : ""}</span></div>
      ${view === "leave" ? ending === u.uid ? "" : `<div class="ends"><button type="button" class="lite danger" data-end="${esc(u.uid)}">Delete account</button><button type="button" class="lite" data-keep="${esc(u.uid)}">Keep account</button></div>` : u.children && !u.member ? "" : `<label class="onoff"><span>Consulting member</span><input type="checkbox" role="switch" data-uid="${esc(u.uid)}" aria-label="${esc(u.email)} Consulting member"${u.member ? " checked" : ""}><i aria-hidden="true"></i></label>`}${view === "leave" && ending === u.uid ? `<div class="endbox"><p><b>Delete ${esc(u.name || u.email)}'s account?</b> ${u.children && !u.member ? "Their children's dashboards stay." : "Their answers, colleges, ratings, comments and notes are deleted for good, and their parents can no longer see them."} This can't be undone.</p><div class="ends"><button type="button" class="btn danger" data-endnow="${esc(u.uid)}">Delete for good</button><button type="button" class="lite" data-endno>Cancel</button></div></div>` : ""}</li>`).join("")
      || `<li class="none">${word ? "No results." : EMPTY[view]}</li>`;
  };
  draw();
  const tell = (html, ok) => { const m = $(".msg", root); m.innerHTML = html; m.hidden = !html; m.classList.toggle("ok", !!ok); };
  root.onclick = async e => {
    const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
    if (d.view) { view = d.view; ending = ""; tell(""); return draw(); }
    if (d.end || "endno" in d) { ending = d.end || ""; tell(""); draw(); return $(ending ? "[data-endno]" : "[data-end]", root)?.focus(); }
    const u = list.find(x => x.uid === (d.keep || d.endnow)); if (!u) return;
    b.disabled = true; tell("");
    try {
      if (d.keep) { await api.keepAccount(u.uid); u.leaveAt = null; tell(`The request from ${esc(u.name || u.email)} was closed. Nothing was deleted.`, true); }
      else {
        await api.endAccount(u.uid); list = list.filter(x => x !== u); list.forEach(x => { if (x.children) x.children = x.children.filter(k => k !== u.uid); }); ending = "";
        tell(`Everything about ${esc(u.email)} was deleted. One step left: delete the login too, in <a href="${LOGINS}" target="_blank" rel="noopener">Firebase Console &gt; Authentication &gt; Users</a>. Search for the email, then ⋮ &gt; Delete account.`, true);
      }
      draw();
    } catch (err) { console.error(err); b.disabled = false; tell("Not saved. Please try again."); }
  };
  root.oninput = e => { if (e.target.type === "search") { word = e.target.value.trim().toLowerCase(); draw(); } };
  // The person stays in the list after a switch, so a wrong click can be undone right away. The numbers update at once.
  root.onchange = async e => {
    const box = e.target, u = list.find(x => x.uid === box.dataset.uid); if (!u) return;
    const msg = $(".msg", root), on = box.checked; box.disabled = true; msg.hidden = true;
    try { await api.setMember(u.uid, on); u.member = on; count(); $("b", box.closest("li")).firstElementChild.outerHTML = who(u); }
    catch (err) { console.error(err); box.checked = !on; msg.textContent = "Not saved. Please try again."; msg.hidden = false; }
    finally { box.disabled = false; }
  };
}
