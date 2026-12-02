/* FoodSaver - Surplus Food Donation Script */

// 1. STORAGE
const STORAGE_KEY = "foodsaver_donations";
const categoryImage = {
  cooked: "images/meal-boxes.jpg", bakery: "images/bread.jpg",
  "fruits-vegetables": "images/fruits.jpg", packaged: "images/packed-meals.jpg"
};
// Load donation items safely from localStorage
const load = () => {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(data) ? data : [];
  } catch (e) { return []; }
};
// Save donation items to localStorage; return false if quota is full
const save = (items) => {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); return true; }
  catch (e) { return false; }
};

// 2. HELPERS
// Date -> "YYYY-MM-DDTHH:MM" in LOCAL time (what datetime-local uses)
const toInputValue = (date) => new Date(date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
// Check if an item's Use Before deadline has passed
const isExpired = (item) => new Date(item.useBefore) <= new Date();
// Return display status: Collected, Requested, Expired, or Available
const getStatus = (item) => {
  if (item.status === "Collected" || item.status === "Requested") return item.status;
  return isExpired(item) ? "Expired" : "Available";
};
// Calculate countdown text with seconds until Use Before deadline
const getTimeLeft = (item) => {
  const diffMs = new Date(item.useBefore) - Date.now();
  if (diffMs <= 0) return "Expired";
  const secs = Math.floor(diffMs / 1000);
  const h = Math.floor(secs / 3600), m = Math.floor((secs % 3600) / 60);
  return `${h}h ${m}m ${secs % 60}s left`;
};
// Format a date string for Indian locale display
const formatDate = (text) => {
  if (!text) return "";
  const d = new Date(text);
  return isNaN(d) ? text : d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
};
// Escape special HTML characters so user text displays safely
const escapeHTML = (text) => {
  const s = String(text || "");
  return s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
};
// Show or clear a styled message banner
const showMessage = (box, text, type) => {
  if (!box) return;
  box.textContent = text;
  box.className = text ? `form-message ${type}` : "form-message";
};

// 3. SEED DATA
// Build one sample listing (hours = hours until Use Before)
const makeItem = (id, foodName, category, donor, location, pincode, quantity, phone, hours) => ({
  id, foodName, category, donor, location, pincode, quantity, phone, image: categoryImage[category],
  status: "Available", requestedBy: "", requestedPhone: "", pickupTime: "",
  isUserAdded: false, keepHours: hours, useBefore: toInputValue(new Date(Date.now() + hours * 3600000))
});
// Create 10 sample items if storage is empty, too small, or missing pincode
const seedData = () => {
  const current = load();
  if (current.length >= 8 && current[0].pincode) return;
  const d9 = makeItem("d9", "45 Dinner Meal Boxes", "cooked", "Restaurant ABC", "Pari Chowk, Greater Noida", "201310", "45 boxes", "9811001122", 4);
  Object.assign(d9, { status: "Requested", requestedBy: "Helping Hands NGO", requestedPhone: "9871122334", pickupTime: toInputValue(new Date(Date.now() + 2 * 3600000)) });
  const d10 = makeItem("d10", "Wedding Banquet Curries & Naan", "cooked", "Grand Plaza Caterers", "Sector 137, Noida", "201305", "40 kg", "9866006677", -8);
  Object.assign(d10, { status: "Collected", requestedBy: "Green Hands Foundation", requestedPhone: "9812233445" });
  save([
    makeItem("d1", "30 Meal Boxes (Dal, Rice & Sabzi)", "cooked", "Restaurant ABC", "Knowledge Park III, Greater Noida", "201310", "30 boxes", "9811001122", 5),
    makeItem("d2", "Fresh Milk Bread Loaves", "bakery", "Local Bakery", "Sector 62, Noida", "201309", "25 packets", "9822002233", 24),
    makeItem("d3", "Fresh Apples & Bananas", "fruits-vegetables", "Green Grocers", "Pari Chowk, Greater Noida", "201310", "18 kg", "9833003344", 48),
    makeItem("d4", "Packed Student Thali Meals", "cooked", "Hostel Mess", "Knowledge Park I, Greater Noida", "201310", "40 meals", "9844004455", 6),
    makeItem("d5", "Butter Biscuits & Rusk", "packaged", "Local Bakery", "Sector 18, Noida", "201301", "35 packets", "9822002233", 72),
    makeItem("d6", "Surplus Veg Pulao & Raita", "cooked", "Community Event", "Knowledge Park II, Greater Noida", "201310", "20 kg", "9855005566", 5),
    makeItem("d7", "Fresh Tomatoes & Potatoes", "fruits-vegetables", "Green Grocers", "Alpha 1, Greater Noida", "201308", "30 kg", "9833003344", 96),
    makeItem("d8", "Whole Wheat Buns & Pav", "bakery", "Local Bakery", "Beta 2, Greater Noida", "201308", "40 packets", "9822002233", 36),
    d9, d10
  ]);
};

// 4. DONATE PAGE
// Set Use Before minimum to now and default value to 4 hours ahead
const setDefaultUseBefore = (input) => {
  const now = Date.now();
  input.min = toInputValue(new Date(now));
  input.value = toInputValue(new Date(now + 4 * 3600000));
};
// Resize an uploaded image to max 600px JPEG and pass base64 to callback
const resizePhoto = (file, onDone) => {
  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 600 / Math.max(img.width, img.height));
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      onDone(canvas.toDataURL("image/jpeg", 0.7));
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
};
// Build a new donation object from form values and optional photo
const buildDonation = (data, photoData) => ({
  id: `d${Date.now()}`, foodName: data.foodName.trim(), category: data.foodCategory,
  donor: data.orgName.trim() || data.donorName.trim(), location: data.pickupAddress.trim(),
  pincode: data.pincode.trim(), quantity: data.quantity.trim(), phone: data.contactNumber.trim(),
  image: photoData || categoryImage[data.foodCategory], status: "Available",
  requestedBy: "", requestedPhone: "", pickupTime: "", isUserAdded: true, keepHours: 4, useBefore: data.useBefore
});
// Set up Donate page form, photo preview, and submission
const initDonatePage = () => {
  const form = document.getElementById("donateForm");
  if (!form) return;
  const msgBox = document.getElementById("formMessage"), useBefore = document.getElementById("useBefore");
  const photoInput = document.getElementById("foodPhoto"), previewBox = document.getElementById("photoPreviewBox");
  const previewImg = document.getElementById("photoPreview");
  let photoData = "";
  setDefaultUseBefore(useBefore);
  const clearPhoto = () => {
    photoData = ""; photoInput.value = ""; previewImg.src = ""; previewBox.style.display = "none";
  };
  document.getElementById("btnRemovePhoto").addEventListener("click", clearPhoto);
  photoInput.addEventListener("change", () => {
    const file = photoInput.files[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showMessage(msgBox, "Please choose an image file.", "error");
      return clearPhoto();
    }
    showMessage(msgBox, "", "");
    resizePhoto(file, (base64) => { photoData = base64; previewImg.src = base64; previewBox.style.display = "block"; });
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const items = [buildDonation(Object.fromEntries(new FormData(form)), photoData), ...load()];
    if (!save(items)) return showMessage(msgBox, "Storage is full. Please try a smaller photo.", "error");
    showMessage(msgBox, "Thank you! Your donation is listed. See it on the Find Food page.", "success");
    form.reset(); clearPhoto(); setDefaultUseBefore(useBefore); window.scrollTo(0, 0);
  });
};

