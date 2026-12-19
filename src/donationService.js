import {
  collection,
  addDoc,
  doc,
  runTransaction,
  updateDoc,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "./firebase";

// 1. NGO requests a specific quantity from an available, non-expired donation
export async function createFoodRequest({ donation, ngoProfile, requestedQuantity }) {
  if (donation.expiryAt) {
    const expiryDate =
      typeof donation.expiryAt.toDate === "function"
        ? donation.expiryAt.toDate()
        : new Date(donation.expiryAt);
    if (expiryDate.getTime() <= Date.now()) {
      throw new Error("This food donation has passed its safe-consumption deadline.");
    }
  }

  const qty = Number(requestedQuantity);
  if (qty <= 0 || qty > donation.availableQuantity) {
    throw new Error(`Please enter a quantity between 1 and ${donation.availableQuantity}.`);
  }

  await addDoc(collection(db, "requests"), {
    donationId: donation.id,
    foodName: donation.foodName,
    pickupLocation: donation.location || "Location not specified",
    donorId: donation.donorId,
    donorName: donation.donorName || "Donor",
    ngoId: ngoProfile.uid,
    ngoName: ngoProfile.name,
    requestedQuantity: qty,
    status: "pending",
    createdAt: serverTimestamp(),
  });
}

// 2. Donor approves a request using a Firestore Transaction
export async function approveFoodRequest(requestId, donationId) {
  const requestRef = doc(db, "requests", requestId);
  const donationRef = doc(db, "donations", donationId);

  await runTransaction(db, async (transaction) => {
    const reqSnap = await transaction.get(requestRef);
    const donSnap = await transaction.get(donationRef);

    if (!reqSnap.exists() || !donSnap.exists()) {
      throw new Error("Request or donation no longer exists.");
    }

    const reqData = reqSnap.data();
    const donData = donSnap.data();

    if (reqData.status !== "pending") {
      throw new Error("This request has already been processed.");
    }
    if (donData.availableQuantity < reqData.requestedQuantity) {
      throw new Error("Not enough remaining meals to approve this request.");
    }

    const newAvailable = donData.availableQuantity - reqData.requestedQuantity;
    const newStatus = newAvailable === 0 ? "fully_allocated" : "partially_allocated";

    transaction.update(requestRef, {
      status: "approved",
      approvedAt: serverTimestamp(),
    });

    transaction.update(donationRef, {
      availableQuantity: newAvailable,
      status: newStatus,
    });
  });
}

// 3. Donor rejects a request
export async function rejectFoodRequest(requestId) {
  await updateDoc(doc(db, "requests", requestId), {
    status: "rejected",
    rejectedAt: serverTimestamp(),
  });
}

// 4. Volunteer accepts an approved request
export async function acceptDeliveryTask(request, volunteerProfile) {
  const requestRef = doc(db, "requests", request.id);
  const deliveryRef = doc(collection(db, "deliveries"));

  await runTransaction(db, async (transaction) => {
    const reqSnap = await transaction.get(requestRef);
    if (!reqSnap.exists() || reqSnap.data().status !== "approved") {
      throw new Error("This task was already claimed by another volunteer.");
    }

    transaction.update(requestRef, {
      status: "assigned",
      volunteerId: volunteerProfile.uid,
      volunteerName: volunteerProfile.name,
    });

    transaction.set(deliveryRef, {
      requestId: request.id,
      donationId: request.donationId,
      foodName: request.foodName,
      quantity: request.requestedQuantity,
      pickupLocation: request.pickupLocation || "Donor Location",
      donorName: request.donorName,
      ngoId: request.ngoId,
      ngoName: request.ngoName,
      volunteerId: volunteerProfile.uid,
      volunteerName: volunteerProfile.name,
      status: "assigned",
      assignedAt: serverTimestamp(),
    });
  });
}

// 5. Volunteer marks food as picked up from Donor
export async function markPickedUp(deliveryId, requestId) {
  await updateDoc(doc(db, "deliveries", deliveryId), {
    status: "picked_up",
    pickupTime: serverTimestamp(),
  });
  await updateDoc(doc(db, "requests", requestId), {
    status: "picked_up",
  });
}

// 6. Volunteer marks food as delivered to NGO
export async function markDelivered(deliveryId, requestId) {
  await updateDoc(doc(db, "deliveries", deliveryId), {
    status: "delivered",
    deliveryTime: serverTimestamp(),
  });
  await updateDoc(doc(db, "requests", requestId), {
    status: "delivered",
  });
}