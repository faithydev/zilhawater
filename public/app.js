/**
 * ZILHA WATER Mini App — Logic
 * Multi-step order flow with Firebase & Telegram SDK
 */

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-analytics.js";

// ── Firebase Configuration ───────────────────────
const firebaseConfig = {
    apiKey: "AIzaSyA06S_pbg3kRsmpM5XiLCsMI0Ia0fQaT94",
    authDomain: "zilha-water.firebaseapp.com",
    projectId: "zilha-water",
    storageBucket: "zilha-water.firebasestorage.app",
    messagingSenderId: "974850422662",
    appId: "1:974850422662:web:027918b0d16f5c8051de07",
    measurementId: "G-BYXJJCL9ML"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);

// ── Telegram Web App SDK Initialization ──────────
const tg = window.Telegram.WebApp;
tg.expand();
tg.ready();

// Set theme colors
tg.setHeaderColor(tg.themeParams.header_bg_color || '#0077b6');

// ── Localized Strings ─────────────────────────────
const translations = {
    uz: {
        tagline: "Tabiiy mineral suv",
        badge: "🔥 Mashhur",
        featureMineral: "Minerallarga boy",
        featureDelivery: "Bepul yetkazish",
        currency: "so'm",
        quantity: "Miqdor:",
        total: "Jami:",
        btnNext: "Davom etish",
        formTitle: "📍 Yetkazish ma'lumotlari",
        labelName: "Ismingiz",
        labelPhone: "Telefon raqam",
        labelAddress: "Manzil",
        labelComment: "Izoh (ixtiyoriy)",
        btnBack: "Orqaga",
        btnReview: "Tasdiqlash",
        reviewTitle: "📋 Buyurtma",
        revProduct: "Mahsulot",
        revQty: "Miqdor",
        revPrice: "Narxi",
        revName: "Ism",
        revPhone: "Telefon",
        revAddress: "Manzil",
        revComment: "Izoh",
        deliveryFree: "Yetkazish bepul!",
        btnConfirm: "✅ Buyurtma berish",
        successTitle: "Buyurtma qabul qilindi!",
        successDesc: "Tez orada siz bilan bog'lanamiz 💧",
        placeholderAddress: "Manzilni kiriting...",
        placeholderName: "Ismingiz",
        placeholderPhone: "+998 __ ___ __ __",
        placeholderComment: "Qo'shimcha izoh..."
    },
    ru: {
        tagline: "Натуральная минеральная вода",
        badge: "🔥 Популярно",
        featureMineral: "Богата минералами",
        featureDelivery: "Бесплатная доставка",
        currency: "сум",
        quantity: "Количество:",
        total: "Итого:",
        btnNext: "Продолжить",
        formTitle: "📍 Данные для доставки",
        labelName: "Ваше имя",
        labelPhone: "Номер телефона",
        labelAddress: "Адрес",
        labelComment: "Комментарий (необязательно)",
        btnBack: "Назад",
        btnReview: "Проверить",
        reviewTitle: "📋 Ваш заказ",
        revProduct: "Товар",
        revQty: "Кол-во",
        revPrice: "Цена",
        revName: "Имя",
        revPhone: "Телефон",
        revAddress: "Адрес",
        revComment: "Комментарий",
        deliveryFree: "Доставка бесплатно!",
        btnConfirm: "✅ Оформить заказ",
        successTitle: "Заказ принят!",
        successDesc: "Мы свяжемся с вами в ближайшее время 💧",
        placeholderAddress: "Введите адрес...",
        placeholderName: "Ваше имя",
        placeholderPhone: "+998 __ ___ __ __",
        placeholderComment: "Дополнительный комментарий..."
    },
    en: {
        tagline: "Natural mineral water",
        badge: "🔥 Popular",
        featureMineral: "Rich in minerals",
        featureDelivery: "Free delivery",
        currency: "UZS",
        quantity: "Quantity:",
        total: "Total:",
        btnNext: "Continue",
        formTitle: "📍 Delivery Information",
        labelName: "Your Name",
        labelPhone: "Phone Number",
        labelAddress: "Address",
        labelComment: "Comment (optional)",
        btnBack: "Back",
        btnReview: "Review Order",
        reviewTitle: "📋 Order Summary",
        revProduct: "Product",
        revQty: "Quantity",
        revPrice: "Price",
        revName: "Name",
        revPhone: "Phone",
        revAddress: "Address",
        revComment: "Comment",
        deliveryFree: "Free delivery!",
        btnConfirm: "✅ Confirm Order",
        successTitle: "Order received!",
        successDesc: "We will contact you shortly 💧",
        placeholderAddress: "Enter address...",
        placeholderName: "Your name",
        placeholderPhone: "+998 __ ___ __ __",
        placeholderComment: "Any special requests..."
    }
};

// ── State Management ──────────────────────────────
let currentLang = tg.initDataUnsafe?.user?.language_code === 'ru' ? 'ru' : (tg.initDataUnsafe?.user?.language_code === 'uz' ? 'uz' : 'en');
let orderData = {
    quantity: 1,
    unitPrice: 20000,
    name: tg.initDataUnsafe?.user?.first_name || '',
    phone: '',
    address: '',
    latitude: null,
    longitude: null,
    comment: ''
};

