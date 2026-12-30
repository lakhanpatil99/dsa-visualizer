/**
 * Thread-safe In-Memory fallback store for AlgoMania Career & Certification Platform.
 * Enables zero-downtime operation, local prototyping, and 100% deterministic test execution
 * when running without an active MongoDB Atlas daemon.
 */

class MemoryStore {
  constructor() {
    this.internshipApplications = new Map();
    this.competitionSubmissions = new Map();
    this.competitionAchievements = new Map();
    this.certificates = new Map();
    this.auditLogs = [];
    this.paymentRecords = new Map();
    this.paymentOrders = new Map();
    this.webhookEvents = new Map();
    this.productPurchases = new Map();
    this.offerLetters = new Map();
  }

  // --- Internship Applications ---
  saveApplication(app) {
    this.internshipApplications.set(app.applicationId, { ...app });
    return this.internshipApplications.get(app.applicationId);
  }

  getApplication(id) {
    return this.internshipApplications.get(id) || null;
  }

  getApplicationsByUser(firebaseUid) {
    return Array.from(this.internshipApplications.values())
      .filter(a => a.firebaseUid === firebaseUid);
  }

  getAllApplications() {
    return Array.from(this.internshipApplications.values());
  }

  updateApplication(id, updates) {
    const existing = this.internshipApplications.get(id);
    if (!existing) return null;
    const updated = { ...existing, ...updates, updatedAt: new Date() };
    this.internshipApplications.set(id, updated);
    return updated;
  }

  // --- Competition Achievements ---
  getAchievement(firebaseUid) {
    return this.competitionAchievements.get(firebaseUid) || null;
  }

  saveAchievement(achievement) {
    this.competitionAchievements.set(achievement.firebaseUid, { ...achievement });
    return this.competitionAchievements.get(achievement.firebaseUid);
  }

  // --- Submissions ---
  saveSubmission(sub) {
    this.competitionSubmissions.set(sub.submissionId, { ...sub });
    return this.competitionSubmissions.get(sub.submissionId);
  }

  getSubmissionsByUser(firebaseUid) {
    return Array.from(this.competitionSubmissions.values())
      .filter(s => s.firebaseUid === firebaseUid);
  }

  // --- Certificates ---
  saveCertificate(cert) {
    this.certificates.set(cert.certificateId, { ...cert });
    return this.certificates.get(cert.certificateId);
  }

  getCertificate(id) {
    return this.certificates.get(id) || null;
  }

  getCertificatesByUser(firebaseUid) {
    return Array.from(this.certificates.values())
      .filter(c => c.firebaseUid === firebaseUid);
  }

  updateCertificate(id, updates) {
    const existing = this.certificates.get(id);
    if (!existing) return null;
    const updated = { ...existing, ...updates, updatedAt: new Date() };
    this.certificates.set(id, updated);
    return updated;
  }

