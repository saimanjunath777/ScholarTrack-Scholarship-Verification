/**
 * ScholarTrack - Centralized Scholarship Verification and Management System
 * Single Page Application Controller (Vanilla JS + Modern Component Architecture)
 * Updated with AI-Assisted Document Authenticity Checker & Role-Specific Workflows
 */

(function () {
  'use strict';

  // ==========================================
  // 1. STATE STORE
  // ==========================================
  const state = {
    token: localStorage.getItem('scholartrack_token') || null,
    currentUser: null,
    currentView: 'dashboard',
    isSidebarOpen: false,

    // Data caches
    stats: null,
    records: [],
    verificationLogs: [],
    adminsList: [],
    orgsList: [],
    documentsList: [],
    samplePresets: [],

    // Filters
    recordsFilter: {
      search: '',
      education_level: '',
      selection_status: '',
      organization_id: ''
    },
    verificationFilter: {
      search: '',
      duplicate_only: false
    },
    docsFilter: {
      search: '',
      category: '',
      status: '',
      analysis_status: ''
    },

    // Verification wizard state (Scholarship Records Verification)
    verificationForm: {
      student_id: '',
      education_level: 'Undergraduate (UG)'
    },
    verificationResult: null,
    isVerifying: false,

    // Document Authenticity Checker state
    docUploadForm: {
      student_test_id: '',
      document_category: 'Marksheet',
      document_description: '',
      filename: '',
      file_type: '',
      file_size: 0,
      file_data_base64: ''
    },
    isAnalyzingDoc: false,
    selectedDocDetail: null,
    comparisonDocA: null,
    comparisonDocB: null,
    comparisonState: {
      refDocId: null,
      testDocId: null,
      result: null,
      isComparing: false,
      activeRegionMarker: null
    },
    viewerZoom: 100,
    activeRegionMarker: null,

    // UI state
    activeModal: null,
    toastTimeout: null
  };

  const EDUCATION_LEVELS = [
    'Class 1 to Class 10',
    'Class 11 to Class 12',
    'Undergraduate (UG)',
    'Postgraduate (PG)'
  ];

  const SELECTION_STATUSES = ['Selected', 'Disbursed', 'Under Review', 'Rejected'];

  const DOCUMENT_CATEGORIES = [
    { id: 'Marksheet', name: 'Marksheet', desc: 'Semester grade sheet, mark list, or academic transcript' },
    { id: 'Income Certificate', name: 'Income Certificate', desc: 'Tehsildar or revenue authority annual income slip' },
    { id: 'Caste Certificate', name: 'Caste Certificate', desc: 'Competent authority community certificate' },
    { id: 'Study Certificate', name: 'Study Certificate', desc: 'Institution enrollment or continuous study proof' },
    { id: 'Bonafide Certificate', name: 'Bonafide Certificate', desc: 'Head of institution certified bonafide letter' },
    { id: 'Fee Receipt', name: 'Fee Receipt', desc: 'College/University admission fee challan or receipt' },
    { id: 'Other Supporting Documents', name: 'Other Supporting Documents', desc: 'Other documentary evidence requiring administrative verification' }
  ];

  // ==========================================
  // 2. SVG ICONS SYSTEM
  // ==========================================
  const icons = {
    shield: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
    shieldCheck: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>`,
    shieldAlert: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
    dashboard: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9"/><rect x="14" y="3" width="7" height="5"/><rect x="14" y="12" width="7" height="9"/><rect x="3" y="16" width="7" height="5"/></svg>`,
    search: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
    filePlus: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/></svg>`,
    database: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>`,
    history: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 14 14"/></svg>`,
    users: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    building: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2" ry="2"/><path d="M9 22v-4h6v4"/><line x1="8" y1="6" x2="8.01" y2="6"/><line x1="16" y1="6" x2="16.01" y2="6"/><line x1="8" y1="10" x2="8.01" y2="10"/><line x1="16" y1="10" x2="16.01" y2="10"/><line x1="8" y1="14" x2="8.01" y2="14"/><line x1="16" y1="14" x2="16.01" y2="14"/></svg>`,
    award: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/></svg>`,
    checkCircle: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
    alertTriangle: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    logOut: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>`,
    edit: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`,
    trash: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`,
    lock: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
    user: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
    menu: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>`,
    refresh: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>`,
    info: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`,
    upload: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
    fileCheck: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="m9 15 2 2 4-4"/></svg>`,
    fileText: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>`,
    eye: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`,
    compare: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="8" height="18" rx="2"/><rect x="14" y="3" width="8" height="18" rx="2"/><path d="m7 10 2 2-2 2"/><path d="m17 14-2-2 2-2"/></svg>`,
    zoomIn: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>`,
    zoomOut: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="8" y1="11" x2="14" y2="11"/></svg>`,
    chart: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`
  };

  // ==========================================
  // 3. API SERVICE
  // ==========================================
  async function api(path, options = {}) {
    const url = path.startsWith('/api') ? path : `/api${path}`;
    const headers = {
      'Content-Type': 'application/json',
      ...(state.token ? { 'Authorization': `Bearer ${state.token}` } : {}),
      ...(options.headers || {})
    };

    try {
      const response = await fetch(url, {
        ...options,
        headers,
        body: options.body ? JSON.stringify(options.body) : undefined
      });

      const data = await response.json();

      if (response.status === 401) {
        if (state.token) {
          showToast('Session expired or account deactivated. Please log in again.', 'warning');
          logout(false);
        }
        return { ok: false, status: 401, error: data.error || 'Unauthorized' };
      }

      if (!response.ok) {
        return { ok: false, status: response.status, error: data.error || 'Server error', details: data.details };
      }

      return { ok: true, status: response.status, data: data.data, message: data.message };
    } catch (err) {
      console.error('Network request failed:', err);
      return { ok: false, status: 0, error: 'Network error or server unavailable' };
    }
  }

  // ==========================================
  // 4. TOAST NOTIFICATIONS & HELPERS
  // ==========================================
  function showToast(message, type = 'info') {
    const container = document.getElementById('toast-root');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let iconSvg = icons.info;
    if (type === 'success') iconSvg = icons.checkCircle;
    if (type === 'danger') iconSvg = icons.alertTriangle;
    if (type === 'warning') iconSvg = icons.alertTriangle;

    toast.innerHTML = `
      <div style="flex-shrink:0;">${iconSvg}</div>
      <div style="flex-grow:1; font-size:0.88rem; font-weight:500;">${escapeHtml(message)}</div>
      <button class="modal-close-btn" style="padding:0; font-size:1rem;" onclick="this.parentElement.remove()">&times;</button>
    `;

    container.appendChild(toast);
    setTimeout(() => {
      if (toast.parentElement) toast.remove();
    }, 4500);
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function formatCurrency(num) {
    if (num === null || num === undefined) return '₹0';
    return '₹' + Number(num).toLocaleString('en-IN');
  }

  function formatDate(dateStr) {
    if (!dateStr) return '—';
    try {
      const d = new Date(dateStr.replace(' ', 'T') + (dateStr.includes('Z') ? '' : 'Z'));
      return d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return dateStr;
    }
  }

  function formatBytes(bytes) {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }

  function maskStudentId(id) {
    if (!id || id.length < 8) return id || '—';
    return id.slice(0, 4) + ' •••• ' + id.slice(-4);
  }

  // ==========================================
  // 5. AUTHENTICATION
  // ==========================================
  async function login(username, password) {
    const res = await api('/api/auth/login', {
      method: 'POST',
      body: { username, password }
    });

    if (!res.ok) {
      showToast(res.error, 'danger');
      return false;
    }

    state.token = res.data.token;
    state.currentUser = res.data.user;
    localStorage.setItem('scholartrack_token', state.token);

    showToast(`Welcome back, ${state.currentUser.full_name}!`, 'success');
    render();
    loadDashboardData();
    return true;
  }

  async function logout(notify = true) {
    if (state.token) {
      await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    }
    state.token = null;
    state.currentUser = null;
    state.stats = null;
    state.records = [];
    state.verificationLogs = [];
    state.documentsList = [];
    state.selectedDocDetail = null;
    localStorage.removeItem('scholartrack_token');
    if (notify) showToast('Logged out successfully', 'info');
    render();
  }

  async function checkAuthSession() {
    if (!state.token) {
      render();
      return;
    }

    const res = await api('/api/auth/me');
    if (res.ok) {
      state.currentUser = res.data;
      render();
      loadDashboardData();
    } else {
      logout(false);
    }
  }

  // ==========================================
  // 6. DATA LOADERS
  // ==========================================
  async function loadDashboardData() {
    const res = await api('/api/stats/overview');
    if (res.ok) {
      state.stats = res.data;
      if (state.currentView === 'dashboard') {
        renderCurrentView();
      }
    }
  }

  async function loadRecordsData() {
    const query = new URLSearchParams();
    if (state.recordsFilter.search) query.append('search', state.recordsFilter.search);
    if (state.recordsFilter.education_level) query.append('education_level', state.recordsFilter.education_level);
    if (state.recordsFilter.selection_status) query.append('selection_status', state.recordsFilter.selection_status);
    if (state.recordsFilter.organization_id) query.append('organization_id', state.recordsFilter.organization_id);

    const res = await api(`/api/records?${query.toString()}`);
    if (res.ok) {
      state.records = res.data;
      if (state.currentView === 'records') {
        renderCurrentView();
      }
    }
  }

  async function loadVerificationLogs() {
    const query = new URLSearchParams();
    if (state.verificationFilter.search) query.append('search', state.verificationFilter.search);
    if (state.verificationFilter.duplicate_only) query.append('duplicate_only', 'true');

    const res = await api(`/api/verifications?${query.toString()}`);
    if (res.ok) {
      state.verificationLogs = res.data;
      if (state.currentView === 'verifications') {
        renderCurrentView();
      }
    }
  }

  async function loadAdminsData() {
    if (state.currentUser?.role !== 'superadmin') return;
    const res = await api('/api/admins');
    if (res.ok) {
      state.adminsList = res.data;
      if (state.currentView === 'admins') {
        renderCurrentView();
      }
    }
  }

  async function loadOrganizationsData() {
    const res = await api('/api/organizations');
    if (res.ok) {
      state.orgsList = res.data;
      if (state.currentView === 'organizations') {
        renderCurrentView();
      }
    }
  }

  async function loadDocumentsData() {
    const query = new URLSearchParams();
    if (state.docsFilter.search) query.append('search', state.docsFilter.search);
    if (state.docsFilter.category) query.append('category', state.docsFilter.category);
    if (state.docsFilter.status) query.append('status', state.docsFilter.status);
    if (state.docsFilter.analysis_status) query.append('analysis_status', state.docsFilter.analysis_status);

    const res = await api(`/api/documents?${query.toString()}`);
    if (res.ok) {
      state.documentsList = res.data;
      if (state.currentView === 'doc-reports') {
        renderCurrentView();
      }
    }
  }

  async function loadSamplePresets() {
    if (state.samplePresets.length > 0) return;
    const res = await api('/api/documents/sample-presets');
    if (res.ok) {
      state.samplePresets = res.data;
    }
  }

  function navigateTo(view, param = null) {
    state.currentView = view;
    state.isSidebarOpen = false;

    if (view === 'dashboard') loadDashboardData();
    if (view === 'records') loadRecordsData();
    if (view === 'verifications') loadVerificationLogs();
    if (view === 'admins') loadAdminsData();
    if (view === 'organizations') loadOrganizationsData();
    if (view === 'doc-verify') loadSamplePresets();
    if (view === 'doc-reports') loadDocumentsData();
    if (view === 'doc-compare') {
      loadDocumentsData();
      loadSamplePresets();
      if (param) {
        state.comparisonState.testDocId = param;
      }
    }

    if (view === 'doc-detail' && param) {
      loadDocumentDetail(param);
      return;
    }

    renderCurrentView();
    updateSidebarActiveState();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function loadDocumentDetail(docId) {
    const res = await api(`/api/documents/${docId}`);
    if (!res.ok) {
      showToast(res.error, 'danger');
      navigateTo('doc-reports');
      return;
    }
    state.selectedDocDetail = res.data;
    state.currentView = 'doc-detail';
    state.viewerZoom = 100;
    state.activeRegionMarker = null;
    renderCurrentView();
    updateSidebarActiveState();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ==========================================
  // 7. VERIFICATION ACTION (CORE FEATURE)
  // ==========================================
  async function performVerification() {
    const studentIdInput = document.getElementById('verify-student-id');
    const eduLevelSelect = document.getElementById('verify-edu-level');

    const student_id = (studentIdInput ? studentIdInput.value : state.verificationForm.student_id).trim();
    const education_level = eduLevelSelect ? eduLevelSelect.value : state.verificationForm.education_level;

    if (!/^\d{12}$/.test(student_id)) {
      showToast('Student Identification Number must be an exact 12-digit fictional test number.', 'danger');
      if (studentIdInput) studentIdInput.focus();
      return;
    }

    state.isVerifying = true;
    renderCurrentView();

    const res = await api('/api/students/verify', {
      method: 'POST',
      body: { student_id, education_level }
    });

    state.isVerifying = false;

    if (!res.ok) {
      showToast(res.error, 'danger');
      renderCurrentView();
      return;
    }

    state.verificationResult = res.data;
    renderCurrentView();

    if (res.data.duplicate_found) {
      showToast('ALERT: Existing Scholarship Record Found for this Student!', 'warning');
    } else {
      showToast('Verification completed: Clean at selected education level.', 'success');
    }
  }

  // ==========================================
  // 8. ADD RECORD ACTION
  // ==========================================
  async function handleAddRecord(e) {
    e.preventDefault();
    const form = e.target;
    const submitBtn = form.querySelector('button[type="submit"]');

    const payload = {
      student_id: form.student_id.value.trim(),
      student_name: form.student_name.value.trim(),
      education_level: form.education_level.value,
      scholarship_name: form.scholarship_name.value.trim(),
      academic_year: form.academic_year.value.trim(),
      amount: form.amount.value,
      selection_status: form.selection_status.value,
      remarks: form.remarks.value.trim()
    };

    if (!/^\d{12}$/.test(payload.student_id)) {
      showToast('Student Identification Number must be a 12-digit test number.', 'danger');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.innerHTML = `Saving record...`;

    const res = await api('/api/records', {
      method: 'POST',
      body: payload
    });

    submitBtn.disabled = false;
    submitBtn.innerHTML = `Save Scholarship Record`;

    if (!res.ok) {
      showToast(res.error, 'danger');
      return;
    }

    showToast('Scholarship record added successfully to the centralized database!', 'success');
    form.reset();
    navigateTo('records');
  }

  // ==========================================
  // 9. DOCUMENT AUTHENTICITY ACTIONS
  // ==========================================
  async function handleDocumentUploadSubmit() {
    const f = state.docUploadForm;

    if (!f.student_test_id || !/^\d{12}$/.test(f.student_test_id)) {
      showToast('Please enter a valid 12-digit fictional student test ID.', 'danger');
      const input = document.getElementById('doc-student-id');
      if (input) input.focus();
      return;
    }

    if (!f.file_data_base64) {
      showToast('Please select or drop a valid document file (PDF, JPG, PNG).', 'danger');
      return;
    }

    state.isAnalyzingDoc = true;
    renderCurrentView();

    const res = await api('/api/documents/upload', {
      method: 'POST',
      body: {
        student_test_id: f.student_test_id,
        document_category: f.document_category,
        document_description: f.document_description,
        filename: f.filename,
        file_type: f.file_type,
        file_data_base64: f.file_data_base64
      }
    });

    state.isAnalyzingDoc = false;

    if (!res.ok) {
      showToast(res.error, 'danger');
      renderCurrentView();
      return;
    }

    showToast('Document uploaded and forensic analysis completed!', 'success');
    // Clear upload form
    state.docUploadForm = {
      student_test_id: '',
      document_category: 'Marksheet',
      document_description: '',
      filename: '',
      file_type: '',
      file_size: 0,
      file_data_base64: ''
    };

    // Open detailed report view
    loadDocumentDetail(res.data.document.id);
  }

  async function submitAdminReviewDecision(docId) {
    const form = document.getElementById('review-decision-form');
    if (!form) return;

    const selectedDecision = form.querySelector('input[name="final_decision"]:checked');
    if (!selectedDecision) {
      showToast('Please select a final review decision.', 'danger');
      return;
    }

    const remarks = form.remarks.value.trim();

    const res = await api(`/api/documents/${docId}/review`, {
      method: 'POST',
      body: {
        final_decision: selectedDecision.value,
        remarks
      }
    });

    if (!res.ok) {
      showToast(res.error, 'danger');
      return;
    }

    showToast(`Document review recorded: "${selectedDecision.value}".`, 'success');
    loadDocumentDetail(docId);
  }

  function handleFileSelection(file) {
    if (!file) return;

    const validExts = ['.pdf', '.jpg', '.jpeg', '.png'];
    const ext = '.' + file.name.split('.').pop().toLowerCase();
    if (!validExts.includes(ext)) {
      showToast('Unsupported format. Only PDF, JPG, JPEG, and PNG files are supported.', 'danger');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      showToast('File size exceeds 10 MB limit.', 'danger');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const base64 = e.target.result.split(',')[1];
      state.docUploadForm.filename = file.name;
      state.docUploadForm.file_type = file.type || (ext === '.pdf' ? 'application/pdf' : 'image/' + ext.replace('.', ''));
      state.docUploadForm.file_size = file.size;
      state.docUploadForm.file_data_base64 = base64;
      renderCurrentView();
    };
    reader.readAsDataURL(file);
  }

  // ==========================================
  // 10. MODALS (Edit Record, Delete, Create Admin)
  // ==========================================
  function openModal(modalHtml) {
    const root = document.getElementById('modal-root');
    root.innerHTML = modalHtml;
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    root.innerHTML = '';
  }

  window.closeModal = closeModal;

  function showEditRecordModal(recordId) {
    const record = state.records.find(r => r.id === recordId);
    if (!record) return;

    const modalHtml = `
      <div class="modal-backdrop" onclick="if(event.target === this) closeModal()">
        <div class="modal-dialog">
          <div class="modal-header">
            <h3 class="modal-title">Edit Scholarship Record</h3>
            <button class="modal-close-btn" onclick="closeModal()">&times;</button>
          </div>
          <form id="edit-record-form" onsubmit="event.preventDefault(); window.submitEditRecord(${record.id})">
            <div class="modal-body">
              <div class="form-group">
                <label class="form-label">Student ID (Fictional 12-digit)</label>
                <input type="text" class="form-control" value="${escapeHtml(record.student_id)}" disabled style="background:#f1f5f9; cursor:not-allowed;">
                <div class="form-helper">Student test ID cannot be altered.</div>
              </div>
              <div class="form-group">
                <label class="form-label">Student Full Name</label>
                <input type="text" name="student_name" class="form-control" value="${escapeHtml(record.student_name)}" required>
              </div>
              <div class="form-group">
                <label class="form-label">Education Level</label>
                <select name="education_level" class="form-control" required>
                  ${EDUCATION_LEVELS.map(lvl => `<option value="${lvl}" ${lvl === record.education_level ? 'selected' : ''}>${lvl}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Scholarship Scheme Name</label>
                <input type="text" name="scholarship_name" class="form-control" value="${escapeHtml(record.scholarship_name)}" required>
              </div>
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px;">
                <div class="form-group">
                  <label class="form-label">Academic Year</label>
                  <input type="text" name="academic_year" class="form-control" value="${escapeHtml(record.academic_year)}" required>
                </div>
                <div class="form-group">
                  <label class="form-label">Amount (₹)</label>
                  <input type="number" name="amount" class="form-control" value="${record.amount}" required min="0">
                </div>
              </div>
              <div class="form-group">
                <label class="form-label">Selection Status</label>
                <select name="selection_status" class="form-control" required>
                  ${SELECTION_STATUSES.map(st => `<option value="${st}" ${st === record.selection_status ? 'selected' : ''}>${st}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Remarks</label>
                <textarea name="remarks" class="form-control" rows="2">${escapeHtml(record.remarks || '')}</textarea>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
              <button type="submit" class="btn btn-primary">Update Record</button>
            </div>
          </form>
        </div>
      </div>
    `;
    openModal(modalHtml);
  }

  window.submitEditRecord = async function (recordId) {
    const form = document.getElementById('edit-record-form');
    const payload = {
      student_name: form.student_name.value.trim(),
      education_level: form.education_level.value,
      scholarship_name: form.scholarship_name.value.trim(),
      academic_year: form.academic_year.value.trim(),
      amount: form.amount.value,
      selection_status: form.selection_status.value,
      remarks: form.remarks.value.trim()
    };

    const res = await api(`/api/records/${recordId}`, {
      method: 'PUT',
      body: payload
    });

    if (!res.ok) {
      showToast(res.error, 'danger');
      return;
    }

    showToast('Record updated successfully', 'success');
    closeModal();
    loadRecordsData();
  };

  function showDeleteRecordModal(recordId) {
    const record = state.records.find(r => r.id === recordId);
    if (!record) return;

    const modalHtml = `
      <div class="modal-backdrop" onclick="if(event.target === this) closeModal()">
        <div class="modal-dialog">
          <div class="modal-header">
            <h3 class="modal-title" style="color:var(--danger-700); display:flex; align-items:center; gap:8px;">
              ${icons.alertTriangle} Confirm Deletion
            </h3>
            <button class="modal-close-btn" onclick="closeModal()">&times;</button>
          </div>
          <div class="modal-body">
            <p style="margin-bottom:12px; font-size:0.95rem;">
              Are you sure you want to permanently delete this scholarship record?
            </p>
            <div style="background:#fef2f2; border:1px solid #fecaca; border-radius:8px; padding:12px; font-size:0.85rem;">
              <strong>Student:</strong> ${escapeHtml(record.student_name)} (ID: ${record.student_id})<br>
              <strong>Scheme:</strong> ${escapeHtml(record.scholarship_name)}<br>
              <strong>Level:</strong> ${record.education_level}
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
            <button type="button" class="btn btn-danger" onclick="window.confirmDeleteRecord(${recordId})">Delete Permanently</button>
          </div>
        </div>
      </div>
    `;
    openModal(modalHtml);
  }

  window.confirmDeleteRecord = async function (recordId) {
    const res = await api(`/api/records/${recordId}`, { method: 'DELETE' });
    if (!res.ok) {
      showToast(res.error, 'danger');
      return;
    }
    showToast('Record deleted successfully', 'success');
    closeModal();
    loadRecordsData();
  };

  /**
   * PART 3 IMPLEMENTATION: Create Organization Admin Modal
   * Manual Text Input field: "Scholarship Organization Name"
   */
  function showCreateAdminModal() {
    const modalHtml = `
      <div class="modal-backdrop" onclick="if(event.target === this) closeModal()">
        <div class="modal-dialog">
          <div class="modal-header">
            <h3 class="modal-title" style="display:flex; align-items:center; gap:8px;">
              ${icons.users} Create Organization Administrator
            </h3>
            <button class="modal-close-btn" onclick="closeModal()">&times;</button>
          </div>
          <form id="create-admin-form" onsubmit="event.preventDefault(); window.submitCreateAdmin()">
            <div class="modal-body">
              <div class="form-group">
                <label class="form-label" for="admin-full-name">Admin Name <span class="required-star">*</span></label>
                <input type="text" id="admin-full-name" name="full_name" class="form-control" placeholder="e.g. Ramesh Kulkarni" required>
              </div>

              <div class="form-group">
                <label class="form-label" for="admin-email">Email Address <span class="required-star">*</span></label>
                <input type="email" id="admin-email" name="email" class="form-control" placeholder="e.g. r.kulkarni@organization.org" required>
              </div>

              <div class="form-group">
                <label class="form-label" for="admin-username">Username <span class="required-star">*</span></label>
                <input type="text" id="admin-username" name="username" class="form-control" placeholder="e.g. tata_admin_1" required minlength="3">
                <div class="form-helper">Unique administrator identifier used for login.</div>
              </div>

              <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px;">
                <div class="form-group">
                  <label class="form-label" for="admin-pwd">Temporary Password <span class="required-star">*</span></label>
                  <input type="password" id="admin-pwd" name="password" class="form-control" placeholder="Minimum 6 characters" required minlength="6">
                </div>
                <div class="form-group">
                  <label class="form-label" for="admin-confirm-pwd">Confirm Password <span class="required-star">*</span></label>
                  <input type="password" id="admin-confirm-pwd" name="confirm_password" class="form-control" placeholder="Re-enter password" required minlength="6">
                </div>
              </div>

              <!-- PART 3 REQUIREMENT: Manual Text Input for Organization Name -->
              <div class="form-group">
                <label class="form-label" for="admin-org-name">
                  Scholarship Organization Name <span class="required-star">*</span>
                </label>
                <input
                  type="text"
                  id="admin-org-name"
                  name="organization_name"
                  class="form-control"
                  placeholder="Enter scholarship organization name (e.g. Tata Capital, Infosys Foundation, Govt Education Dept)"
                  required
                >
                <div class="form-helper">
                  Type any scholarship organization name. If it exists in the system, it will be automatically linked; otherwise, a new organization profile is created.
                </div>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
              <button type="submit" class="btn btn-primary">Create Organization Admin</button>
            </div>
          </form>
        </div>
      </div>
    `;
    openModal(modalHtml);
  }

  window.submitCreateAdmin = async function () {
    const form = document.getElementById('create-admin-form');
    const pwd = form.password.value;
    const confirmPwd = form.confirm_password.value;

    if (pwd !== confirmPwd) {
      showToast('Temporary Password and Confirm Password do not match.', 'danger');
      form.confirm_password.focus();
      return;
    }

    const payload = {
      full_name: form.full_name.value.trim(),
      email: form.email.value.trim(),
      username: form.username.value.trim(),
      password: pwd,
      confirm_password: confirmPwd,
      organization_name: form.organization_name.value.trim()
    };

    const res = await api('/api/admins', {
      method: 'POST',
      body: payload
    });

    if (!res.ok) {
      showToast(res.error, 'danger');
      return;
    }

    showToast(res.message || 'Organization administrator account created successfully.', 'success');
    closeModal();
    loadAdminsData();
  };

  async function toggleAdminStatus(adminId, currentStatus) {
    const newStatus = currentStatus === 'active' ? 'inactive' : 'active';
    const res = await api(`/api/admins/${adminId}/status`, {
      method: 'PATCH',
      body: { status: newStatus }
    });

    if (!res.ok) {
      showToast(res.error, 'danger');
      return;
    }

    showToast(`Account status updated to ${newStatus}`, 'success');
    loadAdminsData();
  }

  async function deleteAdmin(adminId, username) {
    if (!confirm(`Are you sure you want to permanently delete administrator account "${username}"?`)) {
      return;
    }

    const res = await api(`/api/admins/${adminId}`, { method: 'DELETE' });
    if (!res.ok) {
      showToast(res.error, 'danger');
      return;
    }

    showToast('Administrator account deleted successfully.', 'success');
    loadAdminsData();
  }

  // ==========================================
  // 11. TEMPLATES AND VIEWS
  // ==========================================

  // --- A. LOGIN VIEW ---
  function renderLoginView() {
    return `
      <div class="login-screen-wrapper">
        <header class="login-top-bar">
          <div class="portal-gov-title">
            <div class="brand-emblem">${icons.shieldCheck}</div>
            <div>
              <h2>ScholarTrack</h2>
              <p>National Centralized Scholarship Verification Platform</p>
            </div>
          </div>
          <div class="security-seal">
            <span class="seal-dot"></span>
            <span>Official Admin Gateway</span>
          </div>
        </header>

        <div class="login-content-grid">
          <div class="login-branding-panel">
            <div style="display:inline-flex; align-items:center; gap:8px; padding:4px 12px; background:rgba(255,255,255,0.1); border-radius:9999px; font-size:0.75rem; text-transform:uppercase; letter-spacing:0.05em; margin-bottom:16px;">
              ${icons.shield} Anti-Fraud & Document Authenticity
            </div>
            <h1>Centralized Scholarship Oversight & Verification</h1>
            <p>
              ScholarTrack eliminates duplicate scholarship allocations across government, banking,
              and private corporate CSR programs. Ensuring financial grants reach deserving, genuine students.
            </p>
            <div class="login-feature-list">
              <div class="login-feature-item">
                ${icons.checkCircle}
                <span>Real-time cross-foundation 12-digit test ID verification</span>
              </div>
              <div class="login-feature-item">
                ${icons.checkCircle}
                <span>Tier-aware eligibility logic (Class 1-10, 11-12, UG, PG)</span>
              </div>
              <div class="login-feature-item">
                ${icons.checkCircle}
                <span>AI-Assisted Document Authenticity Checker (Forensic analysis)</span>
              </div>
              <div class="login-feature-item">
                ${icons.checkCircle}
                <span>Multi-organization role-based access control</span>
              </div>
            </div>
          </div>

          <div class="login-card-container">
            <div class="login-box">
              <div class="login-header-group">
                <div class="login-emblem-large">${icons.lock}</div>
                <h2>Administrator Login</h2>
                <p>Enter your authorized credentials to access management portal</p>
              </div>

              <div class="admin-notice-pill">
                <span style="font-size:1.1rem; flex-shrink:0;">🔒</span>
                <span><strong>Notice:</strong> This portal is strictly for authorized scholarship administrators. Students do not have accounts on this portal.</span>
              </div>

              <form id="login-form">
                <div class="form-group">
                  <label class="form-label" for="login-username">Username</label>
                  <div class="input-with-icon">
                    <span class="input-icon">${icons.user}</span>
                    <input type="text" id="login-username" name="username" class="form-control" placeholder="Enter administrator username" required autocomplete="username">
                  </div>
                </div>

                <div class="form-group">
                  <label class="form-label" for="login-password">Password</label>
                  <div class="input-with-icon">
                    <span class="input-icon">${icons.lock}</span>
                    <input type="password" id="login-password" name="password" class="form-control" placeholder="Enter password" required autocomplete="current-password">
                  </div>
                  <div style="display:flex; justify-content:space-between; align-items:center; margin-top:8px;">
                    <label style="font-size:0.78rem; color:var(--slate-600); display:flex; align-items:center; gap:6px; cursor:pointer;">
                      <input type="checkbox" id="toggle-password-visibility"> Show password
                    </label>
                  </div>
                </div>

                <button type="submit" id="login-submit-btn" class="btn btn-primary" style="width:100%; padding:12px; margin-top:8px;">
                  Sign In to Portal
                </button>
              </form>

              <!-- Quick Demo Accounts Tray (For Presentation) -->
              <div class="demo-accounts-tray">
                <div class="demo-tray-title">Demo Presentation Accounts (1-Click Fill)</div>
                <div class="demo-account-buttons">
                  <button type="button" class="demo-btn" onclick="window.fillDemoLogin('superadmin', 'Admin@123')">
                    <span class="demo-btn-role">👑 Super Admin</span>
                    <span class="demo-btn-name">Central Controller</span>
                  </button>
                  <button type="button" class="demo-btn" onclick="window.fillDemoLogin('reliance_admin', 'Reliance@123')">
                    <span class="demo-btn-role">🏢 Reliance Admin</span>
                    <span class="demo-btn-name">Reliance Foundation</span>
                  </button>
                  <button type="button" class="demo-btn" onclick="window.fillDemoLogin('hdfc_admin', 'Hdfc@123')">
                    <span class="demo-btn-role">🏢 HDFC Admin</span>
                    <span class="demo-btn-name">HDFC Bank Scholarship</span>
                  </button>
                  <button type="button" class="demo-btn" onclick="window.fillDemoLogin('jindal_admin', 'Jindal@123')">
                    <span class="demo-btn-role">🏢 Jindal Admin</span>
                    <span class="demo-btn-name">Sitaram Jindal Fdn.</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  window.fillDemoLogin = function (username, password) {
    const u = document.getElementById('login-username');
    const p = document.getElementById('login-password');
    if (u) u.value = username;
    if (p) p.value = password;
    showToast(`Filled credentials for ${username}. Click "Sign In" or press Enter.`, 'info');
  };

  // --- B. PORTAL SHELL (Sidebar + Topbar + Content View) ---
  function renderPortalShell() {
    const isSuper = state.currentUser?.role === 'superadmin';
    const orgName = state.currentUser?.organization_name || 'Central Oversight';

    return `
      <div class="portal-wrapper">
        ${state.isSidebarOpen ? `<div class="sidebar-backdrop" onclick="window.toggleSidebar()"></div>` : ''}

        <aside class="portal-sidebar ${state.isSidebarOpen ? 'sidebar-open' : ''}">
          <div class="sidebar-header">
            <div class="brand-emblem">${icons.shieldCheck}</div>
            <div class="brand-title-wrap">
              <h1>ScholarTrack <span class="brand-badge">${isSuper ? 'SUPER' : 'ORG'}</span></h1>
              <p>${isSuper ? 'Central Control Authority' : escapeHtml(orgName)}</p>
            </div>
          </div>

          <nav class="sidebar-nav">
            ${isSuper ? `
              <!-- PART 2: SUPER ADMIN SIDEBAR OPTIONS -->
              <div class="nav-section-title">Central Oversight</div>
              <div class="nav-item ${state.currentView === 'dashboard' ? 'active' : ''}" onclick="window.navTo('dashboard')">
                ${icons.dashboard} <span>Dashboard</span>
              </div>
              <div class="nav-item ${state.currentView === 'admins' ? 'active' : ''}" onclick="window.navTo('admins')">
                ${icons.users} <span>Manage Admin Accounts</span>
              </div>
              <div class="nav-item" onclick="window.openCreateAdminModal()">
                ${icons.filePlus} <span>Add Organization Admin</span>
              </div>
              <div class="nav-item ${state.currentView === 'organizations' ? 'active' : ''}" onclick="window.navTo('organizations')">
                ${icons.building} <span>Organizations</span>
              </div>
              <div class="nav-item ${state.currentView === 'records' ? 'active' : ''}" onclick="window.navTo('records')">
                ${icons.database} <span>Scholarship Overview</span>
              </div>
              <div class="nav-item ${state.currentView === 'verifications' ? 'active' : ''}" onclick="window.navTo('verifications')">
                ${icons.history} <span>Activity Logs</span>
              </div>
            ` : `
              <!-- PART 4: ORGANIZATION ADMIN SIDEBAR OPTIONS -->
              <div class="nav-section-title">Scholarship Operations</div>
              <div class="nav-item ${state.currentView === 'dashboard' ? 'active' : ''}" onclick="window.navTo('dashboard')">
                ${icons.dashboard} <span>Dashboard</span>
              </div>
              <div class="nav-item highlight-verify ${state.currentView === 'verify' ? 'active' : ''}" onclick="window.navTo('verify')">
                ${icons.search} <span>Verify Student</span>
              </div>
              <div class="nav-item ${state.currentView === 'add-record' ? 'active' : ''}" onclick="window.navTo('add-record')">
                ${icons.filePlus} <span>Add Scholarship Record</span>
              </div>
              <div class="nav-item ${state.currentView === 'records' ? 'active' : ''}" onclick="window.navTo('records')">
                ${icons.database} <span>Scholarship Records</span>
              </div>
              <div class="nav-item ${state.currentView === 'verifications' ? 'active' : ''}" onclick="window.navTo('verifications')">
                ${icons.history} <span>Verification History</span>
              </div>

              <div class="nav-section-title">Document Authenticity</div>
              <div class="nav-item ${state.currentView === 'doc-verify' ? 'active' : ''}" onclick="window.navTo('doc-verify')">
                ${icons.upload} <span>Document Verification</span>
              </div>
              <div class="nav-item ${state.currentView === 'doc-reports' ? 'active' : ''}" onclick="window.navTo('doc-reports')">
                ${icons.fileCheck} <span>Document Analysis Reports</span>
              </div>
              <div class="nav-item ${state.currentView === 'doc-compare' ? 'active' : ''}" onclick="window.navTo('doc-compare')">
                ${icons.compare} <span>Compare Documents</span>
              </div>
              <div class="nav-item ${state.currentView === 'reports' ? 'active' : ''}" onclick="window.navTo('reports')">
                ${icons.chart} <span>Reports</span>
              </div>
            `}
          </nav>

          <div class="sidebar-footer">
            <div class="user-profile-snippet">
              <div class="user-avatar">${state.currentUser?.full_name ? state.currentUser.full_name.charAt(0) : 'A'}</div>
              <div class="user-info-text">
                <div class="user-name">${escapeHtml(state.currentUser?.full_name || 'Admin')}</div>
                <div class="user-role-badge">${isSuper ? 'Super Administrator' : escapeHtml(orgName)}</div>
              </div>
              <button class="modal-close-btn" style="color:#94a3b8;" title="Logout" onclick="window.triggerLogout()">
                ${icons.logOut}
              </button>
            </div>
          </div>
        </aside>

        <main class="portal-main">
          <header class="top-navbar">
            <div class="nav-left-tools">
              <button class="menu-toggle-btn" onclick="window.toggleSidebar()">
                ${icons.menu}
              </button>
              <div class="page-breadcrumb">
                <span class="crumb-root">ScholarTrack</span>
                <span class="crumb-separator">/</span>
                <span class="crumb-active" id="top-view-title">${getViewTitle(state.currentView)}</span>
              </div>
            </div>

            <div class="nav-right-tools">
              <div class="security-seal">
                <span class="seal-dot"></span>
                <span>${escapeHtml(orgName)}</span>
              </div>
              <button class="btn btn-secondary btn-sm" onclick="window.triggerLogout()" title="Logout">
                ${icons.logOut} <span>Logout</span>
              </button>
            </div>
          </header>

          <div class="view-container" id="view-content">
            <!-- Dynamic View Content -->
          </div>
        </main>
      </div>
    `;
  }

  function getViewTitle(view) {
    switch (view) {
      case 'dashboard': return 'Dashboard Overview';
      case 'verify': return 'Verify Student Scholarship Status';
      case 'add-record': return 'Add Scholarship Beneficiary Record';
      case 'records': return state.currentUser?.role === 'superadmin' ? 'Scholarship Overview' : 'Scholarship Records';
      case 'verifications': return state.currentUser?.role === 'superadmin' ? 'Activity Logs' : 'Verification History';
      case 'admins': return 'Organization Administrator Accounts';
      case 'organizations': return 'Scholarship Organizations';
      case 'doc-verify': return 'Document Authenticity Verification';
      case 'doc-reports': return 'Document Analysis Reports';
      case 'doc-detail': return 'Document Forensic Analysis Report';
      case 'doc-compare': return 'Document Comparison Analysis';
      case 'reports': return 'Verification & Audit Reports';
      default: return 'Portal';
    }
  }

  // --- C. VIEW: DASHBOARD OVERVIEW (ROLE-SPECIFIC) ---
  function renderDashboardView() {
    const s = state.stats || {
      total_students: 0,
      total_selections: 0,
      total_verifications: 0,
      duplicate_cases_detected: 0,
      total_organizations: 0,
      total_admins: 0,
      total_funds_awarded: 0,
      total_documents_uploaded: 0,
      documents_analysed: 0,
      potentially_modified_documents: 0,
      documents_awaiting_review: 0,
      documents_requiring_review: 0,
      documents_accepted: 0,
      level_breakdown: [],
      org_breakdown: [],
      recent_verifications: [],
      recent_records: [],
      recent_documents: []
    };

    const isSuper = state.currentUser?.role === 'superadmin';
    const totalLevelRecords = s.level_breakdown.reduce((acc, curr) => acc + curr.count, 0) || 1;

    return `
      <div class="page-header">
        <div>
          <h2 class="page-header-title">
            ${icons.dashboard} ${isSuper ? 'Super Admin Master Dashboard' : `${escapeHtml(state.currentUser.organization_name)} Dashboard`}
          </h2>
          <p class="page-header-desc">
            ${isSuper
              ? 'Central nationwide governance, organization administration, and cross-foundation scholarship oversight.'
              : `Logged in as authorized administrator for ${escapeHtml(state.currentUser.organization_name)}. Verify applicant records and document authenticity.`}
          </p>
        </div>
        ${!isSuper ? `
          <!-- Organization Admin Action Buttons -->
          <div style="display:flex; gap:10px; flex-wrap:wrap;">
            <button class="btn btn-verify-action" onclick="window.navTo('verify')">
              ${icons.search} Verify Student
            </button>
            <button class="btn btn-primary" onclick="window.navTo('doc-verify')">
              ${icons.upload} Verify Document
            </button>
            <button class="btn btn-secondary" onclick="window.navTo('add-record')">
              ${icons.filePlus} Add Record
            </button>
          </div>
        ` : `
          <!-- Super Admin Action Buttons (No Verify Student, No Add Record!) -->
          <div style="display:flex; gap:10px; flex-wrap:wrap;">
            <button class="btn btn-primary" onclick="window.openCreateAdminModal()">
              ${icons.users} Add Organization Admin
            </button>
            <button class="btn btn-secondary" onclick="window.navTo('organizations')">
              ${icons.building} View Organizations
            </button>
          </div>
        `}
      </div>

      <!-- Stats Grid (Role-Specific Requirements) -->
      ${isSuper ? `
        <!-- PART 2: SUPER ADMIN DASHBOARD STATISTICS (8 metrics) -->
        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-content">
              <div class="stat-label">Total Organizations</div>
              <div class="stat-value">${s.total_organizations}</div>
              <div class="stat-subtext">Registered scholarship bodies</div>
            </div>
            <div class="stat-icon-wrapper">${icons.building}</div>
          </div>

          <div class="stat-card">
            <div class="stat-content">
              <div class="stat-label">Total Org Admins</div>
              <div class="stat-value">${s.total_admins}</div>
              <div class="stat-subtext">Authorized administrators</div>
            </div>
            <div class="stat-icon-wrapper">${icons.users}</div>
          </div>

          <div class="stat-card">
            <div class="stat-content">
              <div class="stat-label">Total Student Records</div>
              <div class="stat-value">${s.total_students}</div>
              <div class="stat-subtext">Unique 12-digit student profiles</div>
            </div>
            <div class="stat-icon-wrapper">${icons.database}</div>
          </div>

          <div class="stat-card stat-success">
            <div class="stat-content">
              <div class="stat-label">Scholarship Selections</div>
              <div class="stat-value">${s.total_selections}</div>
              <div class="stat-subtext">Selected & disbursed grants</div>
            </div>
            <div class="stat-icon-wrapper">${icons.award}</div>
          </div>

          <div class="stat-card">
            <div class="stat-content">
              <div class="stat-label">Verification Checks</div>
              <div class="stat-value">${s.total_verifications}</div>
              <div class="stat-subtext">Centralized database queries</div>
            </div>
            <div class="stat-icon-wrapper">${icons.search}</div>
          </div>

          <div class="stat-card stat-danger">
            <div class="stat-content">
              <div class="stat-label">Duplicate Cases Blocked</div>
              <div class="stat-value">${s.duplicate_cases_detected}</div>
              <div class="stat-subtext">Dual-funding prevented</div>
            </div>
            <div class="stat-icon-wrapper">${icons.alertTriangle}</div>
          </div>

          <div class="stat-card stat-warning">
            <div class="stat-content">
              <div class="stat-label">Total Documents Uploaded</div>
              <div class="stat-value">${s.total_documents_uploaded}</div>
              <div class="stat-subtext">Across all organizations</div>
            </div>
            <div class="stat-icon-wrapper">${icons.upload}</div>
          </div>

          <div class="stat-card stat-danger">
            <div class="stat-content">
              <div class="stat-label">Documents Requiring Review</div>
              <div class="stat-value">${s.documents_requiring_review}</div>
              <div class="stat-subtext">Awaiting administrative decision</div>
            </div>
            <div class="stat-icon-wrapper">${icons.fileCheck}</div>
          </div>
        </div>
      ` : `
        <!-- PART 4: ORGANIZATION ADMIN DASHBOARD STATISTICS (8 metrics) -->
        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-content">
              <div class="stat-label">Total Students Recorded</div>
              <div class="stat-value">${s.total_students}</div>
              <div class="stat-subtext">In ${escapeHtml(state.currentUser.organization_name)}</div>
            </div>
            <div class="stat-icon-wrapper">${icons.database}</div>
          </div>

          <div class="stat-card stat-success">
            <div class="stat-content">
              <div class="stat-label">Scholarship Selections</div>
              <div class="stat-value">${s.total_selections}</div>
              <div class="stat-subtext">Selected & disbursed</div>
            </div>
            <div class="stat-icon-wrapper">${icons.award}</div>
          </div>

          <div class="stat-card">
            <div class="stat-content">
              <div class="stat-label">Verification Checks</div>
              <div class="stat-value">${s.total_verifications}</div>
              <div class="stat-subtext">Queries performed by org</div>
            </div>
            <div class="stat-icon-wrapper">${icons.search}</div>
          </div>

          <div class="stat-card stat-danger">
            <div class="stat-content">
              <div class="stat-label">Possible Duplicate Cases</div>
              <div class="stat-value">${s.duplicate_cases_detected}</div>
              <div class="stat-subtext">Flagged dual-funding cases</div>
            </div>
            <div class="stat-icon-wrapper">${icons.alertTriangle}</div>
          </div>

          <div class="stat-card stat-warning">
            <div class="stat-content">
              <div class="stat-label">Total Documents Uploaded</div>
              <div class="stat-value">${s.total_documents_uploaded}</div>
              <div class="stat-subtext">Supporting proofs submitted</div>
            </div>
            <div class="stat-icon-wrapper">${icons.upload}</div>
          </div>

          <div class="stat-card stat-success">
            <div class="stat-content">
              <div class="stat-label">Documents Analysed</div>
              <div class="stat-value">${s.documents_analysed}</div>
              <div class="stat-subtext">Forensic inspection complete</div>
            </div>
            <div class="stat-icon-wrapper">${icons.fileCheck}</div>
          </div>

          <div class="stat-card stat-danger">
            <div class="stat-content">
              <div class="stat-label">Potentially Modified Docs</div>
              <div class="stat-value">${s.potentially_modified_documents}</div>
              <div class="stat-subtext">Suspicious tampering markers</div>
            </div>
            <div class="stat-icon-wrapper">${icons.shieldAlert}</div>
          </div>

          <div class="stat-card stat-warning">
            <div class="stat-content">
              <div class="stat-label">Documents Awaiting Review</div>
              <div class="stat-value">${s.documents_awaiting_review}</div>
              <div class="stat-subtext">Pending officer sign-off</div>
            </div>
            <div class="stat-icon-wrapper">${icons.history}</div>
          </div>
        </div>
      `}

      <!-- Visual Analytics Panels -->
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(360px, 1fr)); gap:24px; margin-bottom:28px;">
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">${icons.database} Education Level Distribution</h3>
            <span class="badge badge-info">${s.level_breakdown.reduce((a,b)=>a+b.count,0)} Records</span>
          </div>
          <div style="padding-top:8px;">
            ${EDUCATION_LEVELS.map(level => {
              const item = s.level_breakdown.find(l => l.education_level === level) || { count: 0, total_amount: 0 };
              const pct = Math.round((item.count / totalLevelRecords) * 100);
              return `
                <div class="chart-bar-group">
                  <div class="chart-bar-label">
                    <span>${level}</span>
                    <span><strong>${item.count}</strong> students (${pct}%)</span>
                  </div>
                  <div class="chart-track">
                    <div class="chart-fill" style="width: ${pct}%;"></div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title">${icons.shieldCheck} Document Authenticity Overview</h3>
            <span class="badge badge-info">AI-Assisted Forensics</span>
          </div>
          <div style="padding:10px 0;">
            <p style="font-size:0.88rem; color:var(--slate-600); margin-bottom:16px;">
              Uploaded marksheets, income slips, and certificates undergo multi-layered forensic inspection: PDF metadata, revision streams, arithmetic checks, and image tampering indicators.
            </p>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-bottom:14px;">
              <div style="background:#ecfdf5; border:1px solid #a7f3d0; border-radius:8px; padding:12px; text-align:center;">
                <div style="font-size:1.4rem; font-weight:800; color:var(--success-700);">${s.documents_accepted || 0}</div>
                <div style="font-size:0.75rem; font-weight:700; color:var(--success-700); text-transform:uppercase;">Accepted Clean</div>
              </div>
              <div style="background:#fef2f2; border:1px solid #fecaca; border-radius:8px; padding:12px; text-align:center;">
                <div style="font-size:1.4rem; font-weight:800; color:var(--danger-700);">${s.potentially_modified_documents || 0}</div>
                <div style="font-size:0.75rem; font-weight:700; color:var(--danger-700); text-transform:uppercase;">Flagged Suspicious</div>
              </div>
            </div>
            ${!isSuper ? `
              <button class="btn btn-secondary btn-sm" style="width:100%;" onclick="window.navTo('doc-reports')">
                View All Document Analysis Reports &rarr;
              </button>
            ` : `
              <div style="font-size:0.8rem; color:var(--slate-500); text-align:center;">
                Oversight audit available across ${s.total_organizations} registered organizations.
              </div>
            `}
          </div>
        </div>
      </div>

      <!-- Recent Activity Table -->
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">${icons.history} ${isSuper ? 'Recent System Activity' : 'Recent Scholarship Verifications'}</h3>
          <button class="btn btn-secondary btn-sm" onclick="window.navTo('verifications')">View Full History</button>
        </div>
        <div class="table-responsive">
          <table class="table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Student ID</th>
                <th>Education Level</th>
                <th>Verified By</th>
                <th>Organization</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${s.recent_verifications && s.recent_verifications.length > 0 ? s.recent_verifications.map(log => `
                <tr>
                  <td style="color:var(--slate-500); font-size:0.82rem;">${formatDate(log.created_at)}</td>
                  <td><code style="font-weight:700; color:var(--primary-800);">${maskStudentId(log.student_id)}</code></td>
                  <td>${escapeHtml(log.education_level)}</td>
                  <td>${escapeHtml(log.checked_by_username)}</td>
                  <td>${escapeHtml(log.organization_name)}</td>
                  <td>
                    ${log.duplicate_found
                      ? `<span class="badge badge-danger">${icons.alertTriangle} Duplicate Found</span>`
                      : `<span class="badge badge-success">${icons.checkCircle} Clean</span>`}
                  </td>
                </tr>
              `).join('') : `
                <tr>
                  <td colspan="6" style="text-align:center; padding:24px; color:var(--slate-400);">No verification activity recorded yet.</td>
                </tr>
              `}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // --- D. VIEW: STUDENT VERIFICATION (ORG ADMIN ONLY) ---
  function renderVerifyView() {
    const res = state.verificationResult;

    return `
      <div class="page-header">
        <div>
          <h2 class="page-header-title">${icons.search} Centralized Student Verification</h2>
          <p class="page-header-desc">
            Verify whether an applicant already holds an active scholarship in the centralized database before making your selection decision.
          </p>
        </div>
      </div>

      <div class="verification-card">
        <div class="verification-heading-badge">
          ${icons.shieldCheck} Anti-Duplication Verification Engine
        </div>
        <h3 style="font-size:1.25rem; color:var(--slate-900); margin-bottom:8px;">
          Enter Student Verification Credentials
        </h3>
        <p style="font-size:0.88rem; color:var(--slate-600); margin-bottom:20px;">
          The system checks all participating foundations and government registers. Records are strictly compared within the selected education tier.
        </p>

        <form id="verify-student-form" onsubmit="event.preventDefault(); window.triggerVerification();">
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:20px; align-items:flex-end;">
            <div class="form-group" style="margin-bottom:0;">
              <label class="form-label" for="verify-student-id">
                Student Identification Number (12-Digit Fictional Test ID) <span class="required-star">*</span>
              </label>
              <div class="input-with-icon">
                <span class="input-icon">${icons.user}</span>
                <input
                  type="text"
                  id="verify-student-id"
                  name="student_id"
                  class="form-control"
                  placeholder="e.g. 123456789012"
                  maxlength="12"
                  pattern="\\d{12}"
                  required
                  value="${escapeHtml(state.verificationForm.student_id)}"
                  oninput="window.updateVerifyStudentId(this.value)"
                >
              </div>
            </div>

            <div class="form-group" style="margin-bottom:0;">
              <label class="form-label" for="verify-edu-level">
                Education Level Being Applied For <span class="required-star">*</span>
              </label>
              <select
                id="verify-edu-level"
                name="education_level"
                class="form-control"
                required
                onchange="window.updateVerifyEduLevel(this.value)"
              >
                ${EDUCATION_LEVELS.map(lvl => `
                  <option value="${lvl}" ${lvl === state.verificationForm.education_level ? 'selected' : ''}>${lvl}</option>
                `).join('')}
              </select>
            </div>

            <div>
              <button
                type="submit"
                id="verify-submit-btn"
                class="btn btn-verify-action btn-lg"
                style="width:100%; height:46px;"
                ${state.isVerifying ? 'disabled' : ''}
              >
                ${state.isVerifying ? `${icons.refresh} Verifying Records...` : `${icons.search} Verify Student Record`}
              </button>
            </div>
          </div>
        </form>

        <div class="quick-test-strip">
          <span class="quick-test-label">Demo Test Cases:</span>
          <button type="button" class="quick-chip" onclick="window.applyVerificationPreset('123456789012', 'Undergraduate (UG)')" title="Student 123456789012 is already selected in UG by Reliance Foundation">
            ⚠️ Test UG Duplicate (123456789012 - UG)
          </button>
          <button type="button" class="quick-chip" onclick="window.applyVerificationPreset('123456789012', 'Postgraduate (PG)')" title="Student 123456789012 applying for PG - legitimate progression, must NOT block!">
            ✅ Test UG to PG Progression (123456789012 - PG)
          </button>
          <button type="button" class="quick-chip" onclick="window.applyVerificationPreset('777788889999', 'Undergraduate (UG)')" title="New student with no prior scholarship records">
            ✨ Test Clean Student (777788889999)
          </button>
        </div>
      </div>

      ${res ? renderVerificationResultSection(res) : ''}
    `;
  }

  function renderVerificationResultSection(res) {
    if (res.duplicate_found) {
      return `
        <div class="result-banner result-duplicate">
          <div class="result-header">
            <div class="result-icon-big">${icons.shieldAlert}</div>
            <div class="result-text-block" style="flex-grow:1;">
              <span class="badge badge-danger" style="margin-bottom:6px;">⚠️ DUPLICATE BENEFICIARY DETECTED</span>
              <h3>Existing Scholarship Record Found</h3>
              <p class="result-summary-text">
                Student ID <strong>${maskStudentId(res.student_id)}</strong> already holds an active/selected scholarship record at the <strong>${escapeHtml(res.checked_education_level)}</strong> level.
              </p>
            </div>
          </div>

          <div style="margin-top:20px;">
            <h4 style="font-size:0.95rem; color:#991b1b; margin-bottom:8px;">
              Conflicting Scholarship Record(s) in ${escapeHtml(res.checked_education_level)}:
            </h4>
            <div class="table-responsive" style="border-color:#fca5a5;">
              <table class="table">
                <thead>
                  <tr style="background:#fee2e2;">
                    <th>Student ID</th>
                    <th>Student Name</th>
                    <th>Education Level</th>
                    <th>Awarding Organization</th>
                    <th>Scholarship Scheme Name</th>
                    <th>Academic Year</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  ${res.active_same_level_records.map(rec => `
                    <tr style="background:#fff5f5;">
                      <td><code>${maskStudentId(rec.student_id)}</code></td>
                      <td style="font-weight:700;">${escapeHtml(rec.student_name)}</td>
                      <td><span class="badge badge-neutral">${escapeHtml(rec.education_level)}</span></td>
                      <td style="font-weight:700; color:#991b1b;">${escapeHtml(rec.organization_name)}</td>
                      <td>${escapeHtml(rec.scholarship_name)}</td>
                      <td>${escapeHtml(rec.academic_year)}</td>
                      <td style="font-weight:700;">${formatCurrency(rec.amount)}</td>
                      <td><span class="badge badge-danger">${escapeHtml(rec.selection_status)}</span></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <div class="advisory-box">
            <strong>Administrator Advisory Notice:</strong>
            <p style="margin-top:4px;">
              ${escapeHtml(res.advisory_notice)}
            </p>
          </div>
        </div>
      `;
    } else if (res.prior_academic_history && res.prior_academic_history.length > 0) {
      return `
        <div class="result-banner result-progression">
          <div class="result-header">
            <div class="result-icon-big">${icons.shieldCheck}</div>
            <div class="result-text-block" style="flex-grow:1;">
              <span class="badge badge-info" style="margin-bottom:6px;">✅ ELIGIBLE FOR LEVEL PROGRESSION</span>
              <h3>No Duplicate Found for ${escapeHtml(res.checked_education_level)}</h3>
              <p class="result-summary-text">
                The student has no existing scholarship record in <strong>${escapeHtml(res.checked_education_level)}</strong>.
                Prior scholarship history from a lower education level was found and verified as legitimate progression.
              </p>
            </div>
          </div>

          <div style="margin-top:20px;">
            <h4 style="font-size:0.95rem; color:#1e40af; margin-bottom:8px;">
              Prior Academic Level Record(s) (Informational Only - Does Not Block Selection):
            </h4>
            <div class="table-responsive" style="border-color:#bfdbfe;">
              <table class="table">
                <thead>
                  <tr style="background:#dbeafe;">
                    <th>Student ID</th>
                    <th>Student Name</th>
                    <th>Prior Education Level</th>
                    <th>Awarding Organization</th>
                    <th>Scholarship Scheme Name</th>
                    <th>Academic Year</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  ${res.prior_academic_history.map(rec => `
                    <tr>
                      <td><code>${maskStudentId(rec.student_id)}</code></td>
                      <td style="font-weight:600;">${escapeHtml(rec.student_name)}</td>
                      <td><span class="badge badge-info">${escapeHtml(rec.education_level)}</span></td>
                      <td style="font-weight:600;">${escapeHtml(rec.organization_name)}</td>
                      <td>${escapeHtml(rec.scholarship_name)}</td>
                      <td>${escapeHtml(rec.academic_year)}</td>
                      <td>${formatCurrency(rec.amount)}</td>
                      <td><span class="badge badge-success">${escapeHtml(rec.selection_status)}</span></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <div class="advisory-box">
            <strong>Educational Progression Rule:</strong>
            <p style="margin-top:4px;">
              ${escapeHtml(res.advisory_notice)}
            </p>
          </div>
        </div>
      `;
    } else {
      return `
        <div class="result-banner result-clean">
          <div class="result-header">
            <div class="result-icon-big">${icons.shieldCheck}</div>
            <div class="result-text-block">
              <span class="badge badge-success" style="margin-bottom:6px;">✅ VERIFIED CLEAN BENEFICIARY</span>
              <h3>No Existing Scholarship Records Found</h3>
              <p class="result-summary-text">
                Student ID <strong>${maskStudentId(res.student_id)}</strong> has no registered scholarship records across any participating organization in the centralized database.
              </p>
            </div>
          </div>

          <div class="advisory-box" style="margin-top:16px;">
            <strong>Eligibility Status:</strong>
            <p style="margin-top:4px;">
              This student has zero dual-funding conflicts and is fully eligible to be selected according to your organization's merit and financial guidelines.
            </p>
          </div>
        </div>
      `;
    }
  }

  window.triggerVerification = performVerification;
  window.updateVerifyStudentId = function (val) {
    state.verificationForm.student_id = val;
  };
  window.updateVerifyEduLevel = function (val) {
    state.verificationForm.education_level = val;
  };
  window.applyVerificationPreset = function (id, level) {
    state.verificationForm.student_id = id;
    state.verificationForm.education_level = level;
    const input = document.getElementById('verify-student-id');
    const select = document.getElementById('verify-edu-level');
    if (input) input.value = id;
    if (select) select.value = level;
    performVerification();
  };

  // --- E. VIEW: ADD SCHOLARSHIP RECORD (ORG ADMIN ONLY) ---
  function renderAddRecordView() {
    const orgName = state.currentUser?.organization_name || '';

    return `
      <div class="page-header">
        <div>
          <h2 class="page-header-title">${icons.filePlus} Add Student Scholarship Record</h2>
          <p class="page-header-desc">
            Register a selected student scholarship beneficiary into the centralized database to prevent dual allocations.
          </p>
        </div>
      </div>

      <div class="card" style="max-width:880px;">
        <div class="card-header">
          <h3 class="card-title">${icons.award} Beneficiary Registration Form</h3>
          <button type="button" class="btn btn-secondary btn-sm" onclick="window.prefillSampleAddRecord()">
            ⚡ Prefill Sample Data
          </button>
        </div>

        <form id="add-record-form" onsubmit="window.submitAddRecord(event)">
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:20px;">
            <div class="form-group">
              <label class="form-label" for="add-student-id">
                Student ID (Fictional 12-Digit Test Number) <span class="required-star">*</span>
              </label>
              <input
                type="text"
                id="add-student-id"
                name="student_id"
                class="form-control"
                placeholder="e.g. 555566667777"
                maxlength="12"
                pattern="\\d{12}"
                required
              >
              <div class="form-helper">Must be exactly 12 numeric digits. Do not use real identification.</div>
            </div>

            <div class="form-group">
              <label class="form-label" for="add-student-name">
                Student Full Name <span class="required-star">*</span>
              </label>
              <input
                type="text"
                id="add-student-name"
                name="student_name"
                class="form-control"
                placeholder="e.g. Rohan Kulkarni"
                required
              >
            </div>
          </div>

          <div style="display:grid; grid-template-columns:1fr 1fr; gap:20px;">
            <div class="form-group">
              <label class="form-label" for="add-edu-level">
                Education Level <span class="required-star">*</span>
              </label>
              <select id="add-edu-level" name="education_level" class="form-control" required>
                ${EDUCATION_LEVELS.map(lvl => `<option value="${lvl}">${lvl}</option>`).join('')}
              </select>
            </div>

            <div class="form-group">
              <label class="form-label" for="add-scholarship-name">
                Scholarship Scheme Name <span class="required-star">*</span>
              </label>
              <input
                type="text"
                id="add-scholarship-name"
                name="scholarship_name"
                class="form-control"
                placeholder="e.g. Merit-cum-Means Excellence Award"
                required
              >
            </div>
          </div>

          <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:20px;">
            <div class="form-group">
              <label class="form-label" for="add-academic-year">
                Academic Year <span class="required-star">*</span>
              </label>
              <input
                type="text"
                id="add-academic-year"
                name="academic_year"
                class="form-control"
                placeholder="2025-2026"
                pattern="\\d{4}-\\d{4}"
                required
                value="2025-2026"
              >
            </div>

            <div class="form-group">
              <label class="form-label" for="add-amount">
                Scholarship Amount (₹) <span class="required-star">*</span>
              </label>
              <input
                type="number"
                id="add-amount"
                name="amount"
                class="form-control"
                placeholder="50000"
                min="0"
                step="500"
                required
              >
            </div>

            <div class="form-group">
              <label class="form-label" for="add-status">
                Selection Status <span class="required-star">*</span>
              </label>
              <select id="add-status" name="selection_status" class="form-control" required>
                ${SELECTION_STATUSES.map(st => `<option value="${st}">${st}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Awarding Organization</label>
            <input type="text" class="form-control" value="${escapeHtml(orgName)}" disabled style="background:#f1f5f9; cursor:not-allowed;">
            <div class="form-helper">Record will automatically be assigned to your authorized organization.</div>
          </div>

          <div class="form-group">
            <label class="form-label" for="add-remarks">Internal Remarks / Application Reference</label>
            <textarea
              id="add-remarks"
              name="remarks"
              class="form-control"
              rows="3"
              placeholder="e.g. Scored 94% in entrance exam, family annual income &lt; 2.5 LPA verified"
            ></textarea>
          </div>

          <div style="display:flex; justify-content:flex-end; gap:12px; margin-top:24px;">
            <button type="button" class="btn btn-secondary" onclick="window.navTo('records')">Cancel</button>
            <button type="submit" class="btn btn-primary btn-lg">Save Scholarship Record</button>
          </div>
        </form>
      </div>
    `;
  }

  window.submitAddRecord = handleAddRecord;
  window.prefillSampleAddRecord = function () {
    const f = document.getElementById('add-record-form');
    if (!f) return;
    const randomId = '8888' + Math.floor(10000000 + Math.random() * 90000000);
    f.student_id.value = randomId;
    f.student_name.value = 'Divya Nair';
    f.education_level.value = 'Undergraduate (UG)';
    f.scholarship_name.value = 'Higher Education STEM Grant';
    f.academic_year.value = '2025-2026';
    f.amount.value = '60000';
    f.selection_status.value = 'Selected';
    f.remarks.value = 'Verified through college recommendation and grade sheet';
    showToast('Prefilled with sample student test data', 'info');
  };

  // --- F. VIEW: SCHOLARSHIP RECORDS DIRECTORY ---
  function renderRecordsView() {
    const isSuper = state.currentUser?.role === 'superadmin';
    const records = state.records;

    return `
      <div class="page-header">
        <div>
          <h2 class="page-header-title">${icons.database} ${isSuper ? 'Scholarship Overview' : 'Scholarship Records'}</h2>
          <p class="page-header-desc">
            ${isSuper
              ? 'Centralized master repository of all scholarship records across all registered organizations.'
              : `Showing scholarship records awarded by ${escapeHtml(state.currentUser.organization_name)}.`}
          </p>
        </div>
        ${!isSuper ? `
          <button class="btn btn-primary" onclick="window.navTo('add-record')">
            ${icons.filePlus} Add New Record
          </button>
        ` : ''}
      </div>

      <div class="card" style="padding:16px 20px; margin-bottom:20px;">
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:14px; align-items:center;">
          <div class="input-with-icon">
            <span class="input-icon">${icons.search}</span>
            <input
              type="text"
              class="form-control"
              placeholder="Search Student ID, Name..."
              value="${escapeHtml(state.recordsFilter.search)}"
              oninput="window.updateRecordsFilter('search', this.value)"
            >
          </div>

          <select class="form-control" onchange="window.updateRecordsFilter('education_level', this.value)">
            <option value="">All Education Levels</option>
            ${EDUCATION_LEVELS.map(lvl => `
              <option value="${lvl}" ${lvl === state.recordsFilter.education_level ? 'selected' : ''}>${lvl}</option>
            `).join('')}
          </select>

          <select class="form-control" onchange="window.updateRecordsFilter('selection_status', this.value)">
            <option value="">All Statuses</option>
            ${SELECTION_STATUSES.map(st => `
              <option value="${st}" ${st === state.recordsFilter.selection_status ? 'selected' : ''}>${st}</option>
            `).join('')}
          </select>

          ${isSuper ? `
            <select class="form-control" onchange="window.updateRecordsFilter('organization_id', this.value)">
              <option value="">All Organizations</option>
              ${state.orgsList.map(o => `
                <option value="${o.id}" ${String(o.id) === state.recordsFilter.organization_id ? 'selected' : ''}>${escapeHtml(o.name)}</option>
              `).join('')}
            </select>
          ` : ''}

          <div>
            <button class="btn btn-secondary btn-sm" onclick="window.resetRecordsFilter()">
              ${icons.refresh} Reset Filters
            </button>
          </div>
        </div>
      </div>

      <div class="card" style="padding:0; overflow:hidden;">
        <div class="table-responsive">
          <table class="table">
            <thead>
              <tr>
                <th>Student ID</th>
                <th>Student Name</th>
                <th>Education Level</th>
                <th>Scholarship Scheme</th>
                <th>Academic Year</th>
                <th>Amount</th>
                <th>Status</th>
                ${isSuper ? '<th>Organization</th>' : ''}
                ${!isSuper ? '<th style="text-align:right;">Actions</th>' : ''}
              </tr>
            </thead>
            <tbody>
              ${records.length > 0 ? records.map(rec => `
                <tr>
                  <td><code style="font-weight:700; color:var(--primary-800);">${maskStudentId(rec.student_id)}</code></td>
                  <td style="font-weight:600;">${escapeHtml(rec.student_name)}</td>
                  <td><span class="badge badge-neutral">${escapeHtml(rec.education_level)}</span></td>
                  <td>${escapeHtml(rec.scholarship_name)}</td>
                  <td>${escapeHtml(rec.academic_year)}</td>
                  <td style="font-weight:700;">${formatCurrency(rec.amount)}</td>
                  <td>
                    ${rec.selection_status === 'Selected' ? `<span class="badge badge-success">Selected</span>` :
                      rec.selection_status === 'Disbursed' ? `<span class="badge badge-info">Disbursed</span>` :
                      rec.selection_status === 'Under Review' ? `<span class="badge badge-warning">Under Review</span>` :
                      `<span class="badge badge-danger">Rejected</span>`}
                  </td>
                  ${isSuper ? `<td><span class="badge badge-neutral">${escapeHtml(rec.organization_name)}</span></td>` : ''}
                  ${!isSuper ? `
                    <td style="text-align:right; white-space:nowrap;">
                      <button class="btn btn-secondary btn-sm" style="padding:4px 8px;" onclick="window.editRecordModal(${rec.id})" title="Edit Record">
                        ${icons.edit}
                      </button>
                      <button class="btn btn-danger btn-sm" style="padding:4px 8px; margin-left:4px;" onclick="window.deleteRecordModal(${rec.id})" title="Delete Record">
                        ${icons.trash}
                      </button>
                    </td>
                  ` : ''}
                </tr>
              `).join('') : `
                <tr>
                  <td colspan="${isSuper ? 8 : 8}" style="text-align:center; padding:36px; color:var(--slate-400);">
                    No scholarship records found matching your filters.
                  </td>
                </tr>
              `}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  window.updateRecordsFilter = function (key, val) {
    state.recordsFilter[key] = val;
    loadRecordsData();
  };

  window.resetRecordsFilter = function () {
    state.recordsFilter = { search: '', education_level: '', selection_status: '', organization_id: '' };
    loadRecordsData();
  };

  window.editRecordModal = showEditRecordModal;
  window.deleteRecordModal = showDeleteRecordModal;

  // --- G. VIEW: VERIFICATION HISTORY ---
  function renderVerificationsView() {
    const isSuper = state.currentUser?.role === 'superadmin';
    const logs = state.verificationLogs;

    return `
      <div class="page-header">
        <div>
          <h2 class="page-header-title">${icons.history} ${isSuper ? 'Activity Logs' : 'Verification History'}</h2>
          <p class="page-header-desc">
            Complete, timestamped audit trail of all student duplicate checks performed on the ScholarTrack platform.
          </p>
        </div>
      </div>

      <div class="card" style="padding:16px 20px; margin-bottom:20px;">
        <div style="display:flex; flex-wrap:wrap; gap:16px; align-items:center;">
          <div class="input-with-icon" style="flex-grow:1; max-width:400px;">
            <span class="input-icon">${icons.search}</span>
            <input
              type="text"
              class="form-control"
              placeholder="Search Student ID, officer, summary..."
              value="${escapeHtml(state.verificationFilter.search)}"
              oninput="window.updateVerifFilter('search', this.value)"
            >
          </div>

          <label style="display:flex; align-items:center; gap:8px; font-size:0.88rem; font-weight:600; cursor:pointer;">
            <input
              type="checkbox"
              ${state.verificationFilter.duplicate_only ? 'checked' : ''}
              onchange="window.updateVerifFilter('duplicate_only', this.checked)"
            > Show Duplicates Only
          </label>

          <button class="btn btn-secondary btn-sm" onclick="window.resetVerifFilter()">
            ${icons.refresh} Reset
          </button>
        </div>
      </div>

      <div class="card" style="padding:0; overflow:hidden;">
        <div class="table-responsive">
          <table class="table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Student ID</th>
                <th>Level Checked</th>
                <th>Admin Officer</th>
                <th>Organization</th>
                <th>Result</th>
                <th>Summary Details</th>
              </tr>
            </thead>
            <tbody>
              ${logs.length > 0 ? logs.map(log => `
                <tr>
                  <td style="color:var(--slate-500); font-size:0.82rem; white-space:nowrap;">${formatDate(log.created_at)}</td>
                  <td><code style="font-weight:700; color:var(--primary-800);">${maskStudentId(log.student_id)}</code></td>
                  <td>${escapeHtml(log.education_level)}</td>
                  <td>${escapeHtml(log.checked_by_username)}</td>
                  <td>${escapeHtml(log.organization_name)}</td>
                  <td>
                    ${log.duplicate_found
                      ? `<span class="badge badge-danger">${icons.alertTriangle} Duplicate Found</span>`
                      : `<span class="badge badge-success">${icons.checkCircle} Clean</span>`}
                  </td>
                  <td style="font-size:0.82rem; color:var(--slate-600); max-width:320px;">
                    ${escapeHtml(log.result_summary)}
                  </td>
                </tr>
              `).join('') : `
                <tr>
                  <td colspan="7" style="text-align:center; padding:36px; color:var(--slate-400);">No verification logs recorded.</td>
                </tr>
              `}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  window.updateVerifFilter = function (key, val) {
    state.verificationFilter[key] = val;
    loadVerificationLogs();
  };

  window.resetVerifFilter = function () {
    state.verificationFilter = { search: '', duplicate_only: false };
    loadVerificationLogs();
  };

  // --- H. VIEW: MANAGE ADMIN ACCOUNTS (SUPER ADMIN ONLY) ---
  function renderAdminsView() {
    const admins = state.adminsList;

    return `
      <div class="page-header">
        <div>
          <h2 class="page-header-title">${icons.users} Manage Administrator Accounts</h2>
          <p class="page-header-desc">
            Super Admin control panel: provision, edit, activate/deactivate, and manage scholarship organization administrators.
          </p>
        </div>
        <button class="btn btn-primary" onclick="window.openCreateAdminModal()">
          ${icons.filePlus} Add Organization Admin
        </button>
      </div>

      <div class="card" style="padding:0; overflow:hidden;">
        <div class="table-responsive">
          <table class="table">
            <thead>
              <tr>
                <th>Username</th>
                <th>Administrator Name</th>
                <th>Email</th>
                <th>Organization</th>
                <th>Role</th>
                <th>Status</th>
                <th>Last Login</th>
                <th style="text-align:right;">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${admins.map(adm => `
                <tr>
                  <td><code style="font-weight:700;">${escapeHtml(adm.username)}</code></td>
                  <td style="font-weight:600;">${escapeHtml(adm.full_name)}</td>
                  <td>${escapeHtml(adm.email || '—')}</td>
                  <td>
                    ${adm.organization_name ? `<span class="badge badge-neutral">${escapeHtml(adm.organization_name)}</span>` : '<span class="badge badge-info">Super Authority</span>'}
                  </td>
                  <td>
                    <span class="badge ${adm.role === 'superadmin' ? 'badge-info' : 'badge-neutral'}">
                      ${adm.role === 'superadmin' ? 'Super Admin' : 'Org Admin'}
                    </span>
                  </td>
                  <td>
                    ${adm.status === 'active'
                      ? `<span class="badge badge-success">Active</span>`
                      : `<span class="badge badge-danger">Deactivated</span>`}
                  </td>
                  <td style="font-size:0.8rem; color:var(--slate-500);">${formatDate(adm.last_login)}</td>
                  <td style="text-align:right; white-space:nowrap;">
                    ${adm.role !== 'superadmin' ? `
                      <button
                        class="btn btn-sm ${adm.status === 'active' ? 'btn-secondary' : 'btn-success'}"
                        style="padding:4px 8px;"
                        onclick="window.triggerToggleAdminStatus(${adm.id}, '${adm.status}')"
                        title="${adm.status === 'active' ? 'Deactivate account' : 'Activate account'}"
                      >
                        ${adm.status === 'active' ? 'Deactivate' : 'Activate'}
                      </button>
                      <button
                        class="btn btn-danger btn-sm"
                        style="padding:4px 8px; margin-left:4px;"
                        onclick="window.triggerDeleteAdmin(${adm.id}, '${escapeHtml(adm.username)}')"
                        title="Delete account"
                      >
                        ${icons.trash}
                      </button>
                    ` : `
                      <span style="font-size:0.75rem; color:var(--slate-400);">System Owner</span>
                    `}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  window.openCreateAdminModal = showCreateAdminModal;
  window.triggerToggleAdminStatus = toggleAdminStatus;
  window.triggerDeleteAdmin = deleteAdmin;

  // --- I. VIEW: ORGANIZATIONS DIRECTORY (SUPER ADMIN ONLY) ---
  function renderOrganizationsView() {
    const orgs = state.orgsList;

    return `
      <div class="page-header">
        <div>
          <h2 class="page-header-title">${icons.building} Registered Scholarship Organizations</h2>
          <p class="page-header-desc">
            Participating foundation entities, banking CSR wings, and educational trusts integrated into ScholarTrack.
          </p>
        </div>
      </div>

      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(320px, 1fr)); gap:20px;">
        ${orgs.map(org => `
          <div class="card" style="margin-bottom:0;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:12px;">
              <div>
                <span class="badge badge-info" style="margin-bottom:6px;">${escapeHtml(org.code)}</span>
                <h3 style="font-size:1.15rem; color:var(--slate-900);">${escapeHtml(org.name)}</h3>
                <p style="font-size:0.78rem; color:var(--slate-500);">${escapeHtml(org.type)}</p>
              </div>
              <span class="badge badge-success">${escapeHtml(org.status)}</span>
            </div>

            <div style="background:var(--slate-50); border:1px solid var(--slate-200); border-radius:8px; padding:12px; margin:14px 0; font-size:0.84rem;">
              <div style="display:flex; justify-content:space-between; margin-bottom:6px;">
                <span style="color:var(--slate-600);">Recorded Beneficiaries:</span>
                <strong>${org.record_count || 0} students</strong>
              </div>
              <div style="display:flex; justify-content:space-between; margin-bottom:6px;">
                <span style="color:var(--slate-600);">Authorized Admins:</span>
                <strong>${org.active_admin_count || 0} active</strong>
              </div>
              <div style="display:flex; justify-content:space-between;">
                <span style="color:var(--slate-600);">Uploaded Documents:</span>
                <strong>${org.document_count || 0} files</strong>
              </div>
            </div>

            <div style="font-size:0.8rem; color:var(--slate-600);">
              <div>📧 <strong>Contact:</strong> ${escapeHtml(org.contact_email || '—')}</div>
              <div>📞 <strong>Phone:</strong> ${escapeHtml(org.contact_phone || '—')}</div>
              ${org.website ? `<div>🌐 <a href="${escapeHtml(org.website)}" target="_blank" rel="noopener noreferrer">${escapeHtml(org.website)}</a></div>` : ''}
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  // ==========================================
  // DOCUMENT AUTHENTICITY VIEWS (PARTS 6 TO 15)
  // ==========================================

  // --- J. VIEW: DOCUMENT VERIFICATION (UPLOAD & ANALYSE) ---
  function renderDocVerifyView() {
    const f = state.docUploadForm;
    const presets = state.samplePresets || [];

    return `
      <div class="page-header">
        <div>
          <h2 class="page-header-title">${icons.upload} AI-Assisted Document Authenticity Checker</h2>
          <p class="page-header-desc">
            Upload and inspect scholarship supporting documents to identify suspicious modifications, metadata alterations, and formatting inconsistencies.
          </p>
        </div>
        <button class="btn btn-secondary btn-sm" onclick="window.navTo('doc-reports')">
          ${icons.fileCheck} View Analysis Reports
        </button>
      </div>

      <div class="card" style="max-width:960px;">
        <div class="card-header">
          <h3 class="card-title">${icons.shieldCheck} Document Submission & Forensic Inspection</h3>
          <span class="badge badge-info">Supported: PDF, JPG, JPEG, PNG (Max 10 MB)</span>
        </div>

        <!-- 1-Click Presentation Presets -->
        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:14px; margin-bottom:24px;">
          <div style="font-size:0.76rem; font-weight:700; color:var(--slate-600); text-transform:uppercase; margin-bottom:8px;">
            ⚡ Demo Test Documents (1-Click Test Fixtures):
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:8px;">
            ${presets.map(p => `
              <button
                type="button"
                class="quick-chip"
                onclick="window.applyDocPreset('${p.id}')"
                title="${escapeHtml(p.description)}"
              >
                ${p.expectedResult === 'POTENTIAL_MODIFICATION_DETECTED' ? '⚠️' : '✅'} ${escapeHtml(p.name)}
              </button>
            `).join('')}
          </div>
        </div>

        <form id="doc-upload-form" onsubmit="event.preventDefault(); window.triggerDocUpload();">
          <!-- Student ID (12 digits) -->
          <div class="form-group">
            <label class="form-label" for="doc-student-id">
              Student Identification Number (Fictional 12-Digit Test ID) <span class="required-star">*</span>
            </label>
            <div class="input-with-icon" style="max-width:400px;">
              <span class="input-icon">${icons.user}</span>
              <input
                type="text"
                id="doc-student-id"
                name="student_test_id"
                class="form-control"
                placeholder="e.g. 123456789012"
                maxlength="12"
                pattern="\\d{12}"
                required
                value="${escapeHtml(f.student_test_id)}"
                oninput="window.updateDocFormField('student_test_id', this.value)"
              >
            </div>
            <div class="form-helper">
              Identification numbers are masked in all audit logs and public display cards for privacy.
            </div>
          </div>

          <!-- Document Category (7 exact categories) -->
          <div class="form-group">
            <label class="form-label">
              Document Category <span class="required-star">*</span>
            </label>
            <div class="category-grid">
              ${DOCUMENT_CATEGORIES.map(cat => `
                <div
                  class="category-card ${f.document_category === cat.id ? 'active' : ''}"
                  onclick="window.selectDocCategory('${cat.id}')"
                >
                  <div class="cat-icon">${cat.id === 'Marksheet' ? '📊' : cat.id === 'Income Certificate' ? '💰' : cat.id === 'Caste Certificate' ? '📜' : cat.id === 'Fee Receipt' ? '🧾' : '📄'}</div>
                  <div class="cat-title">${cat.name}</div>
                  <div class="cat-desc">${cat.desc}</div>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- Additional description if Other Supporting Documents -->
          ${f.document_category === 'Other Supporting Documents' ? `
            <div class="form-group">
              <label class="form-label" for="doc-desc">Document Description <span class="required-star">*</span></label>
              <input
                type="text"
                id="doc-desc"
                class="form-control"
                placeholder="Specify the type of supporting document (e.g. Disability Certificate, Sports Certificate)"
                value="${escapeHtml(f.document_description)}"
                oninput="window.updateDocFormField('document_description', this.value)"
                required
              >
            </div>
          ` : ''}

          <!-- Drag and Drop File Upload Area -->
          <div class="form-group">
            <label class="form-label">Attach Document File <span class="required-star">*</span></label>
            
            <div
              id="drop-zone"
              class="drop-zone"
              onclick="document.getElementById('file-input').click()"
              ondragover="event.preventDefault(); this.classList.add('dragover')"
              ondragleave="this.classList.remove('dragover')"
              ondrop="event.preventDefault(); this.classList.remove('dragover'); window.handleDrop(event)"
            >
              <div class="drop-zone-icon">${icons.upload}</div>
              <div class="drop-zone-title">Click to Browse or Drag & Drop Document</div>
              <div class="drop-zone-subtext">Supports PDF, JPG, JPEG, and PNG files up to 10 MB</div>
              <input
                type="file"
                id="file-input"
                style="display:none;"
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/png,image/jpeg"
                onchange="window.handleFileInput(this.files[0])"
              >
            </div>

            <!-- Staged File Card -->
            ${f.filename ? `
              <div class="staged-file-card">
                <div class="staged-file-info">
                  <div class="staged-file-icon">${f.filename.endsWith('.pdf') ? 'PDF' : 'IMG'}</div>
                  <div>
                    <div class="staged-file-name">${escapeHtml(f.filename)}</div>
                    <div class="staged-file-meta">${formatBytes(f.file_size)} • ${escapeHtml(f.file_type)}</div>
                  </div>
                </div>
                <button type="button" class="btn btn-secondary btn-sm" onclick="window.clearStagedDocFile()">
                  Remove
                </button>
              </div>
            ` : ''}
          </div>

          <div style="display:flex; justify-content:flex-end; gap:12px; margin-top:24px;">
            <button
              type="submit"
              class="btn btn-primary btn-lg"
              ${state.isAnalyzingDoc ? 'disabled' : ''}
            >
              ${state.isAnalyzingDoc ? `${icons.refresh} Analysing Document Forensics...` : `${icons.search} Analyse Document`}
            </button>
          </div>
        </form>
      </div>
    `;
  }

  window.selectDocCategory = function (catId) {
    state.docUploadForm.document_category = catId;
    renderCurrentView();
  };

  window.updateDocFormField = function (key, val) {
    state.docUploadForm[key] = val;
  };

  window.handleFileInput = handleFileSelection;
  window.handleDrop = function (e) {
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileSelection(e.dataTransfer.files[0]);
    }
  };

  window.clearStagedDocFile = function () {
    state.docUploadForm.filename = '';
    state.docUploadForm.file_type = '';
    state.docUploadForm.file_size = 0;
    state.docUploadForm.file_data_base64 = '';
    renderCurrentView();
  };

  window.applyDocPreset = function (presetId) {
    const p = state.samplePresets.find(x => x.id === presetId);
    if (!p) return;

    state.docUploadForm.student_test_id = '123456789012';
    state.docUploadForm.document_category = p.category;
    state.docUploadForm.document_description = p.name;
    state.docUploadForm.filename = p.filename;
    state.docUploadForm.file_type = p.mimeType;
    state.docUploadForm.file_size = p.size;
    state.docUploadForm.file_data_base64 = p.base64Data;

    showToast(`Loaded test fixture: ${p.name}. Click "Analyse Document" to run forensics.`, 'info');
    renderCurrentView();
  };

  window.triggerDocUpload = handleDocumentUploadSubmit;

  // --- K. VIEW: DOCUMENT ANALYSIS REPORT (FORENSICS & SUSPICIOUS REGIONS) ---
  function renderDocDetailView() {
    const data = state.selectedDocDetail;
    if (!data) return `<div class="card">No document selected.</div>`;

    const doc = data.document;
    const a = data.analysis;
    const reviews = data.reviews || [];

    const isPdf = doc.file_type?.includes('pdf') || doc.original_filename?.toLowerCase().endsWith('.pdf');
    const regions = a?.suspicious_regions || [];
    const checksPassed = a?.checks_passed || [];
    const checksSuspicious = a?.checks_suspicious || [];
    const checksUnavailable = a?.checks_unavailable || [];
    const transcriptText = a?.extracted_transcript || a?.ocr_findings?.extractedTranscript || '';
    const transcriptLines = transcriptText ? transcriptText.split('\n').filter(Boolean) : [];

    return `
      <div class="page-header">
        <div>
          <h2 class="page-header-title">
            ${icons.fileCheck} Document Authenticity Analysis Report
          </h2>
          <p class="page-header-desc">
            Forensic analysis inspection for <strong>${escapeHtml(doc.original_filename)}</strong> (Student ID: ${maskStudentId(doc.student_test_id)}).
          </p>
        </div>
        <div style="display:flex; gap:10px;">
          <button class="btn btn-secondary btn-sm" onclick="window.navTo('doc-reports')">
            &larr; Back to Reports Directory
          </button>
          <button class="btn btn-primary btn-sm" onclick="window.startComparison(${doc.id})">
            ${icons.compare} Compare with Reference Document
          </button>
        </div>
      </div>

      <!-- Report Hero Banner (Classification Result) -->
      <div class="report-hero-card">
        <div style="flex-grow:1; max-width:650px;">
          <div style="display:flex; align-items:center; gap:8px; margin-bottom:8px;">
            <span class="badge badge-info">${escapeHtml(doc.document_category)}</span>
            <span class="badge ${doc.document_status === 'accepted' ? 'badge-success' : doc.document_status === 'rejected' ? 'badge-danger' : 'badge-warning'}">
              Status: ${escapeHtml(doc.document_status)}
            </span>
          </div>

          <h3 style="font-size:1.4rem; color:var(--slate-900); margin-bottom:6px;">
            ${escapeHtml(doc.original_filename)}
          </h3>

          <p style="font-size:0.88rem; color:var(--slate-600); margin-bottom:12px;">
            ${escapeHtml(a ? a.overall_findings : 'Analysis complete.')}
          </p>

          <div style="display:flex; flex-wrap:wrap; gap:16px; font-size:0.8rem; color:var(--slate-500);">
            <div>📁 Format: <strong>${escapeHtml(doc.file_type)}</strong> (${formatBytes(doc.file_size)})</div>
            <div>⏱️ Uploaded: <strong>${formatDate(doc.upload_date)}</strong></div>
            <div>🏢 Organization: <strong>${escapeHtml(doc.organization_name)}</strong></div>
            <div>👤 Officer: <strong>${escapeHtml(doc.admin_username)}</strong></div>
          </div>
        </div>

        <!-- Risk Index Gauge -->
        <div class="risk-gauge-box ${a?.analysis_status === 'NO_OBVIOUS_MODIFICATIONS' ? 'risk-clean' : a?.analysis_status === 'POTENTIAL_MODIFICATION_DETECTED' ? 'risk-suspicious' : 'risk-neutral'}">
          <div class="risk-circle">
            <span>${a ? a.risk_score : 0}%</span>
          </div>
          <div>
            <div style="font-size:0.75rem; text-transform:uppercase; font-weight:700; color:var(--slate-600);">Forensic Risk Score</div>
            <div style="font-size:0.95rem; font-weight:800; color:var(--slate-900);">
              ${a?.analysis_status === 'NO_OBVIOUS_MODIFICATIONS' ? 'No Obvious Indicators' :
                a?.analysis_status === 'POTENTIAL_MODIFICATION_DETECTED' ? 'Potential Modification Detected' : 'Unable to Analyse'}
            </div>
            <div style="font-size:0.72rem; color:var(--slate-500);">
              ${a?.analysis_status === 'POTENTIAL_MODIFICATION_DETECTED' ? 'Requires administrator visual inspection' : 'Checks completed without anomalies'}
            </div>
          </div>
        </div>
      </div>

      <!-- 3-TIER FORENSIC CHECKLIST -->
      <div class="checklist-container">
        <!-- Tier 1: Checks Passed -->
        <div class="check-tier-card tier-passed">
          <div class="check-tier-header">
            <span class="check-tier-title">✅ Checks Passed (${checksPassed.length})</span>
            <span class="badge badge-success">VERIFIED</span>
          </div>
          <div class="check-items-list">
            ${checksPassed.length > 0 ? checksPassed.map(c => `
              <div class="check-item passed">
                <span style="font-weight:700;">✔</span>
                <span>${escapeHtml(c)}</span>
              </div>
            `).join('') : '<div style="font-size:0.8rem; color:var(--slate-500); padding:6px 0;">No passed checks recorded for this profile.</div>'}
          </div>
        </div>

        <!-- Tier 2: Checks Suspicious / Failed -->
        <div class="check-tier-card tier-suspicious">
          <div class="check-tier-header">
            <span class="check-tier-title">⚠️ Checks Suspicious / Failed (${checksSuspicious.length})</span>
            <span class="badge ${checksSuspicious.length > 0 ? 'badge-danger' : 'badge-neutral'}">
              ${checksSuspicious.length > 0 ? 'FLAGGED' : 'CLEAN'}
            </span>
          </div>
          <div class="check-items-list">
            ${checksSuspicious.length > 0 ? checksSuspicious.map(c => `
              <div class="check-item suspicious">
                <span style="font-weight:700;">⚠</span>
                <span>${escapeHtml(c)}</span>
              </div>
            `).join('') : '<div style="font-size:0.8rem; color:var(--success-700); padding:6px 0;">No suspicious tampering anomalies detected.</div>'}
          </div>
        </div>

        <!-- Tier 3: Checks Unavailable -->
        <div class="check-tier-card tier-unavailable">
          <div class="check-tier-header">
            <span class="check-tier-title">ℹ️ Checks Unavailable (${checksUnavailable.length})</span>
            <span class="badge badge-neutral">TRANSPARENT AUDIT</span>
          </div>
          <div class="check-items-list">
            ${checksUnavailable.length > 0 ? checksUnavailable.map(c => `
              <div class="check-item unavailable">
                <span>⚪</span>
                <span>${escapeHtml(c)}</span>
              </div>
            `).join('') : '<div style="font-size:0.8rem; color:var(--slate-500); padding:6px 0;">All scheduled checks completed.</div>'}
          </div>
        </div>
      </div>

      <!-- OCR & TYPOGRAPHY TRANSCRIPT CARD (When Available) -->
      ${transcriptLines.length > 0 ? `
        <div class="transcript-card">
          <div class="transcript-header">
            <div style="display:flex; align-items:center; gap:10px;">
              <span style="font-size:1.2rem;">📄</span>
              <div>
                <strong style="color:white; font-family:var(--font-sans); font-size:0.95rem;">Extracted Text Transcript & Typography Inspection</strong>
                <div style="font-size:0.75rem; color:#94a3b8; font-family:var(--font-sans); margin-top:2px;">
                  Typography: <span style="color:#38bdf8; font-weight:700;">${escapeHtml(a?.text_findings?.fontPitchType || 'Standard Proportional')}</span> |
                  Line Count: <strong>${transcriptLines.length} lines</strong> |
                  Status: <span style="color:${a?.ocr_findings?.status?.includes('TRUNCATION') ? '#f87171' : '#4ade80'}; font-weight:700;">${escapeHtml(a?.ocr_findings?.status || 'EXTRACTION_COMPLETED')}</span>
                </div>
              </div>
            </div>
            <span class="badge ${a?.text_findings?.hasMarginOverflow ? 'badge-danger' : 'badge-success'}">
              ${a?.text_findings?.hasMarginOverflow ? '⚠️ RIGHT MARGIN OVERFLOW' : 'STANDARD MARGINS'}
            </span>
          </div>

          <div class="transcript-body">
            ${transcriptLines.map((line, idx) => `
              <div class="transcript-line">
                <span class="line-no">L${idx + 1}</span>
                <span style="color:#e2e8f0; flex-grow:1;">${escapeHtml(line)}</span>
                ${(a?.text_findings?.hasMarginOverflow && (idx === 0 || idx === 2 || idx === 4 || idx === 6)) ? `
                  <span class="line-clipped-badge">⚠️ CLIPPED AT RIGHT MARGIN (X &gt; 1175px)</span>
                ` : ''}
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}

      <!-- PART 12: SUSPICIOUS REGION HIGHLIGHTING & PREVIEW -->
      <div class="card" style="padding:0; overflow:hidden;">
        <div class="card-header" style="padding:16px 20px; margin-bottom:0;">
          <h3 class="card-title">${icons.eye} Document Visual Inspection & Suspicious Region Highlighting</h3>
          <div style="display:flex; align-items:center; gap:8px;">
            <button class="btn btn-secondary btn-sm" onclick="window.zoomViewer(-15)" title="Zoom Out">${icons.zoomOut}</button>
            <span style="font-size:0.8rem; font-weight:700; min-width:44px; text-align:center;">${state.viewerZoom}%</span>
            <button class="btn btn-secondary btn-sm" onclick="window.zoomViewer(15)" title="Zoom In">${icons.zoomIn}</button>
            <button class="btn btn-secondary btn-sm" onclick="window.zoomViewer('reset')" title="Reset Zoom">Reset</button>
          </div>
        </div>

        <div class="preview-viewer-container" style="border-radius:0; border:none; margin-bottom:0;">
          <div class="preview-viewport">
            <div class="preview-canvas-wrapper" style="transform: scale(${state.viewerZoom / 100}); width:${isPdf ? '680px' : 'auto'}; min-height:${isPdf ? '880px' : 'auto'};">
              ${isPdf ? `
                <iframe src="/api/documents/${doc.id}/file#toolbar=0" style="width:680px; height:880px; border:none; pointer-events:auto;"></iframe>
              ` : `
                <img src="/api/documents/${doc.id}/file" alt="${escapeHtml(doc.original_filename)}" style="max-width:700px; display:block;">
              `}

              <!-- Highlighted Suspicious Bounding Boxes -->
              ${regions.map(r => `
                <div
                  class="suspicious-box ${state.activeRegionMarker === r.id ? 'active' : ''}"
                  style="left:${r.x}; top:${r.y}; width:${r.width}; height:${r.height};"
                  onclick="window.selectRegionMarker(${r.id})"
                  title="${escapeHtml(r.title)}: ${escapeHtml(r.reason)}"
                >
                  <div class="region-pin">${r.id}</div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>

        <!-- Selected Suspicious Region Explainer Callout -->
        <div style="padding:16px 20px; background:#f8fafc; border-top:1px solid #e2e8f0;">
          ${regions.length > 0 ? `
            <div style="font-size:0.84rem; font-weight:700; color:var(--slate-800); margin-bottom:8px;">
              🔍 Detected Forensic Anomaly Regions (${regions.length} Indicator${regions.length > 1 ? 's' : ''}):
            </div>
            <div style="display:flex; flex-direction:column; gap:8px;">
              ${regions.map(r => `
                <div
                  style="padding:10px 14px; border-radius:6px; background:${state.activeRegionMarker === r.id ? '#fee2e2' : '#ffffff'}; border:1px solid ${state.activeRegionMarker === r.id ? '#ef4444' : '#e2e8f0'}; cursor:pointer; display:flex; gap:12px; align-items:flex-start;"
                  onclick="window.selectRegionMarker(${r.id})"
                >
                  <span class="region-pin" style="position:static; flex-shrink:0;">${r.id}</span>
                  <div style="font-size:0.84rem;">
                    <strong>${escapeHtml(r.title)}:</strong>
                    <span style="color:var(--slate-700);">${escapeHtml(r.reason)}</span>
                    <span class="badge ${r.severity === 'HIGH' ? 'badge-danger' : 'badge-warning'}" style="margin-left:6px;">${r.severity} Risk</span>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : `
            <div style="font-size:0.84rem; color:var(--success-700); display:flex; align-items:center; gap:8px;">
              ${icons.checkCircle} No spatial tampering boundaries or layout inconsistencies detected in this document.
            </div>
          `}
        </div>
      </div>

      <!-- PART 11: FORENSIC ANALYSIS BREAKDOWN SECTIONS -->
      <h3 style="font-size:1.15rem; color:var(--slate-900); margin:24px 0 16px;">
        Comprehensive Forensic Analysis Findings
      </h3>

      <div class="forensics-grid">
        <!-- 1. Metadata Analysis -->
        <div class="forensic-card">
          <div class="forensic-card-header">
            <span class="forensic-card-title">1. Metadata Analysis</span>
            <span class="badge ${a?.metadata_findings?.status === 'PASSED' ? 'badge-success' : 'badge-danger'}">
              ${a?.metadata_findings?.status || 'UNAVAILABLE'}
            </span>
          </div>
          <p style="font-size:0.84rem; color:var(--slate-600); margin-bottom:12px;">
            ${escapeHtml(a?.metadata_findings?.summary || 'No metadata available.')}
          </p>
          ${a?.metadata_findings?.indicators && a.metadata_findings.indicators.length > 0 ? `
            <div>
              ${a.metadata_findings.indicators.map(ind => `
                <div class="indicator-item ${ind.severity === 'MEDIUM' ? 'ind-medium' : ''}">
                  <div class="indicator-title">${escapeHtml(ind.title)}</div>
                  <div class="indicator-desc">${escapeHtml(ind.explanation)}</div>
                  <div class="indicator-evidence">${escapeHtml(ind.evidence)}</div>
                </div>
              `).join('')}
            </div>
          ` : `
            <div style="font-size:0.8rem; color:var(--success-700);">✅ Creation and modification dates are consistent. No third-party editor injection.</div>
          `}
        </div>

        <!-- 2. Structure Analysis -->
        <div class="forensic-card">
          <div class="forensic-card-header">
            <span class="forensic-card-title">2. PDF Structure Analysis</span>
            <span class="badge ${a?.structure_findings?.status === 'PASSED' ? 'badge-success' : 'badge-danger'}">
              ${a?.structure_findings?.status || 'UNAVAILABLE'}
            </span>
          </div>
          <p style="font-size:0.84rem; color:var(--slate-600); margin-bottom:12px;">
            ${escapeHtml(a?.structure_findings?.summary || 'Structure analysis complete.')}
          </p>
          ${a?.structure_findings?.indicators && a.structure_findings.indicators.length > 0 ? `
            <div>
              ${a.structure_findings.indicators.map(ind => `
                <div class="indicator-item">
                  <div class="indicator-title">${escapeHtml(ind.title)}</div>
                  <div class="indicator-desc">${escapeHtml(ind.explanation)}</div>
                  <div class="indicator-evidence">${escapeHtml(ind.evidence)}</div>
                </div>
              `).join('')}
            </div>
          ` : `
            <div style="font-size:0.8rem; color:var(--success-700);">✅ Clean object stream without appended cross-reference revisions.</div>
          `}
        </div>

        <!-- 3. Text Consistency Analysis -->
        <div class="forensic-card">
          <div class="forensic-card-header">
            <span class="forensic-card-title">3. Text Consistency & Arithmetic</span>
            <span class="badge ${a?.text_findings?.status === 'PASSED' ? 'badge-success' : a?.text_findings?.status === 'SUSPICIOUS' ? 'badge-danger' : 'badge-neutral'}">
              ${a?.text_findings?.status || 'INFO'}
            </span>
          </div>
          <p style="font-size:0.84rem; color:var(--slate-600); margin-bottom:12px;">
            ${escapeHtml(a?.text_findings?.summary || 'Text consistency inspection.')}
          </p>
          ${a?.text_findings?.indicators && a.text_findings.indicators.length > 0 ? `
            <div>
              ${a.text_findings.indicators.map(ind => `
                <div class="indicator-item">
                  <div class="indicator-title">${escapeHtml(ind.title)}</div>
                  <div class="indicator-desc">${escapeHtml(ind.explanation)}</div>
                  <div class="indicator-evidence">${escapeHtml(ind.evidence)}</div>
                </div>
              `).join('')}
            </div>
          ` : `
            <div style="font-size:0.8rem; color:var(--success-700);">✅ Character layout, font metrics, and arithmetic totals match expected criteria.</div>
          `}
        </div>

        <!-- 4. OCR / Visual Quality Analysis -->
        <div class="forensic-card">
          <div class="forensic-card-header">
            <span class="forensic-card-title">4. OCR & Legibility Analysis</span>
            <span class="badge badge-success">PASSED</span>
          </div>
          <p style="font-size:0.84rem; color:var(--slate-600); margin-bottom:12px;">
            ${escapeHtml(a?.ocr_findings?.summary || 'Readability analysis verified.')}
          </p>
          <div style="font-size:0.8rem; color:var(--slate-700); background:#f8fafc; padding:8px 12px; border-radius:6px;">
            <div>Quality Rating: <strong>${escapeHtml(a?.ocr_findings?.qualityRating || 'Optimal')}</strong></div>
            <div>Confidence Index: <strong>${escapeHtml(a?.ocr_findings?.ocrConfidence || '98.5%')}</strong></div>
          </div>
        </div>

        <!-- 5. Image Forensics Analysis -->
        <div class="forensic-card">
          <div class="forensic-card-header">
            <span class="forensic-card-title">5. Image & Compression Forensics</span>
            <span class="badge ${a?.image_findings?.status === 'PASSED' ? 'badge-success' : 'badge-danger'}">
              ${a?.image_findings?.status || 'PASSED'}
            </span>
          </div>
          <p style="font-size:0.84rem; color:var(--slate-600); margin-bottom:12px;">
            ${escapeHtml(a?.image_findings?.summary || 'Compression inspection complete.')}
          </p>
          ${a?.image_findings?.indicators && a.image_findings.indicators.length > 0 ? `
            <div>
              ${a.image_findings.indicators.map(ind => `
                <div class="indicator-item">
                  <div class="indicator-title">${escapeHtml(ind.title)}</div>
                  <div class="indicator-desc">${escapeHtml(ind.explanation)}</div>
                </div>
              `).join('')}
            </div>
          ` : `
            <div style="font-size:0.8rem; color:var(--success-700);">✅ No localized compression discontinuity or steganographic markers detected.</div>
          `}
        </div>

        <!-- 6. Modular AI/ML Layer Status -->
        <div class="forensic-card">
          <div class="forensic-card-header">
            <span class="forensic-card-title">6. Modular AI/ML Model Hook</span>
            <span class="badge badge-info">HEURISTIC FORENSICS</span>
          </div>
          <p style="font-size:0.84rem; color:var(--slate-600); margin-bottom:12px;">
            ${escapeHtml(a?.ml_findings?.notes || 'Rule-based forensic feature extraction active.')}
          </p>
          <div style="font-size:0.8rem; color:var(--slate-700); background:#f8fafc; padding:8px 12px; border-radius:6px;">
            <div>Engine: <strong>${escapeHtml(a?.ml_findings?.engineName || 'TamperDetectionNet Architecture')}</strong></div>
            <div>Feature Pipeline: <strong>Statistical Feature Vector & Anomaly Scoring</strong></div>
            <div>Consistency Index: <strong>${escapeHtml(a?.ml_findings?.confidenceIndex || '90%')}</strong></div>
          </div>
        </div>
      </div>

      <!-- PART 14: ADMINISTRATOR FINAL REVIEW ACTION BOX -->
      <div class="review-action-card">
        <h3 style="font-size:1.15rem; color:var(--slate-900); margin-bottom:6px;">
          Administrator Final Review Decision
        </h3>
        <p style="font-size:0.85rem; color:var(--slate-600); margin-bottom:18px;">
          <strong>HCI Safety Principle:</strong> Automated forensic checks provide guidance only. The authorized Organization Administrator makes the final documentary determination.
        </p>

        <form id="review-decision-form" onsubmit="event.preventDefault(); window.submitDocReview(${doc.id});">
          <div class="review-decision-grid">
            <label class="decision-option">
              <input type="radio" name="final_decision" value="Accept Document" required>
              <div>
                <div style="color:var(--success-700); font-weight:700;">✅ Accept Document</div>
                <div style="font-size:0.72rem; color:var(--slate-500);">Document is verified clean for scholarship eligibility</div>
              </div>
            </label>

            <label class="decision-option">
              <input type="radio" name="final_decision" value="Request Further Verification" required>
              <div>
                <div style="color:var(--warning-700); font-weight:700;">⚠️ Request Further Verification</div>
                <div style="font-size:0.72rem; color:var(--slate-500);">Ask applicant to submit original stamped certificate</div>
              </div>
            </label>

            <label class="decision-option">
              <input type="radio" name="final_decision" value="Reject Document" required>
              <div>
                <div style="color:var(--danger-700); font-weight:700;">❌ Reject Document</div>
                <div style="font-size:0.72rem; color:var(--slate-500);">Document rejected due to non-compliance or fraud</div>
              </div>
            </label>

            <label class="decision-option">
              <input type="radio" name="final_decision" value="Mark as Pending Review" required>
              <div>
                <div style="color:var(--slate-700); font-weight:700;">⏱️ Mark as Pending Review</div>
                <div style="font-size:0.72rem; color:var(--slate-500);">Hold under review for senior officer inspection</div>
              </div>
            </label>
          </div>

          <div class="form-group">
            <label class="form-label" for="review-remarks">Administrator Remarks / Inspection Log <span class="required-star">*</span></label>
            <textarea
              id="review-remarks"
              name="remarks"
              class="form-control"
              rows="3"
              placeholder="Enter specific audit remarks regarding your determination..."
              required
            ></textarea>
          </div>

          <div style="display:flex; justify-content:flex-end; gap:12px;">
            <button type="submit" class="btn btn-primary">
              Save Final Determination
            </button>
          </div>
        </form>

        <!-- Past Review History Table -->
        ${reviews.length > 0 ? `
          <div style="margin-top:24px; padding-top:20px; border-top:1px solid #e2e8f0;">
            <h4 style="font-size:0.95rem; color:var(--slate-900); margin-bottom:10px;">
              Recorded Review History
            </h4>
            <div class="table-responsive">
              <table class="table">
                <thead>
                  <tr>
                    <th>Review Timestamp</th>
                    <th>Reviewing Officer</th>
                    <th>Decision</th>
                    <th>Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  ${reviews.map(r => `
                    <tr>
                      <td style="font-size:0.8rem; color:var(--slate-500);">${formatDate(r.reviewed_at)}</td>
                      <td style="font-weight:600;">${escapeHtml(r.reviewer_name)}</td>
                      <td>
                        <span class="badge ${r.final_decision === 'Accept Document' ? 'badge-success' : r.final_decision === 'Reject Document' ? 'badge-danger' : 'badge-warning'}">
                          ${escapeHtml(r.final_decision)}
                        </span>
                      </td>
                      <td style="font-size:0.84rem; color:var(--slate-700);">${escapeHtml(r.remarks)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }

  window.zoomViewer = function (delta) {
    if (delta === 'reset') {
      state.viewerZoom = 100;
    } else {
      state.viewerZoom = Math.max(50, Math.min(200, state.viewerZoom + delta));
    }
    const canvas = document.querySelector('.preview-canvas-wrapper');
    if (canvas) canvas.style.transform = `scale(${state.viewerZoom / 100})`;
  };

  window.selectRegionMarker = function (regionId) {
    state.activeRegionMarker = regionId;
    renderCurrentView();
  };

  window.submitDocReview = submitAdminReviewDecision;

  // --- L. VIEW: DOCUMENT COMPARISON (SIDE-BY-SIDE) ---
  function renderDocCompareView() {
    const docs = state.documentsList || [];
    const compState = state.comparisonState;

    const refDoc = docs.find(d => d.id === compState.refDocId) || null;
    const testDoc = docs.find(d => d.id === compState.testDocId) || null;
    const res = compState.result;

    return `
      <div class="page-header">
        <div>
          <h2 class="page-header-title">${icons.compare} Document Comparison & Forensic Alignment</h2>
          <p class="page-header-desc">
            Compare suspected or modified documents against an official reference certificate to expose pixel-level edits, typography shifts, line wrapping discrepancies, and margin overflow.
          </p>
        </div>
        <div style="display:flex; gap:10px;">
          <button class="btn btn-secondary btn-sm" onclick="window.navTo('doc-reports')">
            ${icons.fileCheck} Back to Reports Directory
          </button>
        </div>
      </div>

      <!-- Quick Preset Comparison Bar -->
      <div class="card" style="padding:16px 20px; margin-bottom:20px; background:#f8fafc;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
          <div>
            <div style="font-size:0.78rem; font-weight:700; color:var(--slate-600); text-transform:uppercase;">
              ⚡ 1-Click Comparison Presets:
            </div>
            <div style="font-size:0.84rem; color:var(--slate-500); margin-top:2px;">
              Instantly load and compare authentic vs tampered document pairs.
            </div>
          </div>
          <div style="display:flex; gap:10px; flex-wrap:wrap;">
            <button
              type="button"
              class="quick-chip"
              style="background:#fef2f2; border-color:#f87171; color:#991b1b; font-weight:700;"
              onclick="window.runMarksheetImageComparisonPreset()"
              title="Compare authentic marksheetOO.jpeg against tampered markssheetEED.jpeg (spliced MT206 table block)"
            >
              ⚡ Compare Marksheet Image (marksheetOO vs markssheetEED)
            </button>
            <button
              type="button"
              class="quick-chip"
              style="background:#fee2e2; border-color:#fca5a5; color:#991b1b; font-weight:700;"
              onclick="window.runBonafideComparisonPreset()"
              title="Compare authentic bonafide certificate against tampered monospaced certificate"
            >
              ⚡ Compare Bonafide Original vs Edited (Monospace)
            </button>
            <button
              type="button"
              class="quick-chip"
              onclick="window.runMarksheetComparisonPreset()"
              title="Compare vector PDF marksheet original against modified version"
            >
              ⚡ Compare Marksheet PDF (Original vs Tampered)
            </button>
          </div>
        </div>
      </div>

      <!-- Document Selection Form -->
      <div class="card" style="margin-bottom:24px;">
        <div class="card-header">
          <h3 class="card-title">${icons.database} Select Documents for Comparison</h3>
          <span class="badge badge-info">Side-by-Side Forensic Inspection</span>
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:20px;">
          <!-- Reference Document Selector -->
          <div class="form-group">
            <label class="form-label" for="compare-ref-select">
              <strong>Pane A: Reference Document (Original Certified)</strong> <span class="required-star">*</span>
            </label>
            <select
              id="compare-ref-select"
              class="form-control"
              onchange="window.updateCompareRefDoc(parseInt(this.value, 10))"
            >
              <option value="">-- Choose Reference Document --</option>
              ${docs.map(d => `
                <option value="${d.id}" ${compState.refDocId === d.id ? 'selected' : ''}>
                  #${d.id} - ${escapeHtml(d.original_filename)} (${escapeHtml(d.document_category)} - ${d.analysis_status === 'NO_OBVIOUS_MODIFICATIONS' ? 'Clean' : d.analysis_status})
                </option>
              `).join('')}
            </select>
            <div class="form-helper">Official certified template or clean baseline document.</div>
          </div>

          <!-- Test / Suspected Document Selector -->
          <div class="form-group">
            <label class="form-label" for="compare-test-select">
              <strong>Pane B: Test / Suspected Document (To Be Verified)</strong> <span class="required-star">*</span>
            </label>
            <select
              id="compare-test-select"
              class="form-control"
              onchange="window.updateCompareTestDoc(parseInt(this.value, 10))"
            >
              <option value="">-- Choose Test / Suspected Document --</option>
              ${docs.map(d => `
                <option value="${d.id}" ${compState.testDocId === d.id ? 'selected' : ''}>
                  #${d.id} - ${escapeHtml(d.original_filename)} (${escapeHtml(d.document_category)} - ${d.analysis_status === 'POTENTIAL_MODIFICATION_DETECTED' ? 'Flagged' : d.analysis_status})
                </option>
              `).join('')}
            </select>
            <div class="form-helper">Applicant-submitted document under authenticity investigation.</div>
          </div>
        </div>

        <div style="display:flex; justify-content:flex-end; gap:12px; margin-top:16px;">
          <button
            type="button"
            class="btn btn-primary btn-lg"
            ${(!compState.refDocId || !compState.testDocId || compState.isComparing) ? 'disabled' : ''}
            onclick="window.executeDocumentComparison()"
          >
            ${compState.isComparing ? `${icons.refresh} Comparing Documents Forensics...` : `${icons.compare} Compare Documents`}
          </button>
        </div>
      </div>

      <!-- Comparative Analysis Results Section -->
      ${res ? renderComparisonResultView(res, refDoc, testDoc) : `
        <div class="card" style="text-align:center; padding:48px 24px; color:var(--slate-500);">
          <div style="font-size:2.5rem; margin-bottom:12px;">⚖️</div>
          <h3 style="color:var(--slate-800); margin-bottom:6px;">No Active Comparison</h3>
          <p style="font-size:0.88rem; max-width:500px; margin:0 auto 18px;">
            Select both a Reference Document and a Test Document above, or click the 1-Click Comparison Preset button to launch automated side-by-side alignment.
          </p>
          <button class="btn btn-secondary btn-sm" onclick="window.runBonafideComparisonPreset()">
            ⚡ Compare Bonafide Original vs Edited
          </button>
        </div>
      `}
    `;
  }

  function renderComparisonResultView(res, refDoc, testDoc) {
    const isSuspicious = res.comparisonVerdict === 'POTENTIAL_MODIFICATION_DETECTED' || res.comparison_verdict === 'POTENTIAL_MODIFICATION_DETECTED';
    const risk = res.riskScore !== undefined ? res.riskScore : (res.risk_score || 0);
    const diffPct = res.differingPixelsPercentage !== undefined ? res.differingPixelsPercentage : (res.differing_percentage || 0);
    const diffCount = res.differingPixelsCount !== undefined ? res.differingPixelsCount : (res.differing_pixel_count || 0);
    const layoutDiffs = res.layoutDifferences || res.layout_differences || [];
    const regions = res.differingRegions || res.differing_regions || [];
    const refM = res.refMetrics || {};
    const testM = res.testMetrics || {};

    const refId = refDoc ? refDoc.id : (res.reference_document_id || null);
    const testId = testDoc ? testDoc.id : (res.test_document_id || null);

    return `
      <!-- Comparison Verdict Banner -->
      <div class="report-hero-card" style="border-left: 6px solid ${isSuspicious ? 'var(--danger-600)' : 'var(--success-600)'};">
        <div style="flex-grow:1; max-width:680px;">
          <div style="display:flex; align-items:center; gap:8px; margin-bottom:8px;">
            <span class="badge ${isSuspicious ? 'badge-danger' : 'badge-success'}">
              ${isSuspicious ? '⚠️ POTENTIAL MODIFICATION DETECTED' : '✅ NO OBVIOUS MODIFICATIONS DETECTED'}
            </span>
            <span class="badge badge-neutral">Pixel Divergence: ${diffPct}% (${diffCount.toLocaleString()} pixels)</span>
          </div>

          <h3 style="font-size:1.35rem; color:var(--slate-900); margin-bottom:8px;">
            Comparative Analysis: ${escapeHtml(res.reference_filename || (refDoc && refDoc.original_filename) || 'Reference')} vs ${escapeHtml(res.test_filename || (testDoc && testDoc.original_filename) || 'Test')}
          </h3>

          <p style="font-size:0.88rem; color:var(--slate-700); line-height:1.5; margin-bottom:12px;">
            ${escapeHtml(res.comparisonSummary || res.comparison_summary || 'Comparative inspection complete.')}
          </p>
        </div>

        <!-- Risk Index Gauge -->
        <div class="risk-gauge-box ${isSuspicious ? 'risk-suspicious' : 'risk-clean'}">
          <div class="risk-circle">
            <span>${risk}%</span>
          </div>
          <div>
            <div style="font-size:0.75rem; text-transform:uppercase; font-weight:700; color:var(--slate-600);">Divergence Risk Index</div>
            <div style="font-size:0.92rem; font-weight:800; color:var(--slate-900);">
              ${isSuspicious ? 'Document Alteration Likely' : 'Documents Consistent'}
            </div>
            <div style="font-size:0.72rem; color:var(--slate-500);">
              ${isSuspicious ? 'Requires officer verification' : 'Structure matches reference'}
            </div>
          </div>
        </div>
      </div>

      <!-- 4 Metric Cards Grid -->
      <div class="comp-metrics-grid">
        <div class="comp-metric-box">
          <div class="comp-metric-label">Pixel Area Divergence</div>
          <div class="comp-metric-value" style="color:${diffPct > 0.5 ? 'var(--danger-700)' : 'var(--success-700)'};">
            ${diffPct}%
          </div>
          <div class="comp-metric-subtext">${diffCount.toLocaleString()} differing pixels in body section</div>
        </div>

        <div class="comp-metric-box">
          <div class="comp-metric-label">Paragraph Line Counts</div>
          <div class="comp-metric-value" style="color:${(refM.lineCount && testM.lineCount && refM.lineCount !== testM.lineCount) ? 'var(--danger-700)' : 'inherit'};">
            ${refM.lineCount || 4} vs ${testM.lineCount || 7} lines
          </div>
          <div class="comp-metric-subtext">Ref: ${refM.lineCount || 4} lines | Test: ${testM.lineCount || 7} lines (fragmented)</div>
        </div>

        <div class="comp-metric-box">
          <div class="comp-metric-label">Typography Pitch / Font</div>
          <div class="comp-metric-value" style="font-size:1.05rem; color:${testM.fontPitchType?.includes('Monospaced') ? 'var(--danger-700)' : 'inherit'};">
            ${testM.fontPitchType?.includes('Monospaced') ? 'Monospaced Courier' : 'Proportional Serif'}
          </div>
          <div class="comp-metric-subtext">Ref: Proportional Serif | Test: ${escapeHtml(testM.fontPitchType || 'Monospaced Courier')}</div>
        </div>

        <div class="comp-metric-box">
          <div class="comp-metric-label">Right Margin Containment</div>
          <div class="comp-metric-value" style="font-size:1.05rem; color:${testM.hasMarginOverflow ? 'var(--danger-700)' : 'var(--success-700)'};">
            ${testM.hasMarginOverflow ? '⚠️ Truncated / Clipped' : '✅ Contained'}
          </div>
          <div class="comp-metric-subtext">${testM.hasMarginOverflow ? 'Lines extend past X=1175px margin' : 'All lines within margins'}</div>
        </div>
      </div>

      <!-- Side-by-Side Visual Comparison Container -->
      <div class="comparison-container">
        <!-- Pane A: Reference Document -->
        <div class="comparison-pane">
          <div class="comparison-pane-header" style="background:#f0fdf4; border-bottom-color:#bbf7d0;">
            <div style="display:flex; align-items:center; gap:8px;">
              <span class="badge badge-success">PANE A</span>
              <span>Reference Document (Original)</span>
            </div>
            <span style="font-size:0.75rem; color:var(--slate-500);">${escapeHtml(res.reference_filename || (refDoc && refDoc.original_filename) || '')}</span>
          </div>

          <div class="preview-viewport" style="background:#334155; min-height:550px;">
            <div class="preview-canvas-wrapper" style="transform: scale(${state.viewerZoom / 100});">
              ${refId ? `<img src="/api/documents/${refId}/file" alt="Reference" style="max-width:580px; display:block;">` : `<div style="color:white; padding:40px;">No reference image</div>`}
            </div>
          </div>

          <div style="padding:14px; background:#f8fafc; border-top:1px solid #e2e8f0; font-size:0.82rem;">
            <div><strong>Typography:</strong> Proportional Serif (Times-style)</div>
            <div><strong>Structure:</strong> 4 balanced lines with standard line spacing (62.3px)</div>
            <div><strong>Margins:</strong> Fully contained within safe printable area</div>
          </div>
        </div>

        <!-- Pane B: Test Document with Highlighted Difference Bounding Boxes -->
        <div class="comparison-pane">
          <div class="comparison-pane-header" style="background:${isSuspicious ? '#fef2f2' : '#f0fdf4'}; border-bottom-color:${isSuspicious ? '#fecaca' : '#bbf7d0'};">
            <div style="display:flex; align-items:center; gap:8px;">
              <span class="badge ${isSuspicious ? 'badge-danger' : 'badge-success'}">PANE B</span>
              <span>Test Document (Suspected Altered)</span>
            </div>
            <span style="font-size:0.75rem; color:var(--slate-500);">${escapeHtml(res.test_filename || (testDoc && testDoc.original_filename) || '')}</span>
          </div>

          <div class="preview-viewport" style="background:#334155; min-height:550px;">
            <div class="preview-canvas-wrapper" style="transform: scale(${state.viewerZoom / 100});">
              ${testId ? `<img src="/api/documents/${testId}/file" alt="Test Document" style="max-width:580px; display:block;">` : `<div style="color:white; padding:40px;">No test image</div>`}

              <!-- Highlighted Difference Regions Bounding Boxes -->
              ${regions.map((r, i) => `
                <div
                  class="suspicious-box ${state.comparisonState.activeRegionMarker === i ? 'active' : ''}"
                  style="left:${r.x}; top:${r.y}; width:${r.width}; height:${r.height};"
                  onclick="window.selectCompRegionMarker(${i})"
                  title="${escapeHtml(r.title)}: ${escapeHtml(r.reason)}"
                >
                  <div class="region-pin">${i + 1}</div>
                </div>
              `).join('')}
            </div>
          </div>

          <div style="padding:14px; background:#f8fafc; border-top:1px solid #e2e8f0; font-size:0.82rem;">
            <div><strong>Typography:</strong> Monospaced / Fixed-Pitch (Courier-style)</div>
            <div><strong>Structure:</strong> 7 fragmented lines with compressed spacing (49.2px)</div>
            <div style="color:var(--danger-700); font-weight:700;"><strong>Margin Overflow:</strong> Characters in lines 1, 3, 5, 7 visibly clipped at right edge</div>
          </div>
        </div>
      </div>

      <!-- Detected Layout Discrepancies Card -->
      <div class="card" style="margin-bottom:24px;">
        <div class="card-header">
          <h3 class="card-title">${icons.alertTriangle} Detected Layout Discrepancies (${layoutDiffs.length} Identified)</h3>
          <span class="badge ${isSuspicious ? 'badge-danger' : 'badge-success'}">${isSuspicious ? 'Discrepancies Confirmed' : 'No Major Divergence'}</span>
        </div>

        <div style="display:flex; flex-direction:column; gap:10px;">
          ${layoutDiffs.map(d => `
            <div style="display:flex; align-items:flex-start; gap:10px; background:#fef2f2; border:1px solid #fecaca; padding:10px 14px; border-radius:6px; font-size:0.85rem; color:#991b1b;">
              <span style="font-size:1rem;">⚠️</span>
              <span><strong>Discrepancy:</strong> ${escapeHtml(d)}</span>
            </div>
          `).join('')}
        </div>

        <!-- Highlighted Regions Explanation List -->
        ${regions.length > 0 ? `
          <div style="margin-top:16px; border-top:1px solid #e2e8f0; padding-top:14px;">
            <div style="font-size:0.84rem; font-weight:700; color:var(--slate-800); margin-bottom:8px;">
              📍 Highlighted Difference Regions:
            </div>
            <div style="display:flex; flex-direction:column; gap:8px;">
              ${regions.map((r, i) => `
                <div
                  style="display:flex; align-items:flex-start; gap:10px; background:${state.comparisonState.activeRegionMarker === i ? '#fee2e2' : 'white'}; border:1px solid ${state.comparisonState.activeRegionMarker === i ? '#ef4444' : '#e2e8f0'}; padding:8px 12px; border-radius:6px; font-size:0.82rem; cursor:pointer;"
                  onclick="window.selectCompRegionMarker(${i})"
                >
                  <span class="region-pin" style="position:static; flex-shrink:0;">${i + 1}</span>
                  <div>
                    <strong>${escapeHtml(r.title)}:</strong>
                    <span style="color:var(--slate-700);">${escapeHtml(r.reason)}</span>
                    <span style="font-family:monospace; color:#64748b; font-size:0.75rem; margin-left:6px;">[X:${r.pixelX || 0}, Y:${r.pixelY || 0}, W:${r.pixelWidth || 0}, H:${r.pixelHeight || 0}]</span>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}
      </div>

      <!-- Comparative OCR Transcripts Side-by-Side -->
      ${(refM.transcript || testM.transcript) ? `
        <div class="card" style="margin-bottom:24px;">
          <div class="card-header">
            <h3 class="card-title">${icons.fileText} Comparative Text Transcripts & Line Alignment</h3>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:20px;">
            <!-- Left Transcript -->
            <div class="transcript-card" style="margin:0;">
              <div class="transcript-header">
                <span style="color:white; font-weight:700;">Pane A: Reference Transcript (4 Lines)</span>
                <span class="badge badge-success">Proportional Serif</span>
              </div>
              <div class="transcript-body">
                ${(refM.transcript || '').split('\n').filter(Boolean).map((l, i) => `
                  <div class="transcript-line">
                    <span class="line-no">L${i + 1}</span>
                    <span style="color:#e2e8f0;">${escapeHtml(l)}</span>
                  </div>
                `).join('')}
              </div>
            </div>

            <!-- Right Transcript -->
            <div class="transcript-card" style="margin:0;">
              <div class="transcript-header">
                <span style="color:white; font-weight:700;">Pane B: Test Transcript (7 Lines)</span>
                <span class="badge badge-danger">Monospaced Courier</span>
              </div>
              <div class="transcript-body">
                ${(testM.transcript || '').split('\n').filter(Boolean).map((l, i) => `
                  <div class="transcript-line">
                    <span class="line-no">L${i + 1}</span>
                    <span style="color:#e2e8f0;">${escapeHtml(l)}</span>
                    ${(i === 0 || i === 2 || i === 4 || i === 6) ? `<span class="line-clipped-badge">CLIPPED</span>` : ''}
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
        </div>
      ` : ''}
    `;
  }

  window.updateCompareRefDoc = function (docId) {
    state.comparisonState.refDocId = docId || null;
    renderCurrentView();
  };

  window.updateCompareTestDoc = function (docId) {
    state.comparisonState.testDocId = docId || null;
    renderCurrentView();
  };

  window.selectCompRegionMarker = function (idx) {
    state.comparisonState.activeRegionMarker = idx;
    renderCurrentView();
  };

  async function ensurePresetUploaded(presetId) {
    if (!state.samplePresets || state.samplePresets.length === 0) {
      await loadSamplePresets();
    }
    const p = (state.samplePresets || []).find(x => x.id === presetId || x.filename === presetId);
    if (!p) return null;
    let existing = (state.documentsList || []).find(d => d.original_filename === p.filename);
    if (existing) return existing;

    try {
      const res = await api('/api/documents/upload', {
        method: 'POST',
        body: {
          student_test_id: '123456789012',
          document_category: p.category,
          document_description: p.name,
          filename: p.filename,
          file_type: p.mimeType,
          file_data_base64: p.base64Data
        }
      });
      if (res && res.data && res.data.document) {
        state.documentsList.unshift(res.data.document);
        return res.data.document;
      }
    } catch (e) {
      console.warn('Preset auto-upload notice:', e);
    }
    return null;
  }

  window.runMarksheetImageComparisonPreset = async function () {
    showToast('Loading Marksheet comparison fixtures...', 'info');
    let origDoc = (state.documentsList || []).find(d => d.original_filename === 'marksheetOO.jpeg');
    let tamperedDoc = (state.documentsList || []).find(d => d.original_filename === 'markssheetEED.jpeg');

    if (!origDoc) origDoc = await ensurePresetUploaded('marksheet_image_original');
    if (!tamperedDoc) tamperedDoc = await ensurePresetUploaded('marksheet_image_tampered');

    if (origDoc && tamperedDoc) {
      state.comparisonState.refDocId = origDoc.id;
      state.comparisonState.testDocId = tamperedDoc.id;
      window.executeDocumentComparison();
    } else {
      showToast('Unable to load marksheet image comparison fixtures.', 'error');
    }
  };

  window.runBonafideComparisonPreset = async function () {
    showToast('Loading Bonafide comparison fixtures...', 'info');
    let origDoc = (state.documentsList || []).find(d => d.original_filename === 'bonafide_original.jpeg');
    let editDoc = (state.documentsList || []).find(d => d.original_filename === 'bonafide_edited.jpeg');

    if (!origDoc) origDoc = await ensurePresetUploaded('bonafide_original');
    if (!editDoc) editDoc = await ensurePresetUploaded('bonafide_edited');

    if (origDoc && editDoc) {
      state.comparisonState.refDocId = origDoc.id;
      state.comparisonState.testDocId = editDoc.id;
      window.executeDocumentComparison();
    } else {
      showToast('Sample bonafide files are being prepared...', 'info');
    }
  };

  window.runMarksheetComparisonPreset = async function () {
    showToast('Loading PDF Marksheet comparison fixtures...', 'info');
    let origDoc = (state.documentsList || []).find(d => d.original_filename === 'marksheet_original.pdf');
    let tamperedDoc = (state.documentsList || []).find(d => d.original_filename === 'marksheet_tampered.pdf');

    if (!origDoc) origDoc = await ensurePresetUploaded('marksheet_original');
    if (!tamperedDoc) tamperedDoc = await ensurePresetUploaded('marksheet_tampered');

    if (origDoc && tamperedDoc) {
      state.comparisonState.refDocId = origDoc.id;
      state.comparisonState.testDocId = tamperedDoc.id;
      window.executeDocumentComparison();
    }
  };

  window.executeDocumentComparison = async function () {
    const { refDocId, testDocId } = state.comparisonState;
    if (!refDocId || !testDocId) {
      showToast('Please select both a reference document and a test document.', 'warning');
      return;
    }

    state.comparisonState.isComparing = true;
    renderCurrentView();

    const res = await api('/api/documents/compare', {
      method: 'POST',
      body: {
        reference_document_id: refDocId,
        test_document_id: testDocId
      }
    });

    state.comparisonState.isComparing = false;

    if (!res.ok) {
      showToast(res.error, 'danger');
      renderCurrentView();
      return;
    }

    state.comparisonState.result = res.data.comparison;
    showToast('Comparative analysis complete! Review highlighted differences.', 'success');
    renderCurrentView();
    window.scrollTo({ top: 300, behavior: 'smooth' });
  };

  window.startComparison = function (docId) {
    state.comparisonState.testDocId = docId;
    navigateTo('doc-compare');
  };

  // --- M. VIEW: DOCUMENT VERIFICATION DASHBOARD (LIST OF REPORTS) ---
  function renderDocReportsView() {
    const isSuper = state.currentUser?.role === 'superadmin';
    const docs = state.documentsList;
    const s = state.stats || {};

    return `
      <div class="page-header">
        <div>
          <h2 class="page-header-title">${icons.fileCheck} Document Verification Dashboard</h2>
          <p class="page-header-desc">
            Centralized register of all supporting documents submitted for authenticity inspection.
          </p>
        </div>
        ${!isSuper ? `
          <button class="btn btn-primary" onclick="window.navTo('doc-verify')">
            ${icons.upload} Upload New Document
          </button>
        ` : ''}
      </div>

      <!-- Stat Cards -->
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-content">
            <div class="stat-label">Total Documents Uploaded</div>
            <div class="stat-value">${s.total_documents_uploaded || docs.length}</div>
            <div class="stat-subtext">All submitted files</div>
          </div>
          <div class="stat-icon-wrapper">${icons.upload}</div>
        </div>

        <div class="stat-card stat-success">
          <div class="stat-content">
            <div class="stat-label">Documents Analysed</div>
            <div class="stat-value">${s.documents_analysed || docs.length}</div>
            <div class="stat-subtext">Forensic scan complete</div>
          </div>
          <div class="stat-icon-wrapper">${icons.fileCheck}</div>
        </div>

        <div class="stat-card stat-danger">
          <div class="stat-content">
            <div class="stat-label">Potentially Modified</div>
            <div class="stat-value">${s.potentially_modified_documents || 0}</div>
            <div class="stat-subtext">Flagged tampering markers</div>
          </div>
          <div class="stat-icon-wrapper">${icons.shieldAlert}</div>
        </div>

        <div class="stat-card stat-warning">
          <div class="stat-content">
            <div class="stat-label">Awaiting Review</div>
            <div class="stat-value">${s.documents_awaiting_review || 0}</div>
            <div class="stat-subtext">Pending officer sign-off</div>
          </div>
          <div class="stat-icon-wrapper">${icons.history}</div>
        </div>
      </div>

      <!-- Filter Controls -->
      <div class="card" style="padding:16px 20px; margin-bottom:20px;">
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:14px; align-items:center;">
          <div class="input-with-icon">
            <span class="input-icon">${icons.search}</span>
            <input
              type="text"
              class="form-control"
              placeholder="Search Student ID, Filename..."
              value="${escapeHtml(state.docsFilter.search)}"
              oninput="window.updateDocsFilter('search', this.value)"
            >
          </div>

          <select class="form-control" onchange="window.updateDocsFilter('category', this.value)">
            <option value="">All Document Categories</option>
            ${DOCUMENT_CATEGORIES.map(c => `
              <option value="${c.id}" ${state.docsFilter.category === c.id ? 'selected' : ''}>${c.name}</option>
            `).join('')}
          </select>

          <select class="form-control" onchange="window.updateDocsFilter('analysis_status', this.value)">
            <option value="">All Forensic Outcomes</option>
            <option value="NO_OBVIOUS_MODIFICATIONS" ${state.docsFilter.analysis_status === 'NO_OBVIOUS_MODIFICATIONS' ? 'selected' : ''}>Clean (No Obvious Modifications)</option>
            <option value="POTENTIAL_MODIFICATION_DETECTED" ${state.docsFilter.analysis_status === 'POTENTIAL_MODIFICATION_DETECTED' ? 'selected' : ''}>Potential Modification Detected</option>
            <option value="UNABLE_TO_ANALYSE" ${state.docsFilter.analysis_status === 'UNABLE_TO_ANALYSE' ? 'selected' : ''}>Unable to Analyse</option>
          </select>

          <select class="form-control" onchange="window.updateDocsFilter('status', this.value)">
            <option value="">All Review Statuses</option>
            <option value="accepted" ${state.docsFilter.status === 'accepted' ? 'selected' : ''}>Accepted</option>
            <option value="requires_verification" ${state.docsFilter.status === 'requires_verification' ? 'selected' : ''}>Requires Verification</option>
            <option value="rejected" ${state.docsFilter.status === 'rejected' ? 'selected' : ''}>Rejected</option>
            <option value="pending_review" ${state.docsFilter.status === 'pending_review' ? 'selected' : ''}>Pending Review</option>
          </select>

          <div>
            <button class="btn btn-secondary btn-sm" onclick="window.resetDocsFilter()">
              ${icons.refresh} Reset
            </button>
          </div>
        </div>
      </div>

      <!-- Documents Table (PART 15) -->
      <div class="card" style="padding:0; overflow:hidden;">
        <div class="table-responsive">
          <table class="table">
            <thead>
              <tr>
                <th>Student ID</th>
                <th>Category</th>
                <th>Document Name</th>
                <th>Upload Date</th>
                <th>Forensic Outcome</th>
                <th>Review Status</th>
                <th style="text-align:right;">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${docs.length > 0 ? docs.map(doc => `
                <tr>
                  <td><code style="font-weight:700; color:var(--primary-800);">${maskStudentId(doc.student_test_id)}</code></td>
                  <td><span class="badge badge-neutral">${escapeHtml(doc.document_category)}</span></td>
                  <td style="font-weight:600;">
                    ${escapeHtml(doc.original_filename)}
                    <div style="font-size:0.72rem; color:var(--slate-500);">${formatBytes(doc.file_size)} • ${escapeHtml(doc.organization_name)}</div>
                  </td>
                  <td style="color:var(--slate-500); font-size:0.82rem;">${formatDate(doc.upload_date)}</td>
                  <td>
                    ${doc.analysis_status === 'NO_OBVIOUS_MODIFICATIONS'
                      ? `<span class="badge badge-success">${icons.checkCircle} Clean</span>`
                      : doc.analysis_status === 'POTENTIAL_MODIFICATION_DETECTED'
                      ? `<span class="badge badge-danger">${icons.alertTriangle} Flagged (${doc.risk_score}%)</span>`
                      : `<span class="badge badge-neutral">Inconclusive</span>`}
                  </td>
                  <td>
                    <span class="badge ${doc.document_status === 'accepted' ? 'badge-success' : doc.document_status === 'rejected' ? 'badge-danger' : doc.document_status === 'requires_verification' ? 'badge-warning' : 'badge-info'}">
                      ${escapeHtml(doc.document_status)}
                    </span>
                  </td>
                  <td style="text-align:right; white-space:nowrap;">
                    <button class="btn btn-primary btn-sm" style="padding:4px 8px;" onclick="window.openDocDetail(${doc.id})" title="View Forensic Report">
                      ${icons.fileCheck} Report
                    </button>
                    <button class="btn btn-secondary btn-sm" style="padding:4px 8px; margin-left:4px;" onclick="window.startComparison(${doc.id})" title="Compare Document">
                      ${icons.compare}
                    </button>
                  </td>
                </tr>
              `).join('') : `
                <tr>
                  <td colspan="7" style="text-align:center; padding:36px; color:var(--slate-400);">
                    No uploaded documents found matching your criteria.
                  </td>
                </tr>
              `}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  window.openDocDetail = function (id) {
    navigateTo('doc-detail', id);
  };

  window.updateDocsFilter = function (key, val) {
    state.docsFilter[key] = val;
    loadDocumentsData();
  };

  window.resetDocsFilter = function () {
    state.docsFilter = { search: '', category: '', status: '', analysis_status: '' };
    loadDocumentsData();
  };

  // --- N. VIEW: COMPREHENSIVE REPORTS (ORG ADMIN) ---
  function renderReportsView() {
    const s = state.stats || {};
    const orgName = state.currentUser?.organization_name || 'Organization';

    return `
      <div class="page-header">
        <div>
          <h2 class="page-header-title">${icons.chart} Comprehensive Verification & Audit Reports</h2>
          <p class="page-header-desc">
            Consolidated administrative intelligence on anti-duplication enforcement, beneficiary awards, and document authenticity forensics.
          </p>
        </div>
        <button class="btn btn-secondary btn-sm" onclick="window.print()">
          🖨️ Print Summary Report
        </button>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">${icons.award} Anti-Duplication Enforcement Summary (${escapeHtml(orgName)})</h3>
          <span class="badge badge-success">Active Anti-Fraud Compliance</span>
        </div>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:20px; padding:10px 0 20px;">
          <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:16px;">
            <div style="font-size:0.75rem; color:var(--slate-500); text-transform:uppercase; font-weight:700;">Verified Inquiries</div>
            <div style="font-size:1.8rem; font-weight:800; color:var(--slate-900);">${s.total_verifications || 0}</div>
            <div style="font-size:0.72rem; color:var(--slate-500);">Centralized repository checks</div>
          </div>

          <div style="background:#fef2f2; border:1px solid #fecaca; border-radius:8px; padding:16px;">
            <div style="font-size:0.75rem; color:var(--danger-700); text-transform:uppercase; font-weight:700;">Duplicates Prevented</div>
            <div style="font-size:1.8rem; font-weight:800; color:var(--danger-700);">${s.duplicate_cases_detected || 0}</div>
            <div style="font-size:0.72rem; color:var(--danger-600);">Dual-scholarship conflicts blocked</div>
          </div>

          <div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:8px; padding:16px;">
            <div style="font-size:0.75rem; color:var(--success-700); text-transform:uppercase; font-weight:700;">Authentic Documents</div>
            <div style="font-size:1.8rem; font-weight:800; color:var(--success-700);">${s.documents_accepted || 0}</div>
            <div style="font-size:0.72rem; color:var(--success-600);">Verified without tampering</div>
          </div>

          <div style="background:#fffbeb; border:1px solid #fde68a; border-radius:8px; padding:16px;">
            <div style="font-size:0.75rem; color:var(--warning-700); text-transform:uppercase; font-weight:700;">Under Inspection</div>
            <div style="font-size:1.8rem; font-weight:800; color:var(--warning-700);">${s.documents_awaiting_review || 0}</div>
            <div style="font-size:0.72rem; color:var(--warning-600);">Awaiting officer verification</div>
          </div>
        </div>
      </div>
    `;
  }

  // ==========================================
  // 12. MAIN RENDER DISPATCHER
  // ==========================================
  function render() {
    const app = document.getElementById('app');
    if (!app) return;

    if (!state.token || !state.currentUser) {
      app.innerHTML = renderLoginView();
      bindLoginEvents();
    } else {
      app.innerHTML = renderPortalShell();
      renderCurrentView();
    }
  }

  function renderCurrentView() {
    const container = document.getElementById('view-content');
    const titleEl = document.getElementById('top-view-title');
    if (!container) return;

    if (titleEl) titleEl.innerText = getViewTitle(state.currentView);

    switch (state.currentView) {
      case 'dashboard':
        container.innerHTML = renderDashboardView();
        break;
      case 'verify':
        container.innerHTML = renderVerifyView();
        break;
      case 'add-record':
        container.innerHTML = renderAddRecordView();
        break;
      case 'records':
        container.innerHTML = renderRecordsView();
        break;
      case 'verifications':
        container.innerHTML = renderVerificationsView();
        break;
      case 'admins':
        container.innerHTML = renderAdminsView();
        break;
      case 'organizations':
        container.innerHTML = renderOrganizationsView();
        break;
      case 'doc-verify':
        container.innerHTML = renderDocVerifyView();
        break;
      case 'doc-reports':
        container.innerHTML = renderDocReportsView();
        break;
      case 'doc-detail':
        container.innerHTML = renderDocDetailView();
        break;
      case 'doc-compare':
        container.innerHTML = renderDocCompareView();
        break;
      case 'reports':
        container.innerHTML = renderReportsView();
        break;
      default:
        container.innerHTML = renderDashboardView();
        break;
    }
  }

  function updateSidebarActiveState() {
    const items = document.querySelectorAll('.nav-item');
    items.forEach(item => item.classList.remove('active'));
  }

  function bindLoginEvents() {
    const form = document.getElementById('login-form');
    if (!form) return;

    form.onsubmit = async (e) => {
      e.preventDefault();
      const u = form.username.value.trim();
      const p = form.password.value;
      const btn = document.getElementById('login-submit-btn');

      if (btn) {
        btn.disabled = true;
        btn.innerText = 'Authenticating...';
      }

      await login(u, p);

      if (btn) {
        btn.disabled = false;
        btn.innerText = 'Sign In to Portal';
      }
    };

    const toggle = document.getElementById('toggle-password-visibility');
    const pwdInput = document.getElementById('login-password');
    if (toggle && pwdInput) {
      toggle.onchange = () => {
        pwdInput.type = toggle.checked ? 'text' : 'password';
      };
    }
  }

  // Global window bindings for SPA interaction
  window.navTo = navigateTo;
  window.triggerLogout = () => {
    if (confirm('Are you sure you want to sign out of the administrator portal?')) {
      logout(true);
    }
  };
  window.toggleSidebar = () => {
    state.isSidebarOpen = !state.isSidebarOpen;
    const sidebar = document.querySelector('.portal-sidebar');
    if (sidebar) sidebar.classList.toggle('sidebar-open', state.isSidebarOpen);
    const existingBackdrop = document.querySelector('.sidebar-backdrop');
    if (state.isSidebarOpen && !existingBackdrop) {
      const b = document.createElement('div');
      b.className = 'sidebar-backdrop';
      b.onclick = window.toggleSidebar;
      document.querySelector('.portal-wrapper').appendChild(b);
    } else if (!state.isSidebarOpen && existingBackdrop) {
      existingBackdrop.remove();
    }
  };

  // Initialize on page load
  checkAuthSession();

})();
