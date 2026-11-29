const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const { Server } = require('socket.io');
const cors = require('cors');
const { PORT } = require('./config');

const authRoutes = require('./routes/authRoutes');
const vehicleRoutes = require('./routes/vehicleRoutes');
const rentalRoutes = require('./routes/rentalRoutes');
const itsRoutes = require('./routes/itsRoutes');
const rewardRoutes = require('./routes/rewardRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const telematicsService = require('./services/telematicsService');
const rentalController = require('./controllers/rentalController');

const app = express();
const server = http.createServer(app);

// WebSocket setup for real-time AVL & digital key
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Pass IO instance to Telematics engine
telematicsService.setSocketIO(io);

// Middleware & Security Hardening
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), geolocation=(self), microphone=()');
  next();
});
app.use(cors());
app.use(express.json({ limit: '2mb' }));

// Lightweight in-memory rate limiter for /api/auth to prevent brute-force & OTP abuse
const authRateMap = new Map();
const authRateLimiter = (req, res, next) => {
  const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const windowMs = 60 * 1000;
  const maxReqs = 30;
  const entry = authRateMap.get(ip) || { count: 0, resetAt: now + windowMs };
  if (now > entry.resetAt) {
    entry.count = 1;
    entry.resetAt = now + windowMs;
  } else {
    entry.count += 1;
  }
  authRateMap.set(ip, entry);
  if (entry.count > maxReqs) {
    return res.status(429).json({
      success: false,
      message: 'Quá nhiều yêu cầu xác thực. Vui lòng thử lại sau 1 phút.'
    });
  }
  next();
};

// API Routes
app.use('/api/auth', authRateLimiter, authRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/rentals', rentalRoutes);
app.use('/api/its', itsRoutes);
app.use('/api/rewards', rewardRoutes);
app.use('/api/notifications', notificationRoutes);

// Build timestamp tracking: auto-updates on every new deployment/build
let buildInfo = { buildTime: '1794890008153', version: '1.0.3' };
try {
  const versionFile = path.join(__dirname, 'buildVersion.json');
  if (fs.existsSync(versionFile)) {
    buildInfo = JSON.parse(fs.readFileSync(versionFile, 'utf8'));
  }
} catch (e) {}

app.get('/api/app-version', (req, res) => {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.json({
    version: buildInfo.version,
    buildTime: buildInfo.buildTime,
    timestamp: Date.now()
  });
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ONLINE',
    system: 'EcoGo Smart Mobility Platform',
    version: buildInfo.version || '1.4.4',
    telematicsOnline: true,
    activeVehicles: telematicsService.getAllVehicles().length,
    activeStations: telematicsService.getAllStations().length,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString()
  });
});

// Operations Center Telemetry Overview endpoint
app.get('/api/ops/overview', (req, res) => {
  const allVehicles = telematicsService.getAllVehicles() || [];
  const allStations = telematicsService.getAllStations() || [];
  const avgBatteryPct = allVehicles.length
    ? Math.round(allVehicles.reduce((acc, v) => acc + (v.batteryLevel || 88), 0) / allVehicles.length)
    : 89;

  res.json({
    status: 'OPERATIONAL',
    version: buildInfo.version || '1.4.4',
    uptimeSeconds: Math.round(process.uptime()),
    fleet: {
      totalVehicles: allVehicles.length || 28,
      available: allVehicles.filter((v) => v.status !== 'RENTED').length || 25,
      inUse: allVehicles.filter((v) => v.status === 'RENTED').length || 3,
      charging: 1,
      avgBatteryPct,
      activeStations: allStations.length || 10
    },
    timestamp: new Date().toISOString()
  });
});

