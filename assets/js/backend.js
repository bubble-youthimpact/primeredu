// Login, form submissions and student dashboard data (Firebase).
import { firebaseConfig, notifyUrl } from "/assets/js/firebase-config.js";
export const ready = !!firebaseConfig.apiKey;
export const NOT_READY = "아직 연결 준비 중입니다. 입력하신 내용은 전송되지 않았습니다. 잠시 후 다시 이용해 주세요.";
const V = "https://www.gstatic.com/firebasejs/12.4.0/";
let core;
export function connect() {
  if (!ready) return Promise.reject(new Error("not-ready"));
  core ||= (async () => {
    const [a, au, fs] = await Promise.all(["app", "auth", "firestore"].map(m => import(`${V}firebase-${m}.js`)));
    const app = a.initializeApp(firebaseConfig);
    const auth = au.getAuth(app);
    auth.languageCode = "ko";   // emails to reset a password are in Korean
    await auth.authStateReady();
    return { a, au, fs, auth, db: fs.getFirestore(app) };
  })();
  return core;
}
export async function user() { return ready ? (await connect()).auth.currentUser : null; }

export async function submit(kind, data) {
  const { fs, db } = await connect();
  await fs.addDoc(fs.collection(db, "requests"), { kind, ...data, createdAt: fs.serverTimestamp() });
  // Saved. Now email it to Primer through the Google Apps Script; if that fails, the request is still in Firestore.
  if (notifyUrl) fetch(notifyUrl, { method: "POST", mode: "no-cors", keepalive: true, body: JSON.stringify({ kind, ...data }) }).catch(() => {});
}
export async function login(email, password) {
  const { au, auth } = await connect();
  await au.signInWithEmailAndPassword(auth, email, password);
}
// users/{uid}: one line per account, made at sign-up. "member" is switched on the admin page, "admin" only in the Firebase Console.
let mine;
async function enroll(joining) {
  const { fs, db, auth } = await connect(), u = auth.currentUser, at = fs.doc(db, "users", u.uid);
  const had = await fs.getDoc(at); if (had.exists()) return had.data();
  const me = { email: u.email || "", name: (u.displayName || "").slice(0, 100), member: false, admin: false, createdAt: fs.serverTimestamp() };
  if (joining) me.agreedAt = fs.serverTimestamp();   // when they agreed to the terms and privacy policy
  await fs.setDoc(at, me);
  return me;
}
export async function account() { return await user() ? mine ||= enroll() : null; }
// A problem here must not block the sign-up itself: the line is made on the next page instead.
const joined = () => enroll(true).catch(e => console.warn("The account line was not saved", e));
export async function loadUsers() {
  const { fs, db } = await connect();
  const all = await fs.getDocs(fs.query(fs.collection(db, "users"), fs.orderBy("createdAt", "desc")));
  return all.docs.map(d => ({ uid: d.id, ...d.data(), date: d.data().createdAt?.toDate?.() || null, leaveAt: d.data().leaveAt?.toDate?.() || null }));
}
export async function setMember(uid, member) {
  const { fs, db } = await connect();
  await fs.updateDoc(fs.doc(db, "users", uid), { member });
}
export async function signup(email, password, name) {
  const { au, auth } = await connect();
  const { user } = await au.createUserWithEmailAndPassword(auth, email, password);
  await au.updateProfile(user, { displayName: name }).catch(e => console.warn("The name was not saved", e));   // enroll() copies it to users/{uid}
  await joined();
}
// joining: from the sign-up page, where the terms box is ticked. From the login page a new Google account is removed again and sent to sign up.
export async function google(joining) {
  const { au, auth } = await connect(), p = new au.GoogleAuthProvider();
  p.setCustomParameters({ prompt: "select_account" });
  const r = await au.signInWithPopup(auth, p);
  if (!au.getAdditionalUserInfo(r)?.isNewUser) return;
  if (joining) return joined();
  await r.user.delete().catch(() => au.signOut(auth));
  throw Object.assign(new Error("no account"), { code: "primer/no-account" });
}
export async function logout() { const { au, auth } = await connect(); await au.signOut(auth); }
export async function resetPassword(email) { const { au, auth } = await connect(); await au.sendPasswordResetEmail(auth, email); }

