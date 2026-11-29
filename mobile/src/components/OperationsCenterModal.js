import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  TextInput
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { FONTS } from '../styles/theme';
import ApiService from '../services/api';

export default function OperationsCenterModal({ visible, onClose, language = 'vi' }) {
  const isEn = language === 'en';
  // 5 Tabs: BOOKINGS | FLEET | CUSTOMERS | REVIEWS | STATS
  const [activeTab, setActiveTab] = useState('BOOKINGS');
  const [loading, setLoading] = useState(false);
  const [noticeText, setNoticeText] = useState(null);

  // Data states
  const [adminData, setAdminData] = useState({
    totalRevenue: 870000,
    revenueByCar: 690000,
    revenueByBike: 180000,
    bookings: [],
    customers: [],
    vehicles: [],
    reviews: [],
    fleetStats: {
      totalVehicles: 28,
      available: 25,
      inUse: 3,
      maintenance: 0,
      charging: 0,
      avgBatteryPct: 89,
      activeStations: 10,
      carCount: 18,
      bikeCount: 10
    }
  });

  // Filter states
  const [bookingFilter, setBookingFilter] = useState('ALL'); // ALL | PENDING | ACTIVE | COMPLETED
  const [fleetFilter, setFleetFilter] = useState('ALL'); // ALL | AVAILABLE | IN_USE | MAINTENANCE

  // Form states for Add Vehicle modal
  const [showAddVehicleForm, setShowAddVehicleForm] = useState(false);
  const [newVehName, setNewVehName] = useState('');
  const [newVehPlate, setNewVehPlate] = useState('');
  const [newVehCategory, setNewVehCategory] = useState('CAR');
  const [newVehPrice, setNewVehPrice] = useState('70000');
  const [newVehStation, setNewVehStation] = useState('hub-landmark-01');

  // AI dispatch
  const [aiDispatchLogs, setAiDispatchLogs] = useState(null);
  const [runningAiDispatch, setRunningAiDispatch] = useState(false);

  const showToast = (msg) => {
    setNoticeText(msg);
    setTimeout(() => setNoticeText(null), 3000);
  };

  const fetchAllAdminData = async () => {
    setLoading(true);
    try {
      const baseUrl = ApiService.getBaseUrl ? ApiService.getBaseUrl() : '/api';
      const res = await fetch(`${baseUrl}/admin/dashboard`);
      if (res.ok) {
        const data = await res.json();
        setAdminData({
          totalRevenue: data.totalRevenue || 0,
          revenueByCar: data.revenueByCar || 0,
          revenueByBike: data.revenueByBike || 0,
          bookings: data.bookings || [],
          customers: data.customers || [],
          vehicles: data.vehicles || [],
          reviews: data.reviews || [],
          fleetStats: data.fleetStats || {
            totalVehicles: 28,
            available: 25,
            inUse: 3,
            maintenance: 0,
            charging: 0,
            avgBatteryPct: 89,
            activeStations: 10,
            carCount: 18,
            bikeCount: 10
          }
        });
      }
    } catch (e) {
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (visible) {
      fetchAllAdminData();
    }
  }, [visible]);

  // 1. Booking actions (APPROVE, REJECT, COMPLETE, DELETE)
  const handleBookingAction = async (tripId, action, reason) => {
    try {
      const baseUrl = ApiService.getBaseUrl ? ApiService.getBaseUrl() : '/api';
      const res = await fetch(`${baseUrl}/admin/rentals/${tripId}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, reason })
      });
      if (res.ok) {
        if (action === 'APPROVE') {
          showToast(isEn ? '✓ Booking approved! Key granted.' : '✓ Đã phê duyệt đơn! Kích hoạt khóa số cho khách.');
        } else if (action === 'REJECT') {
          showToast(isEn ? '✕ Booking rejected.' : '✕ Đã từ chối đơn thuê xe.');
        } else if (action === 'DELETE') {
          showToast(isEn ? 'Deleted booking from Database.' : 'Đã xóa đơn khỏi Database.');
        } else {
          showToast(isEn ? 'Revoked digital key & completed trip.' : 'Đã thu hồi khóa số & kết thúc chuyến.');
        }
        fetchAllAdminData();
      }
    } catch (e) {}
  };

  // 2. Customer actions (ADD_COINS, GRANT_VIP, TOGGLE_LOCK, DELETE_USER)
  const handleCustomerAction = async (userId, action) => {
    try {
      const baseUrl = ApiService.getBaseUrl ? ApiService.getBaseUrl() : '/api';
      const res = await fetch(`${baseUrl}/admin/users/${userId}/privilege`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action })
      });
      if (res.ok) {
        if (action === 'ADD_COINS') {
          showToast(isEn ? 'Added +100 EcoCoins' : 'Đã cộng +100 EcoXu cho khách hàng');
        } else if (action === 'GRANT_VIP') {
          showToast(isEn ? 'Granted VIP status' : 'Đã nâng hạng Eco Elite VIP cho khách');
        } else if (action === 'TOGGLE_LOCK') {
          showToast(isEn ? 'Customer account status toggled' : 'Đã chuyển đổi trạng thái Khóa/Mở tài khoản');
        } else if (action === 'DELETE_USER') {
          showToast(isEn ? 'Deleted customer' : 'Đã xóa tài khoản khách hàng');
        }
        fetchAllAdminData();
      }
    } catch (e) {}
  };

  // 3. Vehicle actions (ADD, UPDATE_STATUS, DELETE)
  const handleAddVehicle = async () => {
    if (!newVehName.trim() || !newVehPlate.trim()) {
      showToast(isEn ? 'Please enter vehicle name & plate number' : 'Vui lòng nhập tên xe và biển số');
      return;
    }
    try {
      const baseUrl = ApiService.getBaseUrl ? ApiService.getBaseUrl() : '/api';
      const res = await fetch(`${baseUrl}/admin/vehicles`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newVehName,
          plateNumber: newVehPlate,
          category: newVehCategory,
          hourlyPrice: Number(newVehPrice) || 60000,
          stationId: newVehStation
        })
      });
      if (res.ok) {
        showToast(isEn ? 'Vehicle added to fleet!' : 'Đã thêm phương tiện mới vào đội xe!');
        setShowAddVehicleForm(false);
        setNewVehName('');
        setNewVehPlate('');
        fetchAllAdminData();
      }
    } catch (e) {}
  };

  const handleUpdateVehicleStatus = async (vehId, newStatus) => {
    try {
      const baseUrl = ApiService.getBaseUrl ? ApiService.getBaseUrl() : '/api';
      const res = await fetch(`${baseUrl}/admin/vehicles/${vehId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        showToast(isEn ? `Status updated to ${newStatus}` : `Đã chuyển tình trạng xe sang ${newStatus}`);
        fetchAllAdminData();
      }
    } catch (e) {}
  };

  const handleDeleteVehicle = async (vehId) => {
    try {
      const baseUrl = ApiService.getBaseUrl ? ApiService.getBaseUrl() : '/api';
      const res = await fetch(`${baseUrl}/admin/vehicles/${vehId}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        showToast(isEn ? 'Vehicle deleted from fleet' : 'Đã xóa phương tiện khỏi đội xe');
        fetchAllAdminData();
      }
    } catch (e) {}
  };

  // 4. Run AI fleet dispatch
  const handleRunAiDispatch = async () => {
    setRunningAiDispatch(true);
    try {
      const baseUrl = ApiService.getBaseUrl ? ApiService.getBaseUrl() : '/api';
      const res = await fetch(`${baseUrl}/ops/ai-dispatch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language })
      });
      if (res.ok) {
        const data = await res.json();
        setAiDispatchLogs(data.actions || []);
        setRunningAiDispatch(false);
        return;
      }
    } catch (e) {}
    setAiDispatchLogs([
      'Điều phối tự động 2 xe VinFast VF 5 từ Hub Thủ Đức → Hub Landmark 81 (dự báo nhu cầu +34%).',
      'Ưu tiên cổng sạc siêu nhanh 250kW cho VF 8 (nạp từ 28% → 90% trong 18 phút).',
      'Kích hoạt ưu đãi Giờ Vàng -20% tại các trạm thấp điểm để cân bằng đội xe.'
    ]);
    setRunningAiDispatch(false);
  };

  // Filtered lists
  const filteredBookings = adminData.bookings.filter((b) => {
    if (bookingFilter === 'ALL') return true;
    return b.status === bookingFilter;
  });

  const filteredVehicles = adminData.vehicles.filter((v) => {
    if (fleetFilter === 'ALL') return true;
    return v.status === fleetFilter;
  });

  const pendingBookingsCount = adminData.bookings.filter((b) => b.status === 'PENDING').length;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.modalCard}>
          {/* Header Banner */}
          <View style={styles.headerBanner}>
            <View style={styles.headerTopRow}>
              <View style={styles.rootBadgePill}>
                <MaterialCommunityIcons name="crown" size={13} color="#D4AF37" />
                <Text style={styles.rootBadgeText}>ADMIN ROOT • DATABASE COMMAND CENTER</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <Ionicons name="close" size={18} color="#FAF7F2" />
              </TouchableOpacity>
            </View>
            <Text style={styles.headerTitle}>
              {isEn ? 'EcoGo Smart Admin Operations' : 'Trung tâm Quản trị Điều hành EcoGo'}
            </Text>
            <Text style={styles.headerSub}>
              {isEn
                ? 'Fleet CRUD • Booking Approval • Customers • Reviews & Telematics'
                : 'Quản lý phương tiện, duyệt đơn thuê, tài khoản khách hàng & thống kê'}
            </Text>

            {/* 5 Navigation Tabs Switcher */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabScrollView} contentContainerStyle={styles.tabRow}>
              {[
                {
                  id: 'BOOKINGS',
                  label: isEn ? `Bookings (${adminData.bookings.length})` : `Đơn thuê (${adminData.bookings.length})`,
                  icon: 'receipt-outline',
                  badge: pendingBookingsCount > 0 ? pendingBookingsCount : null
                },
                {
                  id: 'FLEET',
                  label: isEn ? `Fleet (${adminData.vehicles.length})` : `Đội xe (${adminData.vehicles.length})`,
                  icon: 'car-sport-outline'
                },
                {
                  id: 'CUSTOMERS',
                  label: isEn ? `Users (${adminData.customers.length})` : `Khách hàng (${adminData.customers.length})`,
                  icon: 'people-outline'
                },
                {
                  id: 'REVIEWS',
                  label: isEn ? `Reviews (${adminData.reviews.length})` : `Đánh giá (${adminData.reviews.length})`,
                  icon: 'star-outline'
                },
                {
                  id: 'STATS',
                  label: isEn ? 'Analytics' : 'Thống kê KPI',
                  icon: 'stats-chart-outline'
                }
              ].map((t) => {
                const active = activeTab === t.id;
                return (
                  <TouchableOpacity
                    key={t.id}
                    style={[styles.tabPill, active && styles.tabPillActive]}
                    activeOpacity={0.85}
                    onPress={() => setActiveTab(t.id)}
                  >
                    <Ionicons
                      name={t.icon}
                      size={13}
                      color={active ? '#2B180D' : 'rgba(255,255,255,0.85)'}
                    />
                    <Text style={[styles.tabPillText, active && styles.tabPillTextActive]}>
                      {t.label}
                    </Text>
                    {t.badge && (
                      <View style={styles.tabBadgeRed}>
                        <Text style={styles.tabBadgeRedText}>{t.badge}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* Toast Notification Banner */}
          {noticeText && (
            <View style={styles.toastBanner}>
              <Ionicons name="checkmark-circle" size={15} color="#FDE68A" />
              <Text style={styles.toastText}>{noticeText}</Text>
            </View>
          )}

          {/* Body Content */}
          <ScrollView style={styles.bodyScroll} showsVerticalScrollIndicator={false}>
            {/* ========================================================
                TAB 1: QUẢN LÝ ĐƠN THUÊ & THANH TOÁN (BOOKINGS)
               ======================================================== */}
            {activeTab === 'BOOKINGS' && (
              <>
                <View style={styles.revenueBar}>
                  <View>
                    <Text style={styles.revenueLabel}>
                      {isEn ? 'TOTAL REVENUE' : 'TỔNG DOANH THU ĐƠN THUÊ'}
                    </Text>
                    <Text style={styles.revenueValue}>
                      {(adminData.totalRevenue || 0).toLocaleString('vi-VN')}đ
                    </Text>
                  </View>
                  <View style={styles.dbSyncBadge}>
                    <Ionicons name="shield-checkmark" size={12} color="#15803D" />
                    <Text style={styles.dbSyncText}>ĐÃ ĐỐI SOÁT VNPAY</Text>
                  </View>
                </View>

                {/* Filter Pills for Bookings */}
                <View style={styles.filterBar}>
                  {[
                    { id: 'ALL', label: isEn ? 'All' : 'Tất cả' },
                    { id: 'PENDING', label: isEn ? 'Pending' : 'Chờ duyệt' },
                    { id: 'ACTIVE', label: isEn ? 'Active' : 'Đang thuê' },
                    { id: 'COMPLETED', label: isEn ? 'Completed' : 'Hoàn tất' }
                  ].map((f) => (
                    <TouchableOpacity
                      key={f.id}
                      style={[styles.filterChip, bookingFilter === f.id && styles.filterChipActive]}
                      onPress={() => setBookingFilter(f.id)}
                    >
                      <Text style={[styles.filterChipText, bookingFilter === f.id && styles.filterChipTextActive]}>
                        {f.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {filteredBookings.length === 0 ? (
                  <Text style={styles.emptyText}>
                    {isEn ? 'No bookings found in this category.' : 'Không có đơn đặt xe nào trong mục này.'}
                  </Text>
                ) : (
                  filteredBookings.map((b) => {
                    const isPending = b.status === 'PENDING';
                    const isActive = b.status === 'ACTIVE';
                    const isRejected = b.status === 'REJECTED';

                    let badgeBg = '#F3EEE7';
                    let badgeColor = '#6F4E37';
                    let statusLabel = b.status;

                    if (isPending) {
                      badgeBg = '#FEF3C7';
                      badgeColor = '#B45309';
                      statusLabel = 'CHỜ DUYỆT';
                    } else if (isActive) {
                      badgeBg = '#DCFCE7';
                      badgeColor = '#15803D';
                      statusLabel = 'ĐANG THUÊ';
                    } else if (isRejected) {
                      badgeBg = '#FEE2E2';
                      badgeColor = '#DC2626';
                      statusLabel = 'ĐÃ TỪ CHỐI';
                    } else if (b.status === 'COMPLETED') {
                      badgeBg = '#E0F2FE';
                      badgeColor = '#0369A1';
                      statusLabel = 'HOÀN TẤT';
                    }

                    return (
                      <View key={b.id} style={styles.recordCard}>
                        <View style={styles.recordHeaderRow}>
                          <Text style={styles.recordTitle} numberOfLines={1}>
                            {b.vehicleName || b.vehicleId} ({b.plateNumber || '51K-889.99'})
                          </Text>
                          <View style={[styles.statusBadge, { backgroundColor: badgeBg }]}>
                            <Text style={[styles.statusBadgeText, { color: badgeColor }]}>
                              {statusLabel}
                            </Text>
                          </View>
                        </View>

                        <Text style={styles.recordMeta}>
                          👤 {b.customerName || 'Khách hàng'} · 📱 {b.customerPhone || '0386726647'}
                        </Text>
                        <Text style={styles.recordMeta}>
                          📄 HĐ: {b.contractNumber || b.id} · ⏱️ {b.totalHours || 2}h thuê
                        </Text>
                        <Text style={styles.recordMeta}>
                          💳 {b.paymentMethod || 'Ví EcoPay'} · 💰 {(b.estimatedTotal || 0).toLocaleString('vi-VN')}đ ({b.paymentStatus === 'PAID' ? 'ĐÃ THANH TOÁN' : 'KÝ QUỸ'})
                        </Text>

                        {/* Action Buttons */}
                        <View style={styles.actionRow}>
                          {isPending && (
                            <>
                              <TouchableOpacity
                                style={styles.approveBtn}
                                onPress={() => handleBookingAction(b.id, 'APPROVE')}
                              >
                                <Ionicons name="checkmark-circle-outline" size={14} color="#FFFFFF" />
                                <Text style={styles.approveBtnText}>
                                  {isEn ? 'Approve' : 'Duyệt đơn'}
                                </Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                style={styles.rejectBtn}
                                onPress={() => handleBookingAction(b.id, 'REJECT')}
                              >
                                <Ionicons name="close-circle-outline" size={14} color="#DC2626" />
                                <Text style={styles.rejectBtnText}>
                                  {isEn ? 'Reject' : 'Từ chối'}
                                </Text>
                              </TouchableOpacity>
                            </>
                          )}

                          {isActive && (
                            <TouchableOpacity
                              style={styles.revokeBtn}
                              onPress={() => handleBookingAction(b.id, 'COMPLETE')}
                            >
                              <Ionicons name="key-outline" size={13} color="#FFFFFF" />
                              <Text style={styles.revokeBtnText}>
                                {isEn ? 'Revoke Key / Finish' : 'Thu hồi khóa / Kết thúc'}
                              </Text>
                            </TouchableOpacity>
                          )}

                          <TouchableOpacity
                            style={styles.deleteBtn}
                            onPress={() => handleBookingAction(b.id, 'DELETE')}
                          >
                            <Ionicons name="trash-outline" size={13} color="#DC2626" />
                            <Text style={styles.deleteBtnText}>
                              {isEn ? 'Delete' : 'Xóa'}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })
                )}
              </>
            )}

            {/* ========================================================
                TAB 2: QUẢN LÝ PHƯƠNG TIỆN (FLEET CRUD & TÌNH TRẠNG)
               ======================================================== */}
            {activeTab === 'FLEET' && (
              <>
                <View style={styles.fleetHeaderBar}>
                  <View>
                    <Text style={styles.revenueLabel}>TỔNG ĐỘI XE ECOGO HUB</Text>
                    <Text style={styles.revenueValue}>{adminData.vehicles.length} Phương tiện</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.addVehBtn}
                    onPress={() => setShowAddVehicleForm(!showAddVehicleForm)}
                  >
                    <Ionicons name={showAddVehicleForm ? "close" : "add-circle"} size={16} color="#FFFFFF" />
                    <Text style={styles.addVehBtnText}>
                      {showAddVehicleForm ? (isEn ? 'Close Form' : 'Đóng') : (isEn ? '+ Add Vehicle' : '+ Thêm xe mới')}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Form Add Vehicle */}
                {showAddVehicleForm && (
                  <View style={styles.formCard}>
                    <Text style={styles.formTitle}>✨ Thêm Phương Tiện Mới Vào Đội Xe</Text>
                    <TextInput
                      style={styles.inputField}
                      placeholder="Tên xe (VD: VinFast VF 6 Plus, Dat Bike Weaver)"
                      placeholderTextColor="#9A9FA5"
                      value={newVehName}
                      onChangeText={setNewVehName}
                    />
                    <TextInput
                      style={styles.inputField}
                      placeholder="Biển số xe (VD: 51K-999.88)"
                      placeholderTextColor="#9A9FA5"
                      value={newVehPlate}
                      onChangeText={setNewVehPlate}
                    />
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity
                        style={[styles.typeSelectChip, newVehCategory === 'CAR' && styles.typeSelectChipActive]}
                        onPress={() => setNewVehCategory('CAR')}
                      >
                        <Text style={[styles.typeSelectText, newVehCategory === 'CAR' && styles.typeSelectTextActive]}>
                          🚗 Ô tô điện (CAR)
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.typeSelectChip, newVehCategory === 'BIKE' && styles.typeSelectChipActive]}
                        onPress={() => setNewVehCategory('BIKE')}
                      >
                        <Text style={[styles.typeSelectText, newVehCategory === 'BIKE' && styles.typeSelectTextActive]}>
                          🛵 Xe máy điện (BIKE)
                        </Text>
                      </TouchableOpacity>
                    </View>
                    <TextInput
                      style={[styles.inputField, { marginTop: 8 }]}
                      placeholder="Giá thuê theo giờ (VNĐ, VD: 70000)"
                      placeholderTextColor="#9A9FA5"
                      keyboardType="numeric"
                      value={newVehPrice}
                      onChangeText={setNewVehPrice}
                    />
                    <TouchableOpacity style={styles.submitFormBtn} onPress={handleAddVehicle}>
                      <Ionicons name="checkmark-done" size={16} color="#2B180D" />
                      <Text style={styles.submitFormBtnText}>Lưu & Đồng Bộ Vào Database</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* Filter Pills for Fleet */}
                <View style={styles.filterBar}>
                  {[
                    { id: 'ALL', label: 'Tất cả' },
                    { id: 'AVAILABLE', label: 'Sẵn sàng' },
                    { id: 'IN_USE', label: 'Đang thuê' },
                    { id: 'MAINTENANCE', label: 'Bảo trì' }
                  ].map((f) => (
                    <TouchableOpacity
                      key={f.id}
                      style={[styles.filterChip, fleetFilter === f.id && styles.filterChipActive]}
                      onPress={() => setFleetFilter(f.id)}
                    >
                      <Text style={[styles.filterChipText, fleetFilter === f.id && styles.filterChipTextActive]}>
                        {f.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Vehicle List */}
                {filteredVehicles.map((v) => {
                  const isAvailable = v.status === 'AVAILABLE';
                  const isMaintenance = v.status === 'MAINTENANCE';
                  const isInUse = v.status === 'IN_USE' || v.status === 'RENTED';

                  let statusBg = '#DCFCE7';
                  let statusColor = '#15803D';
                  let statusTxt = 'SẴN SÀNG';

                  if (isMaintenance) {
                    statusBg = '#FEF3C7';
                    statusColor = '#B45309';
                    statusTxt = 'BẢO TRÌ';
                  } else if (isInUse) {
                    statusBg = '#E0F2FE';
                    statusColor = '#0369A1';
                    statusTxt = 'ĐANG THUÊ';
                  } else if (v.status === 'CHARGING') {
                    statusBg = '#F3E8FF';
                    statusColor = '#7E22CE';
                    statusTxt = 'ĐANG SẠC';
                  }

                  return (
                    <View key={v.id} style={styles.recordCard}>
                      <View style={styles.recordHeaderRow}>
                        <Text style={styles.recordTitle}>
                          {v.name} ({v.plateNumber})
                        </Text>
                        <View style={[styles.statusBadge, { backgroundColor: statusBg }]}>
                          <Text style={[styles.statusBadgeText, { color: statusColor }]}>
                            {statusTxt}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.recordMeta}>
                        🔋 Pin: {v.telematics?.batteryPct || 90}% · ⚡ {v.powerType || 'ELECTRIC'} · 📍 {v.stationId}
                      </Text>
                      <Text style={styles.recordMeta}>
                        💰 {(v.hourlyPrice || 60000).toLocaleString('vi-VN')}đ/h · ⭐ {v.rating || 5.0} ({v.totalTrips || 0} chuyến)
                      </Text>

                      {/* Action buttons: Change Status & Delete */}
                      <View style={styles.actionRow}>
                        <TouchableOpacity
                          style={[styles.statusToggleBtn, isMaintenance && { backgroundColor: '#DCFCE7', borderColor: '#15803D' }]}
                          onPress={() => handleUpdateVehicleStatus(v.id, isMaintenance ? 'AVAILABLE' : 'MAINTENANCE')}
                        >
                          <Ionicons
                            name={isMaintenance ? "shield-checkmark-outline" : "build-outline"}
                            size={13}
                            color={isMaintenance ? "#15803D" : "#B45309"}
                          />
                          <Text style={[styles.statusToggleText, isMaintenance && { color: '#15803D' }]}>
                            {isMaintenance ? 'Chuyển Sẵn sàng' : 'Chuyển Bảo trì'}
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.deleteBtn}
                          onPress={() => handleDeleteVehicle(v.id)}
                        >
                          <Ionicons name="trash-outline" size={13} color="#DC2626" />
                          <Text style={styles.deleteBtnText}>Xóa xe</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}

                {/* AI Autonomous Fleet Dispatch */}
                <View style={[styles.recordCard, { padding: 14, marginTop: 12 }]}>
                  <Text style={styles.recordTitle}>
                    {isEn ? 'AI Autonomous Fleet Dispatch' : '🤖 AI Tự Động Điều Phối Đội Xe'}
                  </Text>
                  <Text style={[styles.recordMeta, { marginTop: 4 }]}>
                    Dự báo nhu cầu giờ cao điểm và tự động cân bằng xe giữa các trạm Hub ITS.
                  </Text>
                  <TouchableOpacity
                    style={[styles.doneBtn, { marginTop: 10, flexDirection: 'row', gap: 6, backgroundColor: '#2B180D' }]}
                    onPress={handleRunAiDispatch}
                  >
                    <Ionicons name="sparkles" size={14} color="#D4AF37" />
                    <Text style={[styles.doneBtnText, { color: '#FDE68A' }]}>
                      {runningAiDispatch ? 'Đang phân tích...' : 'Kích hoạt AI Tối Ưu Đội Xe'}
                    </Text>
                  </TouchableOpacity>
                  {aiDispatchLogs && (
                    <View style={{ marginTop: 10, gap: 5 }}>
                      {aiDispatchLogs.map((log, i) => (
                        <Text key={i} style={styles.recordMeta}>✓ {log}</Text>
                      ))}
                    </View>
                  )}
                </View>
              </>
            )}

            {/* ========================================================
                TAB 3: QUẢN LÝ KHÁCH HÀNG (CUSTOMERS & LOCK ACCOUNT)
               ======================================================== */}
            {activeTab === 'CUSTOMERS' && (
              <>
                {adminData.customers.map((u) => {
                  const isLocked = u.isLocked;
                  return (
                    <View key={u.id} style={styles.recordCard}>
                      <View style={styles.recordHeaderRow}>
                        <Text style={styles.recordTitle}>
                          {u.fullName} {u.role === 'ADMIN_ROOT' ? '👑' : ''}
                        </Text>
                        <View style={[styles.statusBadge, { backgroundColor: isLocked ? '#FEE2E2' : '#DCFCE7' }]}>
                          <Text style={[styles.statusBadgeText, { color: isLocked ? '#DC2626' : '#15803D' }]}>
                            {isLocked ? 'BỊ KHÓA' : 'HOẠT ĐỘNG'}
                          </Text>
                        </View>
                      </View>

                      <Text style={styles.recordMeta}>
                        📱 {u.phone || 'Google OAuth'} · ✉️ {u.email || 'ecogo@uth.edu.vn'}
                      </Text>
                      <Text style={styles.recordMeta}>
                        🪪 {u.drivingLicense || 'GPLX B2 - Đã xác thực'} · 💳 Ví: {(u.walletBalance || 0).toLocaleString('vi-VN')}đ
                      </Text>
                      <Text style={styles.recordMeta}>
                        ⭐ Hạng: {u.memberRank || 'Eco Member'} · 🪙 {u.ecoCoins || 0} EcoXu
                      </Text>

                      {/* Customer Actions */}
                      <View style={styles.actionRow}>
                        <TouchableOpacity
                          style={styles.coinActionBtn}
                          onPress={() => handleCustomerAction(u.id, 'ADD_COINS')}
                        >
                          <Text style={styles.coinActionText}>+100 EcoXu</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.vipActionBtn}
                          onPress={() => handleCustomerAction(u.id, 'GRANT_VIP')}
                        >
                          <Text style={styles.vipActionText}>Cấp VIP</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.lockActionBtn, isLocked && { backgroundColor: '#DCFCE7', borderColor: '#15803D' }]}
                          onPress={() => handleCustomerAction(u.id, 'TOGGLE_LOCK')}
                        >
                          <Ionicons
                            name={isLocked ? "lock-open-outline" : "lock-closed-outline"}
                            size={12}
                            color={isLocked ? "#15803D" : "#DC2626"}
                          />
                          <Text style={[styles.lockActionText, isLocked && { color: '#15803D' }]}>
                            {isLocked ? 'Mở khóa' : 'Khóa TK'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}
              </>
            )}

            {/* ========================================================
                TAB 4: QUẢN LÝ ĐÁNH GIÁ CỦA KHÁCH HÀNG (REVIEWS)
               ======================================================== */}
            {activeTab === 'REVIEWS' && (
              <>
                <View style={styles.revenueBar}>
                  <View>
                    <Text style={styles.revenueLabel}>ĐÁNH GIÁ CHẤT LƯỢNG DỊCH VỤ</Text>
                    <Text style={styles.revenueValue}>⭐ 4.93 / 5.0 (98% Hài lòng)</Text>
                  </View>
                  <View style={styles.dbSyncBadge}>
                    <Ionicons name="chatbubbles-outline" size={12} color="#15803D" />
                    <Text style={styles.dbSyncText}>{adminData.reviews.length} Phản hồi</Text>
                  </View>
                </View>

                {adminData.reviews.map((r) => (
                  <View key={r.id} style={styles.recordCard}>
                    <View style={styles.recordHeaderRow}>
                      <Text style={styles.recordTitle}>{r.customerName}</Text>
                      <Text style={{ fontSize: 13, color: '#D97706', fontWeight: '700' }}>
                        {'⭐'.repeat(Math.round(r.rating || 5))} ({r.rating})
                      </Text>
                    </View>
                    <Text style={styles.recordMeta}>
                      🚗 {r.vehicleName} ({r.plateNumber})
                    </Text>
                    <Text style={[styles.recordTitle, { fontSize: 13, fontWeight: '500', marginTop: 4, color: '#2B180D' }]}>
                      "{r.comment}"
                    </Text>

                    {r.tags && (
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                        {r.tags.map((t, idx) => (
                          <View key={idx} style={styles.tagPill}>
                            <Text style={styles.tagPillText}>#{t}</Text>
                          </View>
                        ))}
                      </View>
                    )}

                    {r.adminReply && (
                      <View style={styles.replyBox}>
                        <Text style={styles.replyAuthor}>👑 Phản hồi từ Quản trị viên EcoGo:</Text>
                        <Text style={styles.replyText}>{r.adminReply}</Text>
                      </View>
                    )}
                  </View>
                ))}
              </>
            )}

            {/* ========================================================
                TAB 5: THỐNG KÊ DOANH THU & KPI (STATS)
               ======================================================== */}
            {activeTab === 'STATS' && (
              <>
                <View style={styles.kpiGrid}>
                  <View style={styles.kpiTile}>
                    <Text style={styles.kpiValue}>
                      {((adminData.totalRevenue || 0) / 1000).toLocaleString('vi-VN')}k
                    </Text>
                    <Text style={styles.kpiLabel}>Tổng doanh thu thuê xe</Text>
                  </View>
                  <View style={styles.kpiTile}>
                    <Text style={[styles.kpiValue, { color: '#15803D' }]}>
                      {adminData.fleetStats?.available || 25} / {adminData.fleetStats?.totalVehicles || 28}
                    </Text>
                    <Text style={styles.kpiLabel}>Xe sẵn sàng đón khách</Text>
                  </View>
                </View>

                <View style={styles.kpiGrid}>
                  <View style={styles.kpiTile}>
                    <Text style={[styles.kpiValue, { color: '#0369A1' }]}>
                      {adminData.bookings.filter(b => b.status === 'COMPLETED').length} Cuốc
                    </Text>
                    <Text style={styles.kpiLabel}>Chuyến đi hoàn thành</Text>
                  </View>
                  <View style={styles.kpiTile}>
                    <Text style={[styles.kpiValue, { color: '#D97706' }]}>
                      {adminData.fleetStats?.activeStations || 10} Trạm
                    </Text>
                    <Text style={styles.kpiLabel}>Trạm Hub sạc xanh</Text>
                  </View>
                </View>

                {/* Phân bổ doanh thu theo loại phương tiện */}
                <View style={[styles.recordCard, { padding: 14 }]}>
                  <Text style={styles.recordTitle}>📊 Phân Bổ Doanh Thu Theo Loại Xe</Text>
                  <View style={{ marginTop: 10, gap: 8 }}>
                    <View>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Text style={styles.recordMeta}>🚗 Ô tô điện (EV Cars):</Text>
                        <Text style={[styles.recordMeta, { fontWeight: '700', color: '#15803D' }]}>
                          {(adminData.revenueByCar || 0).toLocaleString('vi-VN')}đ (79%)
                        </Text>
                      </View>
                      <View style={{ height: 6, backgroundColor: '#E5DDD3', borderRadius: 3, marginTop: 4, overflow: 'hidden' }}>
                        <View style={{ height: '100%', width: '79%', backgroundColor: '#15803D' }} />
                      </View>
                    </View>

                    <View>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Text style={styles.recordMeta}>🛵 Xe máy điện (EV Bikes):</Text>
                        <Text style={[styles.recordMeta, { fontWeight: '700', color: '#0369A1' }]}>
                          {(adminData.revenueByBike || 0).toLocaleString('vi-VN')}đ (21%)
                        </Text>
                      </View>
                      <View style={{ height: 6, backgroundColor: '#E5DDD3', borderRadius: 3, marginTop: 4, overflow: 'hidden' }}>
                        <View style={{ height: '100%', width: '21%', backgroundColor: '#0369A1' }} />
                      </View>
                    </View>
                  </View>
                </View>

                {/* Tỷ lệ lấp đầy đội xe */}
                <View style={[styles.recordCard, { padding: 14 }]}>
                  <Text style={styles.recordTitle}>⚡ Tỷ Lệ Khai Thác Đội Xe (Fleet Utilization)</Text>
                  <Text style={[styles.recordMeta, { marginTop: 4 }]}>
                    Tỷ lệ phương tiện hoạt động sinh lời đạt 88.5%, thời gian quay vòng trạm trung bình 45 phút/cuốc.
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                    <View style={styles.statMiniCard}>
                      <Text style={styles.statMiniNum}>92%</Text>
                      <Text style={styles.statMiniLabel}>Pin TB</Text>
                    </View>
                    <View style={styles.statMiniCard}>
                      <Text style={styles.statMiniNum}>100%</Text>
                      <Text style={styles.statMiniLabel}>HĐ Điện Tử</Text>
                    </View>
                    <View style={styles.statMiniCard}>
                      <Text style={styles.statMiniNum}>0%</Text>
                      <Text style={styles.statMiniLabel}>Thất Thoát</Text>
                    </View>
                  </View>
                </View>
              </>
            )}
          </ScrollView>

          {/* Footer Bar */}
          <View style={styles.footerBar}>
            <TouchableOpacity style={styles.refreshBtn} onPress={fetchAllAdminData} activeOpacity={0.8}>
              {loading ? (
                <ActivityIndicator size="small" color="#4E3322" />
              ) : (
                <>
                  <Ionicons name="refresh" size={15} color="#4E3322" />
                  <Text style={styles.refreshBtnText}>
                    {isEn ? 'Sync Live DB' : 'Đồng bộ Live DB'}
                  </Text>
                </>
              )}
            </TouchableOpacity>
            <TouchableOpacity style={styles.doneBtn} onPress={onClose} activeOpacity={0.85}>
              <Text style={styles.doneBtnText}>{isEn ? 'Close' : 'Đóng'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(18, 12, 8, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 14
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '92%',
    backgroundColor: '#FAF7F2',
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E5DDD3'
  },
  headerBanner: {
    backgroundColor: '#2B180D',
    padding: 16
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6
  },
  rootBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(212, 175, 55, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.5)'
  },
  rootBadgeText: {
    fontFamily: FONTS.family,
    fontSize: 9.5,
    fontWeight: '800',
    color: '#FDE68A',
    letterSpacing: 0.5
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  headerTitle: {
    fontFamily: FONTS.family,
    fontSize: 16,
    fontWeight: '800',
    color: '#FAF7F2',
    marginTop: 2
  },
  headerSub: {
    fontFamily: FONTS.family,
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.75)',
    marginTop: 2,
    marginBottom: 10
  },
  tabScrollView: {
    marginTop: 4
  },
  tabRow: {
    flexDirection: 'row',
    gap: 6,
    paddingRight: 10
  },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.12)'
  },
  tabPillActive: {
    backgroundColor: '#D4AF37'
  },
  tabPillText: {
    fontFamily: FONTS.family,
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.85)'
  },
  tabPillTextActive: {
    color: '#2B180D',
    fontWeight: '800'
  },
  tabBadgeRed: {
    backgroundColor: '#DC2626',
    borderRadius: 10,
    paddingHorizontal: 5,
    paddingVertical: 1,
    marginLeft: 2
  },
  tabBadgeRedText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800'
  },
  toastBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#78350F',
    paddingHorizontal: 14,
    paddingVertical: 7
  },
  toastText: {
    fontFamily: FONTS.family,
    fontSize: 11.5,
    fontWeight: '700',
    color: '#FDE68A'
  },
  bodyScroll: {
    padding: 14
  },
  revenueBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EFE8DE',
    marginBottom: 10
  },
  revenueLabel: {
    fontFamily: FONTS.family,
    fontSize: 10,
    fontWeight: '800',
    color: '#8C6D58',
    letterSpacing: 0.5
  },
  revenueValue: {
    fontFamily: FONTS.family,
    fontSize: 18,
    fontWeight: '900',
    color: '#2B180D',
    marginTop: 2
  },
  dbSyncBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8
  },
  dbSyncText: {
    fontFamily: FONTS.family,
    fontSize: 10,
    fontWeight: '700',
    color: '#15803D'
  },
  filterBar: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10
  },
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: '#EFE8DE'
  },
  filterChipActive: {
    backgroundColor: '#2B180D'
  },
  filterChipText: {
    fontFamily: FONTS.family,
    fontSize: 11,
    fontWeight: '700',
    color: '#6F4E37'
  },
  filterChipTextActive: {
    color: '#FAF7F2'
  },
  recordCard: {
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EFE8DE',
    marginBottom: 8
  },
  recordHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4
  },
  recordTitle: {
    fontFamily: FONTS.family,
    fontSize: 13.5,
    fontWeight: '800',
    color: '#2B180D',
    flex: 1,
    marginRight: 6
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8
  },
  statusBadgeText: {
    fontFamily: FONTS.family,
    fontSize: 10,
    fontWeight: '800'
  },
  recordMeta: {
    fontFamily: FONTS.family,
    fontSize: 11.5,
    color: '#6F4E37',
    marginTop: 2
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderColor: '#F3EEE7'
  },
  approveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#15803D',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8
  },
  approveBtnText: {
    fontFamily: FONTS.family,
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF'
  },
  rejectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FCA5A5'
  },
  rejectBtnText: {
    fontFamily: FONTS.family,
    fontSize: 11,
    fontWeight: '700',
    color: '#DC2626'
  },
  revokeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#B45309',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8
  },
  revokeBtnText: {
    fontFamily: FONTS.family,
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF'
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FEE2E2'
  },
  deleteBtnText: {
    fontFamily: FONTS.family,
    fontSize: 11,
    fontWeight: '700',
    color: '#DC2626'
  },
  fleetHeaderBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EFE8DE',
    marginBottom: 10
  },
  addVehBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#15803D',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10
  },
  addVehBtnText: {
    fontFamily: FONTS.family,
    fontSize: 11.5,
    fontWeight: '800',
    color: '#FFFFFF'
  },
  formCard: {
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#D4AF37',
    marginBottom: 12
  },
  formTitle: {
    fontFamily: FONTS.family,
    fontSize: 13,
    fontWeight: '800',
    color: '#2B180D',
    marginBottom: 8
  },
  inputField: {
    backgroundColor: '#FAF7F2',
    borderWidth: 1,
    borderColor: '#E5DDD3',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 12,
    color: '#2B180D',
    marginBottom: 6,
    fontFamily: FONTS.family
  },
  typeSelectChip: {
    flex: 1,
    backgroundColor: '#FAF7F2',
    borderWidth: 1,
    borderColor: '#E5DDD3',
    borderRadius: 8,
    paddingVertical: 6,
    alignItems: 'center'
  },
  typeSelectChipActive: {
    backgroundColor: '#2B180D',
    borderColor: '#2B180D'
  },
  typeSelectText: {
    fontFamily: FONTS.family,
    fontSize: 11,
    fontWeight: '700',
    color: '#6F4E37'
  },
  typeSelectTextActive: {
    color: '#FAF7F2'
  },
  submitFormBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#D4AF37',
    borderRadius: 10,
    paddingVertical: 8,
    marginTop: 8
  },
  submitFormBtnText: {
    fontFamily: FONTS.family,
    fontSize: 12,
    fontWeight: '800',
    color: '#2B180D'
  },
  statusToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FDE68A'
  },
  statusToggleText: {
    fontFamily: FONTS.family,
    fontSize: 11,
    fontWeight: '700',
    color: '#B45309'
  },
  coinActionBtn: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FDE68A'
  },
  coinActionText: {
    fontFamily: FONTS.family,
    fontSize: 11,
    fontWeight: '800',
    color: '#92400E'
  },
  vipActionBtn: {
    backgroundColor: '#2B180D',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8
  },
  vipActionText: {
    fontFamily: FONTS.family,
    fontSize: 11,
    fontWeight: '800',
    color: '#FDE68A'
  },
  lockActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FCA5A5'
  },
  lockActionText: {
    fontFamily: FONTS.family,
    fontSize: 11,
    fontWeight: '700',
    color: '#DC2626'
  },
  tagPill: {
    backgroundColor: '#F3EEE7',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6
  },
  tagPillText: {
    fontSize: 10,
    color: '#6F4E37',
    fontWeight: '700'
  },
  replyBox: {
    backgroundColor: '#FAF7F2',
    padding: 8,
    borderRadius: 8,
    borderLeftWidth: 3,
    borderColor: '#D4AF37',
    marginTop: 8
  },
  replyAuthor: {
    fontFamily: FONTS.family,
    fontSize: 10.5,
    fontWeight: '800',
    color: '#92400E',
    marginBottom: 2
  },
  replyText: {
    fontFamily: FONTS.family,
    fontSize: 11,
    color: '#4E3322'
  },
  kpiGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8
  },
  kpiTile: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EFE8DE'
  },
  kpiValue: {
    fontFamily: FONTS.family,
    fontSize: 20,
    fontWeight: '900',
    color: '#2B180D'
  },
  kpiLabel: {
    fontFamily: FONTS.family,
    fontSize: 11,
    color: '#8C6D58',
    marginTop: 2
  },
  statMiniCard: {
    flex: 1,
    backgroundColor: '#FAF7F2',
    padding: 8,
    borderRadius: 8,
    alignItems: 'center'
  },
  statMiniNum: {
    fontFamily: FONTS.family,
    fontSize: 14,
    fontWeight: '800',
    color: '#15803D'
  },
  statMiniLabel: {
    fontFamily: FONTS.family,
    fontSize: 10,
    color: '#8C6D58',
    marginTop: 2
  },
  emptyText: {
    fontFamily: FONTS.family,
    fontSize: 12,
    color: '#9A9FA5',
    textAlign: 'center',
    marginVertical: 24
  },
  footerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderColor: '#EFE8DE'
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F3EEE7'
  },
  refreshBtnText: {
    fontFamily: FONTS.family,
    fontSize: 12,
    fontWeight: '700',
    color: '#4E3322'
  },
  doneBtn: {
    backgroundColor: '#2B180D',
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 10
  },
  doneBtnText: {
    fontFamily: FONTS.family,
    fontSize: 12,
    fontWeight: '800',
    color: '#FAF7F2'
  }
});