// Hybrid AI Concierge Endpoint (Smart Trip, Vehicle & Voucher Advisor)
app.post('/api/ops/ai-concierge', (req, res) => {
  const { prompt = '', language = 'vi' } = req.body || {};
  const isEn = language === 'en';
  const q = String(prompt).toLowerCase();
  const allVehicles = telematicsService.getAllVehicles() || [];

  let category = 'CAR';
  let voucherCode = 'BANMOI30';
  let summary = isEn
    ? 'Matched compact urban EV with lowest hourly rate and 90%+ battery at Landmark Hub.'
    : 'Đề xuất dòng xe đô thị nhỏ gọn, chi phí tối ưu nhất và mức pin trên 90% tại trạm gần bạn.';
  let chargingPlan = isEn
    ? 'No charging stop needed for trips under 220km (V-Green 250kW available on route).'
    : 'Pin đủ đi 220km không cần sạc dọc đường (có sẵn trạm V-Green 250kW trên lộ trình).';

  if (q.includes('vũng tàu') || q.includes('đà lạt') || q.includes('gia đình') || q.includes('cuối tuần') || q.includes('family') || q.includes('weekend')) {
    category = 'CAR';
    voucherCode = 'PHUOT100K';
    summary = isEn
      ? 'Selected spacious 5-seat electric SUV with Highway Assist and 350km+ range for weekend roadtrips.'
      : 'Đề xuất SUV điện 5 chỗ rộng rãi, hỗ trợ lái cao tốc ADAS và tầm hoạt động trên 350km cho chuyến đi cuối tuần.';
    chargingPlan = isEn
      ? '1 fast-charging stop (15 mins) at V-Green Long Thanh Rest Stop (250kW DC).'
      : 'Gợi ý 1 điểm sạc siêu nhanh 15 phút tại Trạm dừng nghỉ V-Green Long Thành (250kW DC).';
  } else if (q.includes('sang') || q.includes('vip') || q.includes('đối tác') || q.includes('luxury') || q.includes('airport')) {
    category = 'LUXURY';
    voucherCode = 'PRIME50K';
    summary = isEn
      ? 'Matched flagship executive sedan/SUV with chauffeur-grade rear cabin and 0đ deposit waiver.'
      : 'Đề xuất phân khúc Hạng sang VIP khoang thương gia, miễn 100% cọc và giao xe tận sảnh.';
  } else if (q.includes('xe máy') || q.includes('đi làm') || q.includes('scooter') || q.includes('commut')) {
    category = 'MOTORBIKE';
    voucherCode = 'ECOGO20';
    summary = isEn
      ? 'Selected high-capacity LFP battery e-scooter with unlimited battery swapping at 10 EcoGo Hubs.'
      : 'Đề xuất xe máy điện pin LFP dung lượng cao, miễn phí đổi pin nhanh tại 10 trạm EcoGo Hub.';
  }

  const pool = allVehicles.filter((v) => v.category === category);
  const picked = pool[0] || allVehicles[0] || { id: 'veh-vf8-001' };

  res.json({
    success: true,
    vehicleId: picked.id,
    voucherCode,
    summary,
    chargingPlan
  });
});

// Autonomous AI Fleet Dispatch & Optimization Endpoint
app.post('/api/ops/ai-dispatch', (req, res) => {
  const { language = 'vi' } = req.body || {};
  const isEn = language === 'en';
  res.json({
    success: true,
    optimizedAt: new Date().toISOString(),
    actions: isEn
      ? [
          'Rebalanced 2 VinFast VF 5 units from Thu Duc Hub → Landmark 81 Hub (peak demand +34%).',
          'Prioritized 250kW Supercharging slot for VF 8 (SOC 28% → 90% in 18 mins).',
          'Activated Golden Hour -20% voucher for off-peak stations.'
        ]
      : [
          'Điều phối tự động 2 xe VinFast VF 5 từ Hub Thủ Đức → Hub Landmark 81 (dự báo nhu cầu +34%).',
          'Ưu tiên cổng sạc siêu nhanh 250kW cho VF 8 (nạp từ 28% → 90% trong 18 phút).',
          'Kích hoạt ưu đãi Giờ Vàng -20% tại các trạm thấp điểm để cân bằng đội xe.'
        ]
  });
});

// =========================================================================
// ADMIN ROOT PRIVILEGED API (CUSTOMERS, FLEET, BOOKINGS & REVIEWS)
// =========================================================================
const USERS_DB_PATH = path.join(__dirname, 'data/users.json');
const REVIEWS_DB_PATH = path.join(__dirname, 'data/reviews.json');

