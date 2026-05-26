/**
 * Hotel Owner Dashboard Controller
 * Manages properties, room categories, staff account assignments, and onboarding wizards
 */

import { getHotels, addHotel, getRoomsByHotel, addRoom, getStaffByHotel, createStaffAccount, getBookings, updateHotel } from './firebase-config.js';
import { getCurrentUser } from './auth.js';

export async function loadOwnerDashboard() {
  const user = getCurrentUser();
  if (user.role !== "owner") return;

  try {
    const hotels = await getHotels();
    const ownerHotels = hotels.filter(h => h.ownerId === user.uid);

    // If owner has no hotels, trigger onboarding wizard setup automatically
    if (ownerHotels.length === 0) {
      renderOnboardingWizard();
      return;
    }

    // Hide wizard and load main dashboard panels
    const wizardWrap = document.getElementById("owner-wizard-panel");
    if (wizardWrap) wizardWrap.classList.add("hidden");

    const dashContent = document.getElementById("owner-dashboard-content");
    if (dashContent) dashContent.classList.remove("hidden");

    renderOwnerMetrics(ownerHotels);
    renderOwnerHotelsList(ownerHotels);
    
    // Select first hotel by default for rooms/staff operations management
    const activeHotelId = ownerHotels[0].id;
    document.getElementById("owner-active-hotel-selector").innerHTML = ownerHotels.map(h => `
      <option value="${h.id}">${h.name}</option>
    `).join('');

    await loadOwnerHotelOperations(activeHotelId);

    // Bind change listener to hotel selector
    document.getElementById("owner-active-hotel-selector").onchange = async (e) => {
      await loadOwnerHotelOperations(e.target.value);
    };

  } catch (err) {
    console.error("[Owner] Dashboard error:", err);
  }
}

// Render dynamic metrics
async function renderOwnerMetrics(ownerHotels) {
  const hotelIds = ownerHotels.map(h => h.id);
  const allBookings = await getBookings(null, true);
  const ownerBookings = allBookings.filter(b => hotelIds.includes(b.hotelId));

  // 1. Calculate Revenue
  const completedOrConfirmed = ownerBookings.filter(b => b.status === "confirmed" || b.status === "completed" || b.status === "checked_in");
  const totalRevenue = completedOrConfirmed.reduce((sum, b) => sum + (b.totalPrice || 0), 0);

  // 2. Count Rooms & Occupancy calculation
  let totalRoomsCount = 0;
  let occupiedRoomsCount = 0;

  for (const hid of hotelIds) {
    const roomsList = await getRoomsByHotel(hid);
    totalRoomsCount += roomsList.length;
    occupiedRoomsCount += roomsList.filter(r => r.status === "Occupied").length;
  }

  const occupancy = totalRoomsCount > 0 
    ? Math.round((occupiedRoomsCount / totalRoomsCount) * 100) 
    : 0;

  document.getElementById("owner-revenue-text").innerText = `₱${totalRevenue.toLocaleString("en-PH")}`;
  document.getElementById("owner-bookings-text").innerText = ownerBookings.length;
  document.getElementById("owner-rooms-text").innerText = totalRoomsCount;
  document.getElementById("owner-occupancy-text").innerText = `${occupancy}%`;
}

