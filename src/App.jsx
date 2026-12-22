import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
import { auth, db } from "./firebase";
import AuthForm from "./AuthForm";
import AdminDashboard from "./AdminDashboard";
import { getExpiryInfo } from "./expiryHelper";
import {
  createFoodRequest,
  approveFoodRequest,
  rejectFoodRequest,
  acceptDeliveryTask,
  markPickedUp,
  markDelivered,
} from "./donationService";

export default function App() {
  const [userProfile, setUserProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [users, setUsers] = useState([]);
  const [donations, setDonations] = useState([]);
  const [requests, setRequests] = useState([]);
  const [deliveries, setDeliveries] = useState([]);

  // Donor form state
  const [foodName, setFoodName] = useState("");
  const [category, setCategory] = useState("Cooked Food");
  const [quantity, setQuantity] = useState("");
  const [location, setLocation] = useState("Virar West, Maharashtra");
  const [imageUrl, setImageUrl] = useState("");
  const [expiryInput, setExpiryInput] = useState("");
  const [saving, setSaving] = useState(false);

  // NGO request input state
  const [requestQtyMap, setRequestQtyMap] = useState({});

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const snap = await getDoc(doc(db, "users", firebaseUser.uid));
        if (snap.exists()) setUserProfile(snap.data());
      } else {
        setUserProfile(null);
      }
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsubUsers = onSnapshot(collection(db, "users"), (snap) =>
      setUsers(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    );

    const unsubDonations = onSnapshot(
      query(collection(db, "donations"), orderBy("createdAt", "desc")),
      (snap) => setDonations(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    );

    const unsubRequests = onSnapshot(
      query(collection(db, "requests"), orderBy("createdAt", "desc")),
      (snap) => setRequests(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    );

    const unsubDeliveries = onSnapshot(
      query(collection(db, "deliveries"), orderBy("assignedAt", "desc")),
      (snap) => setDeliveries(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    );

    return () => {
      unsubUsers();
      unsubDonations();
      unsubRequests();
      unsubDeliveries();
    };
  }, []);

  async function handleAddDonation(e) {
    e.preventDefault();
    if (!foodName.trim() || !quantity || !userProfile) return;

    let expiryTimestamp = null;
    if (expiryInput) {
      const parsedDate = new Date(expiryInput);
      if (Number.isNaN(parsedDate.getTime())) {
        alert("Please select a valid safe-consumption deadline.");
        return;
      }
      if (parsedDate.getTime() <= Date.now()) {
        alert("Safe-consumption deadline must be in the future.");
        return;
      }
      expiryTimestamp = Timestamp.fromDate(parsedDate);
    }

    const cleanImageUrl = imageUrl.trim();
    if (cleanImageUrl && !/^https?:\/\//i.test(cleanImageUrl)) {
      alert("Image URL must start with http:// or https://");
      return;
    }

    setSaving(true);
    try {
      await addDoc(collection(db, "donations"), {
        donorId: userProfile.uid,
        donorName: userProfile.name,
        foodName: foodName.trim(),
        category,
        quantity: Number(quantity),
        availableQuantity: Number(quantity),
        unit: "meals",
        location: location.trim(),
        imageUrl: cleanImageUrl || "",
        expiryAt: expiryTimestamp,
        status: "available",
        createdAt: serverTimestamp(),
      });
      setFoodName("");
      setQuantity("");
      setImageUrl("");
      setExpiryInput("");
    } catch (err) {
      alert("Error saving donation: " + err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleNgoRequest(donation) {
    const qty = requestQtyMap[donation.id] || 1;
    try {
      await createFoodRequest({
        donation,
        ngoProfile: userProfile,
        requestedQuantity: qty,
      });
      alert("Request sent to donor!");
    } catch (err) {
      alert(err.message);
    }
  }

  if (authLoading) return <p style={{ textAlign: "center", marginTop: "3rem" }}>Loading...</p>;
  if (!userProfile) return <AuthForm onAuthComplete={(profile) => setUserProfile(profile)} />;

  if (userProfile.isBlocked) {
    return (
      <div style={{ maxWidth: "450px", margin: "4rem auto", textAlign: "center", fontFamily: "sans-serif" }}>
        <h2>Account Suspended</h2>
        <p>Your account has been blocked by an administrator.</p>
        <button onClick={() => signOut(auth)}>Sign Out</button>
      </div>
    );
  }

  const incomingDonorRequests = requests.filter((r) => r.donorId === userProfile.uid);
  const myNgoRequests = requests.filter((r) => r.ngoId === userProfile.uid);
  const openVolunteerTasks = requests.filter((r) => r.status === "approved");
  const myVolunteerDeliveries = deliveries.filter((d) => d.volunteerId === userProfile.uid);

  return (
    <div style={{ maxWidth: "800px", margin: "2rem auto", fontFamily: "sans-serif", padding: "0 1rem" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #ddd", paddingBottom: "1rem", marginBottom: "1.5rem" }}>
        <div>
          <h1 style={{ margin: 0 }}>FoodShareCloud</h1> <br />
          <small>
            Signed in as <strong>{userProfile.name}</strong> ({userProfile.role.toUpperCase()})
          </small>
        </div>
        <button onClick={() => signOut(auth)}>Sign Out</button>
      </header>

      {/* ADMIN SECTION */}
      {userProfile.role === "admin" && (
        <AdminDashboard
          users={users}
          donations={donations}
          requests={requests}
          deliveries={deliveries}
        />
      )}

      {/* DONOR SECTION */}
      {userProfile.role === "donor" && (
        <>
          <form onSubmit={handleAddDonation} style={{ display: "grid", gap: "0.75rem", marginBottom: "2rem" }}>
            <h3>Post a New Food Donation</h3> <br />
            <input type="text" placeholder="Food Name (e.g., Vegetable Pulao)" value={foodName} onChange={(e) => setFoodName(e.target.value)} required />
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="Cooked Food">Cooked Food</option>
              <option value="Raw Ingredients">Raw Ingredients</option>
              <option value="Bakery & Snacks">Bakery & Snacks</option>
              <option value="Packaged Food">Packaged Food</option>
            </select>
            <input type="number" min="1" placeholder="Quantity (number of meals)" value={quantity} onChange={(e) => setQuantity(e.target.value)} required />
            <input type="text" placeholder="Pickup Location" value={location} onChange={(e) => setLocation(e.target.value)} required />
            <input
              type="url"
              placeholder="Food Image URL (optional, https://...)"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
            />
            <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.9rem" }}>
              Safe-Consumption Deadline (optional):
              <input
                type="datetime-local"
                value={expiryInput}
                onChange={(e) => setExpiryInput(e.target.value)}
              />
            </label>
            <button type="submit" disabled={saving}>{saving ? "Posting..." : "Post Food Donation"}</button>
          </form>

          <h3>Incoming NGO Requests ({incomingDonorRequests.length})</h3>
          {incomingDonorRequests.length === 0 ? (
            <p>No requests received yet.</p>
          ) : (
            <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: "0.75rem", marginBottom: "2rem" }}>
              {incomingDonorRequests.map((req) => (
                <li key={req.id} style={{ border: "1px solid #bbb", padding: "0.85rem", borderRadius: "8px" }}>
                  <strong>{req.ngoName}</strong> requested <strong>{req.requestedQuantity} meals</strong> of <em>{req.foodName}</em><br />
                  Status: <strong>{req.status.toUpperCase()}</strong>
                  {req.volunteerName && <span> • Volunteer: {req.volunteerName}</span>}
                  {req.status === "pending" && (
                    <div style={{ marginTop: "0.5rem", display: "flex", gap: "0.5rem" }}>
                      <button onClick={() => approveFoodRequest(req.id, req.donationId).catch((e) => alert(e.message))}>Approve</button>
                      <button onClick={() => rejectFoodRequest(req.id)}>Reject</button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {/* NGO SECTION */}
      {userProfile.role === "ngo" && (
        <div style={{ marginBottom: "2rem" }}>
          <h3>My Submitted Requests ({myNgoRequests.length})</h3> <br />
          {myNgoRequests.map((req) => (
            <div key={req.id} style={{ border: "1px solid #ddd", padding: "0.75rem", borderRadius: "6px", marginBottom: "0.5rem" }}>
              <strong>{req.foodName}</strong> — {req.requestedQuantity} meals • Status: <strong>{req.status.toUpperCase()}</strong>
              {req.volunteerName && <div>Assigned Volunteer: {req.volunteerName}</div>}
            </div>
          ))}
        </div>
      )}

      {/* VOLUNTEER SECTION */}
      {userProfile.role === "volunteer" && (
        <div style={{ marginBottom: "2rem" }}>
          <h3>Available Pickup Tasks ({openVolunteerTasks.length})</h3> <br />
          {openVolunteerTasks.length === 0 ? (
            <p>No unassigned pickups right now.</p>
          ) : (
            openVolunteerTasks.map((req) => {
              const linkedDonation = donations.find((d) => d.id === req.donationId);
              const expiry = getExpiryInfo(linkedDonation?.expiryAt);

              return (
                <div key={req.id} style={{ border: "1px solid #bbb", padding: "0.85rem", borderRadius: "8px", marginBottom: "0.75rem" }}>
                  <strong>{req.foodName}</strong> ({req.requestedQuantity} meals)<br />
                  Pickup from: <strong>{req.donorName}</strong> ({req.pickupLocation || "See donation"})<br />
                  Deliver to: <strong>{req.ngoName}</strong><br />
                  <small>{expiry.label}</small>
                  {expiry.warningText && (
                    <div style={{ color: expiry.isExpired ? "#d9534f" : "#e08e00", fontWeight: "bold", marginTop: "0.25rem" }}>
                      {expiry.warningText}
                    </div>
                  )}
                  <button
                    style={{ marginTop: "0.5rem" }}
                    disabled={expiry.isExpired}
                    onClick={() => acceptDeliveryTask(req, userProfile).catch((e) => alert(e.message))}
                  >
                    {expiry.isExpired ? "Expired — Cannot Claim" : "Accept Delivery Task"}
                  </button>
                </div>
              );
            })
          )}

          <h3>My Deliveries ({myVolunteerDeliveries.length})</h3> <br />
          {myVolunteerDeliveries.map((del) => (
            <div key={del.id} style={{ border: "1px solid #888", padding: "0.85rem", borderRadius: "8px", marginBottom: "0.75rem" }}>
              <strong>{del.foodName}</strong> ({del.quantity} meals) → <strong>{del.ngoName}</strong><br />
              Pickup: {del.pickupLocation} • Status: <strong>{del.status.toUpperCase()}</strong>
              <div style={{ marginTop: "0.5rem", display: "flex", gap: "0.5rem" }}>
                {del.status === "assigned" && (
                  <button onClick={() => markPickedUp(del.id, del.requestId)}>Confirm Food Picked Up</button>
                )}
                {del.status === "picked_up" && (
                  <button onClick={() => markDelivered(del.id, del.requestId)}>Confirm Delivered to NGO</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* LIVE DONATIONS FEED (NON-ADMIN ROLES) */}
      {userProfile.role !== "admin" && (
        <>
          <h2>Live Donations ({donations.length})</h2> <br />
          <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: "0.75rem" }}>
            {donations.map((item) => {
              const expiry = getExpiryInfo(item.expiryAt);
              const canRequest = userProfile.role === "ngo" && item.availableQuantity > 0 && !expiry.isExpired;

              return (
                <li key={item.id} style={{ border: "1px solid #ccc", padding: "1rem", borderRadius: "8px", display: "grid", gap: "0.4rem" }}>
                  {item.imageUrl && (
                    <img
                      src={item.imageUrl}
                      alt={item.foodName}
                      style={{ width: "100%", maxHeight: "200px", objectFit: "cover", borderRadius: "6px" }}
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  )}
                  <div>
                    <strong>{item.foodName}</strong> ({item.category})
                  </div>
                  <div>
                    Available: <strong>{item.availableQuantity}</strong> / {item.quantity} {item.unit} • Location: {item.location}
                  </div>
                  <div>
                    Status: <em>{expiry.isExpired ? "expired" : item.status}</em> • {expiry.label}
                  </div>
                  {expiry.warningText && (
                    <div style={{ color: expiry.isExpired ? "#d9534f" : "#e08e00", fontWeight: "bold", fontSize: "0.9rem" }}>
                      {expiry.warningText}
                    </div>
                  )}

                  {userProfile.role === "ngo" && item.availableQuantity > 0 && (
                    <div style={{ marginTop: "0.5rem", display: "flex", gap: "0.5rem", alignItems: "center" }}>
                      <input
                        type="number"
                        min="1"
                        max={item.availableQuantity}
                        value={requestQtyMap[item.id] ?? 1}
                        onChange={(e) => setRequestQtyMap({ ...requestQtyMap, [item.id]: e.target.value })}
                        style={{ width: "80px" }}
                        disabled={expiry.isExpired}
                      />
                      <button onClick={() => handleNgoRequest(item)} disabled={!canRequest}>
                        {expiry.isExpired ? "Expired" : "Request Food"}
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}