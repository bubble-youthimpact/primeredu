// One-time move from the old Bubble site: reads its CSV exports in the browser and saves them in the database. Admins only.
// The files stay on this computer. Nothing is saved before "Start".
import * as api from "/assets/js/backend.js";
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function csv(text) {
  const rows = []; let row = [], v = "", q = false; text = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c !== '"') v += c; else if (text[i + 1] === '"') { v += '"'; i++; } else q = false; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(v); v = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(v); v = ""; if (row.length > 1 || row[0]) rows.push(row); row = []; }
    else v += c;
  }
  if (v || row.length) { row.push(v); rows.push(row); }
  const head = rows.shift() || []; return rows.map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}
const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const day = s => { const m = /^(\w{3}) (\d+), (\d{4})/.exec(s || ""); return m ? `${m[3]}-${String(MONTHS.indexOf(m[1]) + 1).padStart(2, "0")}-${m[2].padStart(2, "0")}` : ""; };
const list = s => (s || "").split(",").map(x => x.trim()).filter(Boolean);
const tidy = o => Object.fromEntries(Object.entries(o).filter(([, v]) => Array.isArray(v) || (v !== undefined && v !== "")));   // no empty answers
const filled = o => Object.values(o).some(v => v?.length);
const GRADES = { 9: "9", 10: "10", 11: "11", 12: "12", 13: "Post-graduate" };
const grades = s => Object.keys(GRADES).filter(g => list(s).includes(g)).map(g => GRADES[g]);
const TIME = { schoolyear: "During school year", schoolbreak: "During school break", allyear: "All year" };
const LEVEL = { school: "School", state: "State/Regional", national: "National", international: "International" };

// Bubble kept Personal Branding as text with [b], [color=…], [li]…; the new editor keeps it as a list of pieces.
export function rich(s) {
  const ops = [], on = {}, blocks = []; let line = {};
  const put = (insert, attributes) => { if (insert) ops.push(Object.keys(attributes).length ? { insert, attributes: { ...attributes } } : { insert }); };
  const end = () => { ops.push(Object.keys(line).length ? { insert: "\n", attributes: line } : { insert: "\n" }); line = {}; };
  const color = c => /var\(|transparent|^(rgb\(0, ?0, ?0\)|#000(000)?|black)$/i.test(c) ? "" : c;
  for (const part of (s || "").replace(/\r\n?/g, "\n").split(/(\[\/?(?:b|i|u|s|color|highlight|h[1-4]|ul|ol|ml|li|center|right|url|font|size)(?:[ =][^\]]*)?\])/i)) {
    const t = /^\[(\/?)(\w+)[ =]?([^\]]*)\]$/.exec(part);
    if (!t || !/^(b|i|u|s|color|highlight|h[1-4]|ul|ol|ml|li|center|right|url|font|size)$/i.test(t[2])) { part.split("\n").forEach((x, i) => { if (i) { if (!blocks.length || x || ops.at(-1)?.insert !== "\n") end(); } put(x, on); }); continue; }
    const [, off, name, value] = t, n = name.toLowerCase(), mark = { b: "bold", i: "italic", u: "underline", s: "strike", color: "color", highlight: "background", url: "link" }[n];
    if (mark) { const v = n === "color" || n === "highlight" ? color(value) : n === "url" ? (/^https?:/.test(value) ? value : "") : true; if (off || !v) delete on[mark]; else on[mark] = v; }
    else if (n === "ul" || n === "ol") off ? blocks.pop() : blocks.push(n);
    else if (n === "li" && off) { const k = +(line.indent || 0); line = { list: blocks.at(-1) === "ol" ? "ordered" : "bullet", ...(k ? { indent: k } : {}) }; end(); }
    else if (n === "li") { if (ops.length && ops.at(-1).insert !== "\n") end(); line = { indent: +(/indent=(\d)/.exec(part)?.[1] || 0) }; }
    else if (off && /^h[1-4]$/.test(n)) line = { header: +n[1] };
    else if (off && (n === "center" || n === "right")) line = { align: n };
  }
  if (ops.length && ops.at(-1).insert !== "\n") end();
  return ops.some(o => o.insert.trim()) ? JSON.stringify({ ops }) : "";
}

