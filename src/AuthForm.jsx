import { useState } from "react";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
} from "firebase/auth";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { auth, db, googleProvider } from "./firebase";

export default function AuthForm({ onAuthComplete }) {
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("donor");
  const [pendingGoogleUser, setPendingGoogleUser] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Create the Firestore profile document under users/{uid}
  async function createUserProfile(user, selectedRole, fullName, phoneNumber = "") {
    const userRef = doc(db, "users", user.uid);
    const profileData = {
      uid: user.uid,
      name: fullName || user.displayName || "User",
      email: user.email,
      phone: phoneNumber,
      role: selectedRole,
      isVerified: selectedRole === "donor" || selectedRole === "volunteer", // NGOs start false for admin verification
      createdAt: serverTimestamp(),
    };
    await setDoc(userRef, profileData);
    return profileData;
  }

  // Handle Email/Password Login or Registration
  async function handleEmailSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (isRegister) {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        const profile = await createUserProfile(cred.user, role, name, phone);
        onAuthComplete(profile);
      } else {
        const cred = await signInWithEmailAndPassword(auth, email, password);
        const snap = await getDoc(doc(db, "users", cred.user.uid));
        if (snap.exists()) {
          onAuthComplete(snap.data());
        } else {
          setError("User profile not found in Firestore.");
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Handle Google Sign-In
  async function handleGoogleSignIn() {
    setError("");
    setLoading(true);

    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      const snap = await getDoc(doc(db, "users", user.uid));

      if (snap.exists()) {
        // Returning Google user -> load existing role
        onAuthComplete(snap.data());
      } else {
        // First-time Google user -> ask them to select their role
        setPendingGoogleUser(user);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Complete first-time Google Sign-In after role selection
  async function handleFinishGoogleSetup(e) {
    e.preventDefault();
    if (!pendingGoogleUser) return;
    setLoading(true);

    try {
      const profile = await createUserProfile(
        pendingGoogleUser,
        role,
        pendingGoogleUser.displayName,
        phone
      );
      setPendingGoogleUser(null);
      onAuthComplete(profile);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Screen shown only to first-time Google users so they can pick a role
  if (pendingGoogleUser) {
    return (
      <div style={{ maxWidth: "420px", margin: "2rem auto", padding: "1.5rem", border: "1px solid #ccc", borderRadius: "8px", fontFamily: "sans-serif" }}>
        <h2>Complete Your Profile</h2>
        <p>Welcome, <strong>{pendingGoogleUser.displayName || pendingGoogleUser.email}</strong>! Select how you want to use FoodShareCloud:</p>
        <form onSubmit={handleFinishGoogleSetup} style={{ display: "grid", gap: "0.75rem" }}>
          <label>
            Select Role:
            <select value={role} onChange={(e) => setRole(e.target.value)} style={{ width: "100%", padding: "0.5rem", marginTop: "0.25rem" }}>
              <option value="donor">Food Donor (Restaurant / Hotel / Household)</option>
              <option value="ngo">NGO / Food Receiver</option>
              <option value="volunteer">Volunteer / Delivery Partner</option>
            </select>
          </label>
          <input
            type="tel"
            placeholder="Phone Number (optional)"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            style={{ padding: "0.5rem" }}
          />
          <button type="submit" disabled={loading} style={{ padding: "0.6rem" }}>
            {loading ? "Saving..." : "Continue to Dashboard"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: "420px", margin: "2rem auto", padding: "1.5rem", border: "1px solid #ccc", borderRadius: "8px", fontFamily: "sans-serif" }}>
      <h2>{isRegister ? "Create FoodShareCloud Account" : "Sign In to FoodShareCloud"}</h2>

      {error && <p style={{ color: "red", fontSize: "0.9rem" }}>{error}</p>}

      <form onSubmit={handleEmailSubmit} style={{ display: "grid", gap: "0.75rem" }}>
        {isRegister && (
          <>
            <input
              type="text"
              placeholder="Full Name or Organization Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              style={{ padding: "0.5rem" }}
            />
            <input
              type="tel"
              placeholder="Phone Number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              style={{ padding: "0.5rem" }}
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              style={{ padding: "0.5rem" }}
            >
              <option value="donor">Role: Food Donor</option>
              <option value="ngo">Role: NGO / Food Receiver</option>
              <option value="volunteer">Role: Volunteer / Delivery Partner</option>
            </select>
          </>
        )}

        <input
          type="email"
          placeholder="Email Address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          style={{ padding: "0.5rem" }}
        />
        <input
          type="password"
          placeholder="Password (min 6 characters)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          style={{ padding: "0.5rem" }}
        />

        <button type="submit" disabled={loading} style={{ padding: "0.6rem" }}>
          {loading ? "Please wait..." : isRegister ? "Register" : "Login"}
        </button>
      </form>

      <hr style={{ margin: "1.25rem 0" }} />

      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={loading}
        style={{ width: "100%", padding: "0.6rem", cursor: "pointer" }}
      >
        Continue with Google
      </button>

      <p style={{ marginTop: "1rem", textAlign: "center", fontSize: "0.9rem" }}>
        {isRegister ? "Already have an account?" : "New to FoodShareCloud?"}{" "}
        <button
          type="button"
          onClick={() => { setIsRegister(!isRegister); setError(""); }}
          style={{ background: "none", border: "none", color: "#0066cc", cursor: "pointer", textDecoration: "underline" }}
        >
          {isRegister ? "Sign In" : "Register here"}
        </button>
      </p>
    </div>
  );
}