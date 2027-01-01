// Student dashboard: every tab, its questions, and saving.
// /admin/student/?id=... opens the same dashboard for an admin, who can also edit the ratings, comments and deadlines, and add parents.
// A parent's account opens it for their child (or children): everything can be read, nothing can be changed.
import * as api from "/assets/js/backend.js";
import { OPT, COLLEGES } from "/assets/js/dashboard-data.js";
import { esc, rich, TIP, when, next, byDate, openForm, formHtml, readForm } from "/assets/js/deadlines.js";
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const down = (a, b) => Array.from({ length: a - b + 1 }, (_, i) => String(a - i));
const up = (a, b) => down(b, a).reverse();
const steps = []; for (let i = 800; i >= 200; i -= 10) steps.push(String(i));

/* Questions. A field is [key, label, type, extra]; a label ending in * gets the red star.
   Types: text, date, number, area, select (extra = options), checks (extra = options), one (pick one), count (extra = [max, heading, fields]). */
const YN = ["Yes", "No"], GRADES = ["9", "10", "11", "12", "Post-graduate"];
const score = (k, l, o) => [[k + "Score", `Highest ${l} score*`, "select", o], [k + "Date", `${l[0].toUpperCase() + l.slice(1)} date*`, "date"]];
const course = list => n => [["subject", `Course ${n} subject*`, "select", list], ["name", `Course ${n} name*`, "text"]];
const TABS = {
  dashboard: { path: "", title: "Dashboard" },
  profile: { path: "profile/", title: "Profile", sections: [
    ["Personal Information", [["firstName", "Legal first/given name*", "text"], ["lastName", "Last/family/surname*", "text"], ["dob", "Date of birth*", "date"]]],
    ["Address", [["country", "Country/Region/Territory*", "text"], ["city", "City or Town*", "text"], ["address", "Address*", "text"]]],
    ["Demographics", [["gender", "Gender", "select", ["Female", "Male", "Nonbinary", "Other"]], ["ethnicity", "Race/ethnicity", "select", ["American Indian or Alaska Native", "Asian", "Black or African American", "Hispanic or Latino", "Native Hawaiian or Other Pacific Islander", "White"]]]],
    ["Geography and Nationality", [["birthCountry", "Birth country/region/territory", "text"], ["birthCity", "City of birth", "text"], ["citizenship", "Citizenship", "text"]]]
  ] },
  academics: { path: "academics/", title: "Academics", sections: [
    ["Current or Most Recent Secondary/High School", [["school", "High School Name*", "text"], ["grade", "Current grade*", "select", ["9", "10", "11", "12", "Other"]], ["entry", "Date of entry*", "date"], ["boarding", "Is this a boarding school?*", "select", YN], ["graduate", "Did or will you graduate from this school?*", "select", YN]]],
    ["Grades", [["classSize", "Graduating class size (approx)*", "number"], ["classRank", "Class rank*", "number"], ["gpaScale", "GPA Scale reporting", "select", [...up(4, 20), "100"]], ["gpa", "Cumulative GPA", "number", "0.01"], ["gpaWeight", "GPA weighting", "select", ["Weighted", "Unweighted"]], ["gradesNotes", "Notes", "area"]]],
    ["Courses", [
      ["ap", "Number of AP Courses you took, including courses you expect to take*", "count", [15, "", n => [["course", `AP Course ${n}*`, "select", OPT.ap]]]], ["apNotes", "Notes", "area"],
      ["honors", "Number of Honors courses you took, including courses you expect to take*", "count", [15, "", course(OPT.courseSubject)]], ["honorsNotes", "Notes", "area"],
      ["ib", "Number of IB courses you took, including courses you expect to take*", "count", [10, "", course(OPT.ibCourse)]], ["ibNotes", "Notes", "area"]]],
    ["Future Plans", [["major1", "Intended Major 1*", "select", OPT.major], ["major2", "Intended Major 2*", "select", OPT.major], ["major3", "Intended Major 3*", "select", OPT.major], ["career", "Career interest*", "select", OPT.career]]]
  ] },
  testing: { path: "testing/", title: "Testing", ifStarted: true, sections: [
    ["SAT Tests", [...score("satReading", "evidence-based reading and writing", steps), ...score("satMath", "math", steps), ["satNotes", "Notes", "area"]]],
    ["ACT Tests", ["composite", "English", "math", "reading", "science", "writing"].flatMap(x => score("act" + x[0].toUpperCase() + x.slice(1), x, down(36, 0)))],
    ["AP Subject Tests", [["apTests", "Number of AP Tests you wish to report, including tests you expect to take*", "count", [15, "AP Test", () => [["date", "Date taken or planned*", "date"], ["subject", "Subject*", "select", OPT.ap], ["score", "Score", "select", down(5, 1)]]]]]],
    ["IB Subject Tests", [["ibTests", "Number of IB Tests you wish to report, including tests you expect to take*", "count", [10, "IB Test", () => [["date", "Date taken or planned*", "date"], ["subject", "Subject*", "select", OPT.ibTest], ["level", "Level", "select", ["Higher level (HL)", "Standard level (SL)"]], ["score", "Score", "select", down(7, 1)]]]]]],
    ["TOEFL Test", [["toeflScore", "TOEFL score*", "number"], ["toeflDate", "TOEFL date*", "date"]]]
  ] },
  activities: { path: "activities/", title: "Activities", sections: [["Activities", [["list", "How many activities do you wish to report?*", "count", [10, "Activity", () => [
    ["type", "Activity Type*", "select", OPT.activity],
    ["position", "Position/Leadership description\n(Max characters: 50)*", "text", 50],
    ["org", "Organization Name\n(Max characters: 100)", "text", 100],
    ["before", "Please describe this activity, including what you accomplished and any recognition you received, etc.\n(Max characters: 150)*|Before", "area", 150],
    ["after", "After", "area", 150], ["notes", "Notes", "area"],
    ["grades", "Participation grade levels*", "checks", GRADES],
    ["timing", "Timing of participation*", "checks", ["During school year", "During school break", "All year"]],
    ["hours", "Hours spent per week*", "number"], ["weeks", "Weeks spent per year*", "number"],
    ["college", "I intend to participate in a similar activity in college*", "one", YN]], r => [r.position, r.org].filter(Boolean).join(", ") || r.type]]],
    `<p>Reporting activities can help colleges better understand your life outside of the classroom. Examples of activities might include:</p><ul><li>Arts or music</li><li>Clubs</li><li>Community engagement</li><li>Family responsibilities</li><li>Hobbies</li><li>Sports</li><li>Work or volunteering</li><li>Other experiences that have been meaningful to you</li></ul>`]] },
  awards: { path: "awards/", title: "Awards/Honors", sections: [["Honors", [["list", "How many honors related to your academic achievements beginning with the ninth grade or international equivalent do you wish to report? *", "count", [5, "Honors", n => [
    ["title", `Honors ${n} title*`, "text"], ["grades", "Grade level", "checks", GRADES], ["level", "Level(s) of recognition", "checks", ["School", "State/Regional", "National", "International"]]], r => r.title]]]]] },
  branding: { path: "branding/", title: "Personal Branding" },
  colleges: { path: "colleges/", title: "Colleges" },
  additional: { path: "additional/", title: "Additional Information" },
  settings: { path: "settings/", title: "Settings" }
};
const BASE = "/dashboard/", href = t => boss ? `/admin/student/?id=${encodeURIComponent(boss.uid)}${t === "dashboard" ? "" : "&tab=" + t}` : BASE + TABS[t].path;

let boss = null;   // in the admin view: the student being looked at ({ uid, name, email })
let kids = null, kid = null;   // in a parent's view: their children, and the one on screen ({ uid, name })
let root, data, review, deadlines, tab, form, dirty = new Set();
const part = () => data[tab] ||= {};
const touch = t => { dirty.add(t || tab); clearTimeout(thanks); thanks = 0; drawSide(); };

