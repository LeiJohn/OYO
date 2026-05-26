import { seedLocalStorage, seedFirestore } from './db-seeder.js';

// Global database state
export const dbState = {
  isMock: true,
  config: null,
  db: null,
  sdkRefs: null
};

// Initialize database
export async function initDB() {
  let savedConfig = localStorage.getItem("oyo_firebase_config");
  
  if (!savedConfig) {
    const defaultFirebaseConfig = {
      "apiKey": "AIzaSyCAxFb3LLpE9wwgJcAl2gvClakzp7a_jIw",
      "authDomain": "oyo-hotel-85b61.firebaseapp.com",
      "projectId": "oyo-hotel-85b61",
      "storageBucket": "oyo-hotel-85b61.firebasestorage.app",
      "messagingSenderId": "362492788458",
      "appId": "1:362492788458:web:6ad95eb327f5e705e0e193",
      "measurementId": "G-4R3847QKMD"
    };
    localStorage.setItem("oyo_firebase_config", JSON.stringify(defaultFirebaseConfig));
    savedConfig = JSON.stringify(defaultFirebaseConfig);
  }
  
  if (savedConfig) {
    try {
      const config = JSON.parse(savedConfig);
      if (config && config.apiKey && config.projectId) {
        console.log("[DB] Firebase configuration detected! Attempting to load Firebase SDK via CDN...");
        
        const { initializeApp } = await import("https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js");
        const { 
          getFirestore, collection, addDoc, getDocs, getDoc, doc, setDoc, 
          updateDoc, deleteDoc, query, where, orderBy 
        } = await import("https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js");
        
        const app = initializeApp(config);
        const db = getFirestore(app);
        
        dbState.isMock = false;
        dbState.config = config;
        dbState.db = db;
        dbState.sdkRefs = { 
          collection, addDoc, getDocs, getDoc, doc, setDoc, 
          updateDoc, deleteDoc, query, where, orderBy 
        };
        
        console.log("[DB] Connected successfully to live Firebase Firestore!");
        await seedFirestore(db, dbState.sdkRefs);
        return;
      }
    } catch (e) {
      console.error("[DB] Failed to load Firebase. Falling back to simulation mode.", e);
    }
  }

  // Fallback Simulation Mode
  console.log("[DB] Running in Simulation Mode (LocalStorage Fallback). Ready!");
  dbState.isMock = true;
  dbState.config = null;
  dbState.db = null;
  dbState.sdkRefs = null;
  
  seedLocalStorage();
}

/**
 * ----------------------------------------------------
 * DATABASE OPERATIONS API
 * ----------------------------------------------------
 */

/* === Owner Applications Collection === */

export async function getOwnerApplications() {
  if (dbState.isMock) {
    return JSON.parse(localStorage.getItem("oyo_mock_owner_applications")) || [];
  } else {
    const { collection, getDocs } = dbState.sdkRefs;
    const querySnapshot = await getDocs(collection(dbState.db, "owner_applications"));
    const apps = [];
    querySnapshot.forEach((doc) => {
      apps.push({ id: doc.id, ...doc.data() });
    });
    return apps;
  }
}

export async function submitOwnerApplication(appData) {
  const newApp = {
    id: `app-${Date.now()}`,
    ...appData,
    status: "pending",
    createdAt: new Date().toISOString()
  };

  if (dbState.isMock) {
    const apps = JSON.parse(localStorage.getItem("oyo_mock_owner_applications")) || [];
    apps.unshift(newApp);
    localStorage.setItem("oyo_mock_owner_applications", JSON.stringify(apps));
    return newApp;
  } else {
    const { doc, setDoc } = dbState.sdkRefs;
    await setDoc(doc(dbState.db, "owner_applications", newApp.id), newApp);
    return newApp;
  }
}

