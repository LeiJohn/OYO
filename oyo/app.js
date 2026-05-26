/**
 * Comprehensive App SPA Router & Event Coordinator
 * Integrates Multi-Role Dashboards (Guest, Owner, Staff, Admin) and dynamic Role Simulators
 */

import { initDB, dbState, getHotels, getHotelById, getRoomsByHotel, bookHotel, getBookings, cancelBooking, addReview, getReviews, submitOwnerApplication } from './firebase-config.js';
import { initAuth, getCurrentUser, loginUser, registerUser, logoutUser, switchRole } from './auth.js';
import { loadAdminDashboard } from './admin.js';
import { loadOwnerDashboard, bindOwnerDashboardEvents } from './owner.js';
import { loadStaffDashboard } from './staff.js';

// Global SPA state
const APP_STATE = {
  currentView: "home", // home, listing, details, bookings, admin, owner-dash, staff-dash
  hotels: [],
  filteredHotels: [],
  selectedHotel: null,
  selectedRoom: null, // Scoped guest room selection
  searchQuery: {
    city: "Manila",
    checkIn: "",
    checkOut: "",
    rooms: 1,
    guests: 1
  },
  activeBookingCoupon: "",
  activeReviewRating: 5
};

const POPULAR_CITIES = ["Manila", "Cebu", "Boracay", "Davao", "Baguio"];

const VALID_COUPONS = {
  "OYO30": 0.30,
  "WELCOME50": 0.50,
  "SAVEMORE": 0.20
};

// Initialize Application on DOM Content Loaded
document.addEventListener("DOMContentLoaded", async () => {
  initAuth();
  await initDB();
  
  updateFirebaseStatusUI();
  setDefaultDates();

  try {
    APP_STATE.hotels = await getHotels();
  } catch (err) {
    console.error("Failed to load initial hotel database:", err);
  }

  // Bind all event scopes
  bindGlobalEventListeners();
  bindSearchWidgetListeners();
  bindFilterListeners();
  bindBookingFormListeners();
  bindAuthFormListeners();
  bindOwnerRegistrationListeners();
  bindRoleSwitcherListeners();
  bindOwnerDashboardEvents();
  
  handleHashRouting();
  window.addEventListener("hashchange", handleHashRouting);

  syncAuthUI();
});

// Setup default search dates (today and tomorrow)
function setDefaultDates() {
  const checkInInput = document.getElementById("search-checkin");
  const checkOutInput = document.getElementById("search-checkout");
  
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const formatDate = (d) => d.toISOString().split('T')[0];

  if (checkInInput && checkOutInput) {
    checkInInput.min = formatDate(today);
    checkInInput.value = formatDate(today);
    checkOutInput.min = formatDate(tomorrow);
    checkOutInput.value = formatDate(tomorrow);

    APP_STATE.searchQuery.checkIn = formatDate(today);
    APP_STATE.searchQuery.checkOut = formatDate(tomorrow);
  }
}

// Sync Firebase Connectivity Status Bar
function updateFirebaseStatusUI() {
  const pulse = document.getElementById("status-pulse");
  const text = document.getElementById("status-label");
  const btn = document.getElementById("status-config-btn");

  if (!pulse || !text) return;

  if (dbState.isMock) {
    pulse.className = "pulse-indicator simulated";
    text.innerHTML = `Running in <strong>Simulation Mode</strong>. Connecting to a local in-memory DB.`;
    btn.innerText = "Connect Your Firestore";
  } else {
    pulse.className = "pulse-indicator connected";
    text.innerHTML = `Successfully connected to Live Firestore: <strong>${dbState.config.projectId}</strong>`;
    btn.innerText = "Change Firestore Config";
  }
}

/* ==========================================================================
   SPA ROUTING CONTROLLERS
   ========================================================================== */

function handleHashRouting() {
  const hash = window.location.hash || "#home";
  
  // Hide all main section containers
  document.getElementById("home-view").classList.add("hidden");
  document.getElementById("listing-view").classList.add("hidden");
  document.getElementById("details-view").classList.add("hidden");
  document.getElementById("bookings-view").classList.add("hidden");
  document.getElementById("admin-view").classList.add("hidden");
  document.getElementById("owner-dash-view").classList.add("hidden");
  document.getElementById("staff-dash-view").classList.add("hidden");

  window.scrollTo({ top: 0, behavior: 'smooth' });

  if (hash.startsWith("#listings")) {
    APP_STATE.currentView = "listing";
    document.getElementById("listing-view").classList.remove("hidden");
    loadListingsView();
  } 
  else if (hash.startsWith("#hotel/")) {
    APP_STATE.currentView = "details";
    document.getElementById("details-view").classList.remove("hidden");
    const hotelId = hash.split("/")[1];
    loadDetailsView(hotelId);
  }
  else if (hash === "#bookings") {
    APP_STATE.currentView = "bookings";
    document.getElementById("bookings-view").classList.remove("hidden");
    loadBookingsView();
  }
  else if (hash === "#owner-dash") {
    APP_STATE.currentView = "owner-dash";
    document.getElementById("owner-dash-view").classList.remove("hidden");
    loadOwnerDashboard();
  }
  else if (hash === "#staff-dash") {
    APP_STATE.currentView = "staff-dash";
    document.getElementById("staff-dash-view").classList.remove("hidden");
    loadStaffDashboard();
  }
  else if (hash === "#admin") {
    APP_STATE.currentView = "admin";
    document.getElementById("admin-view").classList.remove("hidden");
    loadAdminDashboard();
  }
  else {
    APP_STATE.currentView = "home";
    document.getElementById("home-view").classList.remove("hidden");
    loadHomeView();
  }

  updateHeaderNavUI(hash);
}

function updateHeaderNavUI(hash) {
  document.querySelectorAll(".nav-link").forEach(link => {
    link.style.color = "var(--text-primary)";
  });

  if (hash === "#bookings") {
    const target = document.getElementById("header-bookings-link");
    if (target) target.style.color = "var(--oyo-primary)";
  } else if (hash === "#owner-dash") {
    const target = document.getElementById("header-owner-link");
    if (target) target.style.color = "var(--oyo-primary)";
  } else if (hash === "#staff-dash") {
    const target = document.getElementById("header-staff-link");
    if (target) target.style.color = "var(--oyo-primary)";
  } else if (hash === "#admin") {
    const target = document.getElementById("header-admin-link");
    if (target) target.style.color = "var(--oyo-primary)";
  }
}


/* ==========================================================================
   GLOBAL LISTENERS & UI TRANSITIONS
   ========================================================================== */