/* progress: how many of the questions with a red star are answered */
const has = v => Array.isArray(v) ? v.length > 0 : typeof v === "string" ? v.trim() !== "" : v != null, filled = o => Object.values(o || {}).some(has);
const starred = f => f[1].split("|")[0].endsWith("*") || f[1].endsWith("*");
function tally(fields, o = {}) {
  let done = 0, all = 0;
  for (const f of fields) {
    if (starred(f)) { all++; if (f[2] === "count" ? Array.isArray(o[f[0]]) : has(o[f[0]])) done++; }
    if (f[2] === "count") (o[f[0]] || []).forEach((row, i) => { const [d, a] = tally(f[3][2](i + 1), row); done += d; all += a; });
  }
  return [done, all];
}
const OPTIONAL = ["actScience", "actWriting"];   // parts of the ACT a student can skip: counted once one of the two boxes is filled in
function progress(t) {
  const d = data[t] || {}, T = TABS[t];
  if (t === "branding") { let n = 0; try { n = JSON.parse(d.text || "[]"); n = (n.ops || n).some(x => typeof x.insert !== "string" || x.insert.trim()) ? 1 : 0; } catch { /* unreadable draft */ } return [n, 1]; }
  if (t === "colleges") return [LISTS.reduce((n, [k]) => n + (d[k]?.length || 0), 0), 0];
  if (!T.sections) return null;
  return T.sections.filter(([, f]) => !T.ifStarted || f.some(x => has(d[x[0]])))
    .map(([, f]) => tally(f.filter(x => { const part = OPTIONAL.find(o => x[0].startsWith(o)); return !part || has(d[part + "Score"]) || has(d[part + "Date"]); }), d)).reduce((a, b) => [a[0] + b[0], a[1] + b[1]], [0, 0]);
}
const OK = '<span class="ok" role="img" aria-label="Complete"><svg viewBox="0 0 24 24"><path d="m6 12.500 4 4 8-9"/></svg></span>';
const threeLists = () => LISTS.every(([k]) => data.colleges?.[k]?.length);   // Colleges has no red stars: done with at least one of each
const badge = t => { const p = progress(t); if (!p) return ""; const [d, a] = p; return (t === "colleges" ? threeLists() : a && d === a) ? OK : `<span class="state-n">${t === "colleges" ? d : a ? `${d}/${a}` : "Not started"}</span>`; };
const inWords = t => { const [d, a] = progress(t); return t === "colleges" ? (d ? `${d} chosen` : "Not started") : !d ? "Not started" : d === a ? "" : `${d} of ${a}`; };
const drawSide = () => { $$(".side a[data-tab]", root).forEach(a => a.lastElementChild.innerHTML = mark(a.dataset.tab)); drawNag(); };

/* reminders to save: a dot on the tab, a note next to Save, and a floating bar while Save is out of sight */
const OWNER = { ratings: "dashboard", comments: "additional" };
const unsaved = () => Object.keys(TABS).filter(t => dirty.has(t) || Object.keys(OWNER).some(k => OWNER[k] === t && dirty.has(k)));
const mark = t => (unsaved().includes(t) ? '<i class="undot" role="img" aria-label="Unsaved changes" title="Unsaved changes"></i>' : "") + badge(t);
let thanks = 0, failed = false;
function drawNag() {
  const n = $(".nag", root); if (!n || n.dataset.busy) return;
  const list = unsaved(), box = $(".board .save:has([data-save])", root), said = box && $(".said", box), here = list.includes(tab);
  if (said && !said.classList.contains("bad")) { const t = here ? "Unsaved changes" : ""; if (said.textContent !== t) said.textContent = t; }
  const y = box?.getBoundingClientRect(), seen = y && y.bottom > 0 && y.top < innerHeight - 20;
  n.hidden = !thanks && (!list.length || here && list.length === 1 && seen && !failed);
  if (n.hidden) return;
  const text = thanks ? "Saved" : failed ? "Not saved. Please try again." : "Unsaved changes";
  if ($("span", n).textContent !== text) $("span", n).textContent = text;
  n.classList.toggle("done", !!thanks); $("button", n).hidden = !!thanks; $("button", n).textContent = list.length > 1 ? "Save all" : "Save";
}
async function saveTab(t) {
  // An admin only saves what was changed here, so an answer the student just saved is not replaced by an older one.
  const mine = boss ? Object.keys(OWNER).filter(k => OWNER[k] === t && dirty.has(k)) : [], own = !boss || dirty.has(t);
  const snap = JSON.parse(JSON.stringify(own ? data[t] || {} : {})), notes = Object.fromEntries(mine.map(k => [k, JSON.parse(JSON.stringify(review[k]))]));
  dirty.delete(t); mine.forEach(k => dirty.delete(k));
  try { await Promise.all([own && api.saveStudent(t, snap, boss?.uid), mine.length && api.saveReview(boss.uid, notes)]); return true; }
  catch (err) { console.error(err); if (own) dirty.add(t); mine.forEach(k => dirty.add(k)); return false; }
}
const ICON = Object.fromEntries(Object.entries({
  dashboard: "M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z", profile: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 20c.8-3.700 3.800-5.500 7.500-5.500s6.700 1.800 7.500 5.500",
  academics: "M2.500 9.500 12 5l9.500 4.500L12 14zM6.500 11.500v5c3 2.500 8 2.500 11 0v-5M21.500 9.500v5", testing: "M6 3.500h8l4 4v13H6zM14 3.500v4h4M9 12h6M9 16h6",
  activities: "M12 3.500l2.500 5.300 5.800.7-4.300 4 1.100 5.800L12 16.400l-5.100 2.900L8 13.500l-4.300-4 5.800-.7z", awards: "M12 14.500a5.500 5.500 0 1 0 0-11 5.500 5.500 0 0 0 0 11zM8.500 13.500 7 21l5-2.500L17 21l-1.500-7.500",
  branding: "M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19zM13.500 7l3.500 3.500", colleges: "M4 20h16M5.500 20V10M18.500 20V10M10 20v-9M14 20v-9M3 10l9-6 9 6z", additional: "M4 5h16v11H11l-4.500 4v-4H4zM8 9h8M8 12.500h5",
  settings: "M4 7h9M17 7h3M4 17h3M11 17h9M15 9.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM9 19.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z"
}).map(([k, d]) => [k, `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`]));

