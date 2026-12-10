import React, { useCallback, useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import Navbar from '../../src/components/Navbar';
import Footer from '../../src/components/Footer';
import { useAuth } from '../../src/contexts/AuthContext';
import { AUTOMATION_CATEGORY_CATALOG } from '../../lib/webinars/webinarConfig';

const EMPTY_FORM = {
  id: '',
  title: '',
  slug: '',
  category: 'n8n_automation',
  thumbnail: '/images/automation-academy-banner.png',
  description: '',
  learningOutcomesText: '',
  instructor: '',
  price: 39,
  platform: 'google_meet',
  scheduledAt: '',
  duration: '',
  durationMinutes: '',
  meetingUrl: '',
  meetingLinkReleaseAt: '',
  scheduleNote: '',
  cancellationReason: '',
  isFeatured: true,
  status: 'draft',
};

function toLocalInputValue(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

async function compressImageFileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxWidth = 960;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/webp', 0.82);
        if (dataUrl.length > 340000) {
          reject(new Error('Image is too large even after compression. Please use a smaller image or https:// URL.'));
          return;
        }
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

export default function AdminWebinarsPortal() {
  const { user, isAuthenticated, loading: authLoading, getIdToken } = useAuth();
  const [webinars, setWebinars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [actionMsg, setActionMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Attendance & Purchases drawer
  const [selectedWebinar, setSelectedWebinar] = useState(null);
  const [purchases, setPurchases] = useState([]);
  const [loadingPurchases, setLoadingPurchases] = useState(false);

  const getToken = useCallback(async () => {
    if (!user) return null;
    if (typeof user.getIdToken === 'function') return user.getIdToken();
    return getIdToken?.() || null;
  }, [user, getIdToken]);

  const fetchWebinars = useCallback(async () => {
    if (!isAuthenticated || !user) return;
    setLoading(true);
    try {
      const token = await getToken();
      const res = await fetch('/api/admin/webinars', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setWebinars(data.webinars || []);
        setErrorMsg('');
      } else {
        setErrorMsg(data.message || 'Administrative privileges required.');
      }
    } catch {
      setErrorMsg('Failed to load webinars.');
    } finally {
      setLoading(false);
    }
  }, [getToken, isAuthenticated, user]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchWebinars();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [authLoading, fetchWebinars, isAuthenticated]);

  const handleInitStarter = async () => {
    setErrorMsg('');
    setActionMsg('');
    try {
      const token = await getToken();
      const res = await fetch('/api/admin/webinars', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: 'init_starter' }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setActionMsg(
          data.alreadyExists
            ? 'Starter n8n Automation Masterclass is already present.'
            : 'Created draft: n8n Automation Masterclass — From Zero to Your First Workflow.'
        );
        fetchWebinars();
      } else {
        setErrorMsg(data.message || 'Could not initialize starter webinar.');
      }
    } catch {
      setErrorMsg('Error creating starter webinar.');
    }
  };

  const openEditForm = (w) => {
    setForm({
      id: w.id,
      title: w.title || '',
      slug: w.slug || '',
      category: w.category || 'n8n_automation',
      thumbnail: w.thumbnail || '/images/automation-academy-banner.png',
      description: w.description || '',
      learningOutcomesText: (w.learningOutcomes || []).join('\n'),
      instructor: w.instructor || '',
      price: w.price ?? 39,
      platform: w.platform || 'google_meet',
      scheduledAt: toLocalInputValue(w.scheduledAt),
      duration: w.duration || '',
      durationMinutes: w.durationMinutes ?? '',
      meetingUrl: w.meetingUrl || '',
      meetingLinkReleaseAt: toLocalInputValue(w.meetingLinkReleaseAt),
      scheduleNote: w.scheduleNote || '',
      cancellationReason: w.cancellationReason || '',
      isFeatured: Boolean(w.isFeatured),
      status: w.status || 'draft',
    });
    setFormOpen(true);
    setErrorMsg('');
    setActionMsg('');
  };

  const handleSaveWebinar = async (e, overrideStatus) => {
    if (e) e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    setActionMsg('');
    try {
      const token = await getToken();
      const payload = {
        title: form.title,
        slug: form.slug,
        category: form.category,
        thumbnail: form.thumbnail,
        description: form.description,
        learningOutcomes: form.learningOutcomesText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        instructor: form.instructor,
        price: Number(form.price),
        platform: form.platform,
        scheduledAt: form.scheduledAt ? new Date(form.scheduledAt).toISOString() : null,
        duration: form.duration,
        durationMinutes: form.durationMinutes ? Number(form.durationMinutes) : null,
        meetingUrl: form.meetingUrl,
        meetingLinkReleaseAt: form.meetingLinkReleaseAt
          ? new Date(form.meetingLinkReleaseAt).toISOString()
          : null,
        scheduleNote: form.scheduleNote,
        cancellationReason: form.cancellationReason,
        isFeatured: form.isFeatured,
        status: overrideStatus || form.status,
      };

      const isEdit = Boolean(form.id);
      const url = isEdit ? `/api/admin/webinars/${form.id}` : '/api/admin/webinars';
      const res = await fetch(url, {
        method: isEdit ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.message || 'Save failed.');
      } else {
        setActionMsg(`Webinar "${data.webinar.title}" saved (${data.webinar.status}).`);
        setFormOpen(false);
        fetchWebinars();
      }
    } catch {
      setErrorMsg('Failed saving webinar.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (webinarId, status) => {
    setErrorMsg('');
    setActionMsg('');
    try {
      const token = await getToken();
      const res = await fetch(`/api/admin/webinars/${webinarId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.message || 'Status update failed.');
      } else {
        setActionMsg(`Updated status to ${status}.`);
        fetchWebinars();
      }
    } catch {
      setErrorMsg('Failed updating webinar status.');
    }
  };

  const openRegistrations = async (webinar) => {
    setSelectedWebinar(webinar);
    setLoadingPurchases(true);
    try {
      const token = await getToken();
      const res = await fetch(`/api/admin/webinars/${webinar.id}/purchases`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setPurchases(data.purchases || []);
      } else {
        setErrorMsg(data.message || 'Could not load purchases.');
      }
    } catch {
      setErrorMsg('Failed loading registrations.');
    } finally {
      setLoadingPurchases(false);
    }
  };

  const handleAttendanceUpdate = async (purchaseId, attendanceStatus, { issueCertificate = false, forceReissue = false } = {}) => {
    if (!selectedWebinar) return;
    setErrorMsg('');
    setActionMsg('');
    try {
      const token = await getToken();
      const res = await fetch(`/api/admin/webinars/${selectedWebinar.id}/attendance`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ purchaseId, attendanceStatus, issueCertificate, forceReissue }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.message || 'Attendance update failed.');
      } else {
        setActionMsg(
          data.certificate
            ? `Attendance saved (${attendanceStatus}) & certificate ${data.certificate.certificateId} ready.`
            : `Attendance updated to ${attendanceStatus}.`
        );
        openRegistrations(selectedWebinar);
        fetchWebinars();
      }
    } catch {
      setErrorMsg('Error updating attendance.');
    }
  };

  const handleThumbnailUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setForm((prev) => ({ ...prev, thumbnail: dataUrl }));
      setActionMsg('Thumbnail uploaded and optimized cleanly.');
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F5ED] dark:bg-[#1C1B18] text-[#24231F] dark:text-[#EAE7DF]">
      <Head>
        <title>Manage Webinars — AlgoMania Admin</title>
        <meta name="robots" content="noindex" />
      </Head>

      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#DED9CE] dark:border-[#2E2C27] pb-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-100 dark:bg-red-950/40 text-red-800 dark:text-red-300 text-xs font-mono font-bold uppercase tracking-wider mb-2">
              <span>🔒</span>
              <span>Automation Academy Admin</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
              Manage Live Webinars &amp; Attendance
            </h1>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin"
              className="px-4 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] text-xs font-mono font-bold"
            >
              ← Main Admin Console
            </Link>
            <button
              type="button"
              onClick={handleInitStarter}
              className="px-4 py-2 rounded-xl bg-[#0B3018] text-white text-xs font-bold cursor-pointer"
            >
              + Initialize Starter n8n Masterclass
            </button>
            <button
              type="button"
              onClick={() => {
                setForm(EMPTY_FORM);
                setFormOpen(true);
              }}
              className="px-4 py-2 rounded-xl bg-[#F15A29] text-white text-xs font-bold cursor-pointer"
            >
              + Create Webinar
            </button>
          </div>
        </div>

        {actionMsg && (
          <div className="p-4 rounded-xl bg-emerald-100 text-emerald-900 text-xs font-mono font-bold">
            ✓ {actionMsg}
          </div>
        )}
        {errorMsg && (
          <div className="p-4 rounded-xl bg-red-100 text-red-900 text-xs font-mono">
            ⚠️ {errorMsg}
          </div>
        )}

        {/* Webinar Form Drawer */}
        {formOpen && (
          <form
            onSubmit={(e) => handleSaveWebinar(e)}
            className="rounded-3xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] p-6 space-y-5 shadow-md"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-serif font-bold">
                {form.id ? 'Edit Webinar' : 'Create Live Webinar'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="text-xs font-mono underline cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <label className="space-y-1">
                <span className="font-mono font-bold">Title *</span>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-white dark:bg-[#1A1916]"
                />
              </label>

              <label className="space-y-1">
                <span className="font-mono font-bold">Slug</span>
                <input
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  placeholder="auto-generated if blank"
                  className="w-full px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-white dark:bg-[#1A1916]"
                />
              </label>

              <label className="space-y-1">
                <span className="font-mono font-bold">Category</span>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-white dark:bg-[#1A1916]"
                >
                  {AUTOMATION_CATEGORY_CATALOG.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-mono font-bold">Price (INR ₹) *</span>
                <input
                  type="number"
                  min={1}
                  required
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-white dark:bg-[#1A1916]"
                />
              </label>

              <label className="space-y-1">
                <span className="font-mono font-bold">Platform</span>
                <select
                  value={form.platform}
                  onChange={(e) => setForm({ ...form, platform: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-white dark:bg-[#1A1916]"
                >
                  <option value="google_meet">Google Meet</option>
                  <option value="zoom">Zoom</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-mono font-bold">Instructor</span>
                <input
                  value={form.instructor}
                  onChange={(e) => setForm({ ...form, instructor: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-white dark:bg-[#1A1916]"
                />
              </label>

              <label className="space-y-1">
                <span className="font-mono font-bold">Scheduled Date &amp; Time</span>
                <input
                  type="datetime-local"
                  value={form.scheduledAt}
                  onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-white dark:bg-[#1A1916]"
                />
              </label>

              <label className="space-y-1">
                <span className="font-mono font-bold">Meeting Link Release Time</span>
                <input
                  type="datetime-local"
                  value={form.meetingLinkReleaseAt}
                  onChange={(e) => setForm({ ...form, meetingLinkReleaseAt: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-white dark:bg-[#1A1916]"
                />
              </label>

              <label className="space-y-1">
                <span className="font-mono font-bold">Duration Label (e.g. 90 Minutes)</span>
                <input
                  value={form.duration}
                  onChange={(e) => setForm({ ...form, duration: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-white dark:bg-[#1A1916]"
                />
              </label>

              <label className="space-y-1">
                <span className="font-mono font-bold">Private Meeting URL (https://...)</span>
                <input
                  type="url"
                  value={form.meetingUrl}
                  onChange={(e) => setForm({ ...form, meetingUrl: e.target.value })}
                  placeholder="https://meet.google.com/..."
                  className="w-full px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-white dark:bg-[#1A1916]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <label className="space-y-1">
                <span className="font-mono font-bold">Thumbnail URL / Asset Path</span>
                <input
                  value={form.thumbnail}
                  onChange={(e) => setForm({ ...form, thumbnail: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-white dark:bg-[#1A1916]"
                />
              </label>

              <label className="space-y-1">
                <span className="font-mono font-bold">Upload Thumbnail Image</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleThumbnailUpload}
                  className="w-full text-xs"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-mono font-bold">Description *</span>
              <textarea
                rows={3}
                required
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-white dark:bg-[#1A1916]"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-mono font-bold">Learning Outcomes (one per line)</span>
              <textarea
                rows={5}
                value={form.learningOutcomesText}
                onChange={(e) => setForm({ ...form, learningOutcomesText: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-white dark:bg-[#1A1916]"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <label className="space-y-1">
                <span className="font-mono font-bold">Schedule / Reschedule Notice (Optional)</span>
                <input
                  value={form.scheduleNote}
                  onChange={(e) => setForm({ ...form, scheduleNote: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-white dark:bg-[#1A1916]"
                />
              </label>

              <label className="space-y-1">
                <span className="font-mono font-bold">Cancellation Reason (if cancelled)</span>
                <input
                  value={form.cancellationReason}
                  onChange={(e) => setForm({ ...form, cancellationReason: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-white dark:bg-[#1A1916]"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={(e) => handleSaveWebinar(e, 'draft')}
                className="px-4 py-2 rounded-xl border border-[#DED9CE] text-xs font-bold cursor-pointer"
              >
                Save as Draft
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={(e) => handleSaveWebinar(e, 'published')}
                className="px-4 py-2 rounded-xl bg-[#0B3018] text-white text-xs font-bold cursor-pointer"
              >
                Save &amp; Publish
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-[#F15A29] text-white text-xs font-bold cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}

        {/* Webinars List Table */}
        {loading ? (
          <div className="p-8 text-center text-xs font-mono">Loading webinars...</div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF8F3] dark:bg-[#1C1B18] border-b border-[#DED9CE] dark:border-[#383630] font-mono">
                <tr>
                  <th className="p-4">Webinar</th>
                  <th className="p-4">Price</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Link / Schedule</th>
                  <th className="p-4">Students &amp; Certs</th>
                  <th className="p-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DED9CE] dark:divide-[#383630]">
                {webinars.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-[#69665F]">
                      No webinars yet. Click &ldquo;Initialize Starter n8n Masterclass&rdquo; or &ldquo;Create Webinar&rdquo;.
                    </td>
                  </tr>
                ) : (
                  webinars.map((w) => (
                    <tr key={w.id}>
                      <td className="p-4">
                        <div className="font-bold text-[#0B3018] dark:text-[#FFFDF8]">{w.title}</div>
                        <div className="text-[10px] font-mono text-[#777268]">/{w.slug}</div>
                      </td>
                      <td className="p-4 font-mono font-bold">₹{w.price}</td>
                      <td className="p-4">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-[#F7F3EB] dark:bg-[#181714] border border-[#DED9CE]">
                          {w.status}
                        </span>
                      </td>
                      <td className="p-4 text-[11px] font-mono">
                        <div>{w.scheduledAt ? new Date(w.scheduledAt).toLocaleString('en-IN') : 'No schedule'}</div>
                        <div className={w.hasMeetingUrl ? 'text-emerald-700' : 'text-amber-700'}>
                          {w.hasMeetingUrl ? '✓ Meeting URL set' : '⚠ Missing Meeting URL'}
                        </div>
                      </td>
                      <td className="p-4 font-mono text-[11px]">
                        <div>Paid: {w.stats?.paidCount || 0} (₹{w.stats?.revenueInr || 0})</div>
                        <div>Attended: {w.stats?.attendedCount || 0} • Certs: {w.stats?.issuedCertCount || 0}</div>
                      </td>
                      <td className="p-4">
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditForm(w)}
                            className="px-2.5 py-1 rounded bg-[#0B3018] text-white text-[10px] font-bold cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => openRegistrations(w)}
                            className="px-2.5 py-1 rounded bg-[#F15A29] text-white text-[10px] font-bold cursor-pointer"
                          >
                            Students &amp; Attendance
                          </button>
                          {w.status !== 'published' ? (
                            <button
                              type="button"
                              onClick={() => handleQuickStatus(w.id, 'published')}
                              className="px-2 py-1 rounded bg-emerald-700 text-white text-[10px] font-bold cursor-pointer"
                            >
                              Publish
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleQuickStatus(w.id, 'draft')}
                              className="px-2 py-1 rounded bg-amber-600 text-white text-[10px] font-bold cursor-pointer"
                            >
                              Unpublish
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleQuickStatus(w.id, 'completed')}
                            className="px-2 py-1 rounded border border-[#DED9CE] text-[10px] font-bold cursor-pointer"
                          >
                            Complete
                          </button>
                          <button
                            type="button"
                            onClick={() => handleQuickStatus(w.id, 'cancelled')}
                            className="px-2 py-1 rounded bg-red-600 text-white text-[10px] font-bold cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleQuickStatus(w.id, 'archived')}
                            className="px-2 py-1 rounded border border-[#DED9CE] text-[10px] font-bold cursor-pointer"
                          >
                            Archive
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Enrolled Students & Attendance Management */}
        {selectedWebinar && (
          <section className="rounded-3xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-serif font-bold">
                  Attendance &amp; Certificates — {selectedWebinar.title}
                </h2>
                <p className="text-xs text-[#69665F]">
                  Only students with verified paid status and confirmed live attendance can earn an official AlgoMania certificate.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedWebinar(null)}
                className="text-xs font-mono underline cursor-pointer"
              >
                Close Panel
              </button>
            </div>

            {loadingPurchases ? (
              <p className="text-xs font-mono">Loading registrations...</p>
            ) : purchases.length === 0 ? (
              <p className="text-xs text-[#69665F]">No purchases recorded yet for this webinar.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#DED9CE] dark:border-[#383630] font-mono">
                    <tr>
                      <th className="p-3">Student</th>
                      <th className="p-3">Payment</th>
                      <th className="p-3">Attendance</th>
                      <th className="p-3">Certificate</th>
                      <th className="p-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DED9CE] dark:divide-[#383630]">
                    {purchases.map((p) => (
                      <tr key={p.purchaseId}>
                        <td className="p-3">
                          <div className="font-bold text-[#0B3018] dark:text-[#FFFDF8]">
                            {p.studentName || 'Student'}
                          </div>
                          <div className="text-[11px] text-[#69665F]">{p.userEmail}</div>
                          <div className="text-[10px] font-mono text-[#777268]">
                            {p.purchaseId} • {p.razorpayPaymentId || p.orderId}
                          </div>
                        </td>
                        <td className="p-3 font-mono">
                          <div>{p.paymentStatus}</div>
                          <div>₹{p.amountInr}</div>
                        </td>
                        <td className="p-3 font-mono">{p.attendanceStatus}</td>
                        <td className="p-3 font-mono">
                          {p.certificateId ? (
                            <Link
                              href={`/certificates/verify/${p.certificateId}`}
                              className="text-[#0B3018] underline font-bold"
                            >
                              {p.certificateId}
                            </Link>
                          ) : (
                            p.certificateStatus
                          )}
                        </td>
                        <td className="p-3">
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                handleAttendanceUpdate(p.purchaseId, 'attended', {
                                  issueCertificate: true,
                                })
                              }
                              className="px-2.5 py-1 rounded bg-emerald-700 text-white text-[10px] font-bold cursor-pointer"
                            >
                              Mark Attended &amp; Issue Cert
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAttendanceUpdate(p.purchaseId, 'not_attended')}
                              className="px-2.5 py-1 rounded bg-red-600 text-white text-[10px] font-bold cursor-pointer"
                            >
                              Not Attended
                            </button>
                            {p.certificateId && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleAttendanceUpdate(p.purchaseId, 'completed', {
                                    forceReissue: true,
                                  })
                                }
                                className="px-2.5 py-1 rounded border border-[#DED9CE] text-[10px] font-bold cursor-pointer"
                              >
                                Authorized Reissue
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
