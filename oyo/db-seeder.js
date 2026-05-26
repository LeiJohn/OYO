/**
 * Extended DB Seeder Module
 * Seeds comprehensive data structures for multi-role workflows:
 * Owners, Rooms Inventory, Staff Accounts, and active guest reservation cycles
 * Localized for the Philippines.
 */

export const INITIAL_OWNER_APPLICATIONS = [
  {
    id: "app-301",
    name: "Ramon Valenzuela",
    businessName: "Valenzuela Hospitality Group",
    regNumber: "REG-PH-983716",
    contact: "+63 917 123 4567",
    location: "Metro Manila",
    roomsCount: 25,
    status: "pending",
    createdAt: "2026-05-25T08:30:00.000Z"
  },
  {
    id: "app-302",
    name: "Danilo Santos",
    businessName: "Santos Palace & Suites",
    regNumber: "REG-PH-736281",
    contact: "+63 918 220 8837",
    location: "Cebu City",
    roomsCount: 40,
    status: "approved",
    createdAt: "2026-05-24T14:20:00.000Z"
  },
  {
    id: "app-303",
    name: "Sarah D'Souza",
    businessName: "Boracay Shoreline Villas",
    regNumber: "REG-PH-119382",
    contact: "+63 919 900 1234",
    location: "Boracay Station 1",
    roomsCount: 15,
    status: "denied",
    rejectionReason: "Invalid Business Registration Document number, mismatch on legal address details.",
    createdAt: "2026-05-23T11:15:00.000Z"
  }
];

export const INITIAL_HOTELS = [
  {
    id: "oyo-manila-townhouse-301",
    name: "OYO Townhouse 301 Metro Manila",
    location: "Malate, Manila, Metro Manila",
    city: "Manila",
    images: [
      "https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80"
    ],
    price: 4999,
    discountPrice: 1999,
    rating: 4.6,
    reviewsCount: 382,
    amenities: ["AC", "Free Wi-Fi", "TV", "Geyser", "Power Backup", "Elevator", "Card Payment", "CCTV Cameras"],
    category: "Townhouse",
    description: "Experience premium hospitality in the heart of Manila. OYO Townhouse 301 provides modern, tech-enabled rooms tailored for millennial travelers. Features premium wooden flooring, cozy beds, customized toiletries, and 24/7 dedicated support.",
    rules: ["Check-in: 12:00 PM", "Check-out: 11:00 AM", "Couples Welcome", "Government ID Required"],
    ownerId: "owner-1",
    status: "active",
    featured: true
  },
  {
    id: "oyo-boracay-townhouse-220",
    name: "OYO Townhouse 220 Station 2 White Beach",
    location: "Station 2, Balabag, Boracay",
    city: "Boracay",
    images: [
      "https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=800&q=80"
    ],
    price: 5999,
    discountPrice: 2799,
    rating: 4.8,
    reviewsCount: 512,
    amenities: ["AC", "Free Wi-Fi", "TV", "Geyser", "Power Backup", "Swimming Pool", "Parking", "In-house Restaurant", "Card Payment"],
    category: "Townhouse",
    description: "Unwind at this gorgeous townhouse minutes away from the famous White Beach. Boasts a stunning private swimming pool, chic lounge seating, multi-cuisine dining, and air-conditioned rooms designed to elevate your coastal holiday experience.",
    rules: ["Check-in: 1:00 PM", "Check-out: 11:00 AM", "Couples Welcome", "Swimming costumes mandatory"],
    ownerId: "owner-1",
    status: "active",
    featured: true
  },
  {
    id: "oyo-cebu-capitalo-402",
    name: "Capital O 402 Cebu IT Park",
    location: "Lahug, Cebu City, Cebu",
    city: "Cebu",
    images: [
      "https://images.unsplash.com/photo-1505691938895-1758d7feb511?auto=format&fit=crop&w=800&q=80"
    ],
    price: 6499,
    discountPrice: 2499,
    rating: 4.5,
    reviewsCount: 422,
    amenities: ["AC", "Free Wi-Fi", "TV", "Geyser", "Power Backup", "Elevator", "Parking", "In-house Restaurant", "Card Payment", "Gym"],
    category: "Capital O",
    description: "An elegant business hotel offering spacious premium rooms, conference halls, and a fine dining restaurant. Situated close to Cebu IT Park.",
    rules: ["Check-in: 2:00 PM", "Check-out: 12:00 PM", "Couples Welcome"],
    ownerId: "owner-2",
    status: "active",
    featured: false
  }
];

