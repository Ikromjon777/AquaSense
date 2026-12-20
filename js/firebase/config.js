// ============================================
// AQUASENSE - FIREBASE CONFIGURATION
// js/firebase/config.js
// ============================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/12.5.0/firebase-app.js";

import {
    getDatabase
} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-database.js";

// Firebase project configuration
const firebaseConfig = {
    apiKey: "AIzaSyDNX9ofzEAWMde9l1SArnWCbKoeGN3d1dM",
    authDomain: "waterqualitymonitoring-e58bf.firebaseapp.com",
    databaseURL: "https://waterqualitymonitoring-e58bf-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "waterqualitymonitoring-e58bf",
    storageBucket: "waterqualitymonitoring-e58bf.firebasestorage.app",
    messagingSenderId: "1032360267785",
    appId: "1:1032360267785:web:0b2271333a3da2447168d8"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Realtime Database
const database = getDatabase(app);

// Export Firebase instances
export { app, database };

export default app;