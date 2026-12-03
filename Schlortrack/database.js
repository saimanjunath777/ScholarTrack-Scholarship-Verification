/**
 * ScholarTrack - Database Module
 * Uses Node.js 24 native SQLite (DatabaseSync) and native crypto (scrypt)
 */
const { DatabaseSync } = require('node:sqlite');
const crypto = require('node:crypto');
const path = require('node:path');

const DB_PATH = path.join(__dirname, 'scholartrack.db');
const db = new DatabaseSync(DB_PATH);

// Enable WAL mode and foreign keys for high performance and integrity
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

/**
 * Hash password with secure scrypt
 */
function hashPassword(password, salt = null) {
  if (!salt) {
    salt = crypto.randomBytes(16).toString('hex');
  }
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

/**
 * Verify password against stored hash & salt
 */
function verifyPassword(password, storedHash, salt) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(storedHash, 'hex'));
}

/**
 * Initialize Tables
 */
function initDatabase() {
  // 1. Organizations
  db.exec(`
    CREATE TABLE IF NOT EXISTS organizations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      code TEXT UNIQUE NOT NULL,
      type TEXT NOT NULL DEFAULT 'Private Foundation',
      contact_email TEXT,
      contact_phone TEXT,
      website TEXT,
      address TEXT,
      status TEXT NOT NULL DEFAULT 'Active',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // 2. Users (Super Admin and Organization Admins ONLY - No students)
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      full_name TEXT NOT NULL,
      email TEXT,
      role TEXT NOT NULL CHECK(role IN ('superadmin', 'orgadmin')),
      organization_id INTEGER REFERENCES organizations(id) ON DELETE SET NULL,
      organization_name TEXT,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
      last_login TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // 3. Scholarship Records (Centralized repository of awarded/selected scholarships)
  db.exec(`
    CREATE TABLE IF NOT EXISTS scholarship_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id TEXT NOT NULL,
      student_name TEXT NOT NULL,
      education_level TEXT NOT NULL CHECK(education_level IN ('Class 1 to Class 10', 'Class 11 to Class 12', 'Undergraduate (UG)', 'Postgraduate (PG)')),
      scholarship_name TEXT NOT NULL,
      academic_year TEXT NOT NULL,
      amount REAL NOT NULL,
      selection_status TEXT NOT NULL CHECK(selection_status IN ('Selected', 'Disbursed', 'Under Review', 'Rejected')),
      organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      organization_name TEXT NOT NULL,
      created_by_admin_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_by_username TEXT,
      remarks TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Indexes for fast verification lookups
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_records_student_id ON scholarship_records(student_id);
    CREATE INDEX IF NOT EXISTS idx_records_edu_level ON scholarship_records(education_level);
    CREATE INDEX IF NOT EXISTS idx_records_org_id ON scholarship_records(organization_id);
    CREATE INDEX IF NOT EXISTS idx_records_status ON scholarship_records(selection_status);
  `);

  // 4. Verification History / Audit Log
  db.exec(`
    CREATE TABLE IF NOT EXISTS verification_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id TEXT NOT NULL,
      education_level TEXT NOT NULL,
      checked_by_admin_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      checked_by_username TEXT NOT NULL,
      organization_id INTEGER REFERENCES organizations(id) ON DELETE CASCADE,
      organization_name TEXT NOT NULL,
      duplicate_found INTEGER NOT NULL DEFAULT 0,
      same_level_count INTEGER NOT NULL DEFAULT 0,
      prior_level_count INTEGER NOT NULL DEFAULT 0,
      result_summary TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // 5. Active Sessions (Revokable tokens)
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      expires_at TEXT NOT NULL
    );
  `);

  // 6. Uploaded Documents (AI-Assisted Document Authenticity Checker)
  db.exec(`
    CREATE TABLE IF NOT EXISTS uploaded_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      organization_name TEXT NOT NULL,
      admin_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      admin_username TEXT NOT NULL,
      student_test_id TEXT NOT NULL,
      document_category TEXT NOT NULL CHECK(document_category IN ('Marksheet', 'Income Certificate', 'Caste Certificate', 'Study Certificate', 'Bonafide Certificate', 'Fee Receipt', 'Other Supporting Documents')),
      document_description TEXT,
      original_filename TEXT NOT NULL,
      stored_filename TEXT NOT NULL,
      file_type TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      file_hash TEXT,
      upload_date TEXT NOT NULL DEFAULT (datetime('now')),
      document_status TEXT NOT NULL DEFAULT 'uploaded' CHECK(document_status IN ('uploaded', 'analysed', 'pending_review', 'accepted', 'rejected', 'requires_verification'))
    );
    CREATE INDEX IF NOT EXISTS idx_docs_org_id ON uploaded_documents(organization_id);
    CREATE INDEX IF NOT EXISTS idx_docs_student_id ON uploaded_documents(student_test_id);
    CREATE INDEX IF NOT EXISTS idx_docs_status ON uploaded_documents(document_status);
  `);

  // 7. Document Analysis Results (Forensic & Heuristic Analysis)
  db.exec(`
    CREATE TABLE IF NOT EXISTS document_analysis (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      document_id INTEGER NOT NULL REFERENCES uploaded_documents(id) ON DELETE CASCADE,
      analysis_status TEXT NOT NULL CHECK(analysis_status IN ('NO_OBVIOUS_MODIFICATIONS', 'POTENTIAL_MODIFICATION_DETECTED', 'UNABLE_TO_ANALYSE')),
      risk_score INTEGER NOT NULL DEFAULT 0,
      metadata_findings TEXT,
      structure_findings TEXT,
      text_findings TEXT,
      ocr_findings TEXT,
      image_findings TEXT,
      ml_findings TEXT,
      suspicious_regions TEXT,
      overall_findings TEXT,
      checks_passed TEXT,
      checks_suspicious TEXT,
      checks_unavailable TEXT,
      ocr_status TEXT,
      extracted_transcript TEXT,
      analysis_date TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_analysis_doc_id ON document_analysis(document_id);
  `);

  // Upgrade schema if table existed without newly added columns
  try { db.exec('ALTER TABLE document_analysis ADD COLUMN checks_passed TEXT;'); } catch {}
  try { db.exec('ALTER TABLE document_analysis ADD COLUMN checks_suspicious TEXT;'); } catch {}
  try { db.exec('ALTER TABLE document_analysis ADD COLUMN checks_unavailable TEXT;'); } catch {}
  try { db.exec('ALTER TABLE document_analysis ADD COLUMN ocr_status TEXT;'); } catch {}
  try { db.exec('ALTER TABLE document_analysis ADD COLUMN extracted_transcript TEXT;'); } catch {}

  // 8. Document Administrator Review Decisions
  db.exec(`
    CREATE TABLE IF NOT EXISTS document_review (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      document_id INTEGER NOT NULL REFERENCES uploaded_documents(id) ON DELETE CASCADE,
      reviewer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reviewer_name TEXT NOT NULL,
      final_decision TEXT NOT NULL CHECK(final_decision IN ('Accept Document', 'Request Further Verification', 'Reject Document', 'Mark as Pending Review')),
      remarks TEXT,
      reviewed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_review_doc_id ON document_review(document_id);
  `);

  // 9. Document Comparisons (Reference vs Suspect Document Forensic Alignment)
  db.exec(`
    CREATE TABLE IF NOT EXISTS document_comparisons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      organization_id INTEGER REFERENCES organizations(id) ON DELETE CASCADE,
      admin_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      admin_username TEXT,
      reference_document_id INTEGER REFERENCES uploaded_documents(id) ON DELETE SET NULL,
      test_document_id INTEGER REFERENCES uploaded_documents(id) ON DELETE SET NULL,
      reference_filename TEXT NOT NULL,
      test_filename TEXT NOT NULL,
      differing_percentage REAL NOT NULL DEFAULT 0,
      differing_pixel_count INTEGER NOT NULL DEFAULT 0,
      comparison_verdict TEXT NOT NULL,
      risk_score INTEGER NOT NULL DEFAULT 0,
      layout_differences TEXT,
      differing_regions TEXT,
      comparison_summary TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_comp_org_id ON document_comparisons(organization_id);
  `);

  // Seed sample demonstration data
  seedSampleData();
  seedSampleDocuments();
}

/**
 * Seed initial organizations, superadmin, orgadmins, and demonstration records
 */
function seedSampleData() {
  const orgCount = db.prepare('SELECT COUNT(*) as count FROM organizations').get().count;
  if (orgCount > 0) return; // Already seeded

  console.log('[Database] Seeding initial demonstration data...');

  // 1. Seed Organizations
  const insertOrg = db.prepare(`
    INSERT INTO organizations (name, code, type, contact_email, contact_phone, website, address)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  insertOrg.run('Reliance Foundation', 'RELIANCE', 'Corporate CSR Foundation', 'scholarships@reliancefoundation.org', '+91 22 3555 5000', 'https://www.reliancefoundation.org', 'Maker Chambers IV, Nariman Point, Mumbai, Maharashtra 400021');
  insertOrg.run('HDFC Bank Scholarship', 'HDFC', 'Banking Educational Grant', 'parivartan@hdfcbank.com', '+91 22 6754 6000', 'https://www.hdfcbank.com/parivartan', 'HDFC Bank House, Senapati Bapat Marg, Lower Parel, Mumbai 400013');
  insertOrg.run('Sitaram Jindal Foundation', 'JINDAL', 'Charitable Trust', 'scholarship@sitaramjindalfoundation.org', '+91 80 2371 7777', 'https://www.sitaramjindalfoundation.org', 'Jindal Nagar, Tumkur Road, Bengaluru, Karnataka 560073');

  const relOrg = db.prepare('SELECT id FROM organizations WHERE code = ?').get('RELIANCE');
  const hdfcOrg = db.prepare('SELECT id FROM organizations WHERE code = ?').get('HDFC');
  const jindalOrg = db.prepare('SELECT id FROM organizations WHERE code = ?').get('JINDAL');

  // 2. Seed Super Admin (Demonstration Credentials)
  const insertUser = db.prepare(`
    INSERT INTO users (username, password_hash, salt, full_name, email, role, organization_id, organization_name, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const superAdminAuth = hashPassword('Admin@123');
  insertUser.run(
    'superadmin',
    superAdminAuth.hash,
    superAdminAuth.salt,
    'National Scholarship Controller',
    'superadmin@scholartrack.gov.in',
    'superadmin',
    null,
    'Central Oversight Authority',
    'active'
  );

  // 3. Seed Organization Admins
  const relianceAuth = hashPassword('Reliance@123');
  insertUser.run(
    'reliance_admin',
    relianceAuth.hash,
    relianceAuth.salt,
    'Vikram Mehta (Admin)',
    'v.mehta@reliancefoundation.org',
    'orgadmin',
    relOrg.id,
    'Reliance Foundation',
    'active'
  );

  const hdfcAuth = hashPassword('Hdfc@123');
  insertUser.run(
    'hdfc_admin',
    hdfcAuth.hash,
    hdfcAuth.salt,
    'Ananya Sen (Admin)',
    'ananya.sen@hdfcbank.com',
    'orgadmin',
    hdfcOrg.id,
    'HDFC Bank Scholarship',
    'active'
  );

  const jindalAuth = hashPassword('Jindal@123');
  insertUser.run(
    'jindal_admin',
    jindalAuth.hash,
    jindalAuth.salt,
    'Rajesh Nambiar (Admin)',
    'rajesh.n@sitaramjindalfoundation.org',
    'orgadmin',
    jindalOrg.id,
    'Sitaram Jindal Foundation',
    'active'
  );

  const relAdmin = db.prepare('SELECT id FROM users WHERE username = ?').get('reliance_admin');
  const hdfcAdmin = db.prepare('SELECT id FROM users WHERE username = ?').get('hdfc_admin');
  const jindalAdmin = db.prepare('SELECT id FROM users WHERE username = ?').get('jindal_admin');

  // 4. Seed Demonstration Scholarship Records
  // CRITICAL TEST CASE: Student 123456789012 selected under Reliance in UG
  const insertRecord = db.prepare(`
    INSERT INTO scholarship_records (
      student_id, student_name, education_level, scholarship_name, academic_year,
      amount, selection_status, organization_id, organization_name, created_by_admin_id, created_by_username, remarks
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // Target Student for duplicate verification test
  insertRecord.run(
    '123456789012',
    'Aarav Sharma',
    'Undergraduate (UG)',
    'Reliance Foundation Undergraduate Scholarship',
    '2024-2025',
    50000,
    'Selected',
    relOrg.id,
    'Reliance Foundation',
    relAdmin.id,
    'reliance_admin',
    'Selected based on merit-cum-means tier 1 test'
  );

  // Additional records to demonstrate full system features
  insertRecord.run(
    '234567890123',
    'Priya Patel',
    'Class 11 to Class 12',
    'HDFC Badhte Kadam Higher Secondary Scholarship',
    '2024-2025',
    30000,
    'Selected',
    hdfcOrg.id,
    'HDFC Bank Scholarship',
    hdfcAdmin.id,
    'hdfc_admin',
    'Awarded for STEM streams with >85% in Class 10'
  );

  insertRecord.run(
    '345678901234',
    'Rahul Verma',
    'Class 1 to Class 10',
    'Sitaram Jindal Foundation Merit Scholarship',
    '2024-2025',
    18000,
    'Disbursed',
    jindalOrg.id,
    'Sitaram Jindal Foundation',
    jindalAdmin.id,
    'jindal_admin',
    'Annual tuition aid disbursed via direct benefit transfer'
  );

  insertRecord.run(
    '456789012345',
    'Sneha Mukherjee',
    'Postgraduate (PG)',
    'Reliance Foundation PG Fellowship in AI & Data Science',
    '2025-2026',
    100000,
    'Selected',
    relOrg.id,
    'Reliance Foundation',
    relAdmin.id,
    'reliance_admin',
    'Research grant for Master of Technology programs'
  );

  insertRecord.run(
    '567890123456',
    'Kavita Deshmukh',
    'Undergraduate (UG)',
    'Sitaram Jindal Technical Education Scholarship',
    '2024-2025',
    40000,
    'Selected',
    jindalOrg.id,
    'Sitaram Jindal Foundation',
    jindalAdmin.id,
    'jindal_admin',
    'Engineering grant for second-year degree studies'
  );

  // Seed sample initial verification logs
  const insertLog = db.prepare(`
    INSERT INTO verification_logs (
      student_id, education_level, checked_by_admin_id, checked_by_username,
      organization_id, organization_name, duplicate_found, same_level_count, prior_level_count, result_summary
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertLog.run(
    '123456789012',
    'Undergraduate (UG)',
    hdfcAdmin.id,
    'hdfc_admin',
    hdfcOrg.id,
    'HDFC Bank Scholarship',
    1,
    1,
    0,
    'Existing Scholarship Record Found in Undergraduate (UG) from Reliance Foundation'
  );

  insertLog.run(
    '234567890123',
    'Undergraduate (UG)',
    hdfcAdmin.id,
    'hdfc_admin',
    hdfcOrg.id,
    'HDFC Bank Scholarship',
    0,
    0,
    1,
    'No Duplicate in UG; Prior Class 11-12 Record from HDFC Bank Scholarship noted'
  );

  console.log('[Database] Seed completed successfully.');
}

/**
 * Seed initial sample documents and analysis reports
 */
function seedSampleDocuments() {
  const fs = require('node:fs');
  const { analyzeDocument, compareDocuments } = require('./documentAnalysisEngine');

  const UPLOADS_DIR = path.join(__dirname, 'uploads');
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }

  const sampleDir = path.join(__dirname, 'sample_documents');
  if (!fs.existsSync(sampleDir)) return;

  const hdfcOrg = db.prepare('SELECT id, name FROM organizations WHERE code = ?').get('HDFC');
  const relOrg = db.prepare('SELECT id, name FROM organizations WHERE code = ?').get('RELIANCE');
  const jindalOrg = db.prepare('SELECT id, name FROM organizations WHERE code = ?').get('JINDAL');

  const hdfcAdmin = db.prepare('SELECT id, username FROM users WHERE username = ?').get('hdfc_admin');
  const relAdmin = db.prepare('SELECT id, username FROM users WHERE username = ?').get('reliance_admin');
  const jindalAdmin = db.prepare('SELECT id, username FROM users WHERE username = ?').get('jindal_admin');

  const sampleConfigs = [
    {
      src: 'marksheet_original.pdf',
      category: 'Marksheet',
      desc: 'Semester 4 Official Examination Grade Sheet',
      studentId: '123456789012',
      org: hdfcOrg,
      admin: hdfcAdmin,
      mime: 'application/pdf',
      status: 'accepted',
      review: { decision: 'Accept Document', remarks: 'Marksheet verified clean; matches state university grading schema.' }
    },
    {
      src: 'marksheet_tampered.pdf',
      category: 'Marksheet',
      desc: 'Semester 4 Grade Sheet (Suspected Altered Marks)',
      studentId: '234567890123',
      org: hdfcOrg,
      admin: hdfcAdmin,
      mime: 'application/pdf',
      status: 'requires_verification',
      review: { decision: 'Request Further Verification', remarks: 'Suspected total marks alteration detected by metadata & structure check. Contacted applicant for original college transcript.' }
    },
    {
      src: 'income_certificate_tampered.pdf',
      category: 'Income Certificate',
      desc: 'Annual Family Income Declaration Certificate',
      studentId: '345678901234',
      org: relOrg,
      admin: relAdmin,
      mime: 'application/pdf',
      status: 'pending_review',
      review: null
    },
    {
      src: 'income_certificate_original.pdf',
      category: 'Income Certificate',
      desc: 'Tehsildar Certified Revenue Income Slip',
      studentId: '456789012345',
      org: relOrg,
      admin: relAdmin,
      mime: 'application/pdf',
      status: 'accepted',
      review: { decision: 'Accept Document', remarks: 'Digitally verified against e-District portal certificate series.' }
    },
    {
      src: 'fee_receipt_original.png',
      category: 'Fee Receipt',
      desc: 'Semester College Admission Fee Receipt',
      studentId: '567890123456',
      org: jindalOrg,
      admin: jindalAdmin,
      mime: 'image/png',
      status: 'analysed',
      review: null
    },
    {
      src: 'bonafide_original.jpeg',
      category: 'Bonafide Certificate',
      desc: 'University of Hyderabad Bonafide Certificate (Original Reference)',
      studentId: '123456789012',
      org: hdfcOrg,
      admin: hdfcAdmin,
      mime: 'image/jpeg',
      status: 'accepted',
      review: { decision: 'Accept Document', remarks: 'Official University of Hyderabad bonafide certificate verified. Proportional serif typography and standard page margins confirmed.' }
    },
    {
      src: 'bonafide_edited.jpeg',
      category: 'Bonafide Certificate',
      desc: 'University of Hyderabad Bonafide Certificate (Suspected Monospace Alteration)',
      studentId: '234567890123',
      org: hdfcOrg,
      admin: hdfcAdmin,
      mime: 'image/jpeg',
      status: 'requires_verification',
      review: { decision: 'Request Further Verification', remarks: 'Typographical anomaly detected: Monospaced Courier font replacement, 7 fragmented lines, and right-margin truncation.' }
    }
  ];

  const insertDoc = db.prepare(`
    INSERT INTO uploaded_documents (
      organization_id, organization_name, admin_id, admin_username,
      student_test_id, document_category, document_description,
      original_filename, stored_filename, file_type, file_size, file_hash, document_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertAnalysis = db.prepare(`
    INSERT INTO document_analysis (
      document_id, analysis_status, risk_score, metadata_findings,
      structure_findings, text_findings, ocr_findings, image_findings,
      ml_findings, suspicious_regions, overall_findings,
      checks_passed, checks_suspicious, checks_unavailable, ocr_status, extracted_transcript
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertReview = db.prepare(`
    INSERT INTO document_review (
      document_id, reviewer_id, reviewer_name, final_decision, remarks
    ) VALUES (?, ?, ?, ?, ?)
  `);

  let seededCount = 0;
  for (const cfg of sampleConfigs) {
    // Check if this sample document is already registered
    const existing = db.prepare('SELECT id FROM uploaded_documents WHERE original_filename = ?').get(cfg.src);
    if (existing) continue;

    const srcPath = path.join(sampleDir, cfg.src);
    if (!fs.existsSync(srcPath)) continue;

    const fileBuf = fs.readFileSync(srcPath);
    const storedName = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${cfg.src}`;
    const destPath = path.join(UPLOADS_DIR, storedName);
    fs.writeFileSync(destPath, fileBuf);

    const hash = crypto.createHash('sha256').update(fileBuf).digest('hex');

    const docRes = insertDoc.run(
      cfg.org.id,
      cfg.org.name,
      cfg.admin.id,
      cfg.admin.username,
      cfg.studentId,
      cfg.category,
      cfg.desc,
      cfg.src,
      storedName,
      cfg.mime,
      fileBuf.length,
      hash,
      cfg.status
    );

    const docId = docRes.lastInsertRowid;

    // Run real analysis
    const analysis = analyzeDocument(fileBuf, cfg.src, cfg.mime, cfg.category);

    insertAnalysis.run(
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

    // If review decision exists
    if (cfg.review) {
      insertReview.run(
        docId,
        cfg.admin.id,
        cfg.admin.username,
        cfg.review.decision,
        cfg.review.remarks
      );
    }
    seededCount++;
  }

  // Seed initial comparison between bonafide_original and bonafide_edited if comparisons table is empty
  const compCount = db.prepare('SELECT COUNT(*) as count FROM document_comparisons').get().count;
  if (compCount === 0) {
    const origDoc = db.prepare('SELECT id, stored_filename, original_filename FROM uploaded_documents WHERE original_filename = ?').get('bonafide_original.jpeg');
    const editDoc = db.prepare('SELECT id, stored_filename, original_filename FROM uploaded_documents WHERE original_filename = ?').get('bonafide_edited.jpeg');
    if (origDoc && editDoc) {
      const origPath = path.join(UPLOADS_DIR, origDoc.stored_filename);
      const editPath = path.join(UPLOADS_DIR, editDoc.stored_filename);
      if (fs.existsSync(origPath) && fs.existsSync(editPath)) {
        const comp = compareDocuments(origPath, editPath);
        if (comp.success) {
          db.prepare(`
            INSERT INTO document_comparisons (
              organization_id, admin_id, admin_username,
              reference_document_id, test_document_id,
              reference_filename, test_filename,
              differing_percentage, differing_pixel_count,
              comparison_verdict, risk_score,
              layout_differences, differing_regions, comparison_summary
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            hdfcOrg.id,
            hdfcAdmin.id,
            hdfcAdmin.username,
            origDoc.id,
            editDoc.id,
            origDoc.original_filename,
            editDoc.original_filename,
            comp.differingPixelsPercentage,
            comp.differingPixelsCount,
            comp.comparisonVerdict,
            comp.riskScore,
            JSON.stringify(comp.layoutDifferences || []),
            JSON.stringify(comp.differingRegions || []),
            comp.comparisonSummary
          );
        }
      }
    }
  }

  if (seededCount > 0) {
    console.log(`[Database] Seeded ${seededCount} demonstration documents with forensic analysis reports.`);
  }
}

// Initialize on load
initDatabase();

module.exports = {
  db,
  hashPassword,
  verifyPassword
};
