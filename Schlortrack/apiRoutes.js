/**
 * ScholarTrack - API Router and Controllers
 * Includes Centralized Scholarship Verification & Document Authenticity Checker
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { db, hashPassword } = require('./database');
const {
  authenticateCredentials,
  createSession,
  destroySession,
  validateSession,
  extractToken
} = require('./auth');
const { analyzeDocument, compareDocuments } = require('./documentAnalysisEngine');

const UPLOADS_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const VALID_EDUCATION_LEVELS = [
  'Class 1 to Class 10',
  'Class 11 to Class 12',
  'Undergraduate (UG)',
  'Postgraduate (PG)'
];

const VALID_STATUSES = ['Selected', 'Disbursed', 'Under Review', 'Rejected'];

const VALID_DOCUMENT_CATEGORIES = [
  'Marksheet',
  'Income Certificate',
  'Caste Certificate',
  'Study Certificate',
  'Bonafide Certificate',
  'Fee Receipt',
  'Other Supporting Documents'
];

const VALID_REVIEW_DECISIONS = [
  'Accept Document',
  'Request Further Verification',
  'Reject Document',
  'Mark as Pending Review'
];

/**
 * Main API Dispatcher
 */
function handleApiRequest(req, res, pathname, query, body) {
  // CORS & Security headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // Helper response functions
  const json = (statusCode, data) => {
    res.writeHead(statusCode, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data));
  };

  const error = (statusCode, message, details = null) => {
    json(statusCode, { success: false, error: message, details });
  };

  const success = (data, message = 'Success') => {
    json(200, { success: true, message, data });
  };

  // 1. PUBLIC ROUTES (Login)
  if (pathname === '/api/auth/login' && req.method === 'POST') {
    const { username, password } = body || {};
    const result = authenticateCredentials(username, password);
    if (!result.success) {
      return error(401, result.message);
    }
    return success({
      token: result.token,
      expiresAt: result.expiresAt,
      user: result.user
    }, 'Login successful');
  }

  // Check Authentication for all other routes
  const token = extractToken(req);
  const currentUser = validateSession(token);

  if (!currentUser) {
    return error(401, 'Unauthorized. Please log in with an authorized administrator account.');
  }

  // 2. AUTH ROUTES
  if (pathname === '/api/auth/me' && req.method === 'GET') {
    return success(currentUser);
  }

  if (pathname === '/api/auth/logout' && req.method === 'POST') {
    destroySession(token);
    return success(null, 'Logged out successfully');
  }

  // 3. DASHBOARD STATS
  if (pathname === '/api/stats/overview' && req.method === 'GET') {
    return getStatsOverview(currentUser, success, error);
  }

  // 4. STUDENT VERIFICATION (Core Feature - Org Admin Only)
  if (pathname === '/api/students/verify' && req.method === 'POST') {
    if (currentUser.role === 'superadmin') {
      return error(403, 'Forbidden. Student verification is an operational task reserved exclusively for Organization Administrators.');
    }
    return verifyStudent(currentUser, body, success, error);
  }

  // 5. SCHOLARSHIP RECORDS (CRUD - Org Admin Only for adding records)
  if (pathname === '/api/records') {
    if (req.method === 'GET') {
      return listScholarshipRecords(currentUser, query, success, error);
    }
    if (req.method === 'POST') {
      if (currentUser.role === 'superadmin') {
        return error(403, 'Forbidden. Scholarship records must be added by authorized Organization Administrators.');
      }
      return addScholarshipRecord(currentUser, body, success, error);
    }
  }

  // Record item by ID routes (/api/records/:id)
  const recordIdMatch = pathname.match(/^\/api\/records\/(\d+)$/);
  if (recordIdMatch) {
    const recordId = parseInt(recordIdMatch[1], 10);
    if (req.method === 'GET') {
      return getScholarshipRecord(currentUser, recordId, success, error);
    }
    if (req.method === 'PUT') {
      return updateScholarshipRecord(currentUser, recordId, body, success, error);
    }
    if (req.method === 'DELETE') {
      return deleteScholarshipRecord(currentUser, recordId, success, error);
    }
  }

  // 6. VERIFICATION HISTORY
  if (pathname === '/api/verifications' && req.method === 'GET') {
    return listVerificationHistory(currentUser, query, success, error);
  }

  // 7. ORGANIZATIONS
  if (pathname === '/api/organizations') {
    if (req.method === 'GET') {
      return listOrganizations(currentUser, success, error);
    }
    if (req.method === 'POST') {
      if (currentUser.role !== 'superadmin') {
        return error(403, 'Forbidden. Only Super Admin can register new organizations.');
      }
      return createOrganization(body, success, error);
    }
  }

  // 8. ADMIN MANAGEMENT (SUPER ADMIN ONLY)
  if (pathname === '/api/admins') {
    if (currentUser.role !== 'superadmin') {
      return error(403, 'Forbidden. Only Super Admin can manage admin accounts.');
    }
    if (req.method === 'GET') {
      return listAdmins(success, error);
    }
    if (req.method === 'POST') {
      return createAdmin(body, success, error);
    }
  }

  const adminIdMatch = pathname.match(/^\/api\/admins\/(\d+)$/);
  if (adminIdMatch) {
    if (currentUser.role !== 'superadmin') {
      return error(403, 'Forbidden. Only Super Admin can manage admin accounts.');
    }
    const adminId = parseInt(adminIdMatch[1], 10);
    if (req.method === 'PUT') {
      return updateAdmin(adminId, body, success, error);
    }
    if (req.method === 'DELETE') {
      return deleteAdmin(adminId, currentUser, success, error);
    }
  }

  const adminStatusMatch = pathname.match(/^\/api\/admins\/(\d+)\/status$/);
  if (adminStatusMatch && req.method === 'PATCH') {
    if (currentUser.role !== 'superadmin') {
      return error(403, 'Forbidden. Only Super Admin can change account status.');
    }
    const adminId = parseInt(adminStatusMatch[1], 10);
    return toggleAdminStatus(adminId, body, currentUser, success, error);
  }

  // 9. DOCUMENT AUTHENTICITY CHECKER ROUTES
  if (pathname === '/api/documents/upload' && req.method === 'POST') {
    return uploadDocument(currentUser, body, success, error);
  }

  if (pathname === '/api/documents/sample-presets' && req.method === 'GET') {
    return getSamplePresets(currentUser, success, error);
  }

  if (pathname === '/api/documents' && req.method === 'GET') {
    return listDocuments(currentUser, query, success, error);
  }

  if (pathname === '/api/documents/compare' && req.method === 'POST') {
    return compareDocumentsHandler(currentUser, body, success, error);
  }

  if (pathname === '/api/documents/comparisons' && req.method === 'GET') {
    return listDocumentComparisons(currentUser, query, success, error);
  }

  const docCompMatch = pathname.match(/^\/api\/documents\/comparisons\/(\d+)$/);
  if (docCompMatch && req.method === 'GET') {
    const compId = parseInt(docCompMatch[1], 10);
    return getComparisonDetail(currentUser, compId, success, error);
  }

  const docFileMatch = pathname.match(/^\/api\/documents\/(\d+)\/file$/);
  if (docFileMatch && req.method === 'GET') {
    const docId = parseInt(docFileMatch[1], 10);
    return streamDocumentFile(currentUser, docId, req, res);
  }

  const docAnalyzeMatch = pathname.match(/^\/api\/documents\/(\d+)\/analyze$/);
  if (docAnalyzeMatch && req.method === 'POST') {
    const docId = parseInt(docAnalyzeMatch[1], 10);
    return runDocumentAnalysis(currentUser, docId, success, error);
  }

  const docReviewMatch = pathname.match(/^\/api\/documents\/(\d+)\/review$/);
  if (docReviewMatch && req.method === 'POST') {
    const docId = parseInt(docReviewMatch[1], 10);
    return submitDocumentReview(currentUser, docId, body, success, error);
  }

  const docDetailMatch = pathname.match(/^\/api\/documents\/(\d+)$/);
  if (docDetailMatch) {
    const docId = parseInt(docDetailMatch[1], 10);
    if (req.method === 'GET') {
      return getDocumentDetail(currentUser, docId, success, error);
    }
    if (req.method === 'DELETE') {
      return deleteDocument(currentUser, docId, success, error);
    }
  }

  // Not found
  return error(404, `Endpoint ${req.method} ${pathname} not found`);
}