export async function updateOwnerApplicationStatus(appId, status, rejectionReason = "") {
  if (dbState.isMock) {
    const apps = JSON.parse(localStorage.getItem("oyo_mock_owner_applications")) || [];
    const index = apps.findIndex(a => a.id === appId);
    if (index !== -1) {
      apps[index].status = status;
      if (rejectionReason) apps[index].rejectionReason = rejectionReason;
      localStorage.setItem("oyo_mock_owner_applications", JSON.stringify(apps));
      return apps[index];
    }
    throw new Error("Application not found");
  } else {
    const { doc, updateDoc } = dbState.sdkRefs;
    const docRef = doc(dbState.db, "owner_applications", appId);
    const updates = { status };
    if (rejectionReason) updates.rejectionReason = rejectionReason;
    await updateDoc(docRef, updates);
    return { id: appId, ...updates };
  }
}

/* === Hotels Collection === */

export async function getHotels() {
  if (dbState.isMock) {
    return JSON.parse(localStorage.getItem("oyo_mock_hotels")) || [];
  } else {
    const { collection, getDocs } = dbState.sdkRefs;
    const querySnapshot = await getDocs(collection(dbState.db, "hotels"));
    const hotels = [];
    querySnapshot.forEach((doc) => {
      hotels.push({ id: doc.id, ...doc.data() });
    });
    return hotels;
  }
}

export async function getHotelById(id) {
  if (dbState.isMock) {
    const hotels = JSON.parse(localStorage.getItem("oyo_mock_hotels")) || [];
    return hotels.find(h => h.id === id) || null;
  } else {
    const { doc, getDoc } = dbState.sdkRefs;
    const docRef = doc(dbState.db, "hotels", id);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() };
    }
    return null;
  }
}

export async function addHotel(hotelData) {
  const newHotel = {
    id: hotelData.id || `oyo-custom-${Date.now()}`,
    ...hotelData,
    reviewsCount: hotelData.reviewsCount || 0,
    rating: hotelData.rating || 5.0,
    featured: hotelData.featured || false,
    status: hotelData.status || "pending_setup" // pending_setup, active
  };

  if (dbState.isMock) {
    const hotels = JSON.parse(localStorage.getItem("oyo_mock_hotels")) || [];
    hotels.unshift(newHotel);
    localStorage.setItem("oyo_mock_hotels", JSON.stringify(hotels));
    return newHotel;
  } else {
    const { doc, setDoc } = dbState.sdkRefs;
    await setDoc(doc(dbState.db, "hotels", newHotel.id), newHotel);
    return newHotel;
  }
}

export async function updateHotel(id, updatedFields) {
  if (dbState.isMock) {
    const hotels = JSON.parse(localStorage.getItem("oyo_mock_hotels")) || [];
    const index = hotels.findIndex(h => h.id === id);
    if (index !== -1) {
      hotels[index] = { ...hotels[index], ...updatedFields };
      localStorage.setItem("oyo_mock_hotels", JSON.stringify(hotels));
      return hotels[index];
    }
    throw new Error("Hotel not found");
  } else {
    const { doc, updateDoc } = dbState.sdkRefs;
    const docRef = doc(dbState.db, "hotels", id);
    await updateDoc(docRef, updatedFields);
    return { id, ...updatedFields };
  }
}

export async function deleteHotel(id) {
  if (dbState.isMock) {
    let hotels = JSON.parse(localStorage.getItem("oyo_mock_hotels")) || [];
    hotels = hotels.filter(h => h.id !== id);
    localStorage.setItem("oyo_mock_hotels", JSON.stringify(hotels));
    
    // Cascade delete rooms bound to this hotel
    let rooms = JSON.parse(localStorage.getItem("oyo_mock_rooms")) || [];
    rooms = rooms.filter(r => r.hotelId !== id);
    localStorage.setItem("oyo_mock_rooms", JSON.stringify(rooms));
    
    return true;
  } else {
    const { doc, deleteDoc } = dbState.sdkRefs;
    await deleteDoc(doc(dbState.db, "hotels", id));
    return true;
  }
}

/* === Rooms Collection === */