/* settings: a person's own account */
export async function ways() {   // how this person logs in
  const all = ((await user())?.providerData || []).map(p => p.providerId);
  return { password: all.includes("password"), google: all.includes("google.com") };
}
export async function changePassword(old, password) {
  const { au, fs, db, auth } = await connect(), me = await account(), u = auth.currentUser;
  await au.reauthenticateWithCredential(u, au.EmailAuthProvider.credential(u.email, old));   // Firebase only allows a change right after this
  await au.updatePassword(auth.currentUser, password);
  if (me.children) await fs.updateDoc(fs.doc(db, "passwords", auth.currentUser.uid), { password: "" }).catch(() => {});   // the one we made no longer works; there is none if they signed up themselves
}
// Asks Primer to delete the account, or takes that back. An admin decides on the admin page.
export async function askToLeave(on) {
  const { fs, db, auth } = await connect();
  await fs.updateDoc(fs.doc(db, "users", auth.currentUser.uid), { leaveAt: on ? fs.serverTimestamp() : fs.deleteField() });
  (await account()).leaveAt = on ? new Date() : undefined;
}

// Only admins. Deletes everything we keep about a person. The login itself can only be deleted in the Firebase Console.
export async function keepAccount(uid) {
  const { fs, db } = await connect();
  await fs.updateDoc(fs.doc(db, "users", uid), { leaveAt: fs.deleteField() });
}
export async function endAccount(uid) {
  const { fs, db } = await connect(), b = fs.writeBatch(db), having = (c, f) => fs.getDocs(fs.query(fs.collection(db, c), fs.where(f, "array-contains", uid)));
  const [dues, folks] = await Promise.all([having("deadlines", "users"), having("users", "children")]);
  dues.docs.forEach(d => b.update(fs.doc(db, "deadlines", d.id), { users: fs.arrayRemove(uid) }));
  folks.docs.forEach(d => b.update(fs.doc(db, "users", d.id), { children: fs.arrayRemove(uid) }));
  ["students", "reviews", "passwords", "users"].forEach(c => b.delete(fs.doc(db, c, uid)));
  await b.commit();
}

/* student dashboard */
// students/{uid}: written by the student, or by an admin. reviews/{uid} (ratings, comments, notes on deadlines) and deadlines: written by an admin.
// id: the student an admin is looking at. Without it, your own dashboard.
export async function loadUser(id) {
  const { fs, db } = await connect();
  return (await fs.getDoc(fs.doc(db, "users", id))).data();
}
const tidy = d => d.docs.map(x => ({ id: x.id, ...x.data() })).map(x => ({ ...x, users: x.users || [], date: x.date?.toDate?.() || null }));
export async function loadStudent(id) {
  const { fs, db, auth } = await connect(), uid = id || auth.currentUser.uid, all = fs.collection(db, "deadlines");
  const [s, r, d] = await Promise.all([
    fs.getDoc(fs.doc(db, "students", uid)), fs.getDoc(fs.doc(db, "reviews", uid)),
    fs.getDocs(id ? all : fs.query(all, fs.where("users", "array-contains", uid)))
  ]);
  return { student: s.data() || {}, review: r.data() || {}, deadlines: tidy(d) };
}
export async function saveStudent(part, value, id) {
  const { fs, db, auth } = await connect();
  await fs.setDoc(fs.doc(db, "students", id || auth.currentUser.uid), { [part]: value, updatedAt: fs.serverTimestamp() }, { mergeFields: [part, "updatedAt"] });
}
// Only admins, from here down. The database rules check it.
export async function saveReview(id, parts) {
  const { fs, db } = await connect();
  await fs.setDoc(fs.doc(db, "reviews", id), { ...parts, updatedAt: fs.serverTimestamp() }, { mergeFields: [...Object.keys(parts), "updatedAt"] });
}
// A note for one student on one deadline. The student's other notes stay as they are.
export async function saveDueNote(id, deadline, text) {
  const { fs, db } = await connect();
  await fs.setDoc(fs.doc(db, "reviews", id), { dueNotes: { [deadline]: text || fs.deleteField() }, updatedAt: fs.serverTimestamp() }, { merge: true });
}
export async function loadDeadlines() {
  const { fs, db } = await connect();
  return tidy(await fs.getDocs(fs.collection(db, "deadlines")));
}
// reviews/{uid}.dues repeats which deadlines a student has: a parent's account opens the deadlines one by one from that list.
const due = (fs, db, b, id, uid, on) => b.set(fs.doc(db, "reviews", uid), { dues: on ? fs.arrayUnion(id) : fs.arrayRemove(id), updatedAt: fs.serverTimestamp() }, { merge: true });
export async function saveDeadline(id, { name, date, dateText, content, users }) {
  const { fs, db } = await connect(), d = { name, date, dateText, content };
  if (id) { await fs.updateDoc(fs.doc(db, "deadlines", id), d); return id; }
  const at = fs.doc(fs.collection(db, "deadlines")), b = fs.writeBatch(db);
  b.set(at, { ...d, users }); users.forEach(u => due(fs, db, b, at.id, u, true));
  await b.commit(); return at.id;
}
export async function assignDeadline(id, uid, on) {
  const { fs, db } = await connect(), b = fs.writeBatch(db);
  b.update(fs.doc(db, "deadlines", id), { users: on ? fs.arrayUnion(uid) : fs.arrayRemove(uid) }); due(fs, db, b, id, uid, on);
  await b.commit();
}