// One row of the old "CommonApp" table, as the answers of the new dashboard.
export function convert(r, colleges) {
  const P = k => r["[profile] " + k]?.trim(), A = k => r["[academics] " + k]?.trim(), T = k => r["[testing] " + k]?.trim(), notes = [];
  const many = (n, max, make, what) => {   // as many as the student chose; whatever was typed beyond that was already hidden on the old site
    const all = Array.from({ length: max }, (_, i) => tidy(make(i + 1))), last = all.findLastIndex(filled) + 1, count = n === "" || n === undefined ? last : +n;
    if (last > count) notes.push(`${last - count} hidden ${what} left out`);
    return n === "" && !last ? undefined : all.slice(0, count);
  };
  const trim = a => a?.slice(0, a.findLastIndex(filled) + 1);   // the old site showed 10 activities and 5 honors from the start
  const two = (k, name) => ({ [k + "Score"]: T(name + " Score"), [k + "Date"]: day(T(name + " Date")) });
  const uni = k => list(r[`[colleges] ${k}Uni`]).map(id => { const n = colleges.get(id); if (!n) notes.push("1 college not found"); return n; }).filter(Boolean).slice(0, 10);
  const E = (i, k) => r[`[ec] EC${i}${k}`]?.trim(), H = (i, k) => r[`[honors] Honors${i}${k}`]?.trim(), branding = rich(r["[personalBranding] personalBranding"]);
  const student = {
    profile: tidy({ firstName: P("FirstName"), lastName: P("LastName"), dob: day(P("DOB Date")), country: P("AddressCountry/Region/Territory"), city: P("AddressCity or Town"), address: P("AddressAddress"), gender: P("Gender"), ethnicity: P("Race/ethnicity"), birthCountry: P("NationalityBirth country/region/territory"), birthCity: P("NationalityCity of birth"), citizenship: P("Citizenship") }),
    academics: tidy({
      school: A("HighSchoolName"), grade: A("CurrentGrade"), entry: day(A("HSDateofEntry Date")), boarding: A("IsBoardingSchool?"), graduate: A("HSDidYouGraduateHere?"), classSize: A("ClassSize"), classRank: A("ClassRank"), gpaScale: A("GPAScale"), gpa: A("CumulativeGPA"), gpaWeight: A("GPAWeighting"), gradesNotes: A("Grades Notes"),
      ap: many(A("#ofAPCourses"), 15, i => ({ course: A("APCourse" + i) }), "AP courses"), apNotes: A("AP Courses Notes"),
      honors: many(A("#ofHonorsCourses"), 15, i => ({ subject: A("HonorsCourseSubject" + i), name: A("HonorsCourseName" + i) }), "honors courses"), honorsNotes: A("Honors Courses Notes"),
      ib: many(A("#ofIBCourses"), 10, i => ({ subject: A("IBCourseSubject" + i), name: A("IBCourseName" + i) }), "IB courses"), ibNotes: A("IB Courses Notes"),
      major1: A("Major1"), major2: A("Major2"), major3: A("Major3"), career: A("CareerInterest") }),
    testing: tidy({
      ...two("satReading", "SATReading&Writing"), ...two("satMath", "SATMath"), satNotes: T("SAT Notes"), ...Object.assign({}, ...["Composite", "English", "Math", "Reading", "Science", "Writing"].map(x => two("act" + x, "ACT" + x))),
      apTests: many(T("#ofAPTests"), 15, i => ({ date: day(T(`APTest${i} Date`)), subject: T(`APTest${i} Subject`), score: T(`APTest${i} Score`) }), "AP tests"),
      ibTests: many(T("#ofIBTests"), 10, i => ({ date: day(T(`IBTest${i} Date`)), subject: T(`IBTest${i} Subject`), level: T(`IBTest${i} Level`), score: T(`IBTest${i} Score`) }), "IB tests"), ...two("toefl", "TOEFL") }),
    activities: tidy({ list: trim(many(r["[ec] #ofEC"]?.trim(), 10, i => ({ type: E(i, "Type"), position: E(i, "Position"), org: E(i, "OrgName"), before: E(i, "ActivityDescription (BEFORE)"), after: E(i, "ActivityDescription (AFTER)"), notes: E(i, " Notes"), grades: grades(E(i, "Grade")), timing: list(E(i, "Timing")).map(x => TIME[x]).filter(Boolean), hours: E(i, "Hours"), weeks: E(i, "Weeks"), college: { yes: ["Yes"], no: ["No"] }[E(i, "College?")?.toLowerCase()] || [] }), "activities")) }),
    awards: tidy({ list: trim(many(r["[honors] #ofHonors"]?.trim(), 5, i => ({ title: H(i, "Title"), grades: grades(H(i, "Grade")), level: list(H(i, "Recognition")).map(x => LEVEL[x]).filter(Boolean) }), "honors")) }),
    colleges: { reach: uni("reach"), target: uni("target"), safety: uni("safety") },
    branding: branding ? { text: branding } : {},
    dashboard: tidy({ notes: P("Ratings Notes") })
  };
  const rate = k => { const v = r["[rating] " + k]?.trim(); return !v || v === "N/A" ? "" : v; };
  return { student, ratings: tidy({ academic: rate("academic"), extracurricular: rate("EC"), personal: rate("personal"), athletic: rate("athletic") }), deadlines: (r.CompetitionsList || "").split(" , ").map(x => x.trim()).filter(Boolean), notes };
}

