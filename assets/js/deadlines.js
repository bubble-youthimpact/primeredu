// Deadlines: what the admin's Deadlines page and the student dashboard both use.
export const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
// Text with [b], [i], [u], [ul], [ol] and [li], as it was written in Bubble.
// [li] lines written without [ul] around them become a list too.
const lists = s => {
  let depth = 0, own = false;
  return s.replace(/\[(\/?)(ul|ol|li)\]/g, (m, c, t, at) => {
    if (t !== "li") { depth += c ? -1 : 1; return m; }
    if (!c && !depth) { depth++; own = true; return "[ul][li]"; }
    if (c && own && depth === 1 && !/^\s*\[li\]/.test(s.slice(at + m.length))) { depth--; own = false; return "[/li][/ul]"; }
    return m;
  });
};
export const rich = s => lists(esc(s)).replace(/\s*\[(\/?)(b|i|u|ul|ol|li)\]\s*/g, (m, c, t) => (/^\s/.test(m) && /[biu]/.test(t) && t.length < 2 && !c ? " " : "") + `<${c}${t}>` + (/\s$/.test(m) && t.length < 2 && c ? " " : "")).replace(/\n/g, "<br>");
export const TIP = "Bold text: [b]text[/b]<br>Bullet point: [li]text[/li], one for each line";
export const kst = d => d ? d.toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" }) : "";   // 2027-03-31
// Every deadline repeats each year. The saved date never has to change: once it is over, the same day of the next year counts.
const days = (y, m) => new Date(y, m, 0).getDate();
export function next(d, today = new Date().toLocaleDateString("sv-SE")) {
  if (!d.date) return "";
  const [y, m, day] = kst(d.date).split("-").map(Number), end = day === days(y, m), on = Y => `${Y}-${String(m).padStart(2, "0")}-${String(end ? days(Y, m) : Math.min(day, days(Y, m))).padStart(2, "0")}`;   // the last day of February stays the last day
  let Y = Math.max(y, +today.slice(0, 4)); if (on(Y) < today) Y++;   // still open on the day itself
  return on(Y);
}
// The text the admin wrote, with the year it is about now: "February - March 2027".
const YEAR = /\b20\d\d\b/, text = d => d.date ? d.dateText.replace(new RegExp(YEAR, "g"), y => +y + +next(d).slice(0, 4) - +kst(d.date).slice(0, 4)) : d.dateText;
export const when = d => { const t = text(d); return !d.date || YEAR.test(t) ? t : t + (/\d/.test(t) ? ", " : " ") + next(d).slice(0, 4); };
export const byDate = (a, b) => (next(a) || "9999").localeCompare(next(b) || "9999") || a.name.localeCompare(b.name);   // the next one first, no fixed date last

export const openForm = d => ({ id: d.id, name: d.name, date: next(d), dateText: text(d), content: d.content });
export const formHtml = (form, others = 0) => `<form class="due dueform"><h3>${form.id ? "Edit deadline" : "New deadline"}</h3>${others ? `<p class="tip">This deadline is on ${others} ${form.where || "student"}${others > 1 ? "s'" : "'s"} dashboard${others > 1 ? "s" : ""}. Your changes will show there too.</p>` : ""}
    <div class="field"><label for="dn">Name<i>*</i></label><input class="inp" id="dn" name="name" maxlength="200" value="${esc(form.name)}" required></div>
    <div class="field"><label for="dd">Date</label><input class="inp" id="dd" name="date" type="date" max="2100-12-31" value="${esc(form.date)}"><p class="tip">It repeats every year: after this date, it moves to the next year.</p></div>
    <div class="field"><label for="dt">Date text shown to the student</label><input class="inp" id="dt" name="dateText" maxlength="200" placeholder="e.g. February - March" value="${esc(form.dateText)}"><p class="tip">Leave empty to show the date above.</p></div>
    <div class="field"><label for="dc">Details</label><textarea id="dc" name="content" maxlength="10000">${esc(form.content)}</textarea><p class="tip">${TIP}</p></div>
    <div class="save"><span class="duesaid said" role="status"></span><button type="button" class="lite" data-due="cancel">Cancel</button><button class="btn">Save deadline</button></div></form>`;
export function readForm(f, users) {
  const v = Object.fromEntries(new FormData(f)), date = v.date ? new Date(v.date + "T00:00:00+09:00") : null;
  return { name: v.name.trim(), date, content: v.content, users,
    dateText: v.dateText.trim() || (date ? date.toLocaleDateString("en-US", { timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric" }) : "") };
}
