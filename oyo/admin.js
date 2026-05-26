/**
 * Expanded Administrator Dashboard Controller
 * Handles Owner Application vetting, platform oversight, active hotel suspending, and real-time statistics
 */

import { getHotels, getBookings, getOwnerApplications, updateOwnerApplicationStatus, updateHotel, deleteHotel, updateBookingStatus } from './firebase-config.js';

export async function loadAdminDashboard() {
  try {
    const hotels = await getHotels();
    const bookings = await getBookings(null, true);
    const ownerApps = await getOwnerApplications();
    
    renderStatsWidgets(hotels, bookings);
    renderRevenueCharts(bookings);
    renderHotelsTable(hotels);
    renderBookingsTable(bookings);
    renderOwnerApplicationsQueue(ownerApps);
  } catch (error) {
    console.error("[Admin] Failed to load dashboard:", error);
  }
}

// Render the 4 key stat tiles
function renderStatsWidgets(hotels, bookings) {
  const activeBookings = bookings.filter(b => b.status === "confirmed" || b.status === "checked_in").length;
  const totalHotels = hotels.length;
  
  // Calculate total earnings
  const completedOrConfirmed = bookings.filter(b => b.status === "confirmed" || b.status === "completed" || b.status === "checked_in");
  const totalRevenue = completedOrConfirmed.reduce((sum, b) => sum + (b.totalPrice || 0), 0);
  
  // Calculate occupancy estimation
  const occupancyRate = totalHotels > 0 
    ? Math.min(100, Math.round((activeBookings / totalHotels) * 100)) 
    : 0;

  document.getElementById("admin-revenue-text").innerText = `₱${totalRevenue.toLocaleString("en-PH")}`;
  document.getElementById("admin-bookings-text").innerText = bookings.length;
  document.getElementById("admin-hotels-text").innerText = totalHotels;
  document.getElementById("admin-occupancy-text").innerText = `${occupancyRate}%`;
}

// Generate premium responsive SVG charts
function renderRevenueCharts(bookings) {
  const chartContainer = document.getElementById("admin-sales-chart");
  if (!chartContainer) return;

  const cityRevenue = { Manila: 0, Cebu: 0, Boracay: 0, Davao: 0, Baguio: 0 };
  
  bookings.forEach(b => {
    if (b.status === "confirmed" || b.status === "completed" || b.status === "checked_in") {
      const city = b.hotelName.includes("Manila") ? "Manila" :
                   b.hotelName.includes("Cebu") ? "Cebu" :
                   b.hotelName.includes("Boracay") ? "Boracay" :
                   b.hotelName.includes("Davao") ? "Davao" : "Baguio";
      cityRevenue[city] = (cityRevenue[city] || 0) + (b.totalPrice || 0);
    }
  });

  const cities = Object.keys(cityRevenue);
  const revenues = Object.values(cityRevenue);
  const maxRevenue = Math.max(...revenues, 10000);

  let barWidth = 45;
  let gap = 25;
  let chartHeight = 160;
  let paddingBottom = 30;
  let paddingTop = 15;
  let width = (barWidth + gap) * cities.length + gap;
  let height = chartHeight + paddingBottom + paddingTop;

  let svgHtml = `
    <svg viewBox="0 0 ${width} ${height}" class="oyo-bar-chart" width="100%" height="100%">
      <line x1="10" y1="${paddingTop}" x2="${width - 10}" y2="${paddingTop}" stroke="var(--border-color)" stroke-dasharray="4,4" />
      <line x1="10" y1="${paddingTop + chartHeight / 2}" x2="${width - 10}" y2="${paddingTop + chartHeight / 2}" stroke="var(--border-color)" stroke-dasharray="4,4" />
      <line x1="10" y1="${paddingTop + chartHeight}" x2="${width - 10}" y2="${paddingTop + chartHeight}" stroke="var(--border-color)" />
  `;

  cities.forEach((city, index) => {
    const rev = cityRevenue[city];
    const percentage = rev / maxRevenue;
    const barHeight = chartHeight * percentage;
    const x = gap + index * (barWidth + gap);
    const y = paddingTop + chartHeight - barHeight;

    svgHtml += `
      <g class="chart-group">
        <text x="${x + barWidth / 2}" y="${y - 6}" font-size="9" font-weight="bold" fill="var(--oyo-primary)" text-anchor="middle">₱${Math.round(rev/1000)}k</text>
        <rect x="${x}" y="${y}" width="${barWidth}" height="${barHeight}" rx="4" ry="4" 
          fill="url(#barGradient)" filter="drop-shadow(0px 3px 6px rgba(229,27,36,0.25))">
          <animate attributeName="height" from="0" to="${barHeight}" dur="0.8s" fill="freeze" />
          <animate attributeName="y" from="${paddingTop + chartHeight}" to="${y}" dur="0.8s" fill="freeze" />
        </rect>
        <text x="${x + barWidth / 2}" y="${paddingTop + chartHeight + 20}" font-size="10" font-weight="500" fill="var(--text-secondary)" text-anchor="middle">${city}</text>
      </g>
    `;
  });

  svgHtml += `
      <defs>
        <linearGradient id="barGradient" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="var(--oyo-primary)" />
          <stop offset="100%" stop-color="#ff767c" />
        </linearGradient>
      </defs>
    </svg>
  `;

  chartContainer.innerHTML = svgHtml;
}