function bindGlobalEventListeners() {
  const themeBtn = document.getElementById("theme-toggle");
  if (themeBtn) {
    themeBtn.onclick = () => {
      document.body.classList.toggle("dark-mode");
      const icon = themeBtn.querySelector("i");
      icon.className = document.body.classList.contains("dark-mode") ? "fas fa-sun" : "fas fa-moon";
    };
  }

  // Firebase Config Modal Controls
  const statusBtn = document.getElementById("status-config-btn");
  const configModal = document.getElementById("firebase-config-modal");
  const closeConfig = document.getElementById("close-config-modal");

  if (statusBtn && configModal) {
    statusBtn.onclick = () => {
      configModal.classList.add("active");
      const jsonField = document.getElementById("firebase-json-input");
      if (jsonField) {
        const saved = localStorage.getItem("oyo_firebase_config");
        if (saved) jsonField.value = JSON.stringify(JSON.parse(saved), null, 2);
      }
    };
  }

  if (closeConfig && configModal) {
    closeConfig.onclick = () => configModal.classList.remove("active");
  }

  // Firebase Config Submission
  const configForm = document.getElementById("firebase-config-form");
  if (configForm) {
    configForm.onsubmit = async (e) => {
      e.preventDefault();
      const rawJson = document.getElementById("firebase-json-input").value.trim();

      if (!rawJson) {
        localStorage.removeItem("oyo_firebase_config");
        alert("Firestore credentials removed. Reverting to Simulation fallback!");
        location.reload();
        return;
      }

      try {
        const configObj = JSON.parse(rawJson);
        if (!configObj.apiKey || !configObj.projectId) {
          throw new Error("Missing required fields like apiKey or projectId");
        }
        localStorage.setItem("oyo_firebase_config", JSON.stringify(configObj));
        alert("Firebase config successfully saved!");
        location.reload();
      } catch (err) {
        alert("Invalid Firebase config JSON: " + err.message);
      }
    };
  }
}


/* ==========================================================================
   HOME VIEW CONTROLLERS
   ========================================================================== */

async function loadHomeView() {
  const grid = document.getElementById("featured-collections-grid");
  if (!grid) return;

  grid.innerHTML = `
    <a href="#listings?category=Townhouse" class="collection-banner-card">
      <img src="https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=600&q=80" alt="Townhouse" class="collection-card-img">
      <div class="collection-card-overlay">
        <h3>OYO Townhouse</h3>
        <p>Premium, standardized rooms tailored for millennial travelers.</p>
      </div>
    </a>
    <a href="#listings?category=Capital O" class="collection-banner-card">
      <img src="https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=600&q=80" alt="Capital O" class="collection-card-img">
      <div class="collection-card-overlay">
        <h3>Capital O</h3>
        <p>Large business suites designed for corporate and family stays.</p>
      </div>
    </a>
    <a href="#listings?category=Flagship" class="collection-banner-card">
      <img src="https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=600&q=80" alt="Flagship" class="collection-card-img">
      <div class="collection-card-overlay">
        <h3>OYO Flagship</h3>
        <p>Economical stays directly managed by OYO.</p>
      </div>
    </a>
  `;
}

function bindSearchWidgetListeners() {
  const searchInput = document.getElementById("search-city");
  const autoDropdown = document.getElementById("search-autocomplete");
  
  if (searchInput && autoDropdown) {
    searchInput.onfocus = () => showAutocompleteList("");
    searchInput.oninput = (e) => showAutocompleteList(e.target.value.trim());
    
    document.onclick = (e) => {
      if (!searchInput.contains(e.target) && !autoDropdown.contains(e.target)) {
        autoDropdown.classList.add("hidden");
      }
    };
  }

  function showAutocompleteList(filterText) {
    const list = POPULAR_CITIES.filter(c => c.toLowerCase().includes(filterText.toLowerCase()));
    
    if (list.length === 0) {
      autoDropdown.classList.add("hidden");
      return;
    }

    autoDropdown.innerHTML = list.map(city => `
      <div class="autocomplete-item" data-value="${city}">
        <i class="fas fa-map-marker-alt"></i>
        <span>${city}, Philippines</span>
      </div>
    `).join('');
    
    autoDropdown.classList.remove("hidden");

    autoDropdown.querySelectorAll(".autocomplete-item").forEach(item => {
      item.onclick = () => {
        const val = item.getAttribute("data-value");
        searchInput.value = val;
        APP_STATE.searchQuery.city = val;
        autoDropdown.classList.add("hidden");
      };
    });
  }

  const guestSelect = document.getElementById("search-guests-select");
  const guestPicker = document.getElementById("guest-picker-dropdown");

  if (guestSelect && guestPicker) {
    guestSelect.onclick = (e) => {
      e.stopPropagation();
      guestPicker.classList.toggle("hidden");
    };

    document.onclick = (e) => {
      if (!guestSelect.contains(e.target) && !guestPicker.contains(e.target)) {
        guestPicker.classList.add("hidden");
      }
    };
  }

  bindCounterControls("room-counter", (val) => {
    APP_STATE.searchQuery.rooms = val;
    updateGuestSelectUI();
  });
  
  bindCounterControls("guest-counter", (val) => {
    APP_STATE.searchQuery.guests = val;
    updateGuestSelectUI();
  });

  function updateGuestSelectUI() {
    if (guestSelect) {
      guestSelect.value = `${APP_STATE.searchQuery.rooms} Room, ${APP_STATE.searchQuery.guests} Guest${APP_STATE.searchQuery.guests > 1 ? 's' : ''}`;
    }
  }

  function bindCounterControls(containerId, onChange) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const minus = container.querySelector(".minus");
    const plus = container.querySelector(".plus");
    const valSpan = container.querySelector(".val");

    let val = parseInt(valSpan.innerText);

    minus.onclick = (e) => {
      e.stopPropagation();
      if (val > 1) {
        val--;
        valSpan.innerText = val;
        onChange(val);
      }
      minus.disabled = val === 1;
    };

    plus.onclick = (e) => {
      e.stopPropagation();
      val++;
      valSpan.innerText = val;
      onChange(val);
      minus.disabled = false;
    };
  }

  const searchBtn = document.getElementById("main-search-btn");
  if (searchBtn) {
    searchBtn.onclick = () => {
      const cityVal = searchInput.value.trim() || "Manila";
      APP_STATE.searchQuery.city = cityVal;
      APP_STATE.searchQuery.checkIn = document.getElementById("search-checkin").value;
      APP_STATE.searchQuery.checkOut = document.getElementById("search-checkout").value;
      window.location.hash = `#listings?city=${encodeURIComponent(cityVal)}`;
    };
  }

  document.querySelectorAll(".city-pill-card").forEach(pill => {
    pill.onclick = () => {
      const city = pill.getAttribute("data-city");
      if (searchInput) searchInput.value = city;
      APP_STATE.searchQuery.city = city;
      window.location.hash = `#listings?city=${encodeURIComponent(city)}`;
    };
  });
}