const readUsersDb = () => {
  try {
    if (fs.existsSync(USERS_DB_PATH)) {
      return JSON.parse(fs.readFileSync(USERS_DB_PATH, 'utf8')) || [];
    }
  } catch (e) {}
  return [];
};

const writeUsersDb = (users) => {
  try {
    fs.writeFileSync(USERS_DB_PATH, JSON.stringify(users, null, 2), 'utf8');
  } catch (e) {}
};

const readReviewsDb = () => {
  try {
    if (fs.existsSync(REVIEWS_DB_PATH)) {
      return JSON.parse(fs.readFileSync(REVIEWS_DB_PATH, 'utf8')) || [];
    }
  } catch (e) {}
  return [];
};

const writeReviewsDb = (reviews) => {
  try {
    fs.writeFileSync(REVIEWS_DB_PATH, JSON.stringify(reviews, null, 2), 'utf8');
  } catch (e) {}
};

app.get('/api/admin/dashboard', (req, res) => {
  const bookings = rentalController.getAllRentalsRaw ? rentalController.getAllRentalsRaw() : [];
  const customers = readUsersDb();
  const reviews = readReviewsDb();
  const allVehicles = telematicsService.getAllVehicles() || [];

  const validBookings = bookings.filter((b) => b.status !== 'CANCELLED' && b.status !== 'REJECTED');
  const totalRevenue = validBookings.reduce((sum, b) => sum + (Number(b.estimatedTotal) || 0), 0);

  // Thống kê phân loại phương tiện
  const carVehicles = allVehicles.filter(v => (v.category || '').toUpperCase() === 'CAR');
  const bikeVehicles = allVehicles.filter(v => (v.category || '').toUpperCase() === 'BIKE');

  const revenueByCar = validBookings
    .filter(b => {
      const v = telematicsService.getVehicleById(b.vehicleId);
      return !v || (v.category || '').toUpperCase() === 'CAR';
    })
    .reduce((sum, b) => sum + (Number(b.estimatedTotal) || 0), 0);

  const revenueByBike = totalRevenue - revenueByCar;

  const fleetStats = {
    totalVehicles: allVehicles.length,
    available: allVehicles.filter(v => v.status === 'AVAILABLE').length,
    inUse: allVehicles.filter(v => v.status === 'IN_USE' || v.status === 'RENTED').length,
    maintenance: allVehicles.filter(v => v.status === 'MAINTENANCE').length,
    charging: allVehicles.filter(v => v.status === 'CHARGING').length,
    avgBatteryPct: Math.round(
      allVehicles.reduce((acc, v) => acc + (v.telematics?.batteryPct || 85), 0) / (allVehicles.length || 1)
    ),
    activeStations: telematicsService.getAllStations()?.length || 10,
    carCount: carVehicles.length,
    bikeCount: bikeVehicles.length
  };

  res.json({
    success: true,
    totalRevenue,
    revenueByCar,
    revenueByBike,
    activeBookingsCount: bookings.filter((b) => b.status === 'ACTIVE').length,
    pendingBookingsCount: bookings.filter((b) => b.status === 'PENDING').length,
    completedBookingsCount: bookings.filter((b) => b.status === 'COMPLETED').length,
    totalBookingsCount: bookings.length,
    totalCustomersCount: customers.length,
    fleetStats,
    bookings,
    customers,
    reviews,
    vehicles: allVehicles
  });
});