/**
 * Controller: Get Dashboard Overview Statistics
 * Includes both scholarship metrics and document verification metrics
 */
function getStatsOverview(user, success, error) {
  try {
    const isSuper = user.role === 'superadmin';
    const orgId = user.organization_id;

    // 1. Total distinct students recorded
    let studentCountQuery = 'SELECT COUNT(DISTINCT student_id) as count FROM scholarship_records';
    let studentParams = [];
    if (!isSuper) {
      studentCountQuery += ' WHERE organization_id = ?';
      studentParams.push(orgId);
    }
    const totalStudents = db.prepare(studentCountQuery).get(...studentParams).count;

    // 2. Total scholarship selections (Selected + Disbursed)
    let selectionsQuery = `SELECT COUNT(*) as count FROM scholarship_records WHERE selection_status IN ('Selected', 'Disbursed')`;
    let selectionsParams = [];
    if (!isSuper) {
      selectionsQuery += ' AND organization_id = ?';
      selectionsParams.push(orgId);
    }
    const totalSelections = db.prepare(selectionsQuery).get(...selectionsParams).count;

    // 3. Total verification checks
    let verificationsQuery = 'SELECT COUNT(*) as count FROM verification_logs';
    let verificationsParams = [];
    if (!isSuper) {
      verificationsQuery += ' WHERE organization_id = ?';
      verificationsParams.push(orgId);
    }
    const totalVerifications = db.prepare(verificationsQuery).get(...verificationsParams).count;

    // 4. Possible duplicate cases detected
    let duplicatesQuery = 'SELECT COUNT(*) as count FROM verification_logs WHERE duplicate_found = 1';
    let duplicatesParams = [];
    if (!isSuper) {
      duplicatesQuery += ' AND organization_id = ?';
      duplicatesParams.push(orgId);
    }
    const totalDuplicates = db.prepare(duplicatesQuery).get(...duplicatesParams).count;

    // 5. Total registered organizations
    const totalOrgs = db.prepare("SELECT COUNT(*) as count FROM organizations WHERE status = 'Active'").get().count;

    // 6. Total Organization Admins
    const totalAdmins = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'orgadmin'").get().count;

    // 7. Total funds awarded
    let fundsQuery = `SELECT COALESCE(SUM(amount), 0) as total FROM scholarship_records WHERE selection_status IN ('Selected', 'Disbursed')`;
    let fundsParams = [];
    if (!isSuper) {
      fundsQuery += ' AND organization_id = ?';
      fundsParams.push(orgId);
    }
    const totalFunds = db.prepare(fundsQuery).get(...fundsParams).total;

    // 8. Document Verification Statistics (NEW)
    let totalDocsQuery = 'SELECT COUNT(*) as count FROM uploaded_documents';
    let totalDocsParams = [];
    if (!isSuper) {
      totalDocsQuery += ' WHERE organization_id = ?';
      totalDocsParams.push(orgId);
    }
    const totalDocs = db.prepare(totalDocsQuery).get(...totalDocsParams).count;

    let analysedDocsQuery = `
      SELECT COUNT(DISTINCT d.id) as count
      FROM uploaded_documents d
      JOIN document_analysis a ON d.id = a.document_id
    `;
    let analysedDocsParams = [];
    if (!isSuper) {
      analysedDocsQuery += ' WHERE d.organization_id = ?';
      analysedDocsParams.push(orgId);
    }
    const analysedDocs = db.prepare(analysedDocsQuery).get(...analysedDocsParams).count;

    let modifiedDocsQuery = `
      SELECT COUNT(DISTINCT d.id) as count
      FROM uploaded_documents d
      JOIN document_analysis a ON d.id = a.document_id
      WHERE a.analysis_status = 'POTENTIAL_MODIFICATION_DETECTED'
    `;
    let modifiedDocsParams = [];
    if (!isSuper) {
      modifiedDocsQuery += ' AND d.organization_id = ?';
      modifiedDocsParams.push(orgId);
    }
    const modifiedDocs = db.prepare(modifiedDocsQuery).get(...modifiedDocsParams).count;

    let awaitingReviewQuery = `
      SELECT COUNT(*) as count
      FROM uploaded_documents
      WHERE document_status IN ('uploaded', 'analysed', 'pending_review', 'requires_verification')
    `;
    let awaitingReviewParams = [];
    if (!isSuper) {
      awaitingReviewQuery += ' AND organization_id = ?';
      awaitingReviewParams.push(orgId);
    }
    const awaitingReviewDocs = db.prepare(awaitingReviewQuery).get(...awaitingReviewParams).count;

    let acceptedDocsQuery = `
      SELECT COUNT(*) as count
      FROM uploaded_documents
      WHERE document_status = 'accepted'
    `;
    let acceptedDocsParams = [];
    if (!isSuper) {
      acceptedDocsQuery += ' AND organization_id = ?';
      acceptedDocsParams.push(orgId);
    }
    const acceptedDocs = db.prepare(acceptedDocsQuery).get(...acceptedDocsParams).count;

    // 9. Breakdown by Education Level
    let levelBreakdownQuery = `
      SELECT education_level, COUNT(*) as count, SUM(amount) as total_amount
      FROM scholarship_records
      ${!isSuper ? 'WHERE organization_id = ?' : ''}
      GROUP BY education_level
    `;
    const levelBreakdown = db.prepare(levelBreakdownQuery).all(...(!isSuper ? [orgId] : []));

    // 10. Breakdown by Organization (for Super Admin)
    let orgBreakdown = [];
    if (isSuper) {
      orgBreakdown = db.prepare(`
        SELECT o.name, o.code, COUNT(r.id) as record_count, COALESCE(SUM(r.amount), 0) as total_amount
        FROM organizations o
        LEFT JOIN scholarship_records r ON o.id = r.organization_id
        GROUP BY o.id
      `).all();
    }

    // 11. Recent verifications
    let recentVerifQuery = `
      SELECT id, student_id, education_level, checked_by_username, organization_name,
             duplicate_found, same_level_count, result_summary, created_at
      FROM verification_logs
      ${!isSuper ? 'WHERE organization_id = ?' : ''}
      ORDER BY id DESC LIMIT 5
    `;
    const recentVerifications = db.prepare(recentVerifQuery).all(...(!isSuper ? [orgId] : []));

    // 12. Recent scholarship records
    let recentRecordsQuery = `
      SELECT id, student_id, student_name, education_level, scholarship_name,
             academic_year, amount, selection_status, organization_name, created_at
      FROM scholarship_records
      ${!isSuper ? 'WHERE organization_id = ?' : ''}
      ORDER BY id DESC LIMIT 5
    `;
    const recentRecords = db.prepare(recentRecordsQuery).all(...(!isSuper ? [orgId] : []));

    // 13. Recent documents
    let recentDocsQuery = `
      SELECT d.id, d.student_test_id, d.document_category, d.original_filename,
             d.upload_date, d.document_status, a.analysis_status, a.risk_score
      FROM uploaded_documents d
      LEFT JOIN document_analysis a ON d.id = a.document_id
      ${!isSuper ? 'WHERE d.organization_id = ?' : ''}
      ORDER BY d.id DESC LIMIT 5
    `;
    const recentDocs = db.prepare(recentDocsQuery).all(...(!isSuper ? [orgId] : []));

    return success({
      total_students: totalStudents,
      total_selections: totalSelections,
      total_verifications: totalVerifications,
      duplicate_cases_detected: totalDuplicates,
      total_organizations: totalOrgs,
      total_admins: totalAdmins,
      total_funds_awarded: totalFunds,
      total_documents: totalDocs,
      total_documents_uploaded: totalDocs,
      total_reviews_needed: awaitingReviewDocs,
      documents_analysed: analysedDocs,
      potentially_modified_documents: modifiedDocs,
      documents_awaiting_review: awaitingReviewDocs,
      documents_requiring_review: awaitingReviewDocs,
      documents_accepted: acceptedDocs,
      level_breakdown: levelBreakdown,
      org_breakdown: orgBreakdown,
      recent_verifications: recentVerifications,
      recent_records: recentRecords,
      recent_documents: recentDocs
    });
  } catch (err) {
    console.error('Stats overview error:', err);
    return error(500, 'Failed to compute dashboard statistics');
  }
}