  // --- Audit Logs ---
  logAction(entry) {
    const log = { ...entry, id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`, timestamp: new Date() };
    this.auditLogs.push(log);
    return log;
  }

  getAuditLogs() {
    return [...this.auditLogs];
  }

  // --- Payment Records ---
  savePayment(pay) {
    this.paymentRecords.set(pay.paymentId, { ...pay });
    return this.paymentRecords.get(pay.paymentId);
  }

  getPayment(id) {
    return this.paymentRecords.get(id) || null;
  }

  // --- Payment Orders ---
  savePaymentOrder(order) {
    const o = { ...order, createdAt: order.createdAt || new Date(), updatedAt: new Date() };
    this.paymentOrders.set(o.orderId, o);
    return o;
  }

  getPaymentOrder(orderId) {
    return this.paymentOrders.get(orderId) || null;
  }

  getPaymentOrderByRazorpayOrderId(rzpOrderId) {
    return Array.from(this.paymentOrders.values()).find(o => o.razorpayOrderId === rzpOrderId) || null;
  }

  getPaymentOrdersByApplication(applicationId) {
    return Array.from(this.paymentOrders.values()).filter(o => o.applicationId === applicationId);
  }

  updatePaymentOrder(orderId, updates) {
    const existing = this.paymentOrders.get(orderId);
    if (!existing) return null;
    const updated = { ...existing, ...updates, updatedAt: new Date() };
    this.paymentOrders.set(orderId, updated);
    return updated;
  }

  getAllPaymentOrders() {
    return Array.from(this.paymentOrders.values());
  }

  // --- Webhook Events ---
  saveWebhookEvent(event) {
    this.webhookEvents.set(event.eventId, { status: 'RECEIVED', ...event, createdAt: new Date() });
    return this.webhookEvents.get(event.eventId);
  }

  getWebhookEvent(eventId) {
    return this.webhookEvents.get(eventId) || null;
  }

  updateWebhookEvent(eventId, updates) {
    const existing = this.webhookEvents.get(eventId);
    if (!existing) return null;
    const updated = { ...existing, ...updates, updatedAt: new Date() };
    this.webhookEvents.set(eventId, updated);
    return updated;
  }

  // --- Digital Product Purchases ---
  _productPurchaseKey(firebaseUid, productId) {
    return `${firebaseUid}::${productId}`;
  }

  saveProductPurchase(purchase) {
    const key = this._productPurchaseKey(purchase.firebaseUid, purchase.productId);
    const existing = this.productPurchases.get(key);
    const now = new Date();
    const record = {
      ...(existing || {}),
      ...purchase,
      createdAt: existing?.createdAt || purchase.createdAt || now,
      updatedAt: now,
    };
    this.productPurchases.set(key, record);
    return record;
  }

  getProductPurchase(firebaseUid, productId) {
    return this.productPurchases.get(this._productPurchaseKey(firebaseUid, productId)) || null;
  }

  getProductPurchasesByUser(firebaseUid) {
    return Array.from(this.productPurchases.values()).filter(
      (p) => p.firebaseUid === firebaseUid
    );
  }

  getProductPurchaseByRazorpayOrderId(razorpayOrderId) {
    return (
      Array.from(this.productPurchases.values()).find(
        (p) => p.razorpayOrderId === razorpayOrderId
      ) || null
    );
  }

  getProductPurchaseByPurchaseId(purchaseId) {
    return (
      Array.from(this.productPurchases.values()).find(
        (p) => p.purchaseId === purchaseId
      ) || null
    );
  }

  updateProductPurchase(firebaseUid, productId, updates) {
    const key = this._productPurchaseKey(firebaseUid, productId);
    const existing = this.productPurchases.get(key);
    if (!existing) return null;
    const updated = { ...existing, ...updates, updatedAt: new Date() };
    this.productPurchases.set(key, updated);
    return updated;
  }

  getPaymentOrdersByProduct(firebaseUid, productId) {
    return Array.from(this.paymentOrders.values()).filter(
      (o) =>
        o.firebaseUid === firebaseUid &&
        o.orderType === 'digital_product' &&
        o.productId === productId
    );
  }

  // --- Internship Offer Letters ---
  saveOfferLetter(offer) {
    const existing = this.offerLetters.get(offer.applicationId);
    const now = new Date();
    const record = {
      ...(existing || {}),
      ...offer,
      createdAt: existing?.createdAt || offer.createdAt || now,
      updatedAt: now,
    };
    this.offerLetters.set(record.applicationId, record);
    return record;
  }

  getOfferLetterByApplicationId(applicationId) {
    return this.offerLetters.get(applicationId) || null;
  }

  getOfferLetterByOfferId(offerId) {
    if (!offerId) return null;
    const normalized = String(offerId).trim().toUpperCase();
    return (
      Array.from(this.offerLetters.values()).find(
        (o) => String(o.offerId || '').toUpperCase() === normalized
      ) || null
    );
  }

  getOfferLettersByUser(firebaseUid) {
    return Array.from(this.offerLetters.values()).filter(
      (o) => o.firebaseUid === firebaseUid
    );
  }

  getAllOfferLetters() {
    return Array.from(this.offerLetters.values());
  }

  updateOfferLetter(applicationId, updates) {
    const existing = this.offerLetters.get(applicationId);
    if (!existing) return null;
    const updated = { ...existing, ...updates, updatedAt: new Date() };
    this.offerLetters.set(applicationId, updated);
    return updated;
  }

  clear() {
    this.internshipApplications.clear();
    this.competitionSubmissions.clear();
    this.competitionAchievements.clear();
    this.certificates.clear();
    this.auditLogs = [];
    this.paymentRecords.clear();
    this.paymentOrders.clear();
    this.webhookEvents.clear();
    this.productPurchases.clear();
    this.offerLetters.clear();
  }
}

// Global cached instance
let store = global.__algomania_memory_store;
if (!store) {
  store = global.__algomania_memory_store = new MemoryStore();
}

export default store;
