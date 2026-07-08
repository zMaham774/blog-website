import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
    getAuth,
    setPersistence,
    browserLocalPersistence,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
const firebaseConfig = {
    apiKey: "AIzaSyBfBPfobIE8Rnr4PTx1E-0pbVkLD-s0cN0",
    authDomain: "blog-website-53f09.firebaseapp.com",
    projectId: "blog-website-53f09",
    storageBucket: "blog-website-53f09.firebasestorage.app",
    messagingSenderId: "1044101116295",
    appId: "1:1044101116295:web:83cedafbd76380476b2322"
};
export const isFirebaseConfigured = !firebaseConfig.apiKey.startsWith("YOUR_");
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
// Keep users signed in across sessions/tabs.
setPersistence(auth, browserLocalPersistence).catch((err) =>
    console.error("Persistence error:", err)
);