/**
 * Controller: Verify Student (CORE FEATURE - Org Admin Only)
 */
function verifyStudent(currentUser, body, success, error) {
  const { student_id, education_level } = body || {};

  if (!student_id || typeof student_id !== 'string') {
    return error(400, 'Student Identification Number is required.');
  }

  const cleanStudentId = student_id.trim();

  // Exactly 12 digits fictional test ID validation
  if (!/^\d{12}$/.test(cleanStudentId)) {
    return error(400, 'Student Identification Number must be an exact 12-digit fictional test number (e.g., 123456789012).');
  }

  if (!education_level || !VALID_EDUCATION_LEVELS.includes(education_level)) {
    return error(400, `Education level must be one of: ${VALID_EDUCATION_LEVELS.join(', ')}`);
  }

  try {
    const allRecords = db.prepare(`
      SELECT r.*, o.name as org_full_name, o.code as org_code, o.type as org_type
      FROM scholarship_records r
      JOIN organizations o ON r.organization_id = o.id
      WHERE r.student_id = ?
      ORDER BY r.created_at DESC
    `).all(cleanStudentId);

    const sameLevelRecords = allRecords.filter(r => r.education_level === education_level);
    const otherLevelRecords = allRecords.filter(r => r.education_level !== education_level);

    const activeSameLevelRecords = sameLevelRecords.filter(r =>
      ['Selected', 'Disbursed', 'Under Review'].includes(r.selection_status)
    );

    const isDuplicateFound = activeSameLevelRecords.length > 0;
    let resultStatus = 'CLEAN';
    let resultSummary = '';

    if (isDuplicateFound) {
      resultStatus = 'DUPLICATE_FOUND';
      const orgNames = [...new Set(activeSameLevelRecords.map(r => r.organization_name))].join(', ');
      resultSummary = `Existing Scholarship Record Found in ${education_level} from ${orgNames}`;
    } else if (otherLevelRecords.length > 0) {
      resultStatus = 'CLEAN_WITH_PRIOR_HISTORY';
      const priorLevels = [...new Set(otherLevelRecords.map(r => r.education_level))].join(', ');
      resultSummary = `No duplicate in ${education_level}. Prior legitimate history found in: ${priorLevels}`;
    } else {
      resultStatus = 'CLEAN';
      resultSummary = `No scholarship records found in centralized database. Student is verified clean.`;
    }

    const insertLog = db.prepare(`
      INSERT INTO verification_logs (
        student_id, education_level, checked_by_admin_id, checked_by_username,
        organization_id, organization_name, duplicate_found, same_level_count,
        prior_level_count, result_summary
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertLog.run(
      cleanStudentId,
      education_level,
      currentUser.id,
      currentUser.username,
      currentUser.organization_id || null,
      currentUser.organization_name || 'Central Oversight Authority',
      isDuplicateFound ? 1 : 0,
      activeSameLevelRecords.length,
      otherLevelRecords.length,
      resultSummary
    );

    return success({
      student_id: cleanStudentId,
      checked_education_level: education_level,
      duplicate_found: isDuplicateFound,
      status: resultStatus,
      summary: resultSummary,
      active_same_level_records: activeSameLevelRecords,
      all_same_level_records: sameLevelRecords,
      prior_academic_history: otherLevelRecords,
      advisory_notice: isDuplicateFound
        ? 'Existing Scholarship Record Found: This student is already associated with an active/selected scholarship in the selected education level. Under centralized anti-duplication guidelines, check your organization rules before proceeding. The final selection decision remains with the organization administrator.'
        : otherLevelRecords.length > 0
        ? 'Eligible for Level Progression: Prior scholarship records belong to different education levels (e.g. Undergraduate vs Postgraduate). Completed lower-tier scholarships do not automatically restrict advancement to higher academic tiers.'
        : 'Student is verified clean across all participating organizations.'
    }, resultSummary);

  } catch (err) {
    console.error('Verification error:', err);
    return error(500, 'Verification check failed due to an internal server error');
  }
}

/**
 * Controller: Add Scholarship Record (Org Admin Only)
 */
function addScholarshipRecord(currentUser, body, success, error) {
  const {
    student_id,
    student_name,
    education_level,
    scholarship_name,
    academic_year,
    amount,
    selection_status,
    remarks
  } = body || {};

  if (!student_id || !/^\d{12}$/.test(student_id.trim())) {
    return error(400, 'Student Identification Number must be an exact 12-digit fictional test number.');
  }
  if (!student_name || student_name.trim().length < 2) {
    return error(400, 'Student full name is required (minimum 2 characters).');
  }
  if (!education_level || !VALID_EDUCATION_LEVELS.includes(education_level)) {
    return error(400, `Education level must be one of: ${VALID_EDUCATION_LEVELS.join(', ')}`);
  }
  if (!scholarship_name || scholarship_name.trim().length < 3) {
    return error(400, 'Scholarship name is required.');
  }
  if (!academic_year || !/^\d{4}-\d{4}$/.test(academic_year.trim())) {
    return error(400, 'Academic year must be in format YYYY-YYYY (e.g. 2024-2025).');
  }
  const parsedAmount = parseFloat(amount);
  if (isNaN(parsedAmount) || parsedAmount < 0) {
    return error(400, 'Scholarship amount must be a positive number.');
  }
  if (!selection_status || !VALID_STATUSES.includes(selection_status)) {
    return error(400, `Selection status must be one of: ${VALID_STATUSES.join(', ')}`);
  }

  const targetOrgId = currentUser.organization_id;
  const targetOrgName = currentUser.organization_name;

  if (!targetOrgId) {
    return error(400, 'No authorized organization associated with this administrator account.');
  }

  try {
    const insert = db.prepare(`
      INSERT INTO scholarship_records (
        student_id, student_name, education_level, scholarship_name, academic_year,
        amount, selection_status, organization_id, organization_name,
        created_by_admin_id, created_by_username, remarks
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const result = insert.run(
      student_id.trim(),
      student_name.trim(),
      education_level,
      scholarship_name.trim(),
      academic_year.trim(),
      parsedAmount,
      selection_status,
      targetOrgId,
      targetOrgName,
      currentUser.id,
      currentUser.username,
      (remarks || '').trim()
    );

    const newRecord = db.prepare('SELECT * FROM scholarship_records WHERE id = ?').get(result.lastInsertRowid);
    return success(newRecord, 'Scholarship record added successfully');
  } catch (err) {
    console.error('Add record error:', err);
    return error(500, 'Failed to add scholarship record');
  }
}

/**
 * Controller: List Scholarship Records
 */
function listScholarshipRecords(currentUser, query, success, error) {
  try {
    const isSuper = currentUser.role === 'superadmin';
    let sql = 'SELECT * FROM scholarship_records WHERE 1=1';
    const params = [];

    if (!isSuper) {
      sql += ' AND organization_id = ?';
      params.push(currentUser.organization_id);
    } else if (query.organization_id) {
      sql += ' AND organization_id = ?';
      params.push(query.organization_id);
    }

    if (query.education_level) {
      sql += ' AND education_level = ?';
      params.push(query.education_level);
    }

    if (query.selection_status) {
      sql += ' AND selection_status = ?';
      params.push(query.selection_status);
    }

    if (query.academic_year) {
      sql += ' AND academic_year = ?';
      params.push(query.academic_year);
    }

    if (query.search) {
      sql += ' AND (student_id LIKE ? OR student_name LIKE ? OR scholarship_name LIKE ?)';
      const s = `%${query.search.trim()}%`;
      params.push(s, s, s);
    }

    sql += ' ORDER BY id DESC';

    const records = db.prepare(sql).all(...params);
    return success(records);
  } catch (err) {
    console.error('List records error:', err);
    return error(500, 'Failed to fetch scholarship records');
  }
}

/**
 * Controller: Get Single Scholarship Record
 */
function getScholarshipRecord(currentUser, id, success, error) {
  try {
    const record = db.prepare('SELECT * FROM scholarship_records WHERE id = ?').get(id);
    if (!record) return error(404, 'Record not found');

    if (currentUser.role !== 'superadmin' && record.organization_id !== currentUser.organization_id) {
      return error(403, 'Forbidden. You do not have permission to view records from another organization.');
    }

    return success(record);
  } catch (err) {
    return error(500, 'Failed to fetch record');
  }
}

/**
 * Controller: Update Scholarship Record
 */
function updateScholarshipRecord(currentUser, id, body, success, error) {
  try {
    const record = db.prepare('SELECT * FROM scholarship_records WHERE id = ?').get(id);
    if (!record) return error(404, 'Record not found');

    if (currentUser.role !== 'superadmin' && record.organization_id !== currentUser.organization_id) {
      return error(403, 'Forbidden. You can only update scholarship records belonging to your own organization.');
    }

    const {
      student_name,
      education_level,
      scholarship_name,
      academic_year,
      amount,
      selection_status,
      remarks
    } = body || {};

    const updatedName = student_name ? student_name.trim() : record.student_name;
    const updatedLevel = education_level || record.education_level;
    const updatedScholarship = scholarship_name ? scholarship_name.trim() : record.scholarship_name;
    const updatedYear = academic_year ? academic_year.trim() : record.academic_year;
    const updatedAmount = amount !== undefined ? parseFloat(amount) : record.amount;
    const updatedStatus = selection_status || record.selection_status;
    const updatedRemarks = remarks !== undefined ? remarks.trim() : record.remarks;

    if (!VALID_EDUCATION_LEVELS.includes(updatedLevel)) {
      return error(400, `Education level must be one of: ${VALID_EDUCATION_LEVELS.join(', ')}`);
    }
    if (!VALID_STATUSES.includes(updatedStatus)) {
      return error(400, `Status must be one of: ${VALID_STATUSES.join(', ')}`);
    }

    db.prepare(`
      UPDATE scholarship_records
      SET student_name = ?, education_level = ?, scholarship_name = ?,
          academic_year = ?, amount = ?, selection_status = ?, remarks = ?,
          updated_at = datetime('now')
      WHERE id = ?
    `).run(
      updatedName,
      updatedLevel,
      updatedScholarship,
      updatedYear,
      updatedAmount,
      updatedStatus,
      updatedRemarks,
      id
    );

    const updated = db.prepare('SELECT * FROM scholarship_records WHERE id = ?').get(id);
    return success(updated, 'Record updated successfully');
  } catch (err) {
    console.error('Update record error:', err);
    return error(500, 'Failed to update scholarship record');
  }
}

/**
 * Controller: Delete Scholarship Record
 */
function deleteScholarshipRecord(currentUser, id, success, error) {
  try {
    const record = db.prepare('SELECT * FROM scholarship_records WHERE id = ?').get(id);
    if (!record) return error(404, 'Record not found');

    if (currentUser.role !== 'superadmin' && record.organization_id !== currentUser.organization_id) {
      return error(403, 'Forbidden. You can only delete scholarship records belonging to your own organization.');
    }

    db.prepare('DELETE FROM scholarship_records WHERE id = ?').run(id);
    return success(null, 'Scholarship record deleted successfully');
  } catch (err) {
    console.error('Delete record error:', err);
    return error(500, 'Failed to delete scholarship record');
  }
}

/**
 * Controller: List Verification History
 */
function listVerificationHistory(currentUser, query, success, error) {
  try {
    const isSuper = currentUser.role === 'superadmin';
    let sql = 'SELECT * FROM verification_logs WHERE 1=1';
    const params = [];

    if (!isSuper) {
      sql += ' AND organization_id = ?';
      params.push(currentUser.organization_id);
    } else if (query.organization_id) {
      sql += ' AND organization_id = ?';
      params.push(query.organization_id);
    }

    if (query.duplicate_only === 'true') {
      sql += ' AND duplicate_found = 1';
    }

    if (query.search) {
      sql += ' AND (student_id LIKE ? OR checked_by_username LIKE ? OR result_summary LIKE ?)';
      const s = `%${query.search.trim()}%`;
      params.push(s, s, s);
    }

    sql += ' ORDER BY id DESC';

    const logs = db.prepare(sql).all(...params);
    return success(logs);
  } catch (err) {
    console.error('Verification history error:', err);
    return error(500, 'Failed to fetch verification history');
  }
}

/**
 * Controller: List Organizations
 */
function listOrganizations(currentUser, success, error) {
  try {
    const orgs = db.prepare(`
      SELECT o.*,
             (SELECT COUNT(*) FROM scholarship_records WHERE organization_id = o.id) as record_count,
             (SELECT COUNT(*) FROM users WHERE organization_id = o.id AND status = 'active') as active_admin_count,
             (SELECT COUNT(*) FROM uploaded_documents WHERE organization_id = o.id) as document_count
      FROM organizations o
      ORDER BY o.id ASC
    `).all();
    return success(orgs);
  } catch (err) {
    return error(500, 'Failed to fetch organizations');
  }
}

/**
 * Controller: Create Organization (Super Admin only)
 */
function createOrganization(body, success, error) {
  const { name, code, type, contact_email, contact_phone, website, address } = body || {};

  if (!name || name.trim().length < 3) return error(400, 'Organization name is required.');
  if (!code || code.trim().length < 2) return error(400, 'Organization code is required.');

  try {
    const res = db.prepare(`
      INSERT INTO organizations (name, code, type, contact_email, contact_phone, website, address)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      name.trim(),
      code.trim().toUpperCase(),
      type || 'Private Foundation',
      contact_email ? contact_email.trim() : null,
      contact_phone ? contact_phone.trim() : null,
      website ? website.trim() : null,
      address ? address.trim() : null
    );

    const newOrg = db.prepare('SELECT * FROM organizations WHERE id = ?').get(res.lastInsertRowid);
    return success(newOrg, 'Organization created successfully');
  } catch (err) {
    if (err.message && err.message.includes('UNIQUE')) {
      return error(400, 'An organization with this name or code already exists.');
    }
    return error(500, 'Failed to create organization');
  }
}

/**
 * Controller: List Admin Accounts (Super Admin only)
 */
function listAdmins(success, error) {
  try {
    const admins = db.prepare(`
      SELECT u.id, u.username, u.full_name, u.email, u.role,
             u.organization_id, u.organization_name, u.status, u.last_login, u.created_at,
             o.code as org_code
      FROM users u
      LEFT JOIN organizations o ON u.organization_id = o.id
      ORDER BY u.id ASC
    `).all();
    return success(admins);
  } catch (err) {
    return error(500, 'Failed to fetch administrators');
  }
}

/**
 * Controller: Create Admin Account (Super Admin only)
 * PART 3 IMPLEMENTATION: Manual text input for "Scholarship Organization Name".
 * Automatically reuses existing organization or creates a new one safely.
 */
function createAdmin(body, success, error) {
  const {
    username,
    password,
    confirm_password,
    full_name,
    email,
    organization_name,
    organization_id
  } = body || {};

  if (!username || username.trim().length < 3) {
    return error(400, 'Username must be at least 3 characters.');
  }
  if (!password || password.length < 6) {
    return error(400, 'Password must be at least 6 characters.');
  }
  if (confirm_password !== undefined && password !== confirm_password) {
    return error(400, 'Password and Confirm Password do not match.');
  }
  if (!full_name || full_name.trim().length < 2) {
    return error(400, 'Administrator full name is required.');
  }

  // Validate Organization Name (Manual Text Input required by Part 3)
  const orgNameInput = (organization_name || '').trim();
  if (!orgNameInput && !organization_id) {
    return error(400, 'Scholarship Organization Name is required.');
  }

  try {
    let targetOrg = null;

    if (orgNameInput) {
      // 1. Check if organization already exists (case-insensitive)
      targetOrg = db.prepare(`
        SELECT id, name, code FROM organizations WHERE LOWER(TRIM(name)) = LOWER(?)
      `).get(orgNameInput);

      // 2. If it does not exist, create a new organization record
      if (!targetOrg) {
        let baseCode = orgNameInput.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 8);
        if (!baseCode) baseCode = 'ORG';

        let code = baseCode;
        let counter = 1;
        while (db.prepare('SELECT id FROM organizations WHERE code = ?').get(code)) {
          code = `${baseCode.slice(0, 6)}_${counter++}`;
        }

        const insertOrgRes = db.prepare(`
          INSERT INTO organizations (name, code, type, status)
          VALUES (?, ?, 'Registered Scholarship Foundation', 'Active')
        `).run(orgNameInput, code);

        targetOrg = {
          id: insertOrgRes.lastInsertRowid,
          name: orgNameInput,
          code
        };
      }
    } else if (organization_id) {
      targetOrg = db.prepare('SELECT id, name, code FROM organizations WHERE id = ?').get(organization_id);
      if (!targetOrg) return error(404, 'Selected organization not found.');
    }

    const auth = hashPassword(password);
    const res = db.prepare(`
      INSERT INTO users (username, password_hash, salt, full_name, email, role, organization_id, organization_name, status)
      VALUES (?, ?, ?, ?, ?, 'orgadmin', ?, ?, 'active')
    `).run(
      username.trim().toLowerCase(),
      auth.hash,
      auth.salt,
      full_name.trim(),
      email ? email.trim() : null,
      targetOrg.id,
      targetOrg.name
    );

    const newAdmin = db.prepare(`
      SELECT id, username, full_name, email, role, organization_id, organization_name, status, created_at
      FROM users WHERE id = ?
    `).get(res.lastInsertRowid);

    return success(newAdmin, `Organization Admin for "${targetOrg.name}" created successfully.`);
  } catch (err) {
    if (err.message && err.message.includes('UNIQUE')) {
      return error(400, 'A user with this username already exists.');
    }
    console.error('Create admin error:', err);
    return error(500, 'Failed to create organization administrator');
  }
}

/**
 * Controller: Update Admin Account (Super Admin only)
 */
function updateAdmin(adminId, body, success, error) {
  try {
    const admin = db.prepare('SELECT * FROM users WHERE id = ?').get(adminId);
    if (!admin) return error(404, 'Administrator not found');

    const { full_name, email, password, organization_name, organization_id } = body || {};

    let newOrgId = admin.organization_id;
    let newOrgName = admin.organization_name;

    if (organization_name && organization_name.trim()) {
      const cleanName = organization_name.trim();
      let org = db.prepare('SELECT id, name FROM organizations WHERE LOWER(TRIM(name)) = LOWER(?)').get(cleanName);
      if (!org) {
        let baseCode = cleanName.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 8) || 'ORG';
        let code = baseCode;
        let c = 1;
        while (db.prepare('SELECT id FROM organizations WHERE code = ?').get(code)) {
          code = `${baseCode.slice(0, 6)}_${c++}`;
        }
        const r = db.prepare('INSERT INTO organizations (name, code) VALUES (?, ?)').run(cleanName, code);
        org = { id: r.lastInsertRowid, name: cleanName };
      }
      newOrgId = org.id;
      newOrgName = org.name;
    } else if (organization_id && organization_id !== admin.organization_id) {
      const org = db.prepare('SELECT id, name FROM organizations WHERE id = ?').get(organization_id);
      if (org) {
        newOrgId = org.id;
        newOrgName = org.name;
      }
    }

    if (password && password.length >= 6) {
      const auth = hashPassword(password);
      db.prepare(`
        UPDATE users
        SET full_name = ?, email = ?, password_hash = ?, salt = ?, organization_id = ?, organization_name = ?
        WHERE id = ?
      `).run(
        full_name ? full_name.trim() : admin.full_name,
        email !== undefined ? email.trim() : admin.email,
        auth.hash,
        auth.salt,
        newOrgId,
        newOrgName,
        adminId
      );
    } else {
      db.prepare(`
        UPDATE users
        SET full_name = ?, email = ?, organization_id = ?, organization_name = ?
        WHERE id = ?
      `).run(
        full_name ? full_name.trim() : admin.full_name,
        email !== undefined ? email.trim() : admin.email,
        newOrgId,
        newOrgName,
        adminId
      );
    }

    const updated = db.prepare('SELECT id, username, full_name, email, role, organization_id, organization_name, status FROM users WHERE id = ?').get(adminId);
    return success(updated, 'Admin details updated successfully');
  } catch (err) {
    return error(500, 'Failed to update administrator details');
  }
}

/**
 * Controller: Toggle Admin Status (Activate / Deactivate)
 */
function toggleAdminStatus(adminId, body, currentUser, success, error) {
  try {
    if (adminId === currentUser.id) {
      return error(400, 'Cannot deactivate your own superadmin account.');
    }

    const admin = db.prepare('SELECT * FROM users WHERE id = ?').get(adminId);
    if (!admin) return error(404, 'Administrator not found');

    const newStatus = body.status === 'inactive' ? 'inactive' : 'active';
    db.prepare('UPDATE users SET status = ? WHERE id = ?').run(newStatus, adminId);

    if (newStatus === 'inactive') {
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(adminId);
    }

    return success({ id: adminId, status: newStatus }, `Admin account ${newStatus === 'active' ? 'activated' : 'deactivated'} successfully`);
  } catch (err) {
    return error(500, 'Failed to change admin status');
  }
}

/**
 * Controller: Delete Admin Account (Super Admin only)
 */
function deleteAdmin(adminId, currentUser, success, error) {
  try {
    if (adminId === currentUser.id) {
      return error(400, 'Cannot delete your own superadmin account.');
    }

    const admin = db.prepare('SELECT * FROM users WHERE id = ?').get(adminId);
    if (!admin) return error(404, 'Administrator not found');

    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(adminId);
    db.prepare('DELETE FROM users WHERE id = ?').run(adminId);

    return success(null, 'Administrator account deleted successfully');
  } catch (err) {
    return error(500, 'Failed to delete administrator account');
  }
}

/**
 * =========================================================================
 * DOCUMENT AUTHENTICITY CONTROLLERS (PARTS 6 TO 16)
 * =========================================================================
 */

/**
 * Controller: Upload Document
 */
function uploadDocument(currentUser, body, success, error) {
  const student_test_id = ((body && (body.student_test_id || body.student_id)) || '').trim();
  const rawCategory = (body && (body.document_category || '')) || '';
  const document_description = (body && (body.document_description || body.notes)) || '';
  const filename = (body && (body.filename || body.file_name)) || '';
  const file_type = (body && body.file_type) || '';
  const file_data_base64 = (body && (body.file_data_base64 || body.file_data)) || '';

  // Validations
  if (!student_test_id || !/^\d{12}$/.test(student_test_id)) {
    return error(400, 'Student Identification Number must be an exact 12-digit fictional test ID.');
  }

  // Normalize category
  let document_category = null;
  for (const cat of VALID_DOCUMENT_CATEGORIES) {
    if (cat.toLowerCase() === rawCategory.toLowerCase()) {
      document_category = cat;
      break;
    }
  }

  if (!document_category) {
    return error(400, `Document category must be one of: ${VALID_DOCUMENT_CATEGORIES.join(', ')}`);
  }

  if (!filename || typeof filename !== 'string') {
    return error(400, 'Document filename is required.');
  }

  const validExts = ['.pdf', '.jpg', '.jpeg', '.png'];
  const ext = path.extname(filename).toLowerCase();
  if (!validExts.includes(ext)) {
    return error(400, 'Unsupported file format. Only PDF, JPG, JPEG, and PNG files are permitted.');
  }

  if (!file_data_base64) {
    return error(400, 'Document file data is missing.');
  }

  // Parse buffer
  let fileBuffer;
  try {
    fileBuffer = Buffer.from(file_data_base64, 'base64');
  } catch (e) {
    return error(400, 'Invalid file encoding.');
  }

  // File size limit: 10 MB
  const MAX_FILE_SIZE = 10 * 1024 * 1024;
  if (fileBuffer.length > MAX_FILE_SIZE) {
    return error(400, 'File size exceeds maximum allowable limit of 10 MB.');
  }

  if (fileBuffer.length < 50) {
    return error(400, 'The uploaded file appears corrupted or empty.');
  }

  // Determine org
  const orgId = currentUser.organization_id || 1;
  const orgName = currentUser.organization_name || 'Central Oversight';

  try {
    const fileHash = crypto.createHash('sha256').update(fileBuffer).digest('hex');
    const storedFilename = `doc_${Date.now()}_${crypto.randomBytes(4).toString('hex')}_${path.basename(filename)}`;
    const destinationPath = path.join(UPLOADS_DIR, storedFilename);

    fs.writeFileSync(destinationPath, fileBuffer);

    // Insert uploaded document record
    const insertDoc = db.prepare(`
      INSERT INTO uploaded_documents (
        organization_id, organization_name, admin_id, admin_username,
        student_test_id, document_category, document_description,
        original_filename, stored_filename, file_type, file_size, file_hash, document_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'analysed')
    `);

    const result = insertDoc.run(
      orgId,
      orgName,
      currentUser.id,
      currentUser.username,
      student_test_id.trim(),
      document_category,
      (document_description || '').trim(),
      path.basename(filename),
      storedFilename,
      file_type || (ext === '.pdf' ? 'application/pdf' : 'image/' + ext.replace('.', '')),
      fileBuffer.length,
      fileHash
    );

    const docId = result.lastInsertRowid;

    // Run Forensic Analysis Pipeline Immediately
    const analysis = analyzeDocument(
      fileBuffer,
      path.basename(filename),
      file_type || (ext === '.pdf' ? 'application/pdf' : 'image/' + ext.replace('.', '')),
      document_category
    );

    db.prepare(`
      INSERT INTO document_analysis (
        document_id, analysis_status, risk_score, metadata_findings,
        structure_findings, text_findings, ocr_findings, image_findings,
        ml_findings, suspicious_regions, overall_findings,
        checks_passed, checks_suspicious, checks_unavailable, ocr_status, extracted_transcript
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      docId,
      analysis.status,
      analysis.riskScore,
      JSON.stringify(analysis.metadataFindings),
      JSON.stringify(analysis.structureFindings),
      JSON.stringify(analysis.textFindings),
      JSON.stringify(analysis.ocrFindings),
      JSON.stringify(analysis.imageFindings),
      JSON.stringify(analysis.mlFindings),
      JSON.stringify(analysis.suspiciousRegions),
      analysis.overallFindings,
      JSON.stringify(analysis.checksPassed || []),
      JSON.stringify(analysis.checksSuspicious || []),
      JSON.stringify(analysis.checksUnavailable || []),
      analysis.ocrFindings?.status || 'UNAVAILABLE',
      analysis.ocrFindings?.extractedTranscript || ''
    );

    const createdDoc = db.prepare(`
      SELECT d.*, a.analysis_status, a.risk_score, a.overall_findings
      FROM uploaded_documents d
      LEFT JOIN document_analysis a ON d.id = a.document_id
      WHERE d.id = ?
    `).get(docId);

    return success({
      id: docId,
      document: createdDoc,
      analysis,
      initial_analysis: analysis
    }, 'Document uploaded and analyzed successfully.');
  } catch (err) {
    console.error('Upload document error:', err);
    return error(500, 'Failed to process and store document upload.');
  }
}

/**
 * Controller: List Uploaded Documents
 */
function listDocuments(currentUser, query, success, error) {
  try {
    const isSuper = currentUser.role === 'superadmin';
    let sql = `
      SELECT d.id, d.organization_id, d.organization_name, d.admin_username,
             d.student_test_id, d.document_category, d.document_description,
             d.original_filename, d.file_type, d.file_size, d.upload_date, d.document_status,
             a.analysis_status, a.risk_score, a.overall_findings,
             r.final_decision, r.remarks as review_remarks
      FROM uploaded_documents d
      LEFT JOIN document_analysis a ON d.id = a.document_id
      LEFT JOIN document_review r ON d.id = r.document_id
      WHERE 1=1
    `;
    const params = [];

    if (!isSuper) {
      sql += ' AND d.organization_id = ?';
      params.push(currentUser.organization_id);
    } else if (query.organization_id) {
      sql += ' AND d.organization_id = ?';
      params.push(query.organization_id);
    }

    if (query.category) {
      sql += ' AND d.document_category = ?';
      params.push(query.category);
    }

    if (query.status) {
      sql += ' AND d.document_status = ?';
      params.push(query.status);
    }

    if (query.analysis_status) {
      sql += ' AND a.analysis_status = ?';
      params.push(query.analysis_status);
    }

    if (query.search) {
      sql += ' AND (d.student_test_id LIKE ? OR d.original_filename LIKE ? OR d.document_description LIKE ?)';
      const s = `%${query.search.trim()}%`;
      params.push(s, s, s);
    }

    sql += ' ORDER BY d.id DESC';

    const docs = db.prepare(sql).all(...params);
    return success(docs);
  } catch (err) {
    console.error('List documents error:', err);
    return error(500, 'Failed to fetch uploaded documents');
  }
}

/**
 * Controller: Get Document Detail with Analysis and Review History
 */
function getDocumentDetail(currentUser, id, success, error) {
  try {
    const doc = db.prepare('SELECT * FROM uploaded_documents WHERE id = ?').get(id);
    if (!doc) return error(404, 'Document record not found');

    if (currentUser.role !== 'superadmin' && doc.organization_id !== currentUser.organization_id) {
      return error(403, 'Forbidden. You do not have permission to view documents from another organization.');
    }

    const rawAnalysis = db.prepare('SELECT * FROM document_analysis WHERE document_id = ?').get(id);
    let analysis = null;
    if (rawAnalysis) {
      analysis = {
        id: rawAnalysis.id,
        analysis_status: rawAnalysis.analysis_status,
        risk_score: rawAnalysis.risk_score,
        overall_findings: rawAnalysis.overall_findings,
        analysis_date: rawAnalysis.analysis_date,
        metadata_findings: safeJsonParse(rawAnalysis.metadata_findings),
        structure_findings: safeJsonParse(rawAnalysis.structure_findings),
        text_findings: safeJsonParse(rawAnalysis.text_findings),
        ocr_findings: safeJsonParse(rawAnalysis.ocr_findings),
        image_findings: safeJsonParse(rawAnalysis.image_findings),
        ml_findings: safeJsonParse(rawAnalysis.ml_findings),
        suspicious_regions: safeJsonParse(rawAnalysis.suspicious_regions) || [],
        checks_passed: safeJsonParse(rawAnalysis.checks_passed) || [],
        checks_suspicious: safeJsonParse(rawAnalysis.checks_suspicious) || [],
        checks_unavailable: safeJsonParse(rawAnalysis.checks_unavailable) || [],
        ocr_status: rawAnalysis.ocr_status || '',
        extracted_transcript: rawAnalysis.extracted_transcript || ''
      };
    }

    const reviews = db.prepare('SELECT * FROM document_review WHERE document_id = ? ORDER BY id DESC').all(id);

    return success({
      document: doc,
      analysis,
      reviews
    });
  } catch (err) {
    console.error('Get document detail error:', err);
    return error(500, 'Failed to fetch document details');
  }
}

/**
 * Controller: Stream Document File (For PDF & Image preview)
 */
function streamDocumentFile(currentUser, id, req, res) {
  try {
    const doc = db.prepare('SELECT * FROM uploaded_documents WHERE id = ?').get(id);
    if (!doc) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('Document file not found.');
    }

    if (currentUser.role !== 'superadmin' && doc.organization_id !== currentUser.organization_id) {
      res.writeHead(403, { 'Content-Type': 'text/plain' });
      return res.end('Forbidden. Cross-organization document access is prohibited.');
    }

    const filePath = path.join(UPLOADS_DIR, doc.stored_filename);
    if (!fs.existsSync(filePath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('Physical document file missing on server.');
    }

    const stat = fs.statSync(filePath);
    res.writeHead(200, {
      'Content-Type': doc.file_type || 'application/octet-stream',
      'Content-Length': stat.size,
      'Content-Disposition': `inline; filename="${encodeURIComponent(doc.original_filename)}"`,
      'Cache-Control': 'private, max-age=3600'
    });

    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    console.error('Stream document file error:', err);
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('Failed to stream document file.');
  }
}

/**
 * Controller: Re-run Document Analysis
 */
function runDocumentAnalysis(currentUser, id, success, error) {
  try {
    const doc = db.prepare('SELECT * FROM uploaded_documents WHERE id = ?').get(id);
    if (!doc) return error(404, 'Document record not found');

    if (currentUser.role !== 'superadmin' && doc.organization_id !== currentUser.organization_id) {
      return error(403, 'Forbidden. You do not have permission to analyze documents from another organization.');
    }

    const filePath = path.join(UPLOADS_DIR, doc.stored_filename);
    if (!fs.existsSync(filePath)) {
      return error(404, 'Stored document binary missing on server.');
    }

    const buffer = fs.readFileSync(filePath);
    const analysis = analyzeDocument(buffer, doc.original_filename, doc.file_type, doc.document_category);

    db.prepare('DELETE FROM document_analysis WHERE document_id = ?').run(id);

    db.prepare(`
      INSERT INTO document_analysis (
        document_id, analysis_status, risk_score, metadata_findings,
        structure_findings, text_findings, ocr_findings, image_findings,
        ml_findings, suspicious_regions, overall_findings,
        checks_passed, checks_suspicious, checks_unavailable, ocr_status, extracted_transcript
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      analysis.status,
      analysis.riskScore,
      JSON.stringify(analysis.metadataFindings),
      JSON.stringify(analysis.structureFindings),
      JSON.stringify(analysis.textFindings),
      JSON.stringify(analysis.ocrFindings),
      JSON.stringify(analysis.imageFindings),
      JSON.stringify(analysis.mlFindings),
      JSON.stringify(analysis.suspiciousRegions),
      analysis.overallFindings,
      JSON.stringify(analysis.checksPassed || []),
      JSON.stringify(analysis.checksSuspicious || []),
      JSON.stringify(analysis.checksUnavailable || []),
      analysis.ocrFindings?.status || 'UNAVAILABLE',
      analysis.ocrFindings?.extractedTranscript || ''
    );

    return success(analysis, 'Document re-analyzed successfully.');
  } catch (err) {
    console.error('Run document analysis error:', err);
    return error(500, 'Failed to re-run document analysis.');
  }
}

/**
 * Controller: Submit Document Administrator Review Decision
 */
function submitDocumentReview(currentUser, id, body, success, error) {
  const rawDecision = ((body && (body.final_decision || body.review_decision || body.decision)) || '').trim();
  const rawRemarks = ((body && (body.remarks || body.review_remarks)) || '').trim();

  let final_decision = null;
  for (const dec of VALID_REVIEW_DECISIONS) {
    if (dec.toLowerCase() === rawDecision.toLowerCase() || dec.toLowerCase().startsWith(rawDecision.toLowerCase())) {
      final_decision = dec;
      break;
    }
  }

  if (!final_decision) {
    return error(400, `Review decision must be one of: ${VALID_REVIEW_DECISIONS.join(', ')}`);
  }

  try {
    const doc = db.prepare('SELECT * FROM uploaded_documents WHERE id = ?').get(id);
    if (!doc) return error(404, 'Document not found');

    if (currentUser.role !== 'superadmin' && doc.organization_id !== currentUser.organization_id) {
      return error(403, 'Forbidden. You can only review documents belonging to your own organization.');
    }

    db.prepare(`
      INSERT INTO document_review (
        document_id, reviewer_id, reviewer_name, final_decision, remarks
      ) VALUES (?, ?, ?, ?, ?)
    `).run(
      id,
      currentUser.id,
      currentUser.full_name,
      final_decision,
      rawRemarks
    );

    let newStatus = 'pending_review';
    if (final_decision === 'Accept Document') newStatus = 'accepted';
    if (final_decision === 'Reject Document') newStatus = 'rejected';
    if (final_decision === 'Request Further Verification') newStatus = 'requires_verification';
    if (final_decision === 'Mark as Pending Review') newStatus = 'pending_review';

    db.prepare('UPDATE uploaded_documents SET document_status = ? WHERE id = ?').run(newStatus, id);

    return success({
      id,
      status: newStatus.toUpperCase(),
      document_status: newStatus,
      final_decision,
      remarks: rawRemarks
    }, 'Document review decision saved successfully.');
  } catch (err) {
    console.error('Submit review error:', err);
    return error(500, 'Failed to record document review decision.');
  }
}

/**
 * Controller: Delete Document
 */
function deleteDocument(currentUser, id, success, error) {
  try {
    const doc = db.prepare('SELECT * FROM uploaded_documents WHERE id = ?').get(id);
    if (!doc) return error(404, 'Document not found');

    if (currentUser.role !== 'superadmin' && doc.organization_id !== currentUser.organization_id) {
      return error(403, 'Forbidden. You can only delete documents belonging to your own organization.');
    }

    const filePath = path.join(UPLOADS_DIR, doc.stored_filename);
    if (fs.existsSync(filePath)) {
      try { fs.unlinkSync(filePath); } catch {}
    }

    db.prepare('DELETE FROM uploaded_documents WHERE id = ?').run(id);
    return success(null, 'Document deleted successfully.');
  } catch (err) {
    return error(500, 'Failed to delete document record.');
  }
}

/**
 * Controller: Get Sample Presets (For 1-click college presentation testing)
 */
function getSamplePresets(currentUser, success, error) {
  const sampleDir = path.join(__dirname, 'sample_documents');
  if (!fs.existsSync(sampleDir)) return success([]);

  const presets = [
    {
      id: 'marksheet_original',
      name: 'Original B.Tech Marksheet (Clean)',
      filename: 'marksheet_original.pdf',
      category: 'Marksheet',
      expectedResult: 'NO_OBVIOUS_MODIFICATIONS',
      description: 'Clean university examination board transcript with standard Apache FOP compilation.'
    },
    {
      id: 'marksheet_tampered',
      name: 'Tampered Marksheet (Altered Marks & Revisions)',
      filename: 'marksheet_tampered.pdf',
      category: 'Marksheet',
      expectedResult: 'POTENTIAL_MODIFICATION_DETECTED',
      description: 'Contains appended revision stream from WPS Office and arithmetic mismatch in total marks.'
    },
    {
      id: 'income_original',
      name: 'Original Income Certificate (Clean)',
      filename: 'income_certificate_original.pdf',
      category: 'Income Certificate',
      expectedResult: 'NO_OBVIOUS_MODIFICATIONS',
      description: 'Official revenue department e-District certificate format.'
    },
    {
      id: 'income_tampered',
      name: 'Tampered Income Certificate (Canva Metadata & Low Figure)',
      filename: 'income_certificate_tampered.pdf',
      category: 'Income Certificate',
      expectedResult: 'POTENTIAL_MODIFICATION_DETECTED',
      description: 'Created with Canva design editor with artificially suppressed income.'
    },
    {
      id: 'fee_original',
      name: 'College Fee Receipt (PNG Clean)',
      filename: 'fee_receipt_original.png',
      category: 'Fee Receipt',
      expectedResult: 'NO_OBVIOUS_MODIFICATIONS',
      description: 'Scanned fee receipt with valid treasury billing metadata.'
    },
    {
      id: 'fee_modified',
      name: 'Modified Fee Receipt (Photoshop Edit)',
      filename: 'fee_receipt_modified.png',
      category: 'Fee Receipt',
      expectedResult: 'POTENTIAL_MODIFICATION_DETECTED',
      description: 'Carries Adobe Photoshop editing signature tag in PNG Exif chunk.'
    },
    {
      id: 'bonafide_original',
      name: 'Bonafide Certificate (Clean Proportional Serif)',
      filename: 'bonafide_original.jpeg',
      category: 'Bonafide Certificate',
      expectedResult: 'NO_OBVIOUS_MODIFICATIONS',
      description: 'Authentic University of Hyderabad certificate with proportional serif typography and standard page margins.'
    },
    {
      id: 'bonafide_edited',
      name: 'Bonafide Certificate (Tampered Monospace & Margin Clip)',
      filename: 'bonafide_edited.jpeg',
      category: 'Bonafide Certificate',
      expectedResult: 'POTENTIAL_MODIFICATION_DETECTED',
      description: 'Altered certificate with Courier monospaced font replacement, 7 fragmented lines, and right-margin glyph truncation.'
    },
    {
      id: 'marksheet_image_original',
      name: 'Marksheet Original (marksheetOO.jpeg)',
      filename: 'marksheetOO.jpeg',
      category: 'Marksheet',
      expectedResult: 'NO_OBVIOUS_MODIFICATIONS',
      description: 'Authentic University of Hyderabad semester grade transcript with uniform row pitch and unbroken grid dividers.'
    },
    {
      id: 'marksheet_image_tampered',
      name: 'Marksheet Tampered (markssheetEED.jpeg)',
      filename: 'markssheetEED.jpeg',
      category: 'Marksheet',
      expectedResult: 'POTENTIAL_MODIFICATION_DETECTED',
      description: 'Tampered marksheet featuring spliced rectangular patch under MT206, severed vertical grid borders, and irregular 78px row height.'
    }
  ];

  const enriched = presets.map(p => {
    const pPath = path.join(sampleDir, p.filename);
    let base64 = '';
    let size = 0;
    if (fs.existsSync(pPath)) {
      const b = fs.readFileSync(pPath);
      base64 = b.toString('base64');
      size = b.length;
    }
    const ext = path.extname(p.filename).toLowerCase();
    const mime = ext === '.pdf' ? 'application/pdf' : ext === '.png' ? 'image/png' : 'image/jpeg';
    return {
      ...p,
      size,
      mimeType: mime,
      base64Data: base64
    };
  });

  return success(enriched);
}

/**
 * Controller: Compare Two Documents (Reference vs Suspect Document)
 */
function compareDocumentsHandler(currentUser, body, success, error) {
  const { reference_document_id, test_document_id, ref_file_base64, test_file_base64, ref_filename, test_filename } = body || {};

  let refPath = null;
  let testPath = null;
  let refDoc = null;
  let testDoc = null;
  let cleanTempRef = false;
  let cleanTempTest = false;

  try {
    if (reference_document_id) {
      refDoc = db.prepare('SELECT * FROM uploaded_documents WHERE id = ?').get(reference_document_id);
      if (!refDoc) return error(404, 'Reference document record not found.');
      refPath = path.join(UPLOADS_DIR, refDoc.stored_filename);
    } else if (ref_file_base64) {
      const ext = path.extname(ref_filename || 'ref.jpg') || '.jpg';
      refPath = path.join(UPLOADS_DIR, `temp_ref_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${ext}`);
      fs.writeFileSync(refPath, Buffer.from(ref_file_base64, 'base64'));
      cleanTempRef = true;
    }

    if (test_document_id) {
      testDoc = db.prepare('SELECT * FROM uploaded_documents WHERE id = ?').get(test_document_id);
      if (!testDoc) return error(404, 'Test/suspected document record not found.');
      testPath = path.join(UPLOADS_DIR, testDoc.stored_filename);
    } else if (test_file_base64) {
      const ext = path.extname(test_filename || 'test.jpg') || '.jpg';
      testPath = path.join(UPLOADS_DIR, `temp_test_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${ext}`);
      fs.writeFileSync(testPath, Buffer.from(test_file_base64, 'base64'));
      cleanTempTest = true;
    }

    if (!refPath || !fs.existsSync(refPath)) {
      return error(400, 'Reference document is required for comparison. Please select or upload a valid reference document.');
    }
    if (!testPath || !fs.existsSync(testPath)) {
      return error(400, 'Test document is required for comparison. Please select or upload a valid test document.');
    }

    // Role security check
    if (currentUser.role !== 'superadmin') {
      if (refDoc && refDoc.organization_id !== currentUser.organization_id) {
        return error(403, 'Forbidden. Reference document belongs to another organization.');
      }
      if (testDoc && testDoc.organization_id !== currentUser.organization_id) {
        return error(403, 'Forbidden. Test document belongs to another organization.');
      }
    }

    const compResult = compareDocuments(refPath, testPath);
    if (!compResult.success) {
      return error(400, compResult.error || 'Failed to compare documents');
    }

    // Store comparison into database
    const orgId = currentUser.organization_id || (testDoc ? testDoc.organization_id : 1);
    const refName = refDoc ? refDoc.original_filename : (ref_filename || 'Reference Document');
    const tName = testDoc ? testDoc.original_filename : (test_filename || 'Test Document');

    const insertComp = db.prepare(`
      INSERT INTO document_comparisons (
        organization_id, admin_id, admin_username,
        reference_document_id, test_document_id,
        reference_filename, test_filename,
        differing_percentage, differing_pixel_count,
        comparison_verdict, risk_score,
        layout_differences, differing_regions, comparison_summary
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insRes = insertComp.run(
      orgId,
      currentUser.id,
      currentUser.username,
      refDoc ? refDoc.id : null,
      testDoc ? testDoc.id : null,
      refName,
      tName,
      compResult.differingPixelsPercentage,
      compResult.differingPixelsCount,
      compResult.comparisonVerdict,
      compResult.riskScore,
      JSON.stringify(compResult.layoutDifferences || []),
      JSON.stringify(compResult.differingRegions || []),
      compResult.comparisonSummary
    );

    const compId = insRes.lastInsertRowid;

    return success({
      id: compId,
      comparison: {
        id: compId,
        reference_document_id: refDoc ? refDoc.id : null,
        test_document_id: testDoc ? testDoc.id : null,
        reference_filename: refName,
        test_filename: tName,
        ...compResult
      },
      reference_document: refDoc,
      test_document: testDoc
    }, 'Documents compared successfully.');
  } catch (err) {
    console.error('Compare documents error:', err);
    return error(500, 'Internal server error while comparing documents: ' + err.message);
  } finally {
    if (cleanTempRef && refPath) {
      try { if (fs.existsSync(refPath)) fs.unlinkSync(refPath); } catch {}
    }
    if (cleanTempTest && testPath) {
      try { if (fs.existsSync(testPath)) fs.unlinkSync(testPath); } catch {}
    }
  }
}

/**
 * Controller: List Document Comparisons
 */
function listDocumentComparisons(currentUser, query, success, error) {
  try {
    let sql = 'SELECT * FROM document_comparisons WHERE 1=1';
    const params = [];
    if (currentUser.role !== 'superadmin') {
      sql += ' AND organization_id = ?';
      params.push(currentUser.organization_id);
    }
    sql += ' ORDER BY id DESC';
    const rows = db.prepare(sql).all(...params);
    const enriched = rows.map(r => ({
      ...r,
      layout_differences: safeJsonParse(r.layout_differences) || [],
      differing_regions: safeJsonParse(r.differing_regions) || []
    }));
    return success(enriched);
  } catch (err) {
    return error(500, 'Failed to fetch comparison records.');
  }
}

/**
 * Controller: Get Single Comparison Detail
 */
function getComparisonDetail(currentUser, id, success, error) {
  try {
    const comp = db.prepare('SELECT * FROM document_comparisons WHERE id = ?').get(id);
    if (!comp) return error(404, 'Comparison record not found');
    if (currentUser.role !== 'superadmin' && comp.organization_id !== currentUser.organization_id) {
      return error(403, 'Forbidden. Comparison record belongs to another organization.');
    }
    const refDoc = comp.reference_document_id ? db.prepare('SELECT * FROM uploaded_documents WHERE id = ?').get(comp.reference_document_id) : null;
    const testDoc = comp.test_document_id ? db.prepare('SELECT * FROM uploaded_documents WHERE id = ?').get(comp.test_document_id) : null;

    return success({
      ...comp,
      layout_differences: safeJsonParse(comp.layout_differences) || [],
      differing_regions: safeJsonParse(comp.differing_regions) || [],
      reference_document: refDoc,
      test_document: testDoc
    });
  } catch (err) {
    return error(500, 'Failed to fetch comparison details.');
  }
}

function safeJsonParse(str) {
  if (!str) return null;
  try {
    return JSON.parse(str);
  } catch {
    return null;
  }
}

module.exports = {
  handleApiRequest
};