/* form fields */
const folds = {};   // which activities and honors are open, by tab
function foldLine(at) {
  const [k, i] = at.split("."), f = TABS[tab].sections.flatMap(x => x[1]).find(x => x[0] === k), row = part()[k][i], [d, a] = tally(f[3][2](+i + 1), row);
  return `<span><h3>${f[3][1]} ${+i + 1}</h3><small>${esc(f[3][3](row)) || (filled(row) ? "No title yet" : "Not filled in yet")}</small></span>${d === a ? OK : `<span class="state-n">${d}/${a}</span>`}${tab === "activities" && !kid && part()[k].length > 1 ? `<span class="move">${mover(at, -1, +i === 0)}${mover(at, 1, +i === part()[k].length - 1)}</span>` : ""}`;
}
// Activities: the arrows that change the order.
const mover = (at, by, off) => `<button type="button" data-move="${by}" data-of="${at}"${off ? " disabled" : ""} aria-label="Move Activity ${+at.split(".")[1] + 1} ${by < 0 ? "up" : "down"}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${by < 0 ? "M12 19V5M6 11l6-6 6 6" : "M12 5v14M6 13l6 6 6-6"}"/></svg></button>`;
function move(b) {
  const [k, n] = b.dataset.of.split("."), i = +n, by = +b.dataset.move, j = i + by, list = part()[k], open = folds[tab] ||= new Set(), a = k + "." + i, z = k + "." + j;
  [list[i], list[j]] = [list[j], list[i]];
  const was = [open.has(a), open.has(z)]; open[was[1] ? "add" : "delete"](a); open[was[0] ? "add" : "delete"](z);
  const cards = () => $$(".fold", root), from = cards().map(c => c.getBoundingClientRect().top), box = document.createElement("div");
  box.innerHTML = rows(k, list, TABS[tab].sections.flatMap(x => x[1]).find(x => x[0] === k)[3]); const fresh = [...box.children]; cards().forEach((c, x) => c.replaceWith(fresh[x]));
  touch(); drawAll();
  scrollBy(0, fresh[j].getBoundingClientRect().top - from[i]);   // the activity you move stays under your finger, so you can press again
  const arrow = d => $(`[data-move="${d}"]`, fresh[j]), to = arrow(by).disabled ? arrow(-by) : arrow(by); to.focus({ preventScroll: true });
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) [[i, j], [j, i]].forEach(([now, old]) => { const gap = from[old] - fresh[now].getBoundingClientRect().top; if (gap) fresh[now].animate([{ transform: `translateY(${gap}px)` }, { transform: "none" }], { duration: 220, easing: "ease-out" }); });
}
// For parents: the question and the answer as plain text, without a box to type in.
const plain = l => esc(l.replace(/\n\(Max characters: \d+\)/g, "").replace(/\s*\*(?=$|\|)/g, "").replace("|", "\n")).replace(/\n/g, "<br>");
const fullDate = v => { const d = new Date(v + "T00:00:00Z"); return isNaN(d) ? v : d.toLocaleDateString("en-US", { timeZone: "UTC", year: "numeric", month: "long", day: "numeric" }); };
function answer([key, label, type, x], v) {
  const text = type === "count" ? (v ? String(v.length) : "") : Array.isArray(v) ? v.join(", ") : type === "date" && v ? fullDate(v) : String(v ?? "").trim();
  return `<div class="field"><p class="lb">${plain(label)}</p><p class="ans${text ? "" : " no"}">${esc(text) || "Not answered yet"}</p></div>` + (type === "count" ? rows(key, v || [], x) : "");
}
let uid = 0;
const star = l => esc(l).replace(/\*$/, "<i>*</i>").replace(/\n/g, "<br>");
function field([key, label, type, x], v, at) {
  const id = "f" + ++uid, a = `id="${id}" data-at="${at}" data-k="${key}"`;
  if (kid) return answer([key, label, type, x], v);
  let pre = ""; if (label.includes("|")) { const [p, l] = label.split("|"); pre = `<p class="lb">${star(p)}</p>`; label = l; }
  const lab = `<label for="${id}">${star(label)}</label>`;
  if (type === "select") return `<div class="field">${lab}<select class="inp" ${a}><option value=""></option>${x.map(o => `<option${o === v ? " selected" : ""}>${esc(o)}</option>`).join("")}</select></div>`;
  const chars = x && (type === "area" || type === "text") ? `<p class="chars${(v || "").length >= x ? " full" : ""}">${(v || "").length}/${x}</p>` : "";
  if (type === "area") return `<div class="field">${pre}${lab}<textarea ${a} maxlength="${x || 30000}">${esc(v)}</textarea>${chars}</div>`;
  if (type === "checks" || type === "one") return `<fieldset class="field checks" data-at="${at}" data-k="${key}" data-t="${type}"><legend>${star(label)}</legend>${x.map(o => `<label><input type="checkbox" value="${esc(o)}"${(v || []).includes(o) ? " checked" : ""}>${esc(o)}</label>`).join("")}</fieldset>`;
  if (type === "count") {
    const list = v || [], [max] = x;
    return `<div class="field">${lab}<select class="inp" id="${id}" data-count="${key}"><option value=""></option>${up(0, max).map(o => `<option${v && +o === list.length ? " selected" : ""}>${o}</option>`).join("")}</select></div>`
      + rows(key, list, x);
  }
  const extra = type === "number" ? ` min="0" step="${x || 1}" inputmode="decimal"` : ` maxlength="${x || 200}"`;
  return `<div class="field">${lab}<input class="inp" type="${type}" ${a} value="${esc(v)}"${type === "date" ? ' max="2100-12-31"' : extra}>${chars}</div>`;
}
// The courses, tests, activities or honors under a "how many" question.
function rows(key, list, [, head, make, name]) {
  return list.map((row, i) => {
    const inside = make(i + 1).map(f => field(f, row[f[0]], key + "." + i)).join("");
    if (!name) return `<div class="rep${head ? "" : " tight"}">${head ? `<h3>${head} ${i + 1}</h3>` : ""}${inside}</div>`;
    const at = key + "." + i, open = (folds[tab] ||= new Set(list.length && !filled(list[0]) ? [key + ".0"] : [])).has(at);   // folded to one line; a new, empty list starts with the first one open
    return `<details class="fold" data-fold="${at}"${open ? " open" : ""}><summary>${foldLine(at)}</summary><div class="rep">${inside}</div></details>`;
  }).join("");
}
const reline = i => { const f = i.closest(".fold"); if (f) $("summary", f).innerHTML = foldLine(f.dataset.fold); };   // keep the folded line in step while typing
const place = at => { if (!at) return part(); const [k, i] = at.split("."); return part()[k][i]; };

const studentName = () => [data.profile?.firstName, data.profile?.lastName].filter(Boolean).join(" ") || (boss || kid)?.name || "";
const section = (title, body, open, extra = "") => `<details class="sect"${open ? " open" : ""}><summary><h2>${title}</h2>${extra}<span class="chev" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m7 14 5-5 5 5"/></svg></span></summary><div class="sect-in">${body}</div></details>`;
const saver = '<div class="save"><span class="said" role="status"></span><button class="btn" data-save>Save</button></div>';
const save = () => kid ? "" : saver;

/* tabs */
const logo = new Map(COLLEGES);
const uni = (n, end = "") => `<li>${logo.has(n) ? `<img src="/assets/img/colleges/${logo.get(n)}" alt="" width="40" height="40" loading="lazy">` : '<span class="nologo"></span>'}<span>${esc(n)}</span>${end}</li>`;
const LISTS = [["reach", "Reach"], ["target", "Target"], ["safety", "Safety"]];