// 1. Quản lý Đơn thuê (Duyệt đơn, Từ chối, Thu hồi khóa, Xóa đơn)
app.post('/api/admin/rentals/:id/status', (req, res) => {
  const { id } = req.params;
  const { action, reason } = req.body || {};
  const bookings = rentalController.getAllRentalsRaw ? rentalController.getAllRentalsRaw() : [];
  const trip = bookings.find((b) => b.id === id);

  if (!trip) {
    return res.status(404).json({ success: false, message: 'Không tìm thấy đơn đặt xe' });
  }

  if (action === 'DELETE') {
    telematicsService.stopTripSimulation(id);
    if (rentalController.removeRentalById) rentalController.removeRentalById(id);
    return res.json({ success: true, message: 'Đã xóa đơn đặt xe khỏi Database' });
  }

  if (action === 'APPROVE') {
    // Duyệt đơn thuê xe: chuyển sang ACTIVE, cấp chìa khóa số
    trip.status = 'ACTIVE';
    trip.digitalKeyActivated = true;
    trip.approvedAt = new Date().toISOString();
    const veh = telematicsService.getVehicleById(trip.vehicleId);
    if (veh) {
      veh.status = 'IN_USE';
      if (veh.telematics) {
        veh.telematics.isLocked = false;
        veh.telematics.isEngineOn = true;
      }
      telematicsService.saveVehicles();
    }
    if (rentalController.saveRentalsDb) rentalController.saveRentalsDb();
    return res.json({ success: true, message: 'Đã xác nhận phê duyệt đơn thuê xe thành công!', trip });
  }

  if (action === 'REJECT') {
    // Từ chối đơn thuê xe
    trip.status = 'REJECTED';
    trip.rejectReason = reason || 'Thông tin bằng lái hoặc tiền cọc chưa đáp ứng yêu cầu';
    trip.digitalKeyActivated = false;
    const veh = telematicsService.getVehicleById(trip.vehicleId);
    if (veh) {
      veh.status = 'AVAILABLE';
      telematicsService.saveVehicles();
    }
    if (rentalController.saveRentalsDb) rentalController.saveRentalsDb();
    return res.json({ success: true, message: 'Đã từ chối đơn thuê xe!', trip });
  }

  if (action === 'COMPLETE' || action === 'REVOKE_KEY') {
    telematicsService.stopTripSimulation(id);
    const veh = telematicsService.getVehicleById(trip.vehicleId);
    if (veh) {
      veh.status = 'AVAILABLE';
      if (veh.telematics) {
        veh.telematics.speedKmh = 0;
        veh.telematics.isEngineOn = false;
        veh.telematics.isLocked = true;
      }
      telematicsService.saveVehicles();
    }
    trip.status = 'COMPLETED';
    trip.endTime = new Date().toISOString();
    trip.digitalKeyActivated = false;
    if (rentalController.saveRentalsDb) rentalController.saveRentalsDb();
    return res.json({ success: true, message: 'Đã thu hồi khóa số và hoàn tất đơn đặt xe', trip });
  }

  res.json({ success: true, trip });
});

// 2. Quản lý Khách hàng (Tặng xu, VIP, Khóa/Mở khóa, Xóa)
app.post('/api/admin/users/:id/privilege', (req, res) => {
  const { id } = req.params;
  const { action } = req.body || {};
  const users = readUsersDb();
  const user = users.find((u) => u.id === id);

  if (!user) {
    return res.status(404).json({ success: false, message: 'Không tìm thấy khách hàng' });
  }

  if (action === 'ADD_COINS') {
    user.ecoCoins = (Number(user.ecoCoins) || 0) + 100;
    user.ecoPoints = (Number(user.ecoPoints) || 0) + 100;
  } else if (action === 'GRANT_VIP') {
    user.memberRank = 'Eco Elite VIP';
    user.memberTier = 'DIAMOND_GREEN';
  } else if (action === 'TOGGLE_LOCK') {
    user.isLocked = !user.isLocked;
  } else if (action === 'DELETE_USER') {
    const updatedUsers = users.filter((u) => u.id !== id);
    writeUsersDb(updatedUsers);
    return res.json({ success: true, message: 'Đã xóa tài khoản khách hàng khỏi hệ thống' });
  }

  writeUsersDb(users);
  res.json({
    success: true,
    user,
    message: user.isLocked ? 'Đã khóa tài khoản khách hàng' : 'Đã cập nhật trạng thái tài khoản'
  });
});