// Render Owner's Hotels list cards
function renderOwnerHotelsList(ownerHotels) {
  const container = document.getElementById("owner-hotels-grid-list");
  if (!container) return;

  container.innerHTML = ownerHotels.map(hotel => {
    return `
      <div class="stat-widget-card" style="flex-direction: column; align-items: stretch; gap: 10px;">
        <div style="display: flex; gap: 12px; align-items: center;">
          <img src="${hotel.images[0]}" alt="${hotel.name}" style="width: 60px; height: 60px; object-fit: cover; border-radius: 8px;">
          <div>
            <div style="font-weight: 700; font-size: 14px;">${hotel.name}</div>
            <div style="font-size: 11px; color: var(--text-secondary);"><i class="fas fa-map-marker-alt"></i> ${hotel.location}</div>
            <div style="margin-top: 4px;">
              <span class="oyo-category-tag cat-${hotel.category.toLowerCase().replace(/\s+/g, '')}">${hotel.category}</span>
              <span class="status-badge status-${hotel.status === 'active' ? 'confirmed' : 'cancelled'}" style="font-size: 8px;">
                ${hotel.status.toUpperCase()}
              </span>
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// Load scoped rooms and staff settings for Owner dashboard
async function loadOwnerHotelOperations(hotelId) {
  await renderOwnerRoomsList(hotelId);
  await renderOwnerStaffList(hotelId);
}

// Render rooms table
async function renderOwnerRoomsList(hotelId) {
  const tableBody = document.getElementById("owner-rooms-table-body");
  if (!tableBody) return;

  try {
    const rooms = await getRoomsByHotel(hotelId);
    
    if (rooms.length === 0) {
      tableBody.innerHTML = `<tr><td colspan="4" class="table-empty">No rooms found. Publish your first room slot!</td></tr>`;
      return;
    }

    tableBody.innerHTML = rooms.map(room => `
      <tr>
        <td><strong>Room ${room.roomNumber}</strong></td>
        <td>${room.type}</td>
        <td>₱${room.price}/Night</td>
        <td>
          <span class="status-badge ${room.status === 'Available' ? 'status-confirmed' : room.status === 'Occupied' ? 'status-bk' : 'status-cancelled'}" style="font-size: 9px; padding: 2px 6px;">
            ${room.status.toUpperCase()}
          </span>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    console.error(err);
  }
}

// Render assigned staff list
async function renderOwnerStaffList(hotelId) {
  const tableBody = document.getElementById("owner-staff-table-body");
  if (!tableBody) return;

  try {
    const staff = await getStaffByHotel(hotelId);

    if (staff.length === 0) {
      tableBody.innerHTML = `<tr><td colspan="3" class="table-empty">No staff members created yet.</td></tr>`;
      return;
    }

    tableBody.innerHTML = staff.map(s => `
      <tr>
        <td><strong>${s.name}</strong></td>
        <td>${s.email}</td>
        <td>
          <span class="oyo-category-tag cat-townhouse" style="font-size: 9px; font-weight: 500;">
            ${s.scope}
          </span>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    console.error(err);
  }
}

// Setup Property Onboarding Wizard
function renderOnboardingWizard() {
  const wizardWrap = document.getElementById("owner-wizard-panel");
  const dashContent = document.getElementById("owner-dashboard-content");

  if (!wizardWrap || !dashContent) return;

  wizardWrap.classList.remove("hidden");
  dashContent.classList.add("hidden");

  // Multi-step Wizard DOM rendering
  wizardWrap.innerHTML = `
    <div class="admin-form-card" style="max-width: 680px; margin: 40px auto;">
      <h3 style="border-bottom: none; margin-bottom: 8px;">Hotel Partner Setup Wizard</h3>
      <p style="font-size: 13px; color: var(--text-secondary); margin-bottom: 24px;">Complete these quick setup configurations to activate your property listing.</p>
      
      <!-- Wizard Progress Indicators -->
      <div style="display: flex; justify-content: space-between; position: relative; margin-bottom: 30px; padding: 0 10px;">
        <div style="position: absolute; top: 12px; left: 10px; right: 10px; height: 2px; background-color: var(--border-color); z-index: 1;"></div>
        <div style="z-index: 2; text-align: center;">
          <div id="wiz-step-1-indicator" style="width: 26px; height: 26px; border-radius: 50%; background-color: var(--oyo-primary); color: white; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; margin: 0 auto 6px auto;">1</div>
          <span style="font-size: 11px; font-weight: 700;">Property Profile</span>
        </div>
        <div style="z-index: 2; text-align: center;">
          <div id="wiz-step-2-indicator" style="width: 26px; height: 26px; border-radius: 50%; background-color: var(--bg-tertiary); color: var(--text-secondary); display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; margin: 0 auto 6px auto;">2</div>
          <span style="font-size: 11px; font-weight: 700;">Rooms Setup</span>
        </div>
      </div>

      <!-- Step 1 Form -->
      <div id="wizard-step-1-form">
        <form id="owner-wiz-form-1">
          <div class="form-grid">
            <div class="form-field span-2">
              <label>Hotel Name *</label>
              <input type="text" id="wiz-hotel-name" required placeholder="e.g. OYO Flagship Grand Residency">
            </div>
            <div class="form-field">
              <label>City *</label>
              <select id="wiz-hotel-city">
                <option value="Manila">Manila</option>
                <option value="Cebu">Cebu</option>
                <option value="Boracay">Boracay</option>
                <option value="Davao">Davao</option>
                <option value="Baguio">Baguio</option>
              </select>
            </div>
            <div class="form-field">
              <label>Neighborhood Address *</label>
              <input type="text" id="wiz-hotel-location" required placeholder="e.g. Sector 15, Near City Center">
            </div>
            <div class="form-field">
              <label>OYO Franchise Category *</label>
              <select id="wiz-hotel-category">
                <option value="Townhouse">Townhouse (Premium Modern)</option>
                <option value="Flagship">Flagship (Directly Managed)</option>
                <option value="Capital O">Capital O (Spacious Business)</option>
                <option value="Spot On">Spot On (Budget Economy)</option>
              </select>
            </div>
            <div class="form-field">
              <label>Cancellation Policy *</label>
              <select id="wiz-hotel-policy">
                <option value="Free cancellation 24h prior to check-in">Free cancellation 24h prior</option>
                <option value="Non-Refundable bookings only">Non-Refundable</option>
              </select>
            </div>
            <div class="form-field span-2">
              <label>Description</label>
              <textarea id="wiz-hotel-desc" placeholder="Describe the outstanding qualities of your hotel..."></textarea>
            </div>
          </div>
          <button type="submit" class="form-submit-btn" style="width: 100%;">Save Property & Proceed</button>
        </form>
      </div>

      <!-- Step 2 Form (Added after step 1 complete) -->
      <div id="wizard-step-2-form" class="hidden">
        <div style="background-color: var(--bg-tertiary); padding: 16px; border-radius: 8px; margin-bottom: 20px; text-align: center;">
          <h4 style="font-weight: 700; color: var(--oyo-secondary);"><i class="fas fa-check-circle"></i> Hotel Registered Successfully!</h4>
          <p style="font-size: 12px; color: var(--text-secondary); margin-top: 4px;">Now, create your first operational room number to populate the booking pool.</p>
        </div>
        <form id="owner-wiz-form-2">
          <div class="form-grid">
            <div class="form-field">
              <label>Room Number *</label>
              <input type="text" id="wiz-room-number" required placeholder="e.g. 101">
            </div>
            <div class="form-field">
              <label>Room Type *</label>
              <select id="wiz-room-type">
                <option value="Deluxe Double">Deluxe Double</option>
                <option value="Executive Suite">Executive Suite</option>
                <option value="Single Room">Single Room</option>
              </select>
            </div>
            <div class="form-field">
              <label>Capacity (Persons) *</label>
              <input type="number" id="wiz-room-capacity" min="1" max="5" value="2" required>
            </div>
            <div class="form-field">
              <label>Nightly Rate (₱) *</label>
              <input type="number" id="wiz-room-price" required placeholder="e.g. 1999">
            </div>
          </div>
          <button type="submit" class="form-submit-btn" style="width: 100%;">Publish Room & Complete Setup</button>
        </form>
      </div>
    </div>
  `;

  // Step 1 Submission
  let tempHotelId = "";
  document.getElementById("owner-wiz-form-1").onsubmit = async (e) => {
    e.preventDefault();
    const user = getCurrentUser();

    const name = document.getElementById("wiz-hotel-name").value.trim();
    const city = document.getElementById("wiz-hotel-city").value;
    const location = document.getElementById("wiz-hotel-location").value.trim();
    const category = document.getElementById("wiz-hotel-category").value;
    const rulesPolicy = document.getElementById("wiz-hotel-policy").value;
    const description = document.getElementById("wiz-hotel-desc").value.trim();

    const hotelData = {
      name,
      city,
      location,
      category,
      price: 3500, // standard placeholder rate
      discountPrice: 1599,
      description: description || "A fully standardized premium OYO stay.",
      images: ["https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=800&q=80"],
      amenities: ["AC", "Free Wi-Fi", "TV", "Geyser", "CCTV Cameras"],
      rules: ["Check-in: 12:00 PM", "Check-out: 11:00 AM", rulesPolicy],
      ownerId: user.uid,
      status: "active"
    };

    try {
      const added = await addHotel(hotelData);
      tempHotelId = added.id;

      // Update progress graphics
      document.getElementById("wiz-step-2-indicator").style.backgroundColor = "var(--oyo-primary)";
      document.getElementById("wiz-step-2-indicator").style.color = "white";
      
      // Toggle wizard screens
      document.getElementById("wizard-step-1-form").classList.add("hidden");
      document.getElementById("wizard-step-2-form").classList.remove("hidden");
    } catch (err) {
      alert("Error adding hotel wizard: " + err.message);
    }
  };

  // Step 2 Submission
  document.getElementById("owner-wiz-form-2").onsubmit = async (e) => {
    e.preventDefault();

    const roomNumber = document.getElementById("wiz-room-number").value.trim();
    const type = document.getElementById("wiz-room-type").value;
    const capacity = parseInt(document.getElementById("wiz-room-capacity").value);
    const price = parseInt(document.getElementById("wiz-room-price").value);

    const roomData = {
      hotelId: tempHotelId,
      roomNumber,
      type,
      capacity,
      price
    };

    try {
      await addRoom(roomData);
      alert("Hotel setup fully completed! Welcome to OYO Franchise network.");
      
      // Force reload active Owner portal view
      await loadOwnerDashboard();
    } catch (err) {
      alert("Failed to add room: " + err.message);
    }
  };
}

// Bind click submission forms on main owner dashboard
export function bindOwnerDashboardEvents() {
  // Add Room form submissions
  const roomForm = document.getElementById("owner-add-room-form");
  if (roomForm) {
    roomForm.onsubmit = async (e) => {
      e.preventDefault();
      const activeHotelId = document.getElementById("owner-active-hotel-selector").value;

      const roomNumber = document.getElementById("owner-new-room-number").value.trim();
      const type = document.getElementById("owner-new-room-type").value;
      const capacity = parseInt(document.getElementById("owner-new-room-capacity").value);
      const price = parseInt(document.getElementById("owner-new-room-price").value);

      if (!roomNumber || isNaN(price)) {
        alert("Please complete all fields.");
        return;
      }

      const roomData = {
        hotelId: activeHotelId,
        roomNumber,
        type,
        capacity,
        price
      };

      try {
        await addRoom(roomData);
        alert("Room added successfully!");
        roomForm.reset();
        await renderOwnerRoomsList(activeHotelId);
      } catch (err) {
        alert("Error adding room: " + err.message);
      }
    };
  }

  // Create Staff account submissions
  const staffForm = document.getElementById("owner-add-staff-form");
  if (staffForm) {
    staffForm.onsubmit = async (e) => {
      e.preventDefault();
      const activeHotelId = document.getElementById("owner-active-hotel-selector").value;

      const name = document.getElementById("owner-new-staff-name").value.trim();
      const email = document.getElementById("owner-new-staff-email").value.trim();
      const password = document.getElementById("owner-new-staff-pass").value.trim();
      const scope = document.getElementById("owner-new-staff-role").value;

      if (!name || !email || !password) {
        alert("All fields are mandatory.");
        return;
      }

      const staffData = {
        name,
        email,
        password,
        hotelId: activeHotelId,
        scope
      };

      try {
        await createStaffAccount(staffData);
        alert("Staff account provisioned successfully! Credentials logged.");
        staffForm.reset();
        await renderOwnerStaffList(activeHotelId);
      } catch (err) {
        alert("Error provisioning staff: " + err.message);
      }
    };
  }
}