let map, marker;

// ── DOM Elements ──────────────────────────────────
const steps = {
    indicator: document.querySelectorAll('.step-dot'),
    lines: document.querySelectorAll('.step-line'),
    s1: document.getElementById('step1'),
    s2: document.getElementById('step2'),
    s3: document.getElementById('step3')
};

// ── Initialization ────────────────────────────────
function init() {
    // Parse URL parameters for pre-filling (from bot)
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.has('name')) orderData.name = urlParams.get('name');
    if (urlParams.has('phone')) orderData.phone = urlParams.get('phone');

    applyLanguage(currentLang);
    setupEventListeners();
    updateUI();
    initMap();
}

function initMap() {
    // Default: Tashkent center
    const defaultPos = [41.3110, 69.2405];
    
    map = L.map('map', {
        center: defaultPos,
        zoom: 13,
        zoomControl: false
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap'
    }).addTo(map);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    // Initial marker
    marker = L.marker(defaultPos, { draggable: true }).addTo(map);

    // Geocoder (Search)
    const geocoder = L.Control.Geocoder.nominatim();
    const geocoderControl = L.Control.geocoder({
        geocoder: geocoder,
        defaultMarkGeocode: false,
        placeholder: translations[currentLang].placeholderAddress,
        collapsed: false,
        container: 'map-search-container'
    }).on('markgeocode', function(e) {
        const center = e.geocode.center;
        updateMarker(center, e.geocode.name);
        map.setView(center, 16);
    }).addTo(map);

    // Marker drag end event
    marker.on('dragend', function() {
        const pos = marker.getLatLng();
        reverseGeocode(pos);
    });

    // Map click event
    map.on('click', function(e) {
        updateMarker(e.latlng);
        reverseGeocode(e.latlng);
    });

    // Attempt auto-location
    autoLocate();
}

function updateMarker(latlng, address = null) {
    marker.setLatLng(latlng);
    orderData.latitude = latlng.lat;
    orderData.longitude = latlng.lng;
    
    if (address) {
        orderData.address = address;
        document.getElementById('addressDisplay').textContent = address;
        document.getElementById('addressDisplay').classList.add('valid');
    }
}

