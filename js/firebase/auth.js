
import { app } from "./config.js";

import {
    getAuth,
    signInAnonymously,
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-auth.js";

// Initialize Firebase Authentication
const auth = getAuth(app);

// ============================================
// ANONYMOUS SIGN IN
// ============================================

export async function loginAnonymously() {
    try {
        if (auth.currentUser) {
            console.log("AquaSense: Already authenticated");
            return auth.currentUser;
        }

        const result = await signInAnonymously(auth);

        console.log("AquaSense: Anonymous login successful");

        return result.user;

    } catch (error) {
        console.error(
            "AquaSense: Authentication failed:",
            error
        );

        throw error;
    }
}

// ============================================
// AUTH STATE LISTENER
// ============================================

export function subscribeToAuthState(callback) {
    return onAuthStateChanged(
        auth,
        (user) => {
            callback(user);
        },
        (error) => {
            console.error(
                "AquaSense: Auth state error:",
                error
            );
        }
    );
}

// ============================================
// CURRENT USER
// ============================================

export function getCurrentUser() {
    return auth.currentUser;
}

// ============================================
// SIGN OUT
// ============================================

export async function logout() {
    try {
        await signOut(auth);

        console.log("AquaSense: Signed out");

        return true;

    } catch (error) {
        console.error(
            "AquaSense: Logout failed:",
            error
        );

        throw error;
    }
}

// ============================================
// EXPORT AUTH
// ============================================

export { auth };