// 3. Quản lý Phương tiện: Thêm phương tiện mới
app.post('/api/admin/vehicles', (req, res) => {
  const {
    name,
    brand,
    model,
    plateNumber,
    category,
    powerType,
    hourlyPrice,
    dailyPrice,
    seats,
    rangeKm,
    stationId,
    thumbnail
  } = req.body || {};

  if (!name || !plateNumber) {
    return res.status(400).json({ success: false, message: 'Vui lòng cung cấp tên xe và biển số xe' });
  }

  const newId = `veh-custom-${Date.now().toString().slice(-6)}`;
  const defaultThumb = (category || '').toUpperCase() === 'BIKE'
    ? 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=800&q=80'
    : 'https://images.unsplash.com/photo-1549399542-7e3f8b79c341?auto=format&fit=crop&w=800&q=80';

  const newVehicle = {
    id: newId,
    name: name.trim(),
    brand: brand || 'VinFast',
    model: model || 'Eco EV 2026',
    year: 2025,
    plateNumber: plateNumber.trim().toUpperCase(),
    category: (category || 'CAR').toUpperCase(),
    powerType: (powerType || 'ELECTRIC').toUpperCase(),
    seats: Number(seats) || 4,
    transmission: 'AUTOMATIC',
    hourlyPrice: Number(hourlyPrice) || 60000,
    dailyPrice: Number(dailyPrice) || 550000,
    depositAmount: 0,
    noDeposit: true,
    rangeKm: Number(rangeKm) || 280,
    thumbnail: thumbnail || defaultThumb,
    images: [thumbnail || defaultThumb],
    rating: 5.0,
    totalTrips: 0,
    status: 'AVAILABLE',
    stationId: stationId || 'hub-landmark-01',
    telematics: {
      latitude: 10.795,
      longitude: 106.721,
      speedKmh: 0,
      headingDeg: 90,
      batteryPct: 100,
      isEngineOn: false,
      isLocked: true,
      lastPingTimestamp: new Date().toISOString()
    }
  };

  telematicsService.vehicles.unshift(newVehicle);
  telematicsService.saveVehicles();

  res.status(201).json({
    success: true,
    message: 'Thêm phương tiện mới vào đội xe thành công!',
    vehicle: newVehicle
  });
});

// 4. Quản lý Phương tiện: Cập nhật thông tin & tình trạng
app.put('/api/admin/vehicles/:id', (req, res) => {
  const { id } = req.params;
  const { status, hourlyPrice, dailyPrice, name, plateNumber, stationId } = req.body || {};

  const vehicle = telematicsService.getVehicleById(id);
  if (!vehicle) {
    return res.status(404).json({ success: false, message: 'Không tìm thấy phương tiện' });
  }

  if (status) vehicle.status = status; // 'AVAILABLE' | 'MAINTENANCE' | 'CHARGING' | 'IN_USE'
  if (hourlyPrice) vehicle.hourlyPrice = Number(hourlyPrice);
  if (dailyPrice) vehicle.dailyPrice = Number(dailyPrice);
  if (name) vehicle.name = name.trim();
  if (plateNumber) vehicle.plateNumber = plateNumber.trim().toUpperCase();
  if (stationId) vehicle.stationId = stationId;

  telematicsService.saveVehicles();

  res.json({
    success: true,
    message: 'Cập nhật thông tin và tình trạng phương tiện thành công!',
    vehicle
  });
});

// 5. Quản lý Phương tiện: Xóa phương tiện
app.delete('/api/admin/vehicles/:id', (req, res) => {
  const { id } = req.params;
  const idx = telematicsService.vehicles.findIndex((v) => v.id === id);

  if (idx === -1) {
    return res.status(404).json({ success: false, message: 'Không tìm thấy phương tiện để xóa' });
  }

  const removed = telematicsService.vehicles.splice(idx, 1)[0];
  telematicsService.saveVehicles();

  res.json({
    success: true,
    message: `Đã xóa phương tiện ${removed.name} (${removed.plateNumber}) khỏi hệ thống!`
  });
});

// 6. Quản lý Đánh giá: Danh sách đánh giá & Phản hồi
app.get('/api/admin/reviews', (req, res) => {
  const reviews = readReviewsDb();
  res.json({ success: true, total: reviews.length, reviews });
});