/* ==========================================================================
   HOTELS LISTING VIEW CONTROLLERS
   ========================================================================== */

async function loadListingsView() {
  const container = document.getElementById("listings-cards-stack");
  if (!container) return;

  container.innerHTML = `<div class="chart-visual-container"><span class="loader-spinner"></span></div>`;

  const hash = window.location.hash;
  let cityParam = "Manila";
  let catParam = "";

  if (hash.includes("?")) {
    const params = new URLSearchParams(hash.split("?")[1]);
    cityParam = params.get("city") || "";
    catParam = params.get("category") || "";
  }

  if (cityParam) {
    document.getElementById("search-city").value = cityParam;
    APP_STATE.searchQuery.city = cityParam;
  }

  try {
    APP_STATE.hotels = await getHotels();
  } catch (err) {
    console.error(err);
  }

  // Filter based on city parameters, and ensure they are ACTIVE listings (not suspended or pending setup)
  let filtered = APP_STATE.hotels.filter(h => h.status === "active");
  
  if (cityParam) {
    filtered = filtered.filter(h => h.city.toLowerCase() === cityParam.toLowerCase());
  }
  
  if (catParam) {
    filtered = filtered.filter(h => h.category.toLowerCase() === catParam.toLowerCase());
    const cb = document.querySelector(`.cat-filter-cb[value="${catParam}"]`);
    if (cb) cb.checked = true;
  } else {
    document.querySelectorAll(".cat-filter-cb").forEach(cb => cb.checked = false);
  }

  APP_STATE.filteredHotels = filtered;

  updateFiltersSidebarUI(filtered);
  renderHotelsListStack();
}

function updateFiltersSidebarUI(hotelsList) {
  const slider = document.getElementById("price-slider");
  const maxPriceText = document.getElementById("slider-max-price");
  if (slider && maxPriceText) {
    slider.value = 6000;
    maxPriceText.innerText = `₱6,000`;
  }
  document.querySelectorAll(".amenity-filter-cb").forEach(cb => cb.checked = false);
}

function bindFilterListeners() {
  const slider = document.getElementById("price-slider");
  const maxPriceText = document.getElementById("slider-max-price");
  const sortSelect = document.getElementById("listing-sort-select");

  if (slider && maxPriceText) {
    slider.oninput = (e) => {
      const val = parseInt(e.target.value);
      maxPriceText.innerText = `₱${val.toLocaleString("en-PH")}`;
      applyFilters();
    };
  }

  if (sortSelect) {
    sortSelect.onchange = () => applyFilters();
  }

  document.querySelectorAll(".cat-filter-cb, .amenity-filter-cb").forEach(cb => {
    cb.onchange = () => applyFilters();
  });
}

function applyFilters() {
  const citySearch = APP_STATE.searchQuery.city.toLowerCase();
  // Filter active hotels
  let result = APP_STATE.hotels.filter(h => h.city.toLowerCase() === citySearch && h.status === "active");

  const slider = document.getElementById("price-slider");
  if (slider) {
    const maxP = parseInt(slider.value);
    result = result.filter(h => h.discountPrice <= maxP);
  }

  const activeCats = [];
  document.querySelectorAll(".cat-filter-cb:checked").forEach(cb => {
    activeCats.push(cb.value);
  });
  if (activeCats.length > 0) {
    result = result.filter(h => activeCats.includes(h.category));
  }

  const activeAmen = [];
  document.querySelectorAll(".amenity-filter-cb:checked").forEach(cb => {
    activeAmen.push(cb.value);
  });
  if (activeAmen.length > 0) {
    result = result.filter(h => activeAmen.every(amen => h.amenities.includes(amen)));
  }

  const sortOption = document.getElementById("listing-sort-select").value;
  if (sortOption === "low-to-high") {
    result.sort((a, b) => a.discountPrice - b.discountPrice);
  } else if (sortOption === "high-to-low") {
    result.sort((a, b) => b.discountPrice - a.discountPrice);
  } else if (sortOption === "rating") {
    result.sort((a, b) => b.rating - a.rating);
  } else {
    result.sort((a, b) => b.reviewsCount - a.reviewsCount);
  }

  APP_STATE.filteredHotels = result;
  renderHotelsListStack();
}

function renderHotelsListStack() {
  const container = document.getElementById("listings-cards-stack");
  const countText = document.getElementById("listings-count-text");
  
  if (!container) return;

  const count = APP_STATE.filteredHotels.length;
  countText.innerHTML = `<strong>${count}</strong> OYO Hotel${count !== 1 ? 's' : ''} in ${APP_STATE.searchQuery.city}`;

  if (count === 0) {
    container.innerHTML = `
      <div class="trends-chart-card" style="text-align: center; padding: 60px 20px;">
        <i class="fas fa-hotel" style="font-size: 48px; color: var(--text-muted); margin-bottom: 16px;"></i>
        <h4>No Hotels Match Your Search Criteria</h4>
        <p style="color: var(--text-secondary); margin-top: 8px;">Try adjusting your filters or search for another city like Delhi, Mumbai or Goa!</p>
      </div>
    `;
    return;
  }

  container.innerHTML = APP_STATE.filteredHotels.map(hotel => {
    const savings = Math.round(((hotel.price - hotel.discountPrice) / hotel.price) * 100);
    
    const iconsMap = {
      "AC": "fa-snowflake",
      "Free Wi-Fi": "fa-wifi",
      "TV": "fa-tv",
      "Geyser": "fa-hot-tub",
      "Swimming Pool": "fa-swimming-pool",
      "Elevator": "fa-caret-square-up",
      "Parking": "fa-parking",
      "Card Payment": "fa-credit-card"
    };

    const amenitiesHtml = hotel.amenities.slice(0, 4).map(am => `
      <span class="card-amenity-pill">
        <i class="fas ${iconsMap[am] || 'fa-check'}"></i> ${am}
      </span>
    `).join('');

    return `
      <div class="hotel-listing-card">
        <div class="card-image-carousel">
          <img src="${hotel.images[0]}" alt="${hotel.name}" class="carousel-img" onerror="this.src='https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=400&q=80'">
          <div class="carousel-btn prev-btn"><i class="fas fa-chevron-left"></i></div>
          <div class="carousel-btn next-btn"><i class="fas fa-chevron-right"></i></div>
        </div>
        
        <div class="card-body-details">
          <div class="card-title-row">
            <div>
              <span class="oyo-category-tag cat-${hotel.category.toLowerCase().replace(/\s+/g, '')}">${hotel.category}</span>
            </div>
            <h4>${hotel.name}</h4>
            <div class="card-location">
              <i class="fas fa-map-marker-alt"></i> ${hotel.location}
            </div>
            
            <div class="card-rating-block">
              <span class="rating-badge"><i class="fas fa-star"></i> ${hotel.rating}</span>
              <span class="reviews-count-text">(${hotel.reviewsCount} Reviews)</span>
            </div>
          </div>
          
          <div class="card-amenities-row">
            ${amenitiesHtml}
            ${hotel.amenities.length > 4 ? `<span class="card-amenity-pill" style="color: var(--oyo-primary);">+${hotel.amenities.length - 4} More</span>` : ''}
          </div>
          
          <div class="card-action-row">
            <div class="price-box">
              <div style="display: flex; align-items: baseline; gap: 8px;">
                <span class="disc-val">₱${hotel.discountPrice}</span>
                <span class="orig-val">₱${hotel.price}</span>
              </div>
              <span class="savings-pct">${savings}% OFF</span>
            </div>
            
            <div class="card-buttons-wrapper">
              <a href="#hotel/${hotel.id}" class="card-btn view-detail-btn">View Details</a>
              <button class="card-btn book-now-btn instant-book-trigger" data-id="${hotel.id}">Book Now</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');

  container.querySelectorAll(".instant-book-trigger").forEach(btn => {
    btn.onclick = () => {
      const hotelId = btn.getAttribute("data-id");
      window.location.hash = `#hotel/${hotelId}`;
    };
  });
}


