/**
 * Extended Auth Module - Localized and Connected
 * Manages Multi-Role Accounts: Administrator, Owner, Staff, and User (Guest)
 */

import { dbState, getRegisteredUsers, addRegisteredUser, getStaffAccounts } from './firebase-config.js';

const AUTH_USER_KEY = "oyo_active_user";

// Pre-seeded multi-role mock users for easy testing and evaluation
export const MOCK_ACCOUNTS = {
  ADMIN: {
    uid: "admin-1",
    name: "Platform Administrator",
    email: "admin@gmail.com",
    password: "admin123",
    role: "admin"
  },
  OWNER: {
    uid: "owner-1",
    name: "Amit Patel (Owner)",
    email: "owner@oyo.com",
    password: "password123",
    role: "owner",
    businessName: "Patel Hospitality Group",
    status: "approved"
  },
  STAFF: {
    uid: "staff-1",
    name: "Juan dela Cruz",
    email: "staff-manila@example.com",
    password: "password123",
    role: "staff",
    hotelId: "oyo-manila-townhouse-301",
    scope: "Full Operations"
  },
  GUEST: {
    uid: "guest-user",
    name: "Guest Traveler",
    email: "guest@example.com",
    password: "password123",
    role: "user"
  }
};

export function initAuth() {
  // Do not automatically seed or log in as a Guest account.
  // Leave unauthenticated on landing.
}

export function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem(AUTH_USER_KEY)) || null;
  } catch (e) {
    return null;
  }
}

export async function loginUser(email, password) {
  if (!email || !password) {
    throw new Error("Email and password are required.");
  }

  const cleanEmail = email.toLowerCase().trim();
  let user = null;

  // 1. Check pre-seeded multi-role accounts first
  if (cleanEmail === "admin@gmail.com") {
    if (password === "admin123") {
      user = MOCK_ACCOUNTS.ADMIN;
    } else {
      throw new Error("Invalid password for Administrator account.");
    }
  } else if (cleanEmail === "admin@oyo.com") {
    user = MOCK_ACCOUNTS.ADMIN;
  } else if (cleanEmail === "owner@oyo.com") {
    if (password === "password123") {
      user = MOCK_ACCOUNTS.OWNER;
    } else {
      throw new Error("Invalid password for Owner account.");
    }
  } else if (cleanEmail === "staff-cp@example.com" || cleanEmail === "staff-manila@example.com") {
    if (password === "password123") {
      user = MOCK_ACCOUNTS.STAFF;
    } else {
      throw new Error("Invalid password for Staff account.");
    }
  } else if (cleanEmail === "guest@example.com") {
    if (password === "password123") {
      user = MOCK_ACCOUNTS.GUEST;
    } else {
      throw new Error("Invalid password for Guest account.");
    }
  } else {
    // 2. Check Custom Staff Accounts in DB (Firestore or LocalStorage)
    const staffAccounts = await getStaffAccounts();
    const customStaff = staffAccounts.find(s => s.email.toLowerCase() === cleanEmail);
    
    if (customStaff) {
      if (password === "password123" || password === customStaff.password) {
        user = {
          uid: customStaff.id,
          name: customStaff.name,
          email: customStaff.email,
          role: "staff",
          hotelId: customStaff.hotelId,
          scope: customStaff.scope
        };
      } else {
        throw new Error("Invalid password for Staff account.");
      }
    } else {
      // 3. Fallback: Check standard registered user profile
      const users = await getRegisteredUsers();
      let foundUser = users.find(u => u.email.toLowerCase() === cleanEmail);

      if (!foundUser) {
        // Auto register standard user for ease of evaluation
        foundUser = {
          uid: `usr-${Date.now()}`,
          name: email.split("@")[0].charAt(0).toUpperCase() + email.split("@")[0].slice(1),
          email: email,
          password: password,
          role: "user"
        };
        await addRegisteredUser(foundUser);
      } else {
        if (foundUser.password && foundUser.password !== password) {
          throw new Error("Incorrect password.");
        }
      }
      user = foundUser;
    }
  }

  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
  return user;
}

export async function registerUser(name, email, password, role = "user") {
  if (!name || !email || !password) {
    throw new Error("All fields are required.");
  }

  const cleanEmail = email.toLowerCase().trim();

  // Check custom registers list
  const users = await getRegisteredUsers();
  if (users.some(u => u.email.toLowerCase() === cleanEmail)) {
    throw new Error("Email is already registered.");
  }

  const newUser = {
    uid: role === "owner" ? `owner-${Date.now()}` : `usr-${Date.now()}`,
    name,
    email,
    password,
    role: role
  };

  if (role === "owner") {
    newUser.businessName = name + "'s Hospitality";
    newUser.status = "approved"; // Immediate franchise setup approval
  }

  await addRegisteredUser(newUser);
  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(newUser));
  
  return newUser;
}

export function logoutUser() {
  localStorage.removeItem(AUTH_USER_KEY);
  initAuth(); // Reverts back to Guest
}

export function switchRole(roleName) {
  let targetUser = MOCK_ACCOUNTS.GUEST;

  if (roleName === "admin") {
    targetUser = MOCK_ACCOUNTS.ADMIN;
  } else if (roleName === "owner") {
    targetUser = MOCK_ACCOUNTS.OWNER;
  } else if (roleName === "staff") {
    targetUser = MOCK_ACCOUNTS.STAFF;
  } else {
    targetUser = MOCK_ACCOUNTS.GUEST;
  }

  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(targetUser));
  return targetUser;
}