// Parents are not moved: an admin adds them again.
const isParent = u => /parents/i.test(u.ID_NickName + u.name);
// Puts the files together: every student with their answers.
export function plan(apps, people, unis) {
  const colleges = new Map(unis.map(u => [u["unique id"], u.name.trim()])), used = new Set(), out = [];
  for (const r of apps) {
    const all = people.filter(u => u.commonApp === r["unique id"]), kid = all.find(u => !isParent(u)); if (!kid) continue;
    used.add(r);
    const c = convert(r, colleges), name = kid.name.trim() || [c.student.profile.firstName, c.student.profile.lastName].filter(Boolean).join(" ");
    out.push({ ...c, name, email: kid.email.trim().toLowerCase() });
  }
  return { students: out, parents: people.filter(isParent).length, left: apps.filter(r => !used.has(r)).map(r => r.User || "(no email)") };
}
const KINDS = [["apps", "CommonApps", r => "[profile] FirstName" in r], ["people", "Consulting Users", r => "commonApp" in r], ["unis", "Top Unis", r => "rank" in r && "logo" in r]];

export async function start() {
  const root = $("#import"), note = t => root.innerHTML = `<p class="none">${t}</p><a class="btn" href="/admin/">Back to Members</a>`; let files = {}, p, busy = false, results = [];
  try { const me = await api.account(); if (!me) return location.replace("/login/?next=/admin/import/"); if (!me.admin) return note("Only admins can open this page."); }
  catch (e) { console.error(e); return note("This page could not load. Please refresh it."); }
  root.innerHTML = `<p>Choose the three CSV files from Bubble. They stay on this computer, and nothing is saved until you press Start.</p>
    <ul class="ifiles"></ul><label class="lite ipick"><input type="file" accept=".csv" multiple>Choose files</label><p class="msg" role="alert" hidden></p><div id="iplan"></div><div id="idone"></div>`;
  const say = t => { const m = $(".msg", root); m.textContent = t; m.hidden = !t; };
  const drawFiles = () => $(".ifiles", root).innerHTML = KINDS.map(([k, n]) => `<li class="${files[k] ? "has" : ""}"><span>${n}</span><b>${files[k] ? files[k].length + " rows" : "Not chosen yet"}</b></li>`).join("");
  drawFiles();
  const s = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const drawPlan = () => {
    $("#iplan").innerHTML = `<h2>Ready to import</h2><p><b>${s(p.students.length, "student")}</b> with their dashboards.</p><p>Left out: the ${s(p.parents, "old parent login")}${p.left.length ? `, and the dashboards without a consulting user (${p.left.map(esc).join(", ")})` : ""}. Add parents again from each student's dashboard, with their real email.</p>
      <ul class="ilist">${p.students.map(x => `<li><b>${esc(x.name)}</b><span>${esc(x.email)}</span><span>${[s(x.student.activities.list?.length || 0, "activity").replace("activitys", "activities"), s(x.student.awards.list?.length || 0, "honor"), s(["reach", "target", "safety"].reduce((n, k) => n + x.student.colleges[k].length, 0), "college"), s(x.deadlines.length, "deadline")].join(", ")}${x.notes.length ? ` <i>(${[...new Set(x.notes)].map(esc).join("; ")})</i>` : ""}</span></li>`).join("")}</ul>
      <label class="sure"><input type="checkbox" id="iagain"><span>Replace dashboards that are already here. Tick this only to import a newer export: changes made on the new site are lost.</span></label>
      <div class="ends"><button type="button" class="btn" data-go>Start</button><span class="iprog" role="status"></span></div>`;
  };
  const drawDone = () => {
    const bad = results.filter(x => x.error);
    $("#idone").innerHTML = `<h2>${bad.length ? "Finished, with problems" : "Finished"}</h2><p>${results.filter(x => x.state === "new").length} added, ${results.filter(x => x.state === "replaced").length} replaced, ${results.filter(x => x.state === "kept").length} already here and not changed${bad.length ? `, ${bad.length} not imported` : ""}.</p>
      ${bad.length ? `<ul class="ilist">${bad.map(x => `<li><b>${esc(x.name)}</b><span>${esc(x.error)}</span></li>`).join("")}</ul><p>Press Start again to retry. What is already here is not added twice.</p>` : ""}
      <h2>Message for students</h2><div class="pmsg"><pre lang="ko">${esc(KIDS)}</pre><button type="button" class="lite" data-copy>Copy message</button></div>
      <a class="btn" href="/admin/">Back to Members</a>`;
  };
  const KIDS = "안녕하세요, Primer입니다.\nPrimer 대시보드가 새 사이트로 이전되었습니다. 작성하신 내용은 모두 그대로 옮겨졌습니다.\n\n로그인: https://primeredu.org/login/\n\n1. 이메일은 기존과 동일합니다.\n2. 비밀번호는 새로 설정해 주세요. 로그인 페이지에서 이메일을 입력하고 '비밀번호 찾기'를 누르면 메일이 발송됩니다. (스팸함도 확인해 주세요.)\n3. Gmail을 쓰신다면 'Google로 로그인'을 눌러 바로 들어오실 수도 있습니다.";
  root.onchange = async e => {
    if (e.target.type !== "file" || busy) return; say("");
    for (const f of e.target.files) { const rows = csv(await f.text()), k = rows[0] && KINDS.find(x => x[2](rows[0])); k ? files[k[0]] = rows : say(`"${f.name}" is not one of the three files.`); }
    e.target.value = ""; drawFiles(); $("#idone").innerHTML = "";
    if (KINDS.every(([k]) => files[k])) { p = plan(files.apps, files.people, files.unis); p.students.length ? drawPlan() : say("No students found in these files."); }
  };
  root.onclick = async e => {
    const b = e.target.closest("button"); if (!b) return;
    if ("copy" in b.dataset) {
      try { await navigator.clipboard.writeText($("pre", b.parentNode).textContent); b.textContent = "Copied"; setTimeout(() => { b.textContent = "Copy message"; }, 2000); } catch { getSelection().selectAllChildren($("pre", b.parentNode)); }
      return;
    }
    if (!("go" in b.dataset) || busy) return;
    busy = true; b.disabled = true; say(""); results = []; $("#idone").innerHTML = ""; const prog = $(".iprog", root), again = $("#iagain").checked;
    onbeforeunload = ev => ev.preventDefault();
    try {
      prog.textContent = "Checking deadlines…"; const tools = await api.importTools(await (await fetch("/assets/data/deadlines.json")).json());
      for (const [i, x] of p.students.entries()) {
        prog.textContent = `${i + 1} of ${p.students.length}: ${x.name}`; const res = { name: x.name }; results.push(res);
        try {
          res.state = (await tools.student(x, again)).state;
        } catch (err) {
          console.error(err); res.error = { "auth/too-many-requests": "Firebase needs a break.", "primer/other-role": "This email belongs to an admin or a parent.", "auth/email-already-in-use": "This email already has a login but no account line. Ask them to log in once, then import again.", "auth/invalid-email": "This email is not valid." }[err.code] || "Not saved.";
          if (err.code === "auth/too-many-requests") { say("Firebase only allows about 100 new accounts an hour. Wait an hour, then press Start again: it continues where it stopped."); break; }
        }
      }
      await tools.end(); prog.textContent = ""; drawDone(); $("#idone").scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (err) { console.error(err); prog.textContent = ""; say("The import could not start. Please check that the latest Firebase rules are published, then try again."); }
    finally { busy = false; b.disabled = false; onbeforeunload = null; }
  };
}
