import { doc, updateDoc, deleteDoc } from "firebase/firestore";
import { db } from "./firebase";

export default function AdminDashboard({ users, donations, requests, deliveries }) {
  // Platform impact statistics
  const totalDonors = users.filter((u) => u.role === "donor").length;
  const totalNgos = users.filter((u) => u.role === "ngo").length;
  const totalVolunteers = users.filter((u) => u.role === "volunteer").length;

  const totalMealsListed = donations.reduce((sum, d) => sum + (Number(d.quantity) || 0), 0);
  const completedDeliveries = deliveries.filter((d) => d.status === "delivered");
  const totalMealsDelivered = completedDeliveries.reduce((sum, d) => sum + (Number(d.quantity) || 0), 0);
  const pendingRequests = requests.filter((r) => r.status === "pending").length;

  async function toggleVerifyUser(user) {
    try {
      await updateDoc(doc(db, "users", user.uid), {
        isVerified: !user.isVerified,
      });
    } catch (err) {
      alert("Failed to update verification: " + err.message);
    }
  }

  async function toggleBlockUser(user) {
    try {
      await updateDoc(doc(db, "users", user.uid), {
        isBlocked: !user.isBlocked,
      });
    } catch (err) {
      alert("Failed to update user status: " + err.message);
    }
  }

  async function handleRemoveDonation(donationId) {
    if (!window.confirm("Delete this donation listing?")) return;
    try {
      await deleteDoc(doc(db, "donations", donationId));
    } catch (err) {
      alert("Failed to delete donation: " + err.message);
    }
  }

  const cardStyle = {
    border: "1px solid #ccc",
    borderRadius: "8px",
    padding: "0.85rem",
    textAlign: "center",
  };

  return (
    <div style={{ marginBottom: "2.5rem" }}>
      <h2>Admin Control Center & Impact Analytics</h2>

      {/* KPI SUMMARY GRID */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: "0.75rem", marginBottom: "2rem" }}>
        <div style={cardStyle}>
          <strong>{users.length}</strong>
          <div>Total Users</div>
          <small>{totalDonors}D • {totalNgos}N • {totalVolunteers}V</small>
        </div>
        <div style={cardStyle}>
          <strong>{donations.length}</strong>
          <div>Donations</div>
          <small>{totalMealsListed} meals listed</small>
        </div>
        <div style={cardStyle}>
          <strong>{pendingRequests}</strong>
          <div>Pending Requests</div>
          <small>{requests.length} total requests</small>
        </div>
        <div style={cardStyle}>
          <strong>{completedDeliveries.length}</strong>
          <div>Completed Deliveries</div>
          <small>{totalMealsDelivered} meals delivered</small>
        </div>
      </div>

      {/* USER VERIFICATION & MODERATION */}
      <h3>User Management & Organization Verification ({users.length})</h3>
      <div style={{ overflowX: "auto", marginBottom: "2rem" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
          <thead>
            <tr style={{ borderBottom: "2px solid #999" }}>
              <th style={{ padding: "0.5rem" }}>Name</th>
              <th style={{ padding: "0.5rem" }}>Role</th>
              <th style={{ padding: "0.5rem" }}>Verified</th>
              <th style={{ padding: "0.5rem" }}>Account</th>
              <th style={{ padding: "0.5rem" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.uid || u.id} style={{ borderBottom: "1px solid #ddd" }}>
                <td style={{ padding: "0.5rem" }}>
                  <strong>{u.name}</strong><br />
                  <small>{u.email}</small>
                </td>
                <td style={{ padding: "0.5rem" }}>{u.role?.toUpperCase()}</td>
                <td style={{ padding: "0.5rem" }}>{u.isVerified ? "Verified" : "Unverified"}</td>
                <td style={{ padding: "0.5rem" }}>{u.isBlocked ? "Blocked" : "Active"}</td>
                <td style={{ padding: "0.5rem", display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                  {u.role !== "admin" && (
                    <>
                      <button onClick={() => toggleVerifyUser(u)}>
                        {u.isVerified ? "Unverify" : "Verify"}
                      </button>
                      <button onClick={() => toggleBlockUser(u)}>
                        {u.isBlocked ? "Unblock" : "Block"}
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* DELIVERY MONITORING */}
      <h3>Delivery Activity Monitor ({deliveries.length})</h3>
      {deliveries.length === 0 ? (
        <p>No deliveries recorded yet.</p>
      ) : (
        <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: "0.5rem", marginBottom: "2rem" }}>
          {deliveries.map((del) => (
            <li key={del.id} style={{ border: "1px solid #bbb", padding: "0.75rem", borderRadius: "6px" }}>
              <strong>{del.foodName}</strong> ({del.quantity} meals) — Volunteer: <strong>{del.volunteerName}</strong> → NGO: <strong>{del.ngoName}</strong> • Status: <strong>{del.status.toUpperCase()}</strong>
            </li>
          ))}
        </ul>
      )}

      {/* DONATION MODERATION */}
      <h3>Moderate Donations ({donations.length})</h3>
      <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: "0.5rem" }}>
        {donations.map((d) => (
          <li key={d.id} style={{ border: "1px solid #ccc", padding: "0.75rem", borderRadius: "6px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span>
              <strong>{d.foodName}</strong> by {d.donorName || "Donor"} ({d.availableQuantity}/{d.quantity} meals) — <em>{d.status}</em>
            </span>
            <button onClick={() => handleRemoveDonation(d.id)}>Delete</button>
          </li>
        ))}
      </ul>
    </div>
  );
}