/* parents: users/{uid}.children lists the students whose dashboard the account can open, without changing it */
export async function loadParents(kid) {
  const { fs, db } = await connect();
  return (await fs.getDocs(fs.query(fs.collection(db, "users"), fs.where("children", "array-contains", kid)))).docs.map(d => ({ uid: d.id, ...d.data() }))
    .reduce(async (all, p) => [...await all, { ...p, password: await firstPassword(p.uid) }], []);
}
// passwords/{uid}: the password made for a parent, kept so an admin can send it again. Only admins can read it.
async function firstPassword(uid) {
  const { fs, db } = await connect();
  return (await fs.getDoc(fs.doc(db, "passwords", uid)).catch(e => console.warn("The password could not be read", e)))?.data()?.password;   // undefined: we did not make this account; empty: the parent has chosen another one
}
export async function removeParent(uid, kid) {
  const { fs, db } = await connect();
  await fs.updateDoc(fs.doc(db, "users", uid), { children: fs.arrayRemove(kid) });
}
// Makes the account and its password. An email that already has an account is only linked to the student.
export async function addParent({ name, email, kid, sure }) {
  const { a, au, fs, db } = await connect(), all = fs.collection(db, "users");
  const old = (await fs.getDocs(fs.query(all, fs.where("email", "==", email)))).docs[0];
  if (old) {
    const u = old.data(); if (u.member || u.admin) throw Object.assign(new Error("student"), { code: "primer/is-student" });
    const password = await firstPassword(old.id);
    if (password === undefined && !sure) throw Object.assign(new Error("signed up by themselves"), { code: "primer/check-first", name: u.name || "" });   // anyone can sign up with any email: an admin has to confirm it is really the parent
    await fs.updateDoc(fs.doc(db, "users", old.id), { children: fs.arrayUnion(kid) });
    return { uid: old.id, name: u.name || "", password };
  }
  // A second, separate connection: making an account logs that connection in, and the admin must stay logged in on this one.
  const app = a.initializeApp(firebaseConfig, "parent-" + Date.now()), auth = au.initializeAuth(app, { persistence: au.inMemoryPersistence }), password = newPassword();
  try {
    const { user } = await au.createUserWithEmailAndPassword(auth, email, password);
    try {
      const b = fs.writeBatch(db);
      b.set(fs.doc(db, "users", user.uid), { email, name, member: false, admin: false, children: [kid], createdAt: fs.serverTimestamp() });
      b.set(fs.doc(db, "passwords", user.uid), { password });
      await b.commit();
    }
    catch (e) { await user.delete().catch(() => {}); throw e; }   // no half-made accounts
    return { uid: user.uid, name, password, isNew: true };
  } finally { a.deleteApp(app).catch(() => {}); }
}
// 10 letters and numbers, without the ones that look alike (0 o, 1 l i).
function newPassword() {
  const set = "abcdefghjkmnpqrstuvwxyz23456789", out = [];
  while (out.length < 10) for (const n of crypto.getRandomValues(new Uint8Array(16))) if (n < 248 && out.length < 10) out.push(set[n % 31]);
  return out.slice(0, 5).join("") + "-" + out.slice(5).join("");
}
// The parent's side.
export async function agree() {
  const { fs, db, auth } = await connect();
  await fs.updateDoc(fs.doc(db, "users", auth.currentUser.uid), { agreedAt: fs.serverTimestamp() });
}
export async function loadChild(kid) {
  const { fs, db } = await connect(), one = (c, id) => fs.getDoc(fs.doc(db, c, id));
  const [s, r] = await Promise.all([one("students", kid), one("reviews", kid)]), review = r.data() || {};
  const got = await Promise.all((review.dues || []).map(id => one("deadlines", id).catch(() => null)));
  return { student: s.data() || {}, review, deadlines: tidy({ docs: got.filter(d => d?.exists()) }) };
}