// 5. FIND FOOD PAGE
let activePickupId = "";
// Build the action area (button and requested info box) for one card
const cardActionHTML = (item, status) => {
  if (status === "Available") return `<button type="button" class="button button-full" onclick="openPickup('${item.id}')">Request Pickup</button>`;
  if (status === "Requested") {
    return `<div class="requested-box"><strong>Requested by:</strong> ${escapeHTML(item.requestedBy)}<br>` +
      `<strong>Pickup Time:</strong> ${formatDate(item.pickupTime)}<br><strong>Donor Phone:</strong> ${escapeHTML(item.phone)}</div>` +
      `<button type="button" class="button button-full button-secondary" onclick="markCollected('${item.id}')">Mark as Collected</button>`;
  }
  return `<button type="button" class="button button-full" disabled>${status}</button>`;
};
// Build the Time Left line for Available, Requested, and Expired cards
const timerHTML = (item, status) => {
  if (status === "Collected") return "";
  const diffMs = new Date(item.useBefore) - Date.now();
  if (status === "Expired" || diffMs <= 0) return `<p><span class="time-left urgent">Time Left: Expired</span></p>`;
  const urgent = diffMs < 2 * 3600000 ? " urgent" : "";
  return `<p><span class="time-left${urgent}">Time Left: <span class="timer" data-deadline="${item.useBefore}">${getTimeLeft(item)}</span></span></p>`;
};
// Build complete HTML for one food card
const buildCard = (item) => {
  const status = getStatus(item);
  const tag = status === "Requested" ? "Status: Pickup Requested" : `Status: ${status}`;
  const loc = item.pincode ? `${escapeHTML(item.location)} (${escapeHTML(item.pincode)})` : escapeHTML(item.location);
  return `<div class="card"><img src="${item.image || categoryImage[item.category]}" alt="${escapeHTML(item.foodName)}">` +
    `<span class="card-tag">${tag}</span><h3>${escapeHTML(item.foodName)}</h3><div class="card-details">` +
    `<p><strong>Donor:</strong> ${escapeHTML(item.donor)}</p><p><strong>Location:</strong> ${loc}</p>` +
    `<p><strong>Quantity:</strong> ${escapeHTML(item.quantity)}</p><p><strong>Use Before:</strong> ${formatDate(item.useBefore)}</p>` +
    `${timerHTML(item, status)}</div>${cardActionHTML(item, status)}</div>`;
};
// Filter, sort, and render food cards without changing any filter input
const renderFoodList = () => {
  const container = document.getElementById("foodList");
  if (!container) return;
  const query = document.getElementById("searchInput").value.toLowerCase().trim();
  const cat = document.getElementById("categoryFilter").value, statusVal = document.getElementById("statusFilter").value;
  const filtered = load().filter((item) => {
    const text = `${item.foodName} ${item.donor} ${item.location} ${item.pincode}`.toLowerCase();
    return (cat === "all" || item.category === cat) && (statusVal === "all" || getStatus(item) === statusVal) && text.includes(query);
  });
  const rank = (item) => (getStatus(item) === "Available" || getStatus(item) === "Requested" ? 0 : 1);
  filtered.sort((a, b) => rank(a) - rank(b) || new Date(a.useBefore) - new Date(b.useBefore));
  document.getElementById("listingCount").textContent = `Showing ${filtered.length} listing(s)`;
  container.innerHTML = filtered.length ? filtered.map(buildCard).join("") : `<p class="empty-listings">No food listings match your selected filters.</p>`;
};
// Open pickup dialog for the chosen food item
const openPickup = (id) => {
  const item = load().find((x) => x.id === id);
  if (!item) return;
  activePickupId = id;
  document.getElementById("pickupFoodTitle").textContent = `${item.foodName} (${item.donor})`;
  const timeInput = document.getElementById("pickupTime"), now = Date.now();
  const oneHour = new Date(now + 3600000), deadline = new Date(item.useBefore);
  timeInput.min = toInputValue(new Date(now));
  timeInput.max = item.useBefore;
  timeInput.value = toInputValue(oneHour < deadline ? oneHour : deadline);
  document.getElementById("pickupModal").showModal();
};
// Mark only the matching listing as Collected and redraw in place
const markCollected = (id) => {
  const items = load(), item = items.find((x) => x.id === id);
  if (!item) return;
  item.status = "Collected";
  save(items);
  renderFoodList();
  showMessage(document.getElementById("pageMessage"), `Marked as collected: ${item.foodName}. Thank you for rescuing this food!`, "success");
};
// Save pickup request details for only the selected item
const handlePickupSubmit = (e) => {
  e.preventDefault();
  const form = e.target, data = Object.fromEntries(new FormData(form)), items = load();
  const item = items.find((x) => x.id === activePickupId);
  if (!item) return;
  Object.assign(item, { status: "Requested", requestedBy: data.volunteerName.trim(), requestedPhone: data.volunteerPhone.trim(), pickupTime: data.pickupTime });
  save(items);
  document.getElementById("pickupModal").close();
  form.reset();
  renderFoodList();
  showMessage(document.getElementById("pageMessage"), `Pickup request sent for ${item.foodName}! Please call the donor on ${item.phone} and collect the food before ${formatDate(item.useBefore)}.`, "success");
};
// Update all live countdown timers every second; redraw once when one expires
const tickTimers = () => {
  let expiredNow = false;
  document.querySelectorAll(".timer").forEach((span) => {
    const secs = Math.floor((new Date(span.dataset.deadline) - Date.now()) / 1000);
    if (secs <= 0) { span.textContent = "Expired"; expiredNow = true; return; }
    const h = Math.floor(secs / 3600), m = Math.floor((secs % 3600) / 60);
    span.textContent = `${h}h ${m}m ${secs % 60}s left`;
  });
  if (expiredNow) renderFoodList();
};
// Initialize Find Food filters, modal, and 1-second countdown timer
const initFindFoodPage = () => {
  if (!document.getElementById("foodList")) return;
  const pageMsg = document.getElementById("pageMessage");
  const onFilter = () => { showMessage(pageMsg, "", ""); renderFoodList(); };
  document.getElementById("searchInput").addEventListener("input", onFilter);
  document.getElementById("categoryFilter").addEventListener("change", onFilter);
  document.getElementById("statusFilter").addEventListener("change", onFilter);
  document.getElementById("closeModalBtn").addEventListener("click", () => document.getElementById("pickupModal").close());
  document.getElementById("pickupForm").addEventListener("submit", handlePickupSubmit);
  renderFoodList();
  setInterval(tickTimers, 1000);
};

// 6. VOLUNTEER & CONTACT PAGES
// Show a thank-you message on Volunteer or Contact form submit
const initSimpleForm = (formId, nameField, buildText) => {
  const form = document.getElementById(formId);
  if (!form) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    showMessage(document.getElementById("formMessage"), buildText(data[nameField].trim()), "success");
    form.reset();
    window.scrollTo(0, 0);
  });
};

// 7. INITIALIZE ON PAGE LOAD
// Seed data once and start active page logic
document.addEventListener("DOMContentLoaded", () => {
  seedData();
  initDonatePage();
  initFindFoodPage();
  initSimpleForm("volunteerForm", "fullName", (name) => `Thank you, ${name}! You are registered as a volunteer.`);
  initSimpleForm("contactForm", "contactName", (name) => `Thank you, ${name}! Your message has been sent. We will get back to you shortly.`);
});