function reverseGeocode(latlng) {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latlng.lat}&lon=${latlng.lng}&zoom=18&addressdetails=1`;
    fetch(url)
        .then(res => res.json())
        .then(data => {
            const addr = data.display_name;
            updateMarker(latlng, addr);
        })
        .catch(err => console.error("Geocode error:", err));
}

function autoLocate() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const latlng = { lat: pos.coords.latitude, lng: pos.coords.longitude };
                updateMarker(latlng);
                map.setView(latlng, 16);
                reverseGeocode(latlng);
            },
            (err) => console.log("Location denied or error:", err),
            { enableHighAccuracy: true }
        );
    }
}

function applyLanguage(lang) {
    const t = translations[lang];
    document.getElementById('brandTagline').textContent = t.tagline;
    document.getElementById('productBadge').textContent = t.badge;
    document.getElementById('featureMineral').textContent = t.featureMineral;
    document.getElementById('featureDelivery').textContent = t.featureDelivery;
    document.getElementById('priceCurrency').textContent = t.currency;
    document.getElementById('quantityLabel').textContent = t.quantity;
    document.getElementById('totalLabel').textContent = t.total;
    document.getElementById('totalCurrency').textContent = t.currency;
    document.getElementById('btnNextText').textContent = t.btnNext;
    
    document.getElementById('formTitle').textContent = t.formTitle;
    document.getElementById('labelName').textContent = t.labelName;
    document.getElementById('labelPhone').textContent = t.labelPhone;
    document.getElementById('labelAddress').textContent = t.labelAddress;
    document.getElementById('labelComment').textContent = t.labelComment;
    document.getElementById('btnBackText').textContent = t.btnBack;
    document.getElementById('btnReviewText').textContent = t.btnReview;
    
    document.getElementById('inputName').placeholder = t.placeholderName;
    document.getElementById('inputPhone').placeholder = t.placeholderPhone;
    // Removed invalid inputAddress reference
    document.getElementById('inputComment').placeholder = t.placeholderComment;

    document.getElementById('reviewTitle').textContent = t.reviewTitle;
    document.getElementById('revProduct').textContent = t.revProduct;
    document.getElementById('revQtyLabel').textContent = t.revQty;
    document.getElementById('revPriceLabel').textContent = t.revPrice;
    document.getElementById('revNameLabel').textContent = t.revName;
    document.getElementById('revPhoneLabel').textContent = t.revPhone;
    document.getElementById('revAddressLabel').textContent = t.revAddress;
    document.getElementById('revCommentLabel').textContent = t.revComment;
    document.getElementById('revTotalLabel').textContent = t.total;
    document.getElementById('deliveryText').textContent = t.deliveryFree;
    document.getElementById('btnBackText2').textContent = t.btnBack;
    document.getElementById('btnConfirmText').textContent = t.btnConfirm;

    document.getElementById('successTitle').textContent = t.successTitle;
    document.getElementById('successDesc').textContent = t.successDesc;

    // Pre-fill name & phone if available from bot URL params or TG SDK
    if (orderData.name && !document.getElementById('inputName').value) {
        document.getElementById('inputName').value = orderData.name;
    }
    if (orderData.phone && !document.getElementById('inputPhone').value) {
        document.getElementById('inputPhone').value = orderData.phone;
    }
}

function setupEventListeners() {
    // Quantity buttons
    document.getElementById('qtyPlus').addEventListener('click', () => {
        orderData.quantity++;
        updateUI();
    });
    document.getElementById('qtyMinus').addEventListener('click', () => {
        if (orderData.quantity > 1) {
            orderData.quantity--;
            updateUI();
        }
    });

    // Step transitions
    document.getElementById('btnToStep2').addEventListener('click', () => goStep(2));
    document.getElementById('btnBackToStep1').addEventListener('click', () => goStep(1));
    document.getElementById('btnToStep3').addEventListener('click', () => {
        if (validateForm()) {
            populateReview();
            goStep(3);
        }
    });
    document.getElementById('btnBackToStep2').addEventListener('click', () => goStep(2));

    // Confirm button
    document.getElementById('btnConfirm').addEventListener('click', submitOrder);
}

function updateUI() {
    document.getElementById('qtyValue').textContent = orderData.quantity;
    const total = (orderData.quantity * orderData.unitPrice).toLocaleString();
    document.getElementById('totalPrice').innerHTML = `${total} <small>${translations[currentLang].currency}</small>`;
    
    // Disable minus if qty is 1
    document.getElementById('qtyMinus').disabled = orderData.quantity <= 1;
}

function goStep(num) {
    // Hide all steps
    steps.s1.classList.add('hidden');
    steps.s2.classList.add('hidden');
    steps.s3.classList.add('hidden');

    // Show target step
    steps[`s${num}`].classList.remove('hidden');

    // Update indicators
    steps.indicator.forEach((dot, idx) => {
        const stepIdx = idx + 1;
        dot.classList.remove('active', 'done');
        if (stepIdx < num) dot.classList.add('done');
        if (stepIdx === num) dot.classList.add('active');
    });

    steps.lines.forEach((line, idx) => {
        const lineIdx = idx + 1;
        line.classList.toggle('active', lineIdx < num);
    });

    window.scrollTo(0, 0);
}

function validateForm() {
    const nameInput = document.getElementById('inputName');
    const phoneInput = document.getElementById('inputPhone');
    const addressDisplay = document.getElementById('addressDisplay');
    
    let isValid = true;

    [nameInput, phoneInput].forEach(el => {
        el.classList.remove('error', 'shake');
        if (!el.value.trim()) {
            el.classList.add('error', 'shake');
            isValid = false;
        }
    });

    if (!orderData.latitude || !orderData.longitude || !orderData.address) {
        addressDisplay.classList.add('shake');
        isValid = false;
    }

    return isValid;
}

function populateReview() {
    orderData.name = document.getElementById('inputName').value.trim();
    orderData.phone = document.getElementById('inputPhone').value.trim();
    orderData.comment = document.getElementById('inputComment').value.trim();

    const t = translations[currentLang];
    document.getElementById('revQty').textContent = orderData.quantity;
    document.getElementById('revPrice').textContent = `${(orderData.quantity * orderData.unitPrice).toLocaleString()} ${t.currency}`;
    document.getElementById('revName').textContent = orderData.name;
    document.getElementById('revPhone').textContent = orderData.phone;
    document.getElementById('revAddress').textContent = orderData.address;
    document.getElementById('revTotal').textContent = `${(orderData.quantity * orderData.unitPrice).toLocaleString()} ${t.currency}`;

    const commentRow = document.getElementById('revCommentRow');
    if (orderData.comment) {
        document.getElementById('revComment').textContent = orderData.comment;
        commentRow.style.display = 'flex';
    } else {
        commentRow.style.display = 'none';
    }
}

async function submitOrder() {
    const btn = document.getElementById('btnConfirm');
    btn.disabled = true;
    btn.textContent = '...';

    const orderPayload = {
        action: 'order_submit',
        data: {
            ...orderData,
            total: orderData.quantity * orderData.unitPrice,
            timestamp: new Date().toISOString()
        }
    };

    try {
        // Send data back to Telegram bot
        tg.sendData(JSON.stringify(orderPayload));
        
        // Show success screen
        document.getElementById('successOverlay').classList.remove('hidden');
        
        // Telegram might close the app automatically after sendData,
        // but showing overlay for a moment for smooth UX.
        setTimeout(() => {
            tg.close();
        }, 3000);
    } catch (err) {
        console.error("Submit error:", err);
        btn.disabled = false;
        btn.textContent = translations[currentLang].btnConfirm;
        alert("Xatolik yuz berdi. Iltimos qaytadan urinib ko'ring.");
    }
}

// Start the app
init();