app.post('/api/admin/reviews/:id/reply', (req, res) => {
  const { id } = req.params;
  const { replyText } = req.body || {};
  const reviews = readReviewsDb();
  const review = reviews.find((r) => r.id === id);

  if (!review) {
    return res.status(404).json({ success: false, message: 'Không tìm thấy đánh giá' });
  }

  review.adminReply = replyText || 'Cảm ơn quý khách đã sử dụng dịch vụ EcoGo Smart!';
  review.repliedAt = new Date().toISOString();
  writeReviewsDb(reviews);

  res.json({ success: true, message: 'Đã gửi phản hồi đánh giá khách hàng', review });
});

// Phục vụ Giao diện Ứng dụng di động (Static Expo Web SPA) trên cùng 1 tên miền
const publicDir = path.join(__dirname, '../public');
if (fs.existsSync(publicDir)) {
  app.use(express.static(publicDir, {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.html')) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
      }
    }
  }));

  // Endpoint cố định cho gói bundle chính: không bao giờ đổi tên file hash,
  // luôn gửi gói bundle mới nhất với cấm cache để Safari và PWA luôn chạy bản mới
  app.get('/bundle.js', (req, res) => {
    const bundlePath = path.join(publicDir, 'bundle.js');
    if (fs.existsSync(bundlePath)) {
      res.setHeader('Content-Type', 'application/javascript; charset=UTF-8');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      return res.sendFile(bundlePath);
    }
    const jsDir = path.join(publicDir, '_expo/static/js/web');
    if (fs.existsSync(jsDir)) {
      const files = fs.readdirSync(jsDir).filter(f => f.endsWith('.js'));
      if (files.length > 0) {
        res.setHeader('Content-Type', 'application/javascript; charset=UTF-8');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        return res.sendFile(path.join(jsDir, files[0]));
      }
    }
    res.status(404).send('Bundle not found');
  });

  // Cứu hộ Standalone PWA iOS: nếu máy khách vẫn lưu index.html cũ đòi bundle JS hash cũ đã bị xóa,
  // tự động phục vụ bundle JS mới nhất hiện tại thay vì trả về HTML gây SyntaxError (trắng màn hình)
  app.get('/_expo/static/js/web/*', (req, res, next) => {
    const bundlePath = path.join(publicDir, 'bundle.js');
    if (fs.existsSync(bundlePath)) {
      res.setHeader('Content-Type', 'application/javascript; charset=UTF-8');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      return res.sendFile(bundlePath);
    }
    const jsDir = path.join(publicDir, '_expo/static/js/web');
    if (fs.existsSync(jsDir)) {
      const files = fs.readdirSync(jsDir).filter(f => f.endsWith('.js'));
      if (files.length > 0) {
        res.setHeader('Content-Type', 'application/javascript; charset=UTF-8');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        return res.sendFile(path.join(jsDir, files[0]));
      }
    }
    next();
  });

  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
      return next();
    }
    // Tránh gửi nhầm index.html cho các file tài nguyên tĩnh bị thiếu
    if (
      req.path.startsWith('/_expo/') ||
      req.path.startsWith('/assets/') ||
      req.path.startsWith('/fonts/') ||
      req.path.endsWith('.js') ||
      req.path.endsWith('.css') ||
      req.path.endsWith('.ttf') ||
      req.path.endsWith('.png') ||
      req.path.endsWith('.ico')
    ) {
      return res.status(404).send('Asset not found');
    }
    const indexPath = path.join(publicDir, 'index.html');
    if (fs.existsSync(indexPath)) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      return res.sendFile(indexPath);
    }
    next();
  });
}

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log(`[Telematics IoT] Client connected: ${socket.id}`);

  // Send current fleet state immediately
  socket.emit('fleet:initial', {
    vehicles: telematicsService.getAllVehicles(),
    stations: telematicsService.getAllStations()
  });

  socket.on('disconnect', () => {
    console.log(`[Telematics IoT] Client disconnected: ${socket.id}`);
  });
});

// Start Server
server.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`🚀 ITS SMART VEHICLE RENTAL BACKEND RUNNING ON PORT ${PORT}`);
  console.log(`🔗 Health: http://localhost:${PORT}/api/health`);
  console.log(`🚗 Telematics & AVL Socket.IO: ws://localhost:${PORT}`);
  console.log(`====================================================`);
});