// Render dynamic hotels table (Oversight and suspending options)
function renderHotelsTable(hotels) {
  const tableBody = document.getElementById("admin-hotels-table-body");
  if (!tableBody) return;

  if (hotels.length === 0) {
    tableBody.innerHTML = `<tr><td colspan="6" class="table-empty">No hotels found. Add your first room!</td></tr>`;
    return;
  }

  tableBody.innerHTML = hotels.map(hotel => `
    <tr>
      <td>
        <div class="table-hotel-info">
          <img src="${hotel.images[0]}" alt="${hotel.name}" class="table-hotel-img" onerror="this.src='https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=100&q=80'">
          <div>
            <div class="table-hotel-name">${hotel.name}</div>
            <div class="table-hotel-city"><i class="fas fa-map-marker-alt"></i> ${hotel.city}</div>
          </div>
        </div>
      </td>
      <td>
        <span class="oyo-category-tag cat-${hotel.category.toLowerCase().replace(/\s+/g, '')}">
          ${hotel.category}
        </span>
      </td>
      <td>
        <div class="table-hotel-price">
          <span class="disc-p">₱${hotel.discountPrice}</span>
          <span class="orig-p">₱${hotel.price}</span>
        </div>
      </td>
      <td>
        <div class="table-hotel-rating">
          <span class="rating-badge"><i class="fas fa-star"></i> ${hotel.rating}</span>
          <span class="reviews-c">(${hotel.reviewsCount})</span>
        </div>
      </td>
      <td>
        <!-- Status Suspend/Activate Toggle -->
        <span class="status-badge status-${hotel.status === 'active' ? 'confirmed' : 'cancelled'}" style="font-size: 8px;">
          ${hotel.status ? hotel.status.toUpperCase() : 'ACTIVE'}
        </span>
      </td>
      <td>
        <div style="display: flex; gap: 8px;">
          <button class="table-action-btn suspend-hotel-btn" data-id="${hotel.id}" data-status="${hotel.status || 'active'}" title="Toggle Suspension" style="background-color: var(--bg-tertiary); color: var(--text-primary); border: 1px solid var(--border-color);">
            <i class="fas fa-ban"></i>
          </button>
          <button class="table-action-btn delete-btn" data-id="${hotel.id}" title="Remove hotel">
            <i class="fas fa-trash-alt"></i>
          </button>
        </div>
      </td>
    </tr>
  `).join('');

  // Attach delete listeners
  tableBody.querySelectorAll(".delete-btn").forEach(btn => {
    btn.addEventListener("click", async (e) => {
      const hotelId = btn.getAttribute("data-id");
      if (confirm("Are you sure you want to delete this hotel room?")) {
        try {
          await deleteHotel(hotelId);
          await loadAdminDashboard();
        } catch (error) {
          alert("Error deleting hotel: " + error.message);
        }
      }
    });
  });

  // Attach Suspend listeners
  tableBody.querySelectorAll(".suspend-hotel-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      const hid = btn.getAttribute("data-id");
      const currentStatus = btn.getAttribute("data-status");
      const nextStatus = currentStatus === "active" ? "suspended" : "active";

      if (confirm(`Are you sure you want to ${nextStatus === 'active' ? 'restore' : 'suspend'} this hotel listing?`)) {
        try {
          await updateHotel(hid, { status: nextStatus });
          alert(`Hotel is now ${nextStatus.toUpperCase()}`);
          await loadAdminDashboard();
        } catch (err) {
          alert("Error: " + err.message);
        }
      }
    });
  });
}

