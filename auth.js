// Authentication: register, login, logout, session guard.
import { auth, db } from "./firebase-config.js";
import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    updateProfile,
    onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, setDoc, getDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { toast, ensureConfigured } from "./app.js";
/* ---------- Friendly error mapping ---------- */
function mapError(code) {
    const map = {
        "auth/email-already-in-use": "That email is already registered.",
        "auth/invalid-email": "Please enter a valid email address.",
        "auth/weak-password": "Password should be at least 6 characters.",
        "auth/user-not-found": "No account found with that email.",
        "auth/wrong-password": "Incorrect email or password.",
        "auth/invalid-credential": "Incorrect email or password.",
        "auth/too-many-requests": "Too many attempts. Please try again later.",
        "auth/network-request-failed": "Network error. Check your connection.",
    };
    return map[code] || "Something went wrong. Please try again.";
}
/* ---------- Route guard ---------- */
export function protectRoute() {
    onAuthStateChanged(auth, (user) => {
        if (!user) window.location.replace("login.html");
    });
}
/* ---------- Redirect away if already signed in ---------- */
export function redirectIfAuthed(to = "dashboard.html") {
    onAuthStateChanged(auth, (user) => {
        if (user) window.location.replace(to);
    });
}
/* ---------- Validation ---------- */
const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function setError(id, msg) { const el = document.getElementById(id); if (el) el.textContent = msg || ""; }
function shake(form) { form.classList.add("shake"); setTimeout(() => form.classList.remove("shake"), 450); }
export function passwordStrength(pw) {
    let score = 0;
    if (pw.length >= 6) score++;
    if (pw.length >= 10) score++;
    if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
    if (/\d/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;
    return Math.min(score, 4);
}
/* ---------- Register ---------- */
export function initRegister() {
    const form = document.getElementById("register-form");
    if (!form) return;
    const pw = document.getElementById("password");
    const bar = document.querySelector(".strength span");
    pw.addEventListener("input", () => {
        const s = passwordStrength(pw.value);
        const pct = [0, 25, 50, 75, 100][s];
        const colors = ["#e7e5e4", "#dc2626", "#f59e0b", "#eab308", "#16a34a"];
        if (bar) { bar.style.width = pct + "%"; bar.style.background = colors[s]; }
    });
    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!ensureConfigured()) return;
        const name = document.getElementById("name").value.trim();
        const email = document.getElementById("email").value.trim();
        const password = pw.value;
        const confirm = document.getElementById("confirm").value;
        let ok = true;
        ["name", "email", "password", "confirm"].forEach((f) => setError(f + "-error", ""));
        if (name.length < 2) { setError("name-error", "Please enter your full name."); ok = false; }
        if (!emailRe.test(email)) { setError("email-error", "Enter a valid email address."); ok = false; }
        if (passwordStrength(password) < 2) { setError("password-error", "Password is too weak."); ok = false; }
        if (password !== confirm) { setError("confirm-error", "Passwords do not match."); ok = false; }
        if (!ok) { shake(form); return; }
        const btn = form.querySelector("button[type=submit]");
        const label = btn.innerHTML;
        btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>';
        try {
            const cred = await createUserWithEmailAndPassword(auth, email, password);
            await updateProfile(cred.user, { displayName: name });
            await setDoc(doc(db, "users", cred.user.uid), {
                fullName: name, email, createdAt: serverTimestamp(),
            });
            toast("Account created! Redirecting…");
            setTimeout(() => window.location.replace("dashboard.html"), 800);
        } catch (err) {
            btn.disabled = false; btn.innerHTML = label;
            setError("email-error", mapError(err.code));
            shake(form);
        }
    });
}
/* ---------- Login ---------- */
export function initLogin() {
    const form = document.getElementById("login-form");
    if (!form) return;
    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!ensureConfigured()) return;
        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;
        ["email", "password"].forEach((f) => setError(f + "-error", ""));
        let ok = true;
        if (!emailRe.test(email)) { setError("email-error", "Enter a valid email address."); ok = false; }
        if (!password) { setError("password-error", "Please enter your password."); ok = false; }
        if (!ok) { shake(form); return; }
        const btn = form.querySelector("button[type=submit]");
        const label = btn.innerHTML;
        btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>';
        try {
            await signInWithEmailAndPassword(auth, email, password);
            toast("Welcome back!");
            setTimeout(() => window.location.replace("dashboard.html"), 700);
        } catch (err) {
            btn.disabled = false; btn.innerHTML = label;
            setError("password-error", mapError(err.code));
            shake(form);
        }
    });
}
/* ---------- Profile helper ---------- */
export async function getProfile(uid) {
    try {
        const snap = await getDoc(doc(db, "users", uid));
        return snap.exists() ? snap.data() : null;
    } catch {
        return null;
    }
}