/* ==========================================================================
   HOTEL DETAILS VIEW CONTROLLERS
   ========================================================================== */

async function loadDetailsView(hotelId) {
  const container = document.getElementById("details-page-skeleton");
  if (!container) return;

  container.innerHTML = `<div class="chart-visual-container"><span class="loader-spinner"></span></div>`;

  try {
    const hotel = await getHotelById(hotelId);
    if (!hotel) {
      container.innerHTML = `<h4>Hotel details not found!</h4>`;
      return;
    }
    
    APP_STATE.selectedHotel = hotel;
    APP_STATE.activeBookingCoupon = ""; // reset coupon

    // Query granular rooms available at this property to build checkout selections
    const rooms = await getRoomsByHotel(hotelId);
    // Filter rooms that are Available for booking
    const availableRooms = rooms.filter(r => r.status === "Available");

    // Select first available room by default
    APP_STATE.selectedRoom = availableRooms.length > 0 ? availableRooms[0] : null;

    calculateStickyInvoicePricing(hotel);

    const iconsMap = {
      "AC": "fa-snowflake",
      "Free Wi-Fi": "fa-wifi",
      "TV": "fa-tv",
      "Geyser": "fa-hot-tub",
      "Swimming Pool": "fa-swimming-pool",
      "Elevator": "fa-caret-square-up",
      "Parking": "fa-parking",
      "Card Payment": "fa-credit-card",
      "Power Backup": "fa-charging-station",
      "CCTV Cameras": "fa-video",
      "In-house Restaurant": "fa-utensils",
      "Gym": "fa-dumbbell"
    };

    const amenitiesHtml = hotel.amenities.map(am => `
      <div class="detail-amenity-card">
        <i class="fas ${iconsMap[am] || 'fa-check'}"></i>
        <span>${am}</span>
      </div>
    `).join('');

    const rulesHtml = hotel.rules.map(rule => `<li>${rule}</li>`).join('');
    const savings = Math.round(((hotel.price - hotel.discountPrice) / hotel.price) * 100);

    // Build selectable rooms option markup
    let roomOptionsHtml = `<option value="">No Rooms Available (Fully Booked)</option>`;
    if (availableRooms.length > 0) {
      roomOptionsHtml = availableRooms.map(r => `
        <option value="${r.id}">Room ${r.roomNumber} (${r.type} - Max ${r.capacity} Guest${r.capacity > 1 ? 's' : ''})</option>
      `).join('');
    }

    container.innerHTML = `
      <a href="#listings?city=${encodeURIComponent(hotel.city)}" class="details-back-btn">
        <i class="fas fa-chevron-left"></i> Back to ${hotel.city} Stays
      </a>
      
      <div class="details-gallery-grid">
        <img src="${hotel.images[0]}" alt="${hotel.name}" class="gallery-grid-img main-img">
        <img src="${hotel.images[1] || hotel.images[0]}" alt="${hotel.name}" class="gallery-grid-img">
        <img src="${hotel.images[0]}" alt="${hotel.name}" class="gallery-grid-img">
        <img src="${hotel.images[1] || hotel.images[0]}" alt="${hotel.name}" class="gallery-grid-img">
        <img src="${hotel.images[0]}" alt="${hotel.name}" class="gallery-grid-img">
      </div>
      
      <div class="details-content-split">
        <div class="details-main-info">
          <div>
            <span class="oyo-category-tag cat-${hotel.category.toLowerCase().replace(/\s+/g, '')}">${hotel.category}</span>
          </div>
          <h1>${hotel.name}</h1>
          <div class="loc"><i class="fas fa-map-marker-alt"></i> ${hotel.location}</div>
          
          <div style="margin-bottom: 24px;">
            <span class="rating-badge"><i class="fas fa-star"></i> ${hotel.rating}</span>
            <span style="font-size: 13px; color: var(--text-secondary); margin-left: 8px;">
              <strong>${hotel.reviewsCount}</strong> customer reviews
            </span>
          </div>
          
          <hr>
          
          <div class="details-description-box">
            <h3>Description</h3>
            <p>${hotel.description}</p>
          </div>
          
          <hr>
          
          <div class="details-amenities-section">
            <h3>Amenities Available</h3>
            <div class="details-amenities-grid">
              ${amenitiesHtml}
            </div>
          </div>
          
          <hr>
          
          <div class="details-rules-section">
            <h3>House Policies</h3>
            <ul class="details-rules-list">
              ${rulesHtml}
            </ul>
          </div>
          
          <hr>
          
          <div class="details-reviews-section">
            <div class="reviews-summary-row">
              <h3>Ratings & Guest Reviews</h3>
              <span class="rating-badge" style="font-size: 18px; padding: 6px 14px;"><i class="fas fa-star"></i> ${hotel.rating}</span>
            </div>
            
            <div class="review-form-card">
              <h4>Write a Review</h4>
              <div class="rating-select-row" id="user-review-rating-row">
                <i class="fas fa-star rating-star-option selected" data-value="1"></i>
                <i class="fas fa-star rating-star-option selected" data-value="2"></i>
                <i class="fas fa-star rating-star-option selected" data-value="3"></i>
                <i class="fas fa-star rating-star-option selected" data-value="4"></i>
                <i class="fas fa-star rating-star-option selected" data-value="5"></i>
              </div>
              <textarea class="review-textarea" id="user-review-comment" placeholder="Tell other guests about your stay..."></textarea>
              <button class="review-submit-btn" id="submit-review-trigger">Submit Review</button>
            </div>
            
            <div class="reviews-stack" id="hotel-reviews-stack-container">
              <span class="loader-spinner"></span>
            </div>
          </div>
        </div>
        
        <!-- Sticky Booking Widget -->
        <div class="booking-widget-sticky">
          <div class="booking-widget-price">
            <div>
              <span class="widget-price-disc">₱${hotel.discountPrice}</span>
              <span class="widget-price-orig">₱${hotel.price}</span>
            </div>
            <span class="oyo-category-tag cat-capitalo" style="font-size: 10px;">${savings}% OFF</span>
          </div>
          
          <div class="booking-dates-selector">
            <!-- Room Inventory Selector -->
            <div class="selector-row" style="background-color: #fff8f8;">
              <div class="sel-col">
                <div class="sel-label" style="color: var(--oyo-primary);"><i class="fas fa-key"></i> Choose Select Room *</div>
                <select class="sel-input" id="widget-room-selector" style="font-weight: bold; font-size: 13px;">
                  ${roomOptionsHtml}
                </select>
              </div>
            </div>
            
            <div class="selector-row">
              <div class="sel-col">
                <div class="sel-label">Check-In Date</div>
                <input type="date" class="sel-input" id="widget-checkin-date">
              </div>
              <div class="sel-col">
                <div class="sel-label">Check-Out Date</div>
                <input type="date" class="sel-input" id="widget-checkout-date">
              </div>
            </div>
          </div>

          <!-- Counter Payment Mode options selection -->
          <div class="booking-dates-selector" style="margin-top: -10px; margin-bottom: 20px;">
            <div class="selector-row">
              <div class="sel-col">
                <div class="sel-label"><i class="fas fa-credit-card"></i> Booking Payment Option *</div>
                <select class="sel-input" id="widget-payment-mode-selector" style="font-size: 12px; font-weight: 600;">
                  <option value="Pre-Paid Online">Pay Securely Online (Pre-paid)</option>
                  <option value="Counter Payment">Pay at Hotel counter upon check-in</option>
                </select>
              </div>
            </div>
          </div>
          
          <div class="booking-coupon-box">
            <div class="sel-label" style="margin-bottom: 6px;">Apply Promo Coupon</div>
            <div class="coupon-input-wrap">
              <input type="text" class="coupon-input" id="widget-coupon-field" placeholder="e.g. OYO30" value="${APP_STATE.activeBookingCoupon}">
              <button class="coupon-btn" id="widget-apply-coupon-btn">Apply</button>
            </div>
            <div class="coupon-status-text" id="widget-coupon-status">Code 'OYO30' applied! 30% savings added.</div>
          </div>
          
          <table class="widget-invoice-table">
            <tr>
              <td id="invoice-days-label">Room charge (1 Night x ₱${hotel.discountPrice})</td>
              <td align="right" id="invoice-base-price">₱${hotel.discountPrice}</td>
            </tr>
            <tr style="color: var(--oyo-secondary); font-weight: 700;" id="invoice-discount-row" class="hidden">
              <td>Coupon Discount</td>
              <td align="right" id="invoice-coupon-val">-₱0</td>
            </tr>
            <tr>
              <td>Taxes & Fees (12%)</td>
              <td align="right" id="invoice-tax-val">₱${Math.round(hotel.discountPrice * 0.12)}</td>
            </tr>
            <tr class="invoice-total-row">
              <td>Total Payable</td>
              <td align="right" id="invoice-total-payable">₱${Math.round(hotel.discountPrice * 1.12)}</td>
            </tr>
          </table>
          
          <button class="booking-widget-btn" id="widget-book-checkout-btn" ${availableRooms.length === 0 ? 'disabled' : ''}>
            ${availableRooms.length > 0 ? 'Instant Book Room' : 'Fully Booked'}
          </button>
        </div>
      </div>
    `;

    // Date pre-fills
    const checkInInput = document.getElementById("widget-checkin-date");
    const checkOutInput = document.getElementById("widget-checkout-date");
    checkInInput.value = APP_STATE.searchQuery.checkIn;
    checkOutInput.value = APP_STATE.searchQuery.checkOut;

    checkInInput.onchange = (e) => {
      APP_STATE.searchQuery.checkIn = e.target.value;
      calculateStickyInvoicePricing(hotel);
    };
    checkOutInput.onchange = (e) => {
      APP_STATE.searchQuery.checkOut = e.target.value;
      calculateStickyInvoicePricing(hotel);
    };

    // Watch room selection
    const roomSelect = document.getElementById("widget-room-selector");
    if (roomSelect) {
      roomSelect.onchange = (e) => {
        const rid = e.target.value;
        APP_STATE.selectedRoom = availableRooms.find(r => r.id === rid) || null;
      };
    }

    await loadReviewsListStack(hotelId);
    bindReviewStarsEvents();

  } catch (err) {
    container.innerHTML = `<h4>Error parsing page data.</h4>`;
    console.error(err);
  }
}

function calculateStickyInvoicePricing(hotel) {
  const checkIn = new Date(APP_STATE.searchQuery.checkIn);
  const checkOut = new Date(APP_STATE.searchQuery.checkOut);
  
  let nights = 1;
  if (!isNaN(checkIn.getTime()) && !isNaN(checkOut.getTime()) && checkOut > checkIn) {
    nights = Math.max(1, Math.round((checkOut - checkIn) / (1000 * 60 * 60 * 24)));
  }

  const baseCharge = hotel.discountPrice * nights;
  
  let discount = 0;
  if (APP_STATE.activeBookingCoupon && VALID_COUPONS[APP_STATE.activeBookingCoupon]) {
    discount = Math.round(baseCharge * VALID_COUPONS[APP_STATE.activeBookingCoupon]);
  }

  const taxableAmt = baseCharge - discount;
  const tax = Math.round(taxableAmt * 0.12);
  const total = taxableAmt + tax;

  setTimeout(() => {
    const daysLabel = document.getElementById("invoice-days-label");
    const baseText = document.getElementById("invoice-base-price");
    const discRow = document.getElementById("invoice-discount-row");
    const discText = document.getElementById("invoice-coupon-val");
    const taxText = document.getElementById("invoice-tax-val");
    const totalText = document.getElementById("invoice-total-payable");
    const couponStatus = document.getElementById("widget-coupon-status");

    if (daysLabel) {
      daysLabel.innerText = `Room charge (${nights} Night${nights !== 1 ? 's' : ''} x ₱${hotel.discountPrice})`;
      baseText.innerText = `₱${baseCharge.toLocaleString("en-PH")}`;
      
      if (discount > 0) {
        discRow.classList.remove("hidden");
        discText.innerText = `-₱${discount.toLocaleString("en-PH")}`;
        couponStatus.innerText = `Code '${APP_STATE.activeBookingCoupon}' applied! ${(VALID_COUPONS[APP_STATE.activeBookingCoupon] * 100)}% savings added.`;
        couponStatus.classList.remove("hidden");
      } else {
        discRow.classList.add("hidden");
        couponStatus.classList.add("hidden");
      }
      
      taxText.innerText = `₱${tax.toLocaleString("en-PH")}`;
      totalText.innerText = `₱${total.toLocaleString("en-PH")}`;
    }
  }, 50);

  return total;
}