/* deadlines, admin view: this student's deadlines, and the full list to tick from */
const ownDue = () => deadlines.filter(d => d.users.includes(boss.uid)).sort(byDate);
let dueWord = "", noteDrafts = {}, dueOpen = new Set();   // notes being written, and which deadlines are open: kept when the list is drawn again
const dueForm = () => formHtml({ ...form, where: "other student" }, form.id ? deadlines.find(d => d.id === form.id).users.filter(x => x !== boss.uid).length : 0);
function dueEditor() {
  return (ownDue().map(d => form?.id === d.id ? dueForm() : dueCard(d, `<div class="dueacts"><button type="button" class="lite" data-due="edit" data-id="${esc(d.id)}">Edit deadline</button><button type="button" class="lite" data-due="remove" data-id="${esc(d.id)}">Remove</button></div><div class="field noteedit"><label for="note-${esc(d.id)}">Note for this student</label><textarea id="note-${esc(d.id)}" data-duenote="${esc(d.id)}" maxlength="3000">${esc(noteDrafts[d.id] ?? review.dueNotes?.[d.id])}</textarea><p class="tip">Only this student sees it, on this deadline.</p></div><div class="dueacts"><button type="button" class="lite" data-due="note" data-id="${esc(d.id)}">Save note</button><span class="duesaid said" role="status"></span></div>`)).join("") || (form ? "" : '<p class="none">No deadlines at the moment.</p>'))
    + (form && !form.id ? dueForm() : "");
}
const dueRows = () => deadlines.filter(d => d.name.toLowerCase().includes(dueWord)).sort(byDate).map(d => `<label><input type="checkbox" data-pickdue value="${esc(d.id)}"${d.users.includes(boss.uid) ? " checked" : ""}><span>${esc(d.name)} <small>${esc(when(d))}</small></span></label>`).join("") || '<p class="none">No results.</p>';
const duePicker = () => !deadlines.length ? `<div class="dueall"><p class="tip">The list of deadlines is empty.</p><div class="dueadd"><button type="button" class="btn" data-due="import">Add the 50 deadlines from the old site</button><button type="button" class="lite" data-due="new">New deadline</button></div><p class="duesaid said" role="status"></p></div>` : `<div class="dueall"><div class="dueadd"><input class="inp" type="search" data-finddue placeholder="Search all ${deadlines.length} deadlines" aria-label="Search all deadlines" value="${esc(dueWord)}"><button type="button" class="lite" data-due="new">New deadline</button></div>
    <p class="tip">Tick a deadline to add it to this student's dashboard.</p><fieldset class="who" aria-label="All deadlines">${dueRows()}</fieldset><p class="duesaid said" role="status"></p></div>`;
const drawDue = () => { const el = $("#due", root); if (!el) return; el.innerHTML = dueEditor(); $("#nextup", root).innerHTML = nextUp(ownDue().find(d => d.date)); };
const drawRows = () => { const el = $(".dueall .who", root); if (el) { const y = el.scrollTop; el.innerHTML = dueRows(); el.scrollTop = y; } };
const dueSay = (t, at = root) => { const m = $(".duesaid", at); if (m) m.textContent = t; };
const dueFail = (err, at) => { console.error(err); dueSay("Not saved. Please try again.", at); };
async function setDue(d, on, ctl) {
  ctl.disabled = true; dueSay("", $(".dueall", root));
  try { await api.assignDeadline(d.id, boss.uid, on); d.users = d.users.filter(x => x !== boss.uid).concat(on ? boss.uid : []); if (!on && form?.id === d.id) { form = null; dirty.delete("form"); } drawDue(); ctl.isConnected && "pickdue" in ctl.dataset || drawRows(); }
  catch (err) { if (ctl.type === "checkbox") ctl.checked = !on; dueFail(err, $(".dueall", root)); }
  finally { ctl.disabled = false; }
}
// First time only: puts the 50 deadlines of the old site in the database. A second try only adds what is missing.
async function importDue(b) {
  b.disabled = true; b.textContent = "Adding…"; dueSay("", $(".dueall", root));
  try {
    const all = await (await fetch("/assets/data/deadlines.json")).json(), had = new Set((await api.loadDeadlines()).map(d => d.name));
    for (const x of all) if (!had.has(x.name)) await api.saveDeadline(null, { ...x, date: x.date ? new Date(x.date + "T00:00:00+09:00") : null, users: [] });
    deadlines = await api.loadDeadlines(); if (tab === "dashboard") { drawDue(); drawPicker(); }
  } catch (err) { b.disabled = false; b.textContent = "Try again"; dueFail(err, $(".dueall", root)); }
}
const drawPicker = () => { const el = $(".dueall", root); if (el) el.outerHTML = duePicker(); };
function onDue(b) {
  if (b.dataset.due === "import") return importDue(b);
  const what = b.dataset.due, d = deadlines.find(x => x.id === b.dataset.id);
  if (what === "note") return saveNote(d, b);
  if (what === "remove") return setDue(d, false, b);
  if (what !== "cancel" && form && dirty.has("form")) return $("#dn").focus();   // finish the open one first
  form = what === "new" ? {} : what === "edit" ? openForm(d) : null;
  dirty.delete("form"); drawDue(); form ? $("#dn").focus() : $("[data-due=new]", root).focus({ preventScroll: true });
}
async function saveNote(d, b) {
  const card = b.closest(".due"), text = $("textarea", card).value.trim(); b.disabled = true; dueSay("", card);
  try {
    await api.saveDueNote(boss.uid, d.id, text); (review.dueNotes ||= {})[d.id] = text;
    if ((noteDrafts[d.id] ?? text).trim() === text) delete noteDrafts[d.id];
    if (!Object.keys(noteDrafts).length) dirty.delete("note");
    $("h3", card).innerHTML = esc(d.name) + (text ? "<i>Note</i>" : "");
    b.textContent = "Saved"; b.classList.add("saved"); setTimeout(() => { b.textContent = "Save note"; b.classList.remove("saved"); }, 2000);
  } catch (err) { dueFail(err, card); } finally { b.disabled = false; }
}
async function saveDue(f) {
  const old = deadlines.find(d => d.id === form.id), d = readForm(f, old ? old.users : [boss.uid]), b = $("button:not([type])", f);
  if (!d.name) return $("#dn").focus();
  b.disabled = true;
  try { const id = await api.saveDeadline(old?.id, d); old ? Object.assign(old, d) : deadlines.push({ id, ...d }); form = null; dirty.delete("form"); drawDue(); drawPicker(); }
  catch (err) { b.disabled = false; dueFail(err, f); }
}