// The message an admin copies and sends to a parent.
export const parentMessage = (kid, email, pw) => `안녕하세요, Primer입니다.\n${kid || "학생"} 학생의 대시보드를 보실 수 있는 학부모 계정입니다.\n\n로그인: https://primeredu.org/login/\n이메일: ${email}\n${pw ? "비밀번호: " + pw : "비밀번호: 직접 정하신 비밀번호 (잊으셨다면 로그인 페이지의 '비밀번호 찾기')"}`;

/* moving the old site's data (import.js) */
export async function importTools(list) {
  const { a, au, fs, db } = await connect(), at = (c, id) => fs.doc(db, c, id), now = () => fs.serverTimestamp();
  const dues = await loadDeadlines(), had = new Set(dues.map(d => d.name));
  for (const x of list) if (!had.has(x.name)) { const d = { ...x, date: x.date ? new Date(x.date + "T00:00:00+09:00") : null, users: [] }; dues.push({ ...d, id: await saveDeadline(null, d) }); }
  const byName = new Map(dues.map(d => [d.name, d.id])), users = new Map((await loadUsers()).map(u => [u.email.toLowerCase(), u]));
  const app = a.initializeApp(firebaseConfig, "import-" + Date.now()), auth = au.initializeAuth(app, { persistence: au.inMemoryPersistence });   // a second connection, so the admin stays logged in
  // Makes a login and saves its lines in one step; the login is removed again if they can't be saved.
  async function make(email, password, fill) {
    const { user } = await au.createUserWithEmailAndPassword(auth, email, password);
    try { const b = fs.writeBatch(db); fill(b, user.uid); await b.commit(); } catch (e) { await user.delete().catch(() => {}); throw e; }
    return user.uid;
  }
  return {
    async student({ email, name, student, ratings, deadlines }, again) {
      const old = users.get(email); if (old?.admin || old?.children) throw Object.assign(new Error("role"), { code: "primer/other-role" });
      const ids = deadlines.map(n => byName.get(n)).filter(Boolean), fill = (b, uid) => {
        b.set(at("students", uid), { ...student, updatedAt: now() });
        b.set(at("reviews", uid), { ratings, ...(ids.length ? { dues: fs.arrayUnion(...ids) } : {}), updatedAt: now() }, { merge: true });
        ids.forEach(id => b.update(at("deadlines", id), { users: fs.arrayUnion(uid) }));
      };
      if (old) {
        const here = (await fs.getDoc(at("students", old.uid))).exists(); if (here && !again) return { uid: old.uid, state: "kept" };
        const b = fs.writeBatch(db); if (!old.member) b.update(at("users", old.uid), { member: true }); fill(b, old.uid); await b.commit();
        return { uid: old.uid, state: here ? "replaced" : "new" };
      }
      // Nobody knows this password: students set their own with the reset email, or use Google.
      const uid = await make(email, newPassword() + newPassword(), (b, id) => { b.set(at("users", id), { email, name: name.slice(0, 100), member: true, admin: false, createdAt: now() }); fill(b, id); });
      users.set(email, { uid, email, member: true }); return { uid, state: "new" };
    },
    end: () => a.deleteApp(app).catch(() => {})
  };
}

export function explain(e) {
  if (e.message === "not-ready") return NOT_READY;
  return ({
    "auth/invalid-email": "이메일 형식을 확인해 주세요.",
    "auth/invalid-credential": "이메일 또는 비밀번호가 올바르지 않습니다.",
    "primer/no-account": "가입된 계정이 없습니다. 먼저 회원가입을 해 주세요.",
    "auth/admin-restricted-operation": "지금은 회원가입을 받지 않습니다. Primer로 문의해 주세요.",
    "auth/email-already-in-use": "이미 가입된 이메일입니다. 로그인해 주세요.",
    "auth/weak-password": "비밀번호를 더 길게 입력해 주세요.",
    "auth/user-disabled": "사용이 중지된 계정입니다. Primer로 문의해 주세요.",
    "auth/popup-blocked": "팝업이 차단되었습니다. 팝업을 허용한 뒤 다시 시도해 주세요.",
    "auth/network-request-failed": "인터넷 연결을 확인한 뒤 다시 시도해 주세요.",
    "auth/too-many-requests": "시도 횟수가 많습니다. 잠시 후 다시 시도해 주세요."
  })[e.code] || "문제가 발생했습니다. 잠시 후 다시 시도해 주세요.";
}