// Render bookings manager table
function renderBookingsTable(bookings) {
  const tableBody = document.getElementById("admin-bookings-table-body");
  if (!tableBody) return;

  if (bookings.length === 0) {
    tableBody.innerHTML = `<tr><td colspan="6" class="table-empty">No bookings found in database.</td></tr>`;
    return;
  }

  tableBody.innerHTML = bookings.map(booking => `
    <tr>
      <td><span class="booking-id-tag">${booking.id}</span></td>
      <td>
        <div class="table-hotel-name">${booking.hotelName}</div>
        <div class="table-hotel-city">${booking.guests}</div>
      </td>
      <td>
        <div class="table-booking-user">
          <div class="user-name">${booking.userName}</div>
          <div class="user-email">${booking.userEmail}</div>
        </div>
      </td>
      <td>
        <div class="table-booking-dates">
          <div>In: <strong>${booking.checkIn}</strong></div>
          <div>Out: <strong>${booking.checkOut}</strong></div>
        </div>
      </td>
      <td>
        <div style="font-weight: 700;">₱${booking.totalPrice}</div>
        <span class="status-badge ${booking.paymentStatus === 'Paid' ? 'status-confirmed' : 'status-cancelled'}" style="font-size: 8px;">
          ${booking.paymentStatus}
        </span>
      </td>
      <td>
        <div class="booking-status-actions">
          <span class="status-badge status-${booking.status}">
            ${booking.status.toUpperCase()}
          </span>
          ${booking.status === "confirmed" ? `
            <div class="actions-dropdown">
              <button class="status-action-btn complete-act" data-id="${booking.id}" title="Complete stay">
                <i class="fas fa-check"></i>
              </button>
              <button class="status-action-btn cancel-act" data-id="${booking.id}" title="Cancel booking">
                <i class="fas fa-times"></i>
              </button>
            </div>
          ` : ""}
        </div>
      </td>
    </tr>
  `).join('');

  tableBody.querySelectorAll(".complete-act").forEach(btn => {
    btn.addEventListener("click", async () => {
      const bookingId = btn.getAttribute("data-id");
      try {
        await updateBookingStatus(bookingId, "completed");
        await loadAdminDashboard();
      } catch (error) {
        alert("Error: " + error.message);
      }
    });
  });

  tableBody.querySelectorAll(".cancel-act").forEach(btn => {
    btn.addEventListener("click", async () => {
      const bookingId = btn.getAttribute("data-id");
      if (confirm("Are you sure you want to cancel this booking?")) {
        try {
          await updateBookingStatus(bookingId, "cancelled");
          await loadAdminDashboard();
        } catch (error) {
          alert("Error: " + error.message);
        }
      }
    });
  });
}

// Vetting queue for Hotel Owner applications
function renderOwnerApplicationsQueue(ownerApps) {
  const container = document.getElementById("admin-owner-apps-container");
  if (!container) return;

  const pendingApps = ownerApps.filter(a => a.status === "pending");

  if (pendingApps.length === 0) {
    container.innerHTML = `
      <div style="text-align: center; padding: 30px; color: var(--text-secondary);">
        <i class="fas fa-envelope-open-text" style="font-size: 32px; color: var(--text-muted); margin-bottom: 12px;"></i>
        <h4>Owner Request Queue is Empty</h4>
        <p style="font-size: 12px; margin-top: 4px;">All onboarding franchise applications have been processed.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = pendingApps.map(app => `
    <div class="trends-chart-card" style="margin-bottom: 16px; border-left: 4px solid var(--oyo-primary);">
      <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 12px;">
        <div>
          <h4 style="font-family: var(--font-display); font-weight: 700; font-size: 15px;">${app.businessName}</h4>
          <div style="font-size: 12px; color: var(--text-secondary); margin-top: 4px;">
            <span><i class="fas fa-user"></i> Applicant: <strong>${app.name}</strong></span> | 
            <span><i class="fas fa-phone"></i> ${app.contact}</span>
          </div>
          <div style="font-size: 12px; color: var(--text-secondary); margin-top: 4px;">
            <span><i class="fas fa-id-card"></i> Reg No: <strong>${app.regNumber}</strong></span> | 
            <span><i class="fas fa-map-marker-alt"></i> Market Address: <strong>${app.location}</strong></span>
          </div>
          <span class="oyo-category-tag cat-capitalo" style="font-size: 9px; font-weight: 500; margin-top: 8px;">
            Proposed Inventory: ${app.roomsCount} Rooms
          </span>
        </div>
        
        <div style="display: flex; gap: 8px; margin-top: 6px;">
          <button class="header-action-btn app-approve-btn" data-id="${app.id}" style="padding: 6px 16px; font-size: 11px; background-color: var(--oyo-secondary);">
            Approve Partner
          </button>
          <button class="header-action-btn app-deny-btn" data-id="${app.id}" style="padding: 6px 16px; font-size: 11px; background-color: var(--oyo-primary);">
            Deny
          </button>
        </div>
      </div>
    </div>
  `).join('');

  // Vetting click actions
  container.querySelectorAll(".app-approve-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      const appId = btn.getAttribute("data-id");
      if (confirm("Approve this hotel franchise owner? This will activate their dashboard and list credentials.")) {
        try {
          await updateOwnerApplicationStatus(appId, "approved");
          alert("Application approved successfully! Owner notified.");
          await loadAdminDashboard();
        } catch (err) {
          alert("Failed to approve owner: " + err.message);
        }
      }
    });
  });

  container.querySelectorAll(".app-deny-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      const appId = btn.getAttribute("data-id");
      const reason = prompt("Enter the rejection reason to notify the applicant:");
      
      if (reason === null) return; // cancel prompt
      if (!reason.trim()) {
        alert("Rejection reason is required.");
        return;
      }

      try {
        await updateOwnerApplicationStatus(appId, "denied", reason.trim());
        alert("Application denied. Owner has been notified.");
        await loadAdminDashboard();
      } catch (err) {
        alert("Failed to deny: " + err.message);
      }
    });
  });
}

// Bind admin event triggers
export function bindAdminEvents() {
  // Bind tabs navigations inside Admin Dashboard (handled in markup)
}