/* settings: the account of the person logged in (not in the admin view) */
let my = null;   // { name, email, ways, leaveAt }
const pwBox = (id, label, auto, extra = "") => `<div class="field"><label for="${id}">${label}</label><input class="inp" id="${id}" type="password" autocomplete="${auto}" maxlength="200" required${extra}></div>`;
const settingsView = () => `<div class="sect-in solo setting"><h2>Account</h2><dl><div><dt>Name</dt><dd>${esc(my.name) || "–"}</dd></div><div><dt>Email</dt><dd>${esc(my.email)}</dd></div><div><dt>Log in with</dt><dd>${[my.ways.password && "Email and password", my.ways.google && "Google"].filter(Boolean).join(", ")}</dd></div></dl><p class="tip">To change your name or email, please contact Primer.</p></div>
  <div class="sect-in solo setting"><h2>Password</h2>${my.ways.password ? `<form class="pwform"><input type="email" value="${esc(my.email)}" autocomplete="username" hidden>${pwBox("pw0", "Current password", "current-password")}${pwBox("pw1", "New password", "new-password", ' minlength="8"')}${pwBox("pw2", "New password again", "new-password", ' minlength="8"')}<p class="tip">At least 8 characters. Forgot your current password? Log out and press <span class="nowrap" lang="ko">비밀번호 찾기</span> on the login page.</p><div class="dueacts"><button class="btn">Change password</button><span class="said" role="status"></span></div></form>` : "<p>You log in with Google, so there is no password to change here.</p>"}</div>
  <div class="sect-in solo setting"><h2>Delete account</h2>${my.leaveAt ? `<p><b>You asked us to delete your account on ${esc(my.leaveAt.toLocaleDateString("en-US", { timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric" }))}.</b> Primer will check your request. Until then, you can keep using your account.</p>` : `<p>Ask Primer to delete your account. ${kid ? "Your child's dashboard stays as it is." : "Everything in your dashboard is deleted with it: your answers, colleges, ratings and comments."} Once it is deleted, it can't be undone.</p>`}<div class="dueacts"><button type="button" class="lite${my.leaveAt ? "" : " danger"}" data-leave="${my.leaveAt ? "" : 1}">${my.leaveAt ? "Cancel request" : "Request deletion"}</button><span class="said" role="status"></span></div></div>
  <p class="legal"><a href="/terms/" target="_blank" lang="ko">이용약관</a><a href="/privacy/" target="_blank" lang="ko">개인정보 처리방침</a></p>`;
const wrong = (f, err) => {
  const m = $(".said", f), c = err.code || ""; m.classList.add("bad"); 
  console.error(err);
  m.textContent = /invalid-credential|wrong-password/.test(c) ? "The password is not correct." : /weak-password|password-does-not-meet/.test(c) ? "Please choose a longer password." : /too-many/.test(c) ? "Too many tries. Please wait a few minutes." : "That did not work. Please try again.";
};
async function setPassword(f) {
  const m = $(".said", f), b = $("button", f), [old, a, again] = ["#pw0", "#pw1", "#pw2"].map(s => $(s, f).value); m.classList.add("bad"); m.textContent = "";
  if (a !== again) { m.textContent = "The new passwords are not the same."; return $("#pw2").focus(); }
  if (a === old) { m.textContent = "Please choose a different password."; return $("#pw1").focus(); }
  b.disabled = true;
  try { await api.changePassword(old, a); f.reset(); m.classList.remove("bad"); m.textContent = ""; b.textContent = "Changed"; b.classList.add("saved"); setTimeout(() => { b.textContent = "Change password"; b.classList.remove("saved"); }, 2500); }
  catch (err) { wrong(f, err); } finally { b.disabled = false; }
}
async function leave(b) {
  const on = !!b.dataset.leave, box = b.closest(".setting"); b.disabled = true; $(".said", box).textContent = "";
  try { await api.askToLeave(on); my.leaveAt = on ? new Date() : null; const y = scrollY; draw(); scrollTo(0, y); $("[data-leave]", root).focus({ preventScroll: true }); }
  catch (err) { b.disabled = false; wrong(box, err); }
}

/* parents, admin view: their accounts are made here, and only show this student's dashboard */
let parents = [], adding = false;
const parentBox = () => (parents.length ? `<ul class="plist">${parents.map(p => `<li><div class="pwho"><div><b>${esc(p.name || p.email)}</b>${p.name ? `<span>${esc(p.email)}</span>` : ""}</div><button type="button" class="lite" data-par="remove" data-id="${esc(p.uid)}">Remove</button></div>
    <div class="pmsg"><pre lang="ko">${esc(api.parentMessage(studentName(), p.email, p.password))}</pre><button type="button" class="lite" data-par="copy" data-id="${esc(p.uid)}">Copy message</button></div></li>`).join("")}</ul><p class="tip">Only admins can see these passwords. When a parent changes theirs in Settings, it disappears from here. After a reset by email, the one here stops working.</p>` : adding ? "" : '<p class="none">No parents yet.</p>')
  + (adding ? `<form class="pform"><div class="field"><label for="pn">Parent name</label><input class="inp" id="pn" maxlength="100" autocomplete="off" required></div><div class="field"><label for="pe">Parent email</label><input class="inp" id="pe" type="email" maxlength="200" autocomplete="off" required></div><p class="tip">Use their real email, so they can reset the password themselves. They can see everything in this dashboard, but not change it.</p><div class="dueacts"><button class="btn">Create account</button><button type="button" class="lite" data-par="cancel">Cancel</button></div></form>` : '<div class="dueacts"><button type="button" class="lite" data-par="add">Add parent</button></div>')
  + '<p class="duesaid said" role="status"></p>';
const drawParents = () => { const el = $("#parents", root); if (el) el.innerHTML = parentBox(); const n = $("[data-toparents] b", root); if (n) n.textContent = parents.length; };
async function onParent(b) {
  const what = b.dataset.par, el = $("#parents", root);
  if (what === "copy") {
    try { await navigator.clipboard.writeText($("pre", b.parentNode).textContent); b.textContent = "Copied"; setTimeout(() => { b.textContent = "Copy message"; }, 2000); }
    catch { getSelection().selectAllChildren($("pre", b.parentNode)); dueSay("Press Ctrl+C or ⌘C to copy the selected text.", el); }
    return;
  }
  if (what === "remove") {
    const p = parents.find(x => x.uid === b.dataset.id);
    if (!api.demo && !confirm(`${p.name || p.email} will no longer see this dashboard. Continue?`)) return;
    b.disabled = true;
    try { await api.removeParent(p.uid, boss.uid); parents = parents.filter(x => x !== p); drawParents(); } catch (err) { b.disabled = false; dueFail(err, el); }
    return;
  }
  adding = what === "add"; drawParents(); (adding ? $("#pn") : $("[data-par=add]", el)).focus({ preventScroll: !adding });
}
async function addParent(f) {
  const el = $("#parents", root), b = $("button:not([type])", f), name = $("#pn").value.trim(), email = $("#pe").value.trim().toLowerCase(); if (!name) return $("#pn").focus();
  b.disabled = true; b.textContent = "Creating…"; dueSay("", el);
  try {
    const p = await api.addParent({ name, email, kid: boss.uid, sure: b.dataset.sure === email });
    parents = parents.filter(x => x.uid !== p.uid).concat({ ...p, email }); adding = false; drawParents();
    dueSay(p.isNew ? "" : "This email already had an account, so it was linked to this student.", $("#parents", root));
    $("#parents .plist > :last-child", root)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  } catch (err) {
    b.disabled = false; b.textContent = "Create account";
    if (err.code === "primer/check-first") {   // the next press links it, as long as the email stays the same
      b.dataset.sure = email; b.textContent = "Yes, link this account";
      return dueSay(`Someone already signed up with this email${err.name ? ` as "${err.name}"` : ""}. Ask the parent if it was them before you link it: this account will see everything in this dashboard.`, el);
    }
    console.error(err);
    dueSay({ "primer/is-student": "This email belongs to a student or an admin. Use the parent's own email.", "auth/invalid-email": "Please check the email address.", "auth/email-already-in-use": "This email is already in use, but has no account on the Members page yet. Ask them to log in once, then try again." }[err.code] || "Not created. Please try again.", el);
  }
}

const daysLeft = d => Math.round((Date.parse(next(d)) - Date.parse(new Date().toLocaleDateString("sv-SE"))) / 864e5);
const leftText = d => { if (!d.date) return ""; const n = daysLeft(d); return n === 0 ? "Last day" : n === 1 ? "1 day left" : `${n} days left`; };
const noteOf = d => (review.dueNotes?.[d.id] || "").trim();
const dueCard = (d, more = "") => `<details class="due" data-dueid="${esc(d.id)}"${dueOpen.has(d.id) ? " open" : ""}><summary><h3>${esc(d.name)}${noteOf(d) ? "<i>Note</i>" : ""}</h3><span>${esc(when(d))}</span><span class="d-left">${leftText(d)}</span></summary>${!boss && noteOf(d) ? `<div class="duenote"><b>Note</b><p>${rich(noteOf(d))}</p></div>` : ""}<p class="reg">🔔 <b>Registration</b>: ${esc(when(d))}</p><div>${rich(d.content)}</div>${more}</details>`;
const nextUp = d => !d ? "" : `<div class="nextup"><div><p>Next deadline</p><h2>${esc(d.name)}</h2><p>${esc(when(d))}</p><button type="button" data-seedue="${esc(d.id)}">See details</button></div><p class="dleft">${daysLeft(d) ? `<b>${daysLeft(d)}</b>day${daysLeft(d) === 1 ? "" : "s"} left` : "<b>Today</b>is the last day"}</p></div>`;
const views = {
  dashboard() {
    const r = review.ratings || {}, c = data.colleges || {};
    const due = [...deadlines].filter(d => !boss || d.users.includes(boss.uid)).sort(byDate), first = due.find(d => d.date);
    const picked = LISTS.filter(([k]) => c[k]?.length);
    return `<div id="nextup">${nextUp(first)}</div>`
      + section((kid ? "Progress" : "Your progress") + (studentName() ? `: <span class="pname">${esc(studentName())}</span>` : ""), `<ul class="todo">${Object.keys(TABS).filter(progress).map(k => { const [d, a] = progress(k), lists = LISTS.filter(([l]) => c[l]?.length).length, part = k === "colleges" ? lists / 3 : a ? d / a : 0, full = part === 1; return `<li><a href="${href(k)}" data-tab="${k}">${ICON[k]}<b>${TABS[k].title}</b>${a && full ? OK : `<span class="state-n">${inWords(k)}</span>`}<span class="bar-p${full ? " full" : ""}"><i style="width:${Math.round(part * 100)}%"></i></span></a></li>`; }).join("")}</ul>`, true)
      + section("Upcoming deadlines", boss ? `<div id="due">${dueEditor()}</div>${duePicker()}` : due.length ? `<div id="duelist">${due.map(d => dueCard(d)).join("")}</div>` : '<p class="none">No deadlines at the moment.</p>', true)
      + section("Ratings", `<p class="tip">1 is the highest rating.</p><ul class="rate">${["Academic", "Extracurricular", "Personal", "Athletic"].map(n => `<li>${boss ? `<input data-rate="${n.toLowerCase()}" value="${esc(r[n.toLowerCase()])}" maxlength="4" inputmode="decimal" placeholder="–" aria-label="${n} rating">` : `<b>${esc(r[n.toLowerCase()] ?? "–") || "–"}</b>`}${n}</li>`).join("")}</ul>${field(["notes", "Notes", "area"], part().notes, "")}${save()}`, true)
      + section(kid ? "College Shortlist" : "Your College Shortlist", picked.length ? picked.map(([k, n]) => `<h3 class="tier ${k}">${n}</h3><ul class="unis">${c[k].map(x => uni(x)).join("")}</ul>`).join("") : '<p class="none">No colleges yet.</p>', true, kid ? "" : `<a class="edit" href="${href("colleges")}" data-tab="colleges">Edit</a>`)
      + (boss ? section("Parents", `<div id="parents">${parentBox()}</div>`, true) : "");
  },
  branding: () => kid ? `<div class="sect-in solo"><div class="reading" id="editor"></div></div>` : `<div class="sect-in solo"><p>Developing a strong personal brand and story is crucial when crafting your essays. This helps colleges understand <b>who you are beyond your grades and activities</b>, giving them insight into your unique perspective, values, and aspirations. Your personal brand should be consistent throughout your application, from your essays to your recommendations and activity descriptions, creating a cohesive and authentic narrative about yourself.</p><div class="editor"><div id="editor"></div></div>${save()}</div>`,
  colleges: () => kid ? `<div class="sect-in solo"><div id="mine"></div></div>` : `<div class="sect-in solo"><div><form class="find" role="search"><input class="inp" type="search" placeholder="${innerWidth < 480 ? "Search colleges" : "Search for colleges and universities"}" aria-label="Search for colleges and universities"><button aria-label="Search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.500"/><path d="m16 16 5 5"/></svg></button></form><ul class="unis pick" tabindex="0" aria-label="Colleges"></ul><p class="tip">Choose Reach, Target or Safety to add a college. Press it again to remove it.</p></div><div id="mine"></div>${save()}</div>`,
  settings: () => settingsView(),
  additional: () => boss ? `<div class="sect-in solo"><div class="field"><label for="comments">Comments for the student</label><textarea id="comments" data-comments maxlength="20000">${esc(review.comments)}</textarea><p class="tip">${TIP}</p></div>${save()}</div>` : `<div class="sect-in solo">${review.comments ? `<div>${rich(review.comments)}</div>` : '<p class="none">No comments at the moment.</p>'}</div>`
};
const formView = t => t.sections.map(([title, fields, intro], i) => section(title, (intro && !kid ? `<div class="about">${intro}</div>` : "") + fields.map(f => field(f, part()[f[0]], "")).join(""), t.open?.has(i) ?? i === 0)).join("") + (kid ? "" : `<div class="sect-in solo last">${save()}</div>`);
// "Open all / Close all": the sections of this tab, or the activities and honors where there is only one section.
const foldable = () => { const s = $$(".sect", root); return s.length > 1 ? s : $$(".fold", root); };
const drawAll = () => { const b = $("[data-all]", root); if (!b) return; const all = foldable(); b.hidden = all.length < 2; const shut = all.every(d => d.open), l = shut ? "Close all" : "Open all";
  if (b.ariaLabel !== l) { b.setAttribute("aria-label", l); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${shut ? "m7 4 5 5 5-5M7 20l5-5 5 5" : "m7 9 5-5 5 5M7 15l5 5 5-5"}"/></svg>`; } };

const MAX = 10, listOf = n => LISTS.find(([k]) => part()[k]?.includes(n))?.[0];
// Every college keeps its three buttons: press one to add it, another one to move it, the same one again to take it off.
function drawColleges() {
  const c = part(); if (!kid) drawPick(c);
  $("#mine").innerHTML = LISTS.map(([k, l]) => `<section class="${k}"><h3>${l}<small>${(c[k] || []).length}/${MAX}</small></h3><ul class="unis">${(c[k] || []).map(n => uni(n, kid ? "" : `<button type="button" class="del" data-del="${k}" data-n="${esc(n)}" aria-label="Remove ${esc(n)}"><svg viewBox="0 0 24 24"><path d="m7 7 10 10m0-10L7 17"/></svg></button>`)).join("") || '<li class="none">No colleges yet.</li>'}</ul></section>`).join("");
}
function drawPick(c) {
  const q = $(".find input", root).value.trim().toLowerCase(), hits = COLLEGES.map(x => x[0]).filter(n => n.toLowerCase().includes(q));
  $(".pick", root).innerHTML = hits.length ? hits.map(n => {
    const at = listOf(n);
    return uni(n, `<span class="adds">${LISTS.map(([k, l]) => { const on = at === k, full = !on && (c[k] || []).length >= MAX; return `<button type="button" class="${k}" data-pick="${k}" data-n="${esc(n)}" aria-pressed="${on}"${full ? ` disabled title="${l} is full (${MAX})"` : ""} aria-label="${esc(n)}: ${l}">${l}</button>`; }).join("")}</span>`);
  }).join("") : '<li class="none">No results found.<br>Try adjusting your search.</li>';
}
const FORMATS = ["font", "bold", "italic", "underline", "strike", "color", "background", "header", "list", "indent", "align", "link"];   // text only: no pictures or embedded pages
let quillReady;
const loadQuill = () => quillReady ||= new Promise((ok, no) => {
  const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "/assets/vendor/quill.snow.css"; document.head.append(l);
  const s = document.createElement("script"); s.src = "/assets/vendor/quill.js"; s.onload = ok; s.onerror = () => { quillReady = null; no(new Error("editor")); }; document.head.append(s);
});
async function drawEditor() {
  await loadQuill(); const el = $("#editor"); if (!el || el.classList.contains("ql-container")) return;
  const old = (() => { try { return JSON.parse(data.branding?.text || "[]"); } catch { return []; } })();   // unreadable draft: start empty
  if (kid) {
    const q = new window.Quill(el, { theme: "snow", readOnly: true, formats: FORMATS, modules: { toolbar: false } }); q.setContents(old, "silent");
    if (!q.getText().trim()) el.outerHTML = '<p class="none">Nothing written yet.</p>'; return;
  }
  const q = new window.Quill(el, { theme: "snow", formats: FORMATS, modules: { toolbar: [[{ font: [] }], ["bold", "italic", "underline", "strike"], [{ color: [] }, { background: [] }], [1, 2, 3, 4].map(header => ({ header })), [{ list: "ordered" }, { list: "bullet" }], [{ indent: "-1" }, { indent: "+1" }, { align: [] }, "link"]] } });
  q.setContents(old, "silent");
  q.root.setAttribute("aria-label", "Personal Branding");
  const mine = data.branding ||= {}; q.on("text-change", () => { mine.text = JSON.stringify(q.getContents()); touch("branding"); });
}

function draw() {
  const t = TABS[tab];
  $$(".side a[data-tab]", root).forEach(a => a.dataset.tab === tab ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  drawSide();
  $(".board", root).innerHTML = `<div class="board-top"><h1>${esc(t.title)}</h1>${kid && tab !== "settings" ? '<span class="vonly">View only</span>' : ""}</div>${kids?.length > 1 && tab !== "settings" ? `<div class="kids" role="group" aria-label="Student">${kids.map(k => `<button type="button" data-kid="${esc(k.uid)}" aria-pressed="${k === kid}">${esc(k.name || k.email)}</button>`).join("")}</div>` : ""}<button type="button" class="allbtn" data-all hidden></button>${t.sections ? formView(t) : views[tab]()}`;
  document.title = t.title + " | Primer";
  drawAll();
  if (tab === "colleges") drawColleges();
  if (tab === "branding") drawEditor().catch(() => { $("#editor").textContent = "The editor could not load. Please refresh the page."; });
  drawNag();
}
function go(t, push = true) {
  tab = t; if (push && !api.demo) history.pushState(null, "", href(t));
  draw(); scrollTo(0, 0); drawNag();
}
const fromPath = () => boss ? (t => Object.hasOwn(TABS, t) && t !== "settings" ? t : "dashboard")(new URLSearchParams(location.search).get("tab")) : Object.keys(TABS).find(t => href(t) === location.pathname.replace(/\/?$/, "/")) || "dashboard";

const lastKid = id => { try { return id ? sessionStorage.setItem("kid", id) : sessionStorage.getItem("kid"); } catch { return null; } };
// Parents, and students moved from the old site, did not sign up here, so the terms are agreed to once, at the first login.
function agree(student) {
  root.innerHTML = `<form class="consent" lang="ko">${student ? "<h1>학생 대시보드</h1><p>새 Primer 대시보드에 오신 것을 환영합니다.</p>" : "<h1>학부모 대시보드</h1><p>자녀의 대시보드를 보실 수 있습니다. 보기 전용이라 내용은 수정할 수 없습니다.</p>"}
    <label><input type="checkbox" required><span><a href="/terms/" target="_blank">이용약관</a> 및 <a href="/privacy/" target="_blank">개인정보 처리방침</a>에 동의합니다.</span></label><button class="btn">시작하기</button><p class="said bad" role="alert"></p></form>`;
  return new Promise(ok => { const f = $("form", root); f.onsubmit = async e => {
    e.preventDefault(); e.stopPropagation(); const b = $("button", f); b.disabled = true;
    try { await api.agree(); ok(); } catch (err) { console.error(err); b.disabled = false; $(".said", f).textContent = "저장하지 못했습니다. 다시 시도해 주세요."; }
  }; });
}

export async function start(openMenu) {
  root = $("#dash"); dirty = new Set(); boss = form = kids = kid = null; adding = false; parents = []; dueWord = ""; noteDrafts = {}; dueOpen = new Set(); Object.keys(folds).forEach(k => delete folds[k]);
  const forAdmin = "admin" in root.dataset, id = forAdmin && new URLSearchParams(location.search).get("id");
  // Starts loading the answers right away, while the account is still being checked.
  const role = api.known(), soon = forAdmin ? role === "admin" && id ? { who: api.loadUser(id), all: api.loadStudent(id), folks: api.loadParents(id) } : {} : role === "member" ? { all: api.loadStudent() } : {};
  Object.values(soon).forEach(p => p.catch(() => {})); const get = (p, again) => p ? p.catch(again) : again();
  try {
    const u = await api.user(); if (!u) return location.replace("/login/?next=" + encodeURIComponent(location.pathname + (forAdmin ? location.search : "")));
    const who = await api.account(); if (forAdmin && who.admin && id) {
      const s = await get(soon.who, () => api.loadUser(id)); if (!s?.member) return location.replace("/admin/");
      boss = { ...s, uid: id };
    } else if (forAdmin) return location.replace(who.admin ? "/admin/" : "/dashboard/");
    else if (!who.member && who.children?.length && !who.admin) {
      if (!who.agreedAt) await agree();
      kids = (await Promise.all(who.children.map(id => api.loadUser(id).then(k => k && { ...k, uid: id }).catch(() => null)))).filter(k => k?.member);
      if (!kids.length) { root.innerHTML = '<div class="dash-wait" lang="ko"><p>지금 볼 수 있는 학생 대시보드가 없습니다.<br>Primer로 문의해 주세요.</p><button type="button" class="btn" data-out>로그아웃</button></div>'; $("[data-out]", root).onclick = async () => { await api.logout(); location.href = "/"; }; return; }
      kid = kids.find(k => k.uid === lastKid()) || kids[0];
    } else if (!who.member) return location.replace(who.admin ? "/admin/" : "/waiting/");
    else if (!who.agreedAt) await agree(true);   // moved from the old site by an admin: they agree at the first login
    const [all, folks] = await Promise.all([kid ? api.loadChild(kid.uid) : get(soon.all, () => api.loadStudent(boss?.uid)), boss ? get(soon.folks, () => api.loadParents(boss.uid)) : []]);
    ({ student: data, review, deadlines } = all); parents = folks;
    my = { name: who.name, email: who.email, ways: boss ? {} : await api.ways(), leaveAt: who.leaveAt?.toDate?.() || who.leaveAt || null };
  } catch (e) { console.error(e); root.innerHTML = '<p class="dash-wait">Could not load the dashboard. Please refresh the page.</p>'; return; }
  const items = Object.entries(TABS).filter(([k]) => k !== "settings"), back = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>';
  root.innerHTML = `${boss ? `<div class="viewing"><a href="/admin/">← Members</a><p><b>${esc(boss.name || boss.email)}</b>${boss.name ? `<span>${esc(boss.email)}</span>` : ""}</p><button type="button" data-toparents>Parents <b>${parents.length}</b></button></div>` : ""}
    <div class="dash-in"><button class="burger" aria-label="Open menu"><svg class="ico" viewBox="0 0 24 24"><path d="M3 5h18M3 12h18M3 19h18"/></svg></button><nav class="side" aria-label="Dashboard">${items.map(([k, t]) => `<a href="${href(k)}" data-tab="${k}">${ICON[k]}<span>${t.title}</span><span></span></a>`).join("")}${boss ? "" : `<a class="quiet first" href="${href("settings")}" data-tab="settings">${ICON.settings}<span>Settings</span><span></span></a>`}<a class="quiet${boss ? " first" : ""}" href="/">${back}<span>Back to Primer</span></a><button class="quiet" data-out><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M9.500 12H20M16 8l4 4-4 4"/></svg><span>Log out</span></button></nav><div class="board"></div></div><div class="nag" role="status" hidden><span></span><button type="button" data-saveall>Save</button></div>`;
  tab = fromPath(); draw();

  $(".burger", root).onclick = () => {
    const m = openMenu({
      rows: items.map(([k, t]) => ({ href: href(k), text: t.title, icon: ICON[k], end: mark(k), on: k === tab, tab: k })),
      more: [...(boss ? [{ href: "/admin/", text: "Members", icon: ICON.profile }] : []), ...(boss ? [] : [{ href: href("settings"), text: "Settings", icon: ICON.settings, on: tab === "settings", tab: "settings" }]), { href: "/", text: "Back to Primer", icon: back }, { text: "Log out", icon: $(".side [data-out] svg", root).outerHTML }]
    });
    m.el.lang = "en";
    m.el.addEventListener("click", e => {
      const a = e.target.closest("a[data-tab]"), leave = e.target.closest("[data-out]"); if (!a && !leave) return;
      e.preventDefault(); e.stopPropagation(); m.close(); a ? go(a.dataset.tab) : out();
    });
  };
  const out = async () => {
    if (dirty.size && !api.demo && !confirm("You have unsaved changes. Log out anyway?")) return;
    dirty.clear(); await api.logout(); root.textContent = ""; location.href = "/";
  };
  root.onclick = async e => {
    const a = e.target.closest("a[data-tab]");
    if (a && !e.metaKey && !e.ctrlKey) { e.preventDefault(); e.stopPropagation(); return go(a.dataset.tab); }
    const b = e.target.closest("button"); if (!b) return;
    if ("out" in b.dataset) return out();
    if (b.dataset.move) { e.preventDefault(); return move(b); }
    if (b.dataset.due) return onDue(b);
    if (b.dataset.par) return onParent(b);
    if ("leave" in b.dataset) return leave(b);
    if ("toparents" in b.dataset) { if (tab !== "dashboard") go("dashboard"); const d = $("#parents", root).closest(".sect"); d.open = true; return d.scrollIntoView({ behavior: "smooth", block: "start" }); }
    if (b.dataset.kid) {
      const k = kids.find(x => x.uid === b.dataset.kid); if (k === kid) return; b.disabled = true;
      try { ({ student: data, review, deadlines } = await api.loadChild(k.uid)); kid = k; lastKid(k.uid); dueOpen = new Set(); Object.keys(folds).forEach(x => delete folds[x]); draw(); $(`[data-kid="${CSS.escape(k.uid)}"]`, root).focus({ preventScroll: true }); }
      catch (err) { console.error(err); b.disabled = false; }
      return;
    }
    if ("saveall" in b.dataset) {
      const n = b.closest(".nag"); if (n.dataset.busy) return; n.dataset.busy = 1; b.textContent = "Saving…";
      const ok = (await Promise.all(unsaved().map(saveTab))).every(Boolean); delete n.dataset.busy; failed = !ok;
      $$(".board .said.bad", root).forEach(x => x.classList.remove("bad"));
      if (ok && !unsaved().length) { clearTimeout(thanks); thanks = setTimeout(() => { thanks = 0; drawNag(); }, 1800); }
      return drawSide();
    }
    if ("all" in b.dataset) {
      const all = foldable(), open = !all.every(d => d.open), at = all.find(d => d.getBoundingClientRect().bottom > 60) || all[0], y = at.getBoundingClientRect().top;
      all.forEach(d => d.open = open); drawAll();
      const now = at.getBoundingClientRect().top; if (now !== y) scrollBy(0, now - Math.max(y, Math.min(20, now)));   // the section you were looking at stays in view
      return;
    }
    if (b.dataset.seedue) { const d = $(`[data-dueid="${CSS.escape(b.dataset.seedue)}"]`, root); if (d) { d.closest(".sect").open = d.open = true; d.scrollIntoView({ behavior: "smooth", block: "center" }); } return; }
    if (b.dataset.pick || b.dataset.del) {
      const c = part(), n = b.dataset.n, from = listOf(n), to = b.dataset.pick;
      if (from) c[from] = c[from].filter(x => x !== n);
      if (to && to !== from) c[to] = [...(c[to] || []), n];
      const y = $(".pick", root).scrollTop; touch(); drawColleges(); $(".pick", root).scrollTop = y;
      return (to ? $(`[data-pick="${to}"][data-n="${CSS.escape(n)}"]`, root) : $(".find input", root)).focus({ preventScroll: true });
    }
    if ("save" in b.dataset) {
      const said = $(".said", b.closest(".save")), t = tab; b.disabled = true; said.textContent = ""; said.classList.remove("bad");
      const ok = await saveTab(t); b.disabled = false; if (ok) failed = false;
      if (tab === t && ok) { b.textContent = "Saved"; b.classList.add("saved"); clearTimeout(b.back); b.back = setTimeout(() => { b.textContent = "Save"; b.classList.remove("saved"); }, 2000); }
      if (tab === t && !ok) { said.textContent = "Not saved. Please try again."; said.classList.add("bad"); }
      drawSide();
    }
  };
  root.addEventListener("toggle", e => { const q = e.target.dataset.dueid; if (q) dueOpen[e.target.open ? "add" : "delete"](q); const f = e.target.dataset.fold; if (f) (folds[tab] ||= new Set())[e.target.open ? "add" : "delete"](f); drawAll(); drawNag(); }, true);
  root.onsubmit = e => { e.preventDefault(); e.target.matches(".dueform") ? saveDue(e.target) : e.target.matches(".pform") ? addParent(e.target) : e.target.matches(".pwform") ? setPassword(e.target) : drawColleges(); };
  root.oninput = e => {
    const i = e.target; if (i.closest(".setting")) return;
    if (i.closest(".find")) return drawColleges();
    if (i.closest(".editor")) return;
    if (i.closest(".dueform")) { form[i.name] = i.value; return touch("form"); }
    if (i.dataset.duenote) { noteDrafts[i.dataset.duenote] = i.value; return touch("note"); }
    if (i.id === "pe") { const b = $(".pform .btn", root); if (b.dataset.sure) { delete b.dataset.sure; b.textContent = "Create account"; dueSay("", $("#parents", root)); } return; }
    if ("finddue" in i.dataset) { dueWord = i.value.trim().toLowerCase(); return drawRows(); }
    if ("pickdue" in i.dataset) return setDue(deadlines.find(d => d.id === i.value), i.checked, i);
    if (i.dataset.rate) { (review.ratings ||= {})[i.dataset.rate] = i.value.trim(); return touch("ratings"); }
    if ("comments" in i.dataset) { review.comments = i.value; return touch("comments"); }
    if (i.dataset.count) {
      const k = i.dataset.count, n = i.value === "" ? 0 : +i.value, old = part()[k] || [];
      const lost = old.slice(n).some(r => Object.values(r).some(v => v?.length));
      if (lost && !api.demo && !confirm("This removes the answers you already entered below. Continue?")) { i.value = old.length; return; }
      if (i.value === "") delete part()[k]; else part()[k] = Array.from({ length: n }, (_, j) => old[j] || {});
      TABS[tab].open = new Set($$(".sect", root).flatMap((d, j) => d.open ? [j] : []));
      if (n > old.length) (folds[tab] ||= new Set()).add(k + "." + old.length);
      const y = scrollY; touch(); draw(); scrollTo(0, y); return $(`[data-count="${k}"]`, root).focus({ preventScroll: true });
    }
    const box = i.closest("fieldset");
    if (box) {
      if (box.dataset.t === "one" && i.checked) $$("input", box).forEach(x => x.checked = x === i);
      place(box.dataset.at)[box.dataset.k] = $$("input:checked", box).map(x => x.value); reline(i); return touch();
    }
    if (i.dataset.k) {
      place(i.dataset.at)[i.dataset.k] = i.value; reline(i); touch();
      const c = i.nextElementSibling; if (c?.classList.contains("chars")) { c.textContent = i.value.length + "/" + i.maxLength; c.classList.toggle("full", i.value.length >= i.maxLength); }
    }
  };
  onpageshow = e => { if (e.persisted) location.reload(); };   // Back after logging out must not bring the page back from the browser's memory
  thanks = 0; failed = false; ["scroll", "resize"].forEach(k => addEventListener(k, drawNag, { passive: true }));   // same function each time, so it is only added once
  onpopstate = () => { tab = fromPath(); draw(); };
  onbeforeunload = e => { if (dirty.size) e.preventDefault(); };
}