export async function getRoomsByHotel(hotelId) {
  if (dbState.isMock) {
    const rooms = JSON.parse(localStorage.getItem("oyo_mock_rooms")) || [];
    return rooms.filter(r => r.hotelId === hotelId);
  } else {
    const { collection, getDocs, query, where } = dbState.sdkRefs;
    const roomsRef = collection(dbState.db, "rooms");
    const q = query(roomsRef, where("hotelId", "==", hotelId));
    const querySnapshot = await getDocs(q);
    const rooms = [];
    querySnapshot.forEach((doc) => {
      rooms.push({ id: doc.id, ...doc.data() });
    });
    return rooms;
  }
}

export async function addRoom(roomData) {
  const newRoom = {
    id: `room-${Date.now()}`,
    ...roomData,
    status: roomData.status || "Available" // Available, Occupied, Maintenance, Reserved, Housekeeping Required
  };

  if (dbState.isMock) {
    const rooms = JSON.parse(localStorage.getItem("oyo_mock_rooms")) || [];
    rooms.push(newRoom);
    localStorage.setItem("oyo_mock_rooms", JSON.stringify(rooms));
    return newRoom;
  } else {
    const { doc, setDoc } = dbState.sdkRefs;
    await setDoc(doc(dbState.db, "rooms", newRoom.id), newRoom);
    return newRoom;
  }
}

export async function updateRoomStatus(roomId, status) {
  if (dbState.isMock) {
    const rooms = JSON.parse(localStorage.getItem("oyo_mock_rooms")) || [];
    const index = rooms.findIndex(r => r.id === roomId);
    if (index !== -1) {
      rooms[index].status = status;
      localStorage.setItem("oyo_mock_rooms", JSON.stringify(rooms));
      return rooms[index];
    }
    throw new Error("Room not found");
  } else {
    const { doc, updateDoc } = dbState.sdkRefs;
    const docRef = doc(dbState.db, "rooms", roomId);
    await updateDoc(docRef, { status });
    return { id: roomId, status };
  }
}

/* === Staff Accounts Collection === */

export async function getStaffByHotel(hotelId) {
  if (dbState.isMock) {
    const staff = JSON.parse(localStorage.getItem("oyo_mock_staff_accounts")) || [];
    return staff.filter(s => s.hotelId === hotelId);
  } else {
    const { collection, getDocs, query, where } = dbState.sdkRefs;
    const staffRef = collection(dbState.db, "staff_accounts");
    const q = query(staffRef, where("hotelId", "==", hotelId));
    const querySnapshot = await getDocs(q);
    const staff = [];
    querySnapshot.forEach((doc) => {
      staff.push({ id: doc.id, ...doc.data() });
    });
    return staff;
  }
}

export async function createStaffAccount(staffData) {
  const newStaff = {
    id: `staff-${Date.now()}`,
    ...staffData
  };

  if (dbState.isMock) {
    const staff = JSON.parse(localStorage.getItem("oyo_mock_staff_accounts")) || [];
    staff.push(newStaff);
    localStorage.setItem("oyo_mock_staff_accounts", JSON.stringify(staff));
    return newStaff;
  } else {
    const { doc, setDoc } = dbState.sdkRefs;
    await setDoc(doc(dbState.db, "staff_accounts", newStaff.id), newStaff);
    return newStaff;
  }
}

/* === Bookings Collection === */

export async function bookHotel(bookingDetails) {
  const newBooking = {
    id: `BK-${Math.floor(10000 + Math.random() * 90000)}`,
    ...bookingDetails,
    status: "confirmed", // confirmed (Reserved), checked_in (Occupied), checked_out, cancelled
    paymentStatus: bookingDetails.paymentStatus || "Pending", // Pending, Paid
    createdAt: new Date().toISOString()
  };

  if (dbState.isMock) {
    const bookings = JSON.parse(localStorage.getItem("oyo_mock_bookings")) || [];
    bookings.unshift(newBooking);
    localStorage.setItem("oyo_mock_bookings", JSON.stringify(bookings));
    
    // Set matching room status to Reserved
    if (bookingDetails.roomId) {
      await updateRoomStatus(bookingDetails.roomId, "Reserved");
    }
    return newBooking;
  } else {
    const { doc, setDoc } = dbState.sdkRefs;
    await setDoc(doc(dbState.db, "bookings", newBooking.id), newBooking);
    if (bookingDetails.roomId) {
      await updateRoomStatus(bookingDetails.roomId, "Reserved");
    }
    return newBooking;
  }
}

// Scoped bookings retrieval
export async function getBookings(userId, isAdmin = false, hotelId = null) {
  if (dbState.isMock) {
    const bookings = JSON.parse(localStorage.getItem("oyo_mock_bookings")) || [];
    if (isAdmin) return bookings;
    if (hotelId) return bookings.filter(b => b.hotelId === hotelId);
    return bookings.filter(b => b.userId === userId);
  } else {
    const { collection, getDocs, query, where, orderBy } = dbState.sdkRefs;
    const bookingsRef = collection(dbState.db, "bookings");
    let q;
    if (isAdmin) {
      q = query(bookingsRef, orderBy("createdAt", "desc"));
    } else if (hotelId) {
      q = query(bookingsRef, where("hotelId", "==", hotelId));
    } else {
      q = query(bookingsRef, where("userId", "==", userId));
    }
    
    const querySnapshot = await getDocs(q);
    const bookings = [];
    querySnapshot.forEach((doc) => {
      bookings.push({ id: doc.id, ...doc.data() });
    });
    bookings.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return bookings;
  }
}

export async function cancelBooking(bookingId) {
  if (dbState.isMock) {
    const bookings = JSON.parse(localStorage.getItem("oyo_mock_bookings")) || [];
    const index = bookings.findIndex(b => b.id === bookingId);
    if (index !== -1) {
      bookings[index].status = "cancelled";
      localStorage.setItem("oyo_mock_bookings", JSON.stringify(bookings));
      
      // Release room to Available
      if (bookings[index].roomId) {
        await updateRoomStatus(bookings[index].roomId, "Available");
      }
      return bookings[index];
    }
    throw new Error("Booking not found");
  } else {
    const { doc, updateDoc, getDoc } = dbState.sdkRefs;
    const docRef = doc(dbState.db, "bookings", bookingId);
    await updateDoc(docRef, { status: "cancelled" });
    
    const docSnap = await getDoc(docRef);
    if (docSnap.exists() && docSnap.data().roomId) {
      await updateRoomStatus(docSnap.data().roomId, "Available");
    }
    return { id: bookingId, status: "cancelled" };
  }
}

export async function updateBookingStatus(bookingId, status) {
  if (dbState.isMock) {
    const bookings = JSON.parse(localStorage.getItem("oyo_mock_bookings")) || [];
    const index = bookings.findIndex(b => b.id === bookingId);
    if (index !== -1) {
      bookings[index].status = status;
      localStorage.setItem("oyo_mock_bookings", JSON.stringify(bookings));
      
      // Update room status mapping accordingly
      if (bookings[index].roomId) {
        if (status === "checked_in") {
          await updateRoomStatus(bookings[index].roomId, "Occupied");
        } else if (status === "checked_out") {
          await updateRoomStatus(bookings[index].roomId, "Housekeeping Required");
        } else if (status === "cancelled") {
          await updateRoomStatus(bookings[index].roomId, "Available");
        }
      }
      return bookings[index];
    }
    throw new Error("Booking not found");
  } else {
    const { doc, updateDoc, getDoc } = dbState.sdkRefs;
    const docRef = doc(dbState.db, "bookings", bookingId);
    await updateDoc(docRef, { status: status });

    const docSnap = await getDoc(docRef);
    if (docSnap.exists() && docSnap.data().roomId) {
      const roomId = docSnap.data().roomId;
      if (status === "checked_in") {
        await updateRoomStatus(roomId, "Occupied");
      } else if (status === "checked_out") {
        await updateRoomStatus(roomId, "Housekeeping Required");
      } else if (status === "cancelled") {
        await updateRoomStatus(roomId, "Available");
      }
    }
    return { id: bookingId, status: status };
  }
}

export async function updateBookingPaymentStatus(bookingId, paymentStatus) {
  if (dbState.isMock) {
    const bookings = JSON.parse(localStorage.getItem("oyo_mock_bookings")) || [];
    const index = bookings.findIndex(b => b.id === bookingId);
    if (index !== -1) {
      bookings[index].paymentStatus = paymentStatus;
      localStorage.setItem("oyo_mock_bookings", JSON.stringify(bookings));
      return bookings[index];
    }
    throw new Error("Booking not found");
  } else {
    const { doc, updateDoc } = dbState.sdkRefs;
    const docRef = doc(dbState.db, "bookings", bookingId);
    await updateDoc(docRef, { paymentStatus });
    return { id: bookingId, paymentStatus };
  }
}

/* === Reviews & Comments === */

export async function getReviews(hotelId) {
  if (dbState.isMock) {
    const reviews = JSON.parse(localStorage.getItem("oyo_mock_reviews")) || [];
    return reviews.filter(r => r.hotelId === hotelId);
  } else {
    const { collection, getDocs, query, where } = dbState.sdkRefs;
    const reviewsRef = collection(dbState.db, "reviews");
    const q = query(reviewsRef, where("hotelId", "==", hotelId));
    const querySnapshot = await getDocs(q);
    const reviews = [];
    querySnapshot.forEach((doc) => {
      reviews.push({ id: doc.id, ...doc.data() });
    });
    return reviews;
  }
}

export async function addReview(reviewData) {
  const newReview = {
    id: `rev-${Date.now()}`,
    ...reviewData,
    createdAt: new Date().toISOString()
  };

  if (dbState.isMock) {
    const reviews = JSON.parse(localStorage.getItem("oyo_mock_reviews")) || [];
    reviews.unshift(newReview);
    localStorage.setItem("oyo_mock_reviews", JSON.stringify(reviews));
    
    await adjustHotelRating(reviewData.hotelId, reviewData.rating);
    return newReview;
  } else {
    const { doc, setDoc } = dbState.sdkRefs;
    await setDoc(doc(dbState.db, "reviews", newReview.id), newReview);
    await adjustHotelRating(reviewData.hotelId, reviewData.rating);
    return newReview;
  }
}

async function adjustHotelRating(hotelId, newRating) {
  try {
    const hotel = await getHotelById(hotelId);
    if (hotel) {
      const currentCount = hotel.reviewsCount || 0;
      const currentRating = hotel.rating || 4.0;
      
      const newCount = currentCount + 1;
      const calculatedRating = parseFloat(
        ((currentRating * currentCount + newRating) / newCount).toFixed(1)
      );
      
      await updateHotel(hotelId, {
        reviewsCount: newCount,
        rating: calculatedRating
      });
    }
  } catch (err) {
    console.error("[DB] Failed to adjust hotel rating:", err);
  }
}

/* === Registered Users Collection === */

export async function getRegisteredUsers() {
  if (dbState.isMock) {
    return JSON.parse(localStorage.getItem("oyo_registered_users")) || [];
  } else {
    const { collection, getDocs } = dbState.sdkRefs;
    const querySnapshot = await getDocs(collection(dbState.db, "registered_users"));
    const users = [];
    querySnapshot.forEach((doc) => {
      users.push({ id: doc.id, ...doc.data() });
    });
    return users;
  }
}

export async function addRegisteredUser(userData) {
  if (dbState.isMock) {
    const users = JSON.parse(localStorage.getItem("oyo_registered_users")) || [];
    users.push(userData);
    localStorage.setItem("oyo_registered_users", JSON.stringify(users));
    return userData;
  } else {
    const { doc, setDoc } = dbState.sdkRefs;
    await setDoc(doc(dbState.db, "registered_users", userData.uid), userData);
    return userData;
  }
}

/* === Staff Accounts Query === */

export async function getStaffAccounts() {
  if (dbState.isMock) {
    return JSON.parse(localStorage.getItem("oyo_mock_staff_accounts")) || [];
  } else {
    const { collection, getDocs } = dbState.sdkRefs;
    const querySnapshot = await getDocs(collection(dbState.db, "staff_accounts"));
    const staff = [];
    querySnapshot.forEach((doc) => {
      staff.push({ id: doc.id, ...doc.data() });
    });
    return staff;
  }
}
