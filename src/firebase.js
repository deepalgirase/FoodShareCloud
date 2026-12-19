// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getFirestore } from "firebase/firestore";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyDys1ED4PMVvXneoxbbPxaFHVVDcJ98T2A",
  authDomain: "foodsharecloud.firebaseapp.com",
  projectId: "foodsharecloud",
  storageBucket: "foodsharecloud.firebasestorage.app",
  messagingSenderId: "439025298600",
  appId: "1:439025298600:web:da84384c4cf25243f6669d",
  measurementId: "G-Q202XYVJRR"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();