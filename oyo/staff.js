/**
 * Hotel Staff Dashboard Module
 * Drives daily front desk operations: check-ins, check-outs, room status, housekeeping, and local payments
 */

import { getHotelById, getRoomsByHotel, updateRoomStatus, getBookings, updateBookingStatus, updateBookingPaymentStatus } from './firebase-config.js';
import { getCurrentUser } from './auth.js';

export async function loadStaffDashboard() {
  const user = getCurrentUser();
  if (user.role !== "staff" || !user.hotelId) return;

  const hotelId = user.hotelId;

  try {
    const hotel = await getHotelById(hotelId);
    if (!hotel) {
      document.getElementById("staff-hotel-banner-title").innerText = "Hotel Profile Not Found";
      return;
    }

    // Render hotel scopes top banner
    document.getElementById("staff-hotel-banner-title").innerText = hotel.name;
    document.getElementById("staff-hotel-banner-location").innerText = `${hotel.location}, ${hotel.city}`;

    // Pull collections scoped to this branch
    const rooms = await getRoomsByHotel(hotelId);
    const bookings = await getBookings(null, false, hotelId);

    renderStaffMetrics(rooms, bookings);
    renderStaffRoomBoard(rooms);
    renderStaffReservationsList(bookings, rooms);
    renderStaffHousekeepingBoard(rooms);

  } catch (err) {
    console.error("[Staff] Dashboard load error:", err);
  }
}

// Compute daily operational statistics
function renderStaffMetrics(rooms, bookings) {
  const occupiedCount = rooms.filter(r => r.status === "Occupied").length;
  const maintenanceCount = rooms.filter(r => r.status === "Under Maintenance").length;
  
  // Calculate today's check-ins (confirmed bookings)
  const arrivalsCount = bookings.filter(b => b.status === "confirmed").length;
  // Calculate today's departures (checked-in bookings)
  const departuresCount = bookings.filter(b => b.status === "checked_in").length;

  document.getElementById("staff-metric-occupied").innerText = `${occupiedCount} / ${rooms.length}`;
  document.getElementById("staff-metric-arrivals").innerText = arrivalsCount;
  document.getElementById("staff-metric-departures").innerText = departuresCount;
  document.getElementById("staff-metric-cleaning").innerText = rooms.filter(r => r.status === "Housekeeping Required").length;
}

// Renders the visual grid of room slots (Interactive Room Board)
function renderStaffRoomBoard(rooms) {
  const grid = document.getElementById("staff-rooms-board-grid");
  if (!grid) return;

  if (rooms.length === 0) {
    grid.innerHTML = `<p style="grid-column: span 4; text-align: center; color: var(--text-muted);">No rooms found in property inventory.</p>`;
    return;
  }

  grid.innerHTML = rooms.map(room => {
    // Status colors
    const statusClassMap = {
      "Available": "status-confirmed",
      "Occupied": "status-cancelled",
      "Reserved": "status-bk",
      "Under Maintenance": "status-cancelled",
      "Housekeeping Required": "status-townhouse"
    };

    return `
      <div class="stat-widget-card" style="flex-direction: column; align-items: flex-start; justify-content: space-between; border-left: 4px solid var(--oyo-primary); height: 120px; padding: 14px;">
        <div style="display: flex; justify-content: space-between; width: 100%;">
          <span style="font-family: var(--font-display); font-weight: 800; font-size: 18px;">Room ${room.roomNumber}</span>
          <span class="status-badge ${statusClassMap[room.status] || 'status-completed'}" style="font-size: 9px; height: fit-content; padding: 2px 6px;">
            ${room.status}
          </span>
        </div>
        
        <div style="font-size: 11px; color: var(--text-secondary);">${room.type}</div>
        
        <!-- Toggle Status Dropdown -->
        <div style="width: 100%; margin-top: 8px;">
          <select class="room-status-toggle-select" data-id="${room.id}" style="width: 100%; font-size: 11px; padding: 3px; border: 1px solid var(--border-color); background-color: var(--bg-primary); color: var(--text-primary); border-radius: 4px;">
            <option value="Available" ${room.status === 'Available' ? 'selected' : ''}>Available</option>
            <option value="Occupied" ${room.status === 'Occupied' ? 'selected' : ''}>Occupied</option>
            <option value="Reserved" ${room.status === 'Reserved' ? 'selected' : ''}>Reserved</option>
            <option value="Under Maintenance" ${room.status === 'Under Maintenance' ? 'selected' : ''}>Maintenance</option>
            <option value="Housekeeping Required" ${room.status === 'Housekeeping Required' ? 'selected' : ''}>Cleaning</option>
          </select>
        </div>
      </div>
    `;
  }).join('');

  // Attach change listener to room selectors
  grid.querySelectorAll(".room-status-toggle-select").forEach(select => {
    select.addEventListener("change", async (e) => {
      const roomId = select.getAttribute("data-id");
      const nextStatus = e.target.value;

      try {
        await updateRoomStatus(roomId, nextStatus);
        alert(`Room status updated to ${nextStatus}!`);
        await loadStaffDashboard();
      } catch (err) {
        alert("Failed to update room: " + err.message);
      }
    });
  });
}

// Renders list of arrivals / departures reservations
function renderStaffReservationsList(bookings, rooms) {
  const tableBody = document.getElementById("staff-bookings-table-body");
  if (!tableBody) return;

  if (bookings.length === 0) {
    tableBody.innerHTML = `<tr><td colspan="6" class="table-empty">No reservations logs for this property.</td></tr>`;
    return;
  }

  tableBody.innerHTML = bookings.map(booking => {
    const isConfirmed = booking.status === "confirmed";
    const isCheckedIn = booking.status === "checked_in";
    const isPendingPayment = booking.paymentStatus === "Pending";

    // Matching room
    const matchingRoom = rooms.find(r => r.roomNumber === booking.roomNumber);

    return `
      <tr>
        <td><span class="booking-id-tag">${booking.id}</span></td>
        <td>
          <div style="font-weight: 700;">Room ${booking.roomNumber}</div>
          <div style="font-size: 11px; color: var(--text-secondary);">${booking.guests}</div>
        </td>
        <td>
          <div style="font-weight: 700;">${booking.userName}</div>
          <div style="font-size: 11px; color: var(--text-muted);">${booking.userEmail}</div>
        </td>
        <td>
          <div style="font-size: 11px;">In: <strong>${booking.checkIn}</strong></div>
          <div style="font-size: 11px;">Out: <strong>${booking.checkOut}</strong></div>
        </td>
        <td>
          <div style="font-weight: 700;">₱${booking.totalPrice}</div>
          <span class="status-badge ${booking.paymentStatus === 'Paid' ? 'status-confirmed' : 'status-cancelled'}" style="font-size: 8px;">
            PAYMENT: ${booking.paymentStatus}
          </span>
        </td>
        <td>
          <div class="booking-status-actions">
            <span class="status-badge status-${booking.status}">
              ${booking.status.toUpperCase()}
            </span>
            
            <div class="actions-dropdown">
              <!-- At-property Payment confirmations -->
              ${isPendingPayment && (isConfirmed || isCheckedIn) ? `
                <button class="status-action-btn complete-act confirm-pay-trigger" data-id="${booking.id}" title="Confirm Payment" style="background-color: #fff0b3; color: #974f00;">
                  <i class="fas fa-money-bill-wave"></i>
                </button>
              ` : ''}

              <!-- Physical Guest Check-in -->
              ${isConfirmed ? `
                <button class="status-action-btn complete-act checkin-guest-trigger" data-id="${booking.id}" title="Process Check-in">
                  <i class="fas fa-sign-in-alt"></i> Check In
                </button>
              ` : ''}

              <!-- Physical Guest Check-out -->
              ${isCheckedIn ? `
                <button class="status-action-btn cancel-act checkout-guest-trigger" data-id="${booking.id}" title="Process Check-out">
                  <i class="fas fa-sign-out-alt"></i> Check Out
                </button>
              ` : ''}
            </div>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  // Attach operational triggers
  tableBody.querySelectorAll(".confirm-pay-trigger").forEach(btn => {
    btn.addEventListener("click", async () => {
      const bid = btn.getAttribute("data-id");
      if (confirm("Confirm payment receipt of outstanding cash/card fees at counter?")) {
        try {
          await updateBookingPaymentStatus(bid, "Paid");
          alert("Payment successfully logged! Digital receipt generated.");
          await loadStaffDashboard();
        } catch (err) {
          alert("Error: " + err.message);
        }
      }
    });
  });

  tableBody.querySelectorAll(".checkin-guest-trigger").forEach(btn => {
    btn.addEventListener("click", async () => {
      const bid = btn.getAttribute("data-id");
      if (confirm("Process physical guest check-in? Verify government ID before assigning keys.")) {
        try {
          await updateBookingStatus(bid, "checked_in");
          alert("Guest successfully checked in! Room status locked as Occupied.");
          await loadStaffDashboard();
        } catch (err) {
          alert("Error: " + err.message);
        }
      }
    });
  });

  tableBody.querySelectorAll(".checkout-guest-trigger").forEach(btn => {
    btn.addEventListener("click", async () => {
      const bid = btn.getAttribute("data-id");
      if (confirm("Process guest departure? Confirm key card return and complete room inventory checks.")) {
        try {
          await updateBookingStatus(bid, "checked_out");
          alert("Checkout complete! Room automatically queued in Housekeeping cleaning schedule.");
          await loadStaffDashboard();
        } catch (err) {
          alert("Error: " + err.message);
        }
      }
    });
  });
}

// Renders list of rooms requiring housekeeping cleaning turnovers
function renderStaffHousekeepingBoard(rooms) {
  const container = document.getElementById("staff-housekeeping-list");
  if (!container) return;

  const cleaningRooms = rooms.filter(r => r.status === "Housekeeping Required");

  if (cleaningRooms.length === 0) {
    container.innerHTML = `<div style="text-align: center; padding: 20px; color: var(--text-secondary);"><i class="fas fa-broom" style="font-size: 24px; margin-bottom: 8px;"></i><p>All rooms are cleaned and prepared!</p></div>`;
    return;
  }

  container.innerHTML = cleaningRooms.map(room => `
    <div class="stat-widget-card" style="justify-content: space-between; margin-bottom: 12px;">
      <div>
        <div style="font-weight: 700;">Room ${room.roomNumber}</div>
        <div style="font-size: 11px; color: var(--text-secondary);">${room.type}</div>
      </div>
      <button class="header-action-btn clean-room-trigger" data-id="${room.id}" style="padding: 6px 12px; font-size: 11px; background-color: var(--oyo-secondary);">
        <i class="fas fa-broom"></i> Mark Cleaned
      </button>
    </div>
  `).join('');

  // Attach housekeeping cleaning triggers
  container.querySelectorAll(".clean-room-trigger").forEach(btn => {
    btn.addEventListener("click", async () => {
      const roomId = btn.getAttribute("data-id");
      try {
        await updateRoomStatus(roomId, "Available");
        alert("Housekeeping turn complete! Room returned to public booking list.");
        await loadStaffDashboard();
      } catch (err) {
        alert("Error cleaning room: " + err.message);
      }
    });
  });
}