export const INITIAL_ROOMS = [
  // Manila Townhouse Rooms
  { id: "room-manila-101", hotelId: "oyo-manila-townhouse-301", roomNumber: "101", type: "Deluxe Double", price: 1999, capacity: 2, status: "Available" },
  { id: "room-manila-102", hotelId: "oyo-manila-townhouse-301", roomNumber: "102", type: "Executive Suite", price: 2999, capacity: 3, status: "Reserved" },
  { id: "room-manila-103", hotelId: "oyo-manila-townhouse-301", roomNumber: "103", type: "Deluxe Double", price: 1999, capacity: 2, status: "Occupied" },
  { id: "room-manila-104", hotelId: "oyo-manila-townhouse-301", roomNumber: "104", type: "Single Comfort", price: 1099, capacity: 1, status: "Housekeeping Required" },
  { id: "room-manila-105", hotelId: "oyo-manila-townhouse-301", roomNumber: "105", type: "Deluxe Double", price: 1999, capacity: 2, status: "Under Maintenance" },
  
  // Boracay Townhouse Rooms
  { id: "room-boracay-201", hotelId: "oyo-boracay-townhouse-220", roomNumber: "201", type: "Deluxe Ocean View", price: 2799, capacity: 2, status: "Available" },
  { id: "room-boracay-202", hotelId: "oyo-boracay-townhouse-220", roomNumber: "202", type: "Deluxe Ocean View", price: 2799, capacity: 2, status: "Available" },
  { id: "room-boracay-203", hotelId: "oyo-boracay-townhouse-220", roomNumber: "203", type: "Luxury Pool Suite", price: 3999, capacity: 3, status: "Occupied" },

  // Cebu Capital O Rooms
  { id: "room-cebu-401", hotelId: "oyo-cebu-capitalo-402", roomNumber: "401", type: "Business Executive", price: 2499, capacity: 2, status: "Available" },
  { id: "room-cebu-402", hotelId: "oyo-cebu-capitalo-402", roomNumber: "402", type: "Business Executive", price: 2499, capacity: 2, status: "Occupied" }
];

export const INITIAL_STAFF_ACCOUNTS = [
  {
    id: "staff-1",
    name: "Juan dela Cruz",
    email: "staff-manila@example.com",
    password: "password123",
    hotelId: "oyo-manila-townhouse-301",
    scope: "Full Operations"
  },
  {
    id: "staff-2",
    name: "Maria Santos",
    email: "staff-boracay@example.com",
    password: "password123",
    hotelId: "oyo-boracay-townhouse-220",
    scope: "Front Desk"
  }
];

export const INITIAL_BOOKINGS = [
  {
    id: "BK-87361",
    hotelId: "oyo-manila-townhouse-301",
    hotelName: "OYO Townhouse 301 Metro Manila",
    hotelImage: "https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=150&q=80",
    roomNumber: "102",
    userId: "guest-user",
    userName: "Guest Traveler",
    userEmail: "guest@example.com",
    checkIn: "2026-06-01",
    checkOut: "2026-06-03",
    guests: "2 Guests, 1 Room",
    totalPrice: 3998,
    status: "confirmed",
    paymentStatus: "Paid",
    createdAt: "2026-05-25T12:00:00.000Z"
  },
  {
    id: "BK-19374",
    hotelId: "oyo-manila-townhouse-301",
    hotelName: "OYO Townhouse 301 Metro Manila",
    hotelImage: "https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=150&q=80",
    roomNumber: "103",
    userId: "guest-user",
    userName: "Guest Traveler",
    userEmail: "guest@example.com",
    checkIn: "2026-05-24",
    checkOut: "2026-05-28",
    guests: "2 Guests, 1 Room",
    totalPrice: 7996,
    status: "checked_in",
    paymentStatus: "Paid",
    createdAt: "2026-05-23T09:45:00.000Z"
  },
  {
    id: "BK-22947",
    hotelId: "oyo-manila-townhouse-301",
    hotelName: "OYO Townhouse 301 Metro Manila",
    hotelImage: "https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=150&q=80",
    roomNumber: "104",
    userId: "guest-user",
    userName: "Ariel Ramos",
    userEmail: "ariel@example.com",
    checkIn: "2026-05-20",
    checkOut: "2026-05-25",
    guests: "1 Guest, 1 Room",
    totalPrice: 5495,
    status: "checked_out",
    paymentStatus: "Paid",
    createdAt: "2026-05-18T14:22:00.000Z"
  }
];

export const INITIAL_REVIEWS = [
  { id: "rev-1", hotelId: "oyo-manila-townhouse-301", userName: "Adriel Santos", rating: 5, comment: "Absolutely loved the cleanliness and tech amenities in the room. Seamless check-in!", createdAt: "2026-05-12T10:00:00.000Z" },
  { id: "rev-2", hotelId: "oyo-manila-townhouse-301", userName: "Nicole Garcia", rating: 4, comment: "Great location, right next to the LRT. Staff was very helpful. Buffet breakfast was good.", createdAt: "2026-05-15T14:30:00.000Z" }
];

export function seedLocalStorage() {
  if (!localStorage.getItem("oyo_mock_owner_applications")) {
    localStorage.setItem("oyo_mock_owner_applications", JSON.stringify(INITIAL_OWNER_APPLICATIONS));
  }
  if (!localStorage.getItem("oyo_mock_hotels")) {
    localStorage.setItem("oyo_mock_hotels", JSON.stringify(INITIAL_HOTELS));
  }
  if (!localStorage.getItem("oyo_mock_rooms")) {
    localStorage.setItem("oyo_mock_rooms", JSON.stringify(INITIAL_ROOMS));
  }
  if (!localStorage.getItem("oyo_mock_staff_accounts")) {
    localStorage.setItem("oyo_mock_staff_accounts", JSON.stringify(INITIAL_STAFF_ACCOUNTS));
  }
  if (!localStorage.getItem("oyo_mock_bookings")) {
    localStorage.setItem("oyo_mock_bookings", JSON.stringify(INITIAL_BOOKINGS));
  }
  if (!localStorage.getItem("oyo_mock_reviews")) {
    localStorage.setItem("oyo_mock_reviews", JSON.stringify(INITIAL_REVIEWS));
  }
  console.log("[Seeder] Full Multi-Role Mock Database seeded in LocalStorage (Philippines).");
}

export async function seedFirestore(db, sdkRefs) {
  const { collection, getDocs, setDoc, doc } = sdkRefs;
  
  try {
    const appsSnapshot = await getDocs(collection(db, "owner_applications"));
    if (appsSnapshot.empty) {
      console.log("[Seeder] Firestore empty. Seeding multi-role system tables (Philippines)...");
      
      // Seed Owner Applications
      for (const app of INITIAL_OWNER_APPLICATIONS) {
        await setDoc(doc(db, "owner_applications", app.id), app);
      }
      
      // Seed Hotels
      for (const hotel of INITIAL_HOTELS) {
        await setDoc(doc(db, "hotels", hotel.id), hotel);
      }

      // Seed Rooms
      for (const room of INITIAL_ROOMS) {
        await setDoc(doc(db, "rooms", room.id), room);
      }

      // Seed Staff
      for (const staff of INITIAL_STAFF_ACCOUNTS) {
        await setDoc(doc(db, "staff_accounts", staff.id), staff);
      }
      
      // Seed Reviews
      for (const rev of INITIAL_REVIEWS) {
        await setDoc(doc(db, "reviews", rev.id), rev);
      }
      
      // Seed Bookings
      for (const booking of INITIAL_BOOKINGS) {
        await setDoc(doc(db, "bookings", booking.id), booking);
      }
      
      console.log("[Seeder] Firestore multi-role OYO database successfully seeded!");
    } else {
      console.log("[Seeder] Firestore already has data, skipping seeding.");
    }
  } catch (error) {
    console.error("[Seeder] Firestore seeding failed:", error);
  }
}