async function loadReviewsListStack(hotelId) {
  const container = document.getElementById("hotel-reviews-stack-container");
  if (!container) return;

  try {
    const reviews = await getReviews(hotelId);
    
    if (reviews.length === 0) {
      container.innerHTML = `<p style="color: var(--text-secondary); font-size: 13px; text-align: center; padding: 20px 0;">No reviews written yet. Be the first to share your experience!</p>`;
      return;
    }

    container.innerHTML = reviews.map(rev => {
      let starsHtml = "";
      for (let i = 1; i <= 5; i++) {
        starsHtml += `<i class="fas fa-star" style="color: ${i <= rev.rating ? '#ffab00' : 'var(--text-muted)'}; font-size: 11px;"></i>`;
      }
      
      const dateStr = new Date(rev.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

      return `
        <div class="review-comment-card">
          <div class="review-comment-header">
            <div>
              <div class="review-user-name">${rev.userName}</div>
              <div style="margin-top: 4px;">${starsHtml}</div>
            </div>
            <span class="review-comment-date">${dateStr}</span>
          </div>
          <p class="review-comment-text">${rev.comment}</p>
        </div>
      `;
    }).join('');
  } catch (err) {
    container.innerHTML = `<p style="color: var(--oyo-primary);">Failed to fetch reviews.</p>`;
  }
}

function bindReviewStarsEvents() {
  const stars = document.querySelectorAll("#user-review-rating-row .rating-star-option");
  stars.forEach(star => {
    star.onclick = () => {
      const starVal = parseInt(star.getAttribute("data-value"));
      APP_STATE.activeReviewRating = starVal;
      
      stars.forEach(s => {
        const v = parseInt(s.getAttribute("data-value"));
        if (v <= starVal) {
          s.classList.add("selected");
        } else {
          s.classList.remove("selected");
        }
      });
    };
  });
}

function bindBookingFormListeners() {
  document.addEventListener("click", async (e) => {
    if (e.target && e.target.id === "widget-apply-coupon-btn") {
      const couponInput = document.getElementById("widget-coupon-field");
      const code = couponInput.value.trim().toUpperCase();
      
      if (!code) {
        APP_STATE.activeBookingCoupon = "";
        calculateStickyInvoicePricing(APP_STATE.selectedHotel);
        return;
      }

      if (VALID_COUPONS[code]) {
        APP_STATE.activeBookingCoupon = code;
        e.target.innerText = "Applied";
        e.target.classList.add("applied");
        calculateStickyInvoicePricing(APP_STATE.selectedHotel);
      } else {
        alert("Invalid coupon code! Try OYO30 or WELCOME50.");
      }
    }

    if (e.target && e.target.id === "widget-book-checkout-btn") {
      const user = getCurrentUser();
      
      if (!user) {
        alert("You must login to complete your booking.");
        document.getElementById("auth-modal").classList.add("active");
        return;
      }

      const checkIn = document.getElementById("widget-checkin-date").value;
      const checkOut = document.getElementById("widget-checkout-date").value;

      if (!checkIn || !checkOut) {
        alert("Please select check-in and check-out dates!");
        return;
      }

      if (!APP_STATE.selectedRoom) {
        alert("Fully Booked! No rooms available.");
        return;
      }

      const totalVal = calculateStickyInvoicePricing(APP_STATE.selectedHotel);
      const payMode = document.getElementById("widget-payment-mode-selector").value;

      const bookingData = {
        hotelId: APP_STATE.selectedHotel.id,
        hotelName: APP_STATE.selectedHotel.name,
        hotelImage: APP_STATE.selectedHotel.images[0],
        roomId: APP_STATE.selectedRoom.id,
        roomNumber: APP_STATE.selectedRoom.roomNumber,
        userId: user.uid,
        userName: user.name,
        userEmail: user.email,
        checkIn,
        checkOut,
        guests: `${APP_STATE.searchQuery.rooms} Room, ${APP_STATE.searchQuery.guests} Guests`,
        totalPrice: totalVal,
        paymentStatus: payMode === "Pre-Paid Online" ? "Paid" : "Pending"
      };

      try {
        e.target.disabled = true;
        e.target.innerText = "Processing checkout...";
        
        await bookHotel(bookingData);
        
        alert(`Success! Room booked successfully at ${APP_STATE.selectedHotel.name}.`);
        window.location.hash = "#bookings";
      } catch (err) {
        alert("Failed to complete booking: " + err.message);
        e.target.disabled = false;
        e.target.innerText = "Proceed to Book";
      }
    }

    if (e.target && e.target.id === "submit-review-trigger") {
      const commentInput = document.getElementById("user-review-comment");
      const comment = commentInput.value.trim();
      const user = getCurrentUser();

      if (!comment) {
        alert("Please write a review comment.");
        return;
      }

      const reviewData = {
        hotelId: APP_STATE.selectedHotel.id,
        userName: user ? user.name : "Anonymous Guest",
        rating: APP_STATE.activeReviewRating,
        comment: comment
      };

      try {
        e.target.disabled = true;
        await addReview(reviewData);
        commentInput.value = "";
        
        await loadReviewsListStack(APP_STATE.selectedHotel.id);
        loadDetailsView(APP_STATE.selectedHotel.id);
      } catch (err) {
        alert("Error adding review: " + err.message);
        e.target.disabled = false;
      }
    }
  });
}


/* ==========================================================================
   USER BOOKINGS PORTAL CONTROLLERS
   ========================================================================== */

async function loadBookingsView() {
  const container = document.getElementById("bookings-list-grid");
  if (!container) return;

  container.innerHTML = `<div class="chart-visual-container"><span class="loader-spinner"></span></div>`;
  const user = getCurrentUser();
  
  try {
    const list = await getBookings(user.uid, false);
    bindBookingsTabsFiltering(list);
    renderBookingsListCards(list, "all");
  } catch (err) {
    container.innerHTML = `<p style="color: var(--oyo-primary);">Failed to fetch reservations.</p>`;
  }
}

function bindBookingsTabsFiltering(bookingsList) {
  const tabs = document.querySelectorAll(".booking-tab");
  tabs.forEach(tab => {
    tab.onclick = () => {
      tabs.forEach(t => t.classList.remove("active"));
      tab.classList.add("active");
      
      const filter = tab.getAttribute("data-tab");
      renderBookingsListCards(bookingsList, filter);
    };
  });
}

function renderBookingsListCards(bookingsList, filterType) {
  const container = document.getElementById("bookings-list-grid");
  if (!container) return;

  let list = [...bookingsList];
  if (filterType === "active") {
    list = list.filter(b => b.status === "confirmed" || b.status === "checked_in");
  } else if (filterType === "history") {
    list = list.filter(b => b.status === "completed" || b.status === "cancelled" || b.status === "checked_out");
  }

  if (list.length === 0) {
    container.innerHTML = `
      <div class="trends-chart-card" style="text-align: center; padding: 40px 20px; grid-column: span 3;">
        <i class="fas fa-ticket-alt" style="font-size: 36px; color: var(--text-muted); margin-bottom: 12px;"></i>
        <h4>No Bookings Found</h4>
        <p style="color: var(--text-secondary); margin-top: 6px;">No bookings found matching this status.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = list.map(booking => {
    const dateIn = new Date(booking.checkIn).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
    const dateOut = new Date(booking.checkOut).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
    
    // Status text enforcements
    let statusText = booking.status.toUpperCase();
    if (booking.status === "confirmed") statusText = "RESERVED (UPCOMING)";
    if (booking.status === "checked_in") statusText = "IN STAY (OCCUPIED)";
    if (booking.status === "checked_out") statusText = "COMPLETED STAY";

    return `
      <div class="booking-ticket-card">
        <div class="ticket-header-red ${booking.status}">
          <span class="ticket-booking-id">${booking.id}</span>
          <span class="ticket-status-lbl">${statusText}</span>
        </div>
        
        <div class="ticket-details-body">
          <div class="ticket-hotel-section">
            <img src="${booking.hotelImage}" alt="${booking.hotelName}" class="ticket-hotel-img" onerror="this.src='https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=150&q=80'">
            <div class="ticket-hotel-title">
              <h4>${booking.hotelName}</h4>
              <p><i class="fas fa-door-open"></i> Room Number: <strong>${booking.roomNumber || 'TBA'}</strong></p>
              <p style="margin-top: 4px; font-size: 11px;"><i class="fas fa-calendar-alt"></i> ${dateIn} - ${dateOut}</p>
            </div>
          </div>
          
          <div class="ticket-meta-grid">
            <div class="meta-field-item">
              <h5>Room & Guest</h5>
              <p>${booking.guests}</p>
            </div>
            <div class="meta-field-item">
              <h5>Billing Status</h5>
              <p style="font-weight: 700; color: ${booking.paymentStatus === 'Paid' ? 'var(--oyo-secondary)' : 'var(--oyo-primary)'};">${booking.paymentStatus}</p>
            </div>
          </div>
          
          <div class="ticket-actions-bar">
            <div class="ticket-price-block">
              <h5>Total Paid</h5>
              <p>₱${booking.totalPrice.toLocaleString("en-PH")}</p>
            </div>
            
            ${booking.status === "confirmed" ? `
              <button class="ticket-cancel-btn cancel-booking-trigger" data-id="${booking.id}">
                Cancel Stay
              </button>
            ` : ""}
          </div>
        </div>
      </div>
    `;
  }).join('');

  container.querySelectorAll(".cancel-booking-trigger").forEach(btn => {
    btn.onclick = async () => {
      const bookingId = btn.getAttribute("data-id");
      if (confirm("Are you sure you want to cancel this reservation stay?")) {
        try {
          btn.disabled = true;
          btn.innerText = "Processing...";
          await cancelBooking(bookingId);
          alert("Stay reservation cancelled successfully! Room slot released.");
          loadBookingsView();
        } catch (err) {
          alert("Error: " + err.message);
          btn.disabled = false;
          btn.innerText = "Cancel Stay";
        }
      }
    };
  });
}


/* ==========================================================================
   AUTHENTICATION & PROFILES CONFIGURATIONS
   ========================================================================== */

function syncAuthUI() {
  const user = getCurrentUser();
  const avatarWrapper = document.getElementById("header-user-avatar-wrapper");
  const loginBtn = document.getElementById("header-login-btn");
  const avatarLetter = document.getElementById("user-avatar-letter");
  const avatarName = document.getElementById("user-display-name");
  
  const adminLink = document.getElementById("header-admin-link");
  const ownerLink = document.getElementById("header-owner-link");
  const staffLink = document.getElementById("header-staff-link");

  const unauthLanding = document.getElementById("unauth-landing-ctas");
  const searchWidget = document.getElementById("main-search-widget");
  const curatedCities = document.querySelector(".curated-cities-section");
  const collectionsSec = document.querySelector(".collections-section");

  if (!avatarWrapper || !loginBtn) return;

  if (user) {
    loginBtn.classList.add("hidden");
    avatarWrapper.classList.remove("hidden");
    avatarLetter.innerText = user.name.charAt(0).toUpperCase();
    avatarName.innerText = user.name;

    if (unauthLanding) unauthLanding.classList.add("hidden");
    if (searchWidget) searchWidget.classList.remove("hidden");
    if (curatedCities) curatedCities.classList.remove("hidden");
    if (collectionsSec) collectionsSec.classList.remove("hidden");

    // Toggle multi-role links enforcements
    if (user.role === "admin" && adminLink) {
      adminLink.classList.remove("hidden");
    } else if (adminLink) {
      adminLink.classList.add("hidden");
    }

    if (user.role === "owner" && ownerLink) {
      ownerLink.classList.remove("hidden");
      document.getElementById("owner-sidebar-name").innerText = user.name;
    } else if (ownerLink) {
      ownerLink.classList.add("hidden");
    }

    if (user.role === "staff" && staffLink) {
      staffLink.classList.remove("hidden");
    } else if (staffLink) {
      staffLink.classList.add("hidden");
    }

  } else {
    loginBtn.classList.remove("hidden");
    avatarWrapper.classList.add("hidden");
    if (adminLink) adminLink.classList.add("hidden");
    if (ownerLink) ownerLink.classList.add("hidden");
    if (staffLink) staffLink.classList.add("hidden");

    if (unauthLanding) unauthLanding.classList.remove("hidden");
    if (searchWidget) searchWidget.classList.add("hidden");
    if (curatedCities) curatedCities.classList.add("hidden");
    if (collectionsSec) collectionsSec.classList.add("hidden");
  }
}

function bindAuthFormListeners() {
  const loginTrigger = document.getElementById("header-login-btn");
  const authModal = document.getElementById("auth-modal");
  const closeAuth = document.getElementById("close-auth-modal");
  const switchState = document.getElementById("auth-switch-state");

  const authTitle = document.getElementById("auth-title-text");
  const authDesc = document.getElementById("auth-desc-text");
  const nameField = document.getElementById("auth-field-name");
  const submitBtn = document.getElementById("auth-submit-btn");

  let isRegisterState = false;

  // Bind landing page buttons triggers
  document.addEventListener("click", (e) => {
    const guestTrigger = e.target.closest(".guest-reg-trigger");
    const ownerTrigger = e.target.closest(".owner-reg-trigger");
    const signinTrigger = e.target.closest(".signin-trigger");

    if (guestTrigger && authModal) {
      isRegisterState = true;
      toggleFormState(isRegisterState);
      const roleSelector = document.getElementById("auth-input-role");
      if (roleSelector) roleSelector.value = "user";
      authModal.classList.add("active");
    }

    if (ownerTrigger && authModal) {
      isRegisterState = true;
      toggleFormState(isRegisterState);
      const roleSelector = document.getElementById("auth-input-role");
      if (roleSelector) roleSelector.value = "owner";
      authModal.classList.add("active");
    }

    if (signinTrigger && authModal) {
      isRegisterState = false;
      toggleFormState(isRegisterState);
      authModal.classList.add("active");
    }
  });

  if (loginTrigger && authModal) {
    loginTrigger.onclick = () => {
      isRegisterState = false;
      toggleFormState(isRegisterState);
      authModal.classList.add("active");
    };
  }

  if (closeAuth && authModal) {
    closeAuth.onclick = () => authModal.classList.remove("active");
  }

  if (switchState) {
    switchState.onclick = () => {
      isRegisterState = !isRegisterState;
      toggleFormState(isRegisterState);
    };
  }

  function toggleFormState(isReg) {
    const roleField = document.getElementById("auth-field-role");
    if (isReg) {
      authTitle.innerText = "Join OYO Membership";
      authDesc.innerText = "Sign up now and unlock up to 60% savings on hotels worldwide.";
      nameField.classList.remove("hidden");
      if (roleField) roleField.classList.remove("hidden");
      submitBtn.innerText = "Register & Log In";
      switchState.innerHTML = `Already have an account? <span>Login</span>`;
    } else {
      authTitle.innerText = "Sign In to OYO";
      authDesc.innerText = "Access your bookings, loyalty points, and premium deals.";
      nameField.classList.add("hidden");
      if (roleField) roleField.classList.add("hidden");
      submitBtn.innerText = "Sign In";
      switchState.innerHTML = `New to OYO? <span>Create Account</span>`;
    }
  }

  const authForm = document.getElementById("oyo-auth-form");
  if (authForm) {
    authForm.onsubmit = async (e) => {
      e.preventDefault();
      const email = document.getElementById("auth-input-email").value.trim();
      const pass = document.getElementById("auth-input-pass").value;

      try {
        if (isRegisterState) {
          const name = document.getElementById("auth-input-name").value.trim();
          const role = document.getElementById("auth-input-role").value;
          await registerUser(name, email, pass, role);
          alert("Account registered successfully!");
        } else {
          await loginUser(email, pass);
          alert("Signed in successfully!");
        }
        
        authModal.classList.remove("active");
        syncAuthUI();
        
        // Auto navigate to corresponding home route after explicit login enforcements
        const user = getCurrentUser();
        if (user.role === "admin") window.location.hash = "#admin";
        else if (user.role === "owner") window.location.hash = "#owner-dash";
        else if (user.role === "staff") window.location.hash = "#staff-dash";
        else window.location.hash = "#home";
      } catch (err) {
        alert("Authentication failed: " + err.message);
      }
    };
  }

  const logoutBtn = document.getElementById("header-logout-btn");
  if (logoutBtn) {
    logoutBtn.onclick = (e) => {
      e.stopPropagation();
      if (confirm("Are you sure you want to log out?")) {
        logoutUser();
        alert("Logged out successfully!");
        syncAuthUI();
        window.location.hash = "#home";
      }
    };
  }
}

/* === Owner Applications Registration Vetting Modal === */
function bindOwnerRegistrationListeners() {
  const registerBtn = document.getElementById("header-register-owner-btn");
  const modal = document.getElementById("owner-register-modal");
  const close = document.getElementById("close-owner-modal");

  if (registerBtn && modal) {
    registerBtn.onclick = () => {
      modal.classList.add("active");
    };
  }

  if (close && modal) {
    close.onclick = () => modal.classList.remove("active");
  }

  const form = document.getElementById("owner-register-form");
  if (form) {
    form.onsubmit = async (e) => {
      e.preventDefault();
      
      const name = document.getElementById("owner-app-name").value.trim();
      const contact = document.getElementById("owner-app-contact").value.trim();
      const businessName = document.getElementById("owner-app-biz").value.trim();
      const regNumber = document.getElementById("owner-app-reg").value.trim();
      const location = document.getElementById("owner-app-location").value.trim();
      const roomsCount = parseInt(document.getElementById("owner-app-rooms").value);
      
      const appData = {
        name,
        contact,
        businessName,
        regNumber,
        location,
        roomsCount
      };

      try {
        await submitOwnerApplication(appData);
        alert("Application submitted successfully! It is now in the Administrator vetting queue. Switch to the Platform Admin role to approve it instantly!");
        modal.classList.remove("active");
        form.reset();
      } catch (err) {
        alert("Failed to submit application: " + err.message);
      }
    };
  }
}

/* ==========================================================================
   FLOATING STAKEHOLDERS STAGE ROLE SWITCHER
   ========================================================================== */

function bindRoleSwitcherListeners() {
  const buttons = document.querySelectorAll(".sim-btn");
  
  buttons.forEach(btn => {
    btn.onclick = async () => {
      buttons.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");

      const selectedRole = btn.getAttribute("data-sim-role");
      
      // Execute explicit login credential transitions
      const user = switchRole(selectedRole);
      
      syncAuthUI();
      
      // Auto routing mapping based on simulation trigger
      if (selectedRole === "admin") {
        window.location.hash = "#admin";
      } else if (selectedRole === "owner") {
        window.location.hash = "#owner-dash";
      } else if (selectedRole === "staff") {
        window.location.hash = "#staff-dash";
      } else {
        window.location.hash = "#home";
      }
      
      alert(`Simulation Mode Active: Switched profile context to ${user.name} (${user.role.toUpperCase()})`);
    };
  });
}
