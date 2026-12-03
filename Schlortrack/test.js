/**
 * ScholarTrack - Comprehensive Test Suite
 * Validates all 8 required functional & security requirements:
 * 1. Super Admin login
 * 2. Creating an organization admin
 * 3. Organization admin login
 * 4. Adding scholarship records
 * 5. Duplicate scholarship verification
 * 6. UG-to-PG verification (cross-level progression)
 * 7. Organization-level access restrictions
 * 8. Admin status toggle and deletion
 */
const { db, hashPassword } = require('./database');
const { authenticateCredentials, validateSession, destroySession } = require('./auth');
const { handleApiRequest } = require('./apiRoutes');

// Mock request / response helper for unit & integration testing
function callApi(method, path, body = null, token = null) {
  return new Promise((resolve) => {
    const urlObj = new URL('http://localhost:5000' + path);
    const pathname = urlObj.pathname;
    const query = Object.fromEntries(urlObj.searchParams.entries());

    const req = {
      method,
      url: path,
      headers: {
        'content-type': 'application/json',
        ...(token ? { 'authorization': `Bearer ${token}` } : {})
      }
    };

    let statusCode = 200;
    let headers = {};
    let responseData = '';

    const res = {
      setHeader(k, v) { headers[k] = v; },
      writeHead(code, h) {
        statusCode = code;
        if (h) Object.assign(headers, h);
      },
      end(data) {
        if (data) responseData += data;
        let parsed = null;
        try {
          parsed = JSON.parse(responseData);
        } catch {
          parsed = responseData;
        }
        resolve({ status: statusCode, headers, body: parsed });
      }
    };

    handleApiRequest(req, res, pathname, query, body);
  });
}

async function runTests() {
  console.log('\n=======================================================');
  console.log('   SCHOLARTRACK AUTOMATED SYSTEM VERIFICATION SUITE    ');
  console.log('=======================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, testName, details = '') {
    if (condition) {
      console.log(`  [PASS] ${testName}`);
      passed++;
    } else {
      console.error(`  [FAIL] ${testName}`);
      if (details) console.error(`         ${details}`);
      failed++;
    }
  }

  // TEST 1: Super Admin Login
  console.log('--- TEST 1: Super Admin Login ---');
  const superLogin = await callApi('POST', '/api/auth/login', {
    username: 'superadmin',
    password: 'Admin@123'
  });
  assert(superLogin.status === 200 && superLogin.body.success, 'Super Admin login with valid credentials');
  assert(superLogin.body.data.user.role === 'superadmin', 'Super Admin role verified');
  const superToken = superLogin.body.data.token;

  // Test invalid login
  const invalidLogin = await callApi('POST', '/api/auth/login', {
    username: 'superadmin',
    password: 'WrongPassword'
  });
  assert(invalidLogin.status === 401 && !invalidLogin.body.success, 'Reject login with invalid credentials');

  // TEST 2: Super Admin Creates New Organization Admin
  console.log('\n--- TEST 2: Super Admin Creates New Organization Admin ---');
  const orgsRes = await callApi('GET', '/api/organizations', null, superToken);
  const hdfcOrg = orgsRes.body.data.find(o => o.code === 'HDFC');
  assert(hdfcOrg !== undefined, 'Found registered HDFC organization');

  const testNewAdminUsername = 'test_officer_' + Date.now();
  const createAdminRes = await callApi('POST', '/api/admins', {
    username: testNewAdminUsername,
    password: 'Officer@123',
    full_name: 'Test Verification Officer',
    email: 'officer@hdfcbank.com',
    organization_id: hdfcOrg.id
  }, superToken);
  assert(createAdminRes.status === 200 && createAdminRes.body.success, 'Super Admin successfully created new Org Admin');
  const createdAdminId = createAdminRes.body.data.id;

  // TEST 3: Organization Admin Login
  console.log('\n--- TEST 3: Organization Admin Login ---');
  const orgAdminLogin = await callApi('POST', '/api/auth/login', {
    username: 'hdfc_admin',
    password: 'Hdfc@123'
  });
  assert(orgAdminLogin.status === 200 && orgAdminLogin.body.success, 'HDFC Admin logged in successfully');
  assert(orgAdminLogin.body.data.user.role === 'orgadmin', 'HDFC Admin role is orgadmin');
  assert(orgAdminLogin.body.data.user.organization_name === 'HDFC Bank Scholarship', 'HDFC Admin organization confirmed');
  const hdfcToken = orgAdminLogin.body.data.token;

  // Also test Reliance Admin login
  const relianceLogin = await callApi('POST', '/api/auth/login', {
    username: 'reliance_admin',
    password: 'Reliance@123'
  });
  const relianceToken = relianceLogin.body.data.token;
  assert(relianceLogin.status === 200, 'Reliance Admin logged in successfully');

  // TEST 4: Adding Scholarship Records
  console.log('\n--- TEST 4: Adding Scholarship Records ---');
  const newRecordStudentId = '987654321098';
  const addRecordRes = await callApi('POST', '/api/records', {
    student_id: newRecordStudentId,
    student_name: 'Rohit Deshmukh',
    education_level: 'Undergraduate (UG)',
    scholarship_name: 'HDFC Badhte Kadam UG Scholarship',
    academic_year: '2025-2026',
    amount: 55000,
    selection_status: 'Selected',
    remarks: 'Approved under financial hardship quota'
  }, hdfcToken);

  assert(addRecordRes.status === 200 && addRecordRes.body.success, 'HDFC Admin successfully added scholarship record');
  assert(addRecordRes.body.data.organization_name === 'HDFC Bank Scholarship', 'Record organization auto-tagged to HDFC');
  const addedRecordId = addRecordRes.body.data.id;

  // Test input validation: invalid 10-digit ID rejected
  const invalidIdRes = await callApi('POST', '/api/records', {
    student_id: '12345',
    student_name: 'Test',
    education_level: 'Undergraduate (UG)',
    scholarship_name: 'Test',
    academic_year: '2025-2026',
    amount: 1000,
    selection_status: 'Selected'
  }, hdfcToken);
  assert(invalidIdRes.status === 400, 'Reject non-12-digit student test ID');

  // TEST 5: Duplicate Scholarship Verification (Core Feature)
  console.log('\n--- TEST 5: Duplicate Scholarship Verification ---');
  // Scenario: Student 123456789012 already selected under Reliance Foundation in UG.
  // Now HDFC Admin verifies the same student under Undergraduate (UG).
  const verifyUGRes = await callApi('POST', '/api/students/verify', {
    student_id: '123456789012',
    education_level: 'Undergraduate (UG)'
  }, hdfcToken);

  assert(verifyUGRes.status === 200, 'Verification API completed successfully');
  assert(verifyUGRes.body.data.duplicate_found === true, 'Duplicate flag correctly set to TRUE');
  assert(verifyUGRes.body.data.status === 'DUPLICATE_FOUND', 'Status is DUPLICATE_FOUND');
  assert(verifyUGRes.body.data.active_same_level_records.length >= 1, 'Matching record at UG level returned');
  assert(verifyUGRes.body.data.active_same_level_records[0].organization_name === 'Reliance Foundation', 'Identified Reliance Foundation as awarding organization');
  console.log(`         Warning Notice: "${verifyUGRes.body.data.advisory_notice}"`);

  // TEST 6: UG-to-PG Verification (Progression Logic)
  console.log('\n--- TEST 6: UG-to-PG Verification (Legitimate Progression) ---');
  // Scenario: Same Student 123456789012 applies for Postgraduate (PG) scholarship.
  // HDFC Admin verifies under Postgraduate (PG).
  // CRITICAL REQUIREMENT: Previous UG scholarship must NOT automatically block or flag as duplicate!
  const verifyPGRes = await callApi('POST', '/api/students/verify', {
    student_id: '123456789012',
    education_level: 'Postgraduate (PG)'
  }, hdfcToken);

  assert(verifyPGRes.status === 200, 'PG Verification API completed successfully');
  assert(verifyPGRes.body.data.duplicate_found === false, 'Duplicate flag is FALSE for PG');
  assert(verifyPGRes.body.data.status === 'CLEAN_WITH_PRIOR_HISTORY', 'Status is CLEAN_WITH_PRIOR_HISTORY');
  assert(verifyPGRes.body.data.active_same_level_records.length === 0, 'Zero duplicate records in PG level');
  assert(verifyPGRes.body.data.prior_academic_history.length >= 1, 'Previous UG record correctly listed in academic history');
  console.log(`         Progression Notice: "${verifyPGRes.body.data.advisory_notice}"`);

  // Also test completely clean student
  const verifyCleanRes = await callApi('POST', '/api/students/verify', {
    student_id: '777788889999',
    education_level: 'Undergraduate (UG)'
  }, hdfcToken);
  assert(verifyCleanRes.body.data.duplicate_found === false && verifyCleanRes.body.data.status === 'CLEAN', 'Completely new student verified as CLEAN');

  // TEST 7: Organization-Level Access Restrictions
  console.log('\n--- TEST 7: Organization-Level Access Restrictions ---');
  // HDFC Admin tries to list records: should ONLY see HDFC records
  const hdfcRecords = await callApi('GET', '/api/records', null, hdfcToken);
  const otherOrgInHdfcList = hdfcRecords.body.data.some(r => r.organization_name !== 'HDFC Bank Scholarship');
  assert(!otherOrgInHdfcList, 'HDFC Admin records view contains ONLY HDFC records');

  // Find a Reliance record ID
  const relianceRecords = await callApi('GET', '/api/records', null, relianceToken);
  const relianceRecordId = relianceRecords.body.data[0].id;

  // HDFC Admin tries to edit Reliance record -> MUST BE 403 FORBIDDEN
  const unauthorizedEdit = await callApi('PUT', `/api/records/${relianceRecordId}`, {
    student_name: 'Hacked Record'
  }, hdfcToken);
  assert(unauthorizedEdit.status === 403, 'Cross-organization record edit blocked (403 Forbidden)');

  // HDFC Admin tries to delete Reliance record -> MUST BE 403 FORBIDDEN
  const unauthorizedDelete = await callApi('DELETE', `/api/records/${relianceRecordId}`, null, hdfcToken);
  assert(unauthorizedDelete.status === 403, 'Cross-organization record delete blocked (403 Forbidden)');

  // HDFC Admin can edit their OWN record
  const ownEdit = await callApi('PUT', `/api/records/${addedRecordId}`, {
    amount: 60000,
    remarks: 'Amount revised'
  }, hdfcToken);
  assert(ownEdit.status === 200, 'HDFC Admin successfully edited their own record');

  // Non-SuperAdmin cannot create admin accounts
  const forbiddenAdminCreate = await callApi('POST', '/api/admins', {
    username: 'fake_admin',
    password: 'Password123'
  }, hdfcToken);
  assert(forbiddenAdminCreate.status === 403, 'Org Admin forbidden from admin management (403 Forbidden)');

  // TEST 8: Admin Status Management (Activate / Deactivate / Delete)
  console.log('\n--- TEST 8: Admin Status Management ---');
  // Deactivate the test admin created in Test 2
  const deactRes = await callApi('PATCH', `/api/admins/${createdAdminId}/status`, {
    status: 'inactive'
  }, superToken);
  assert(deactRes.status === 200 && deactRes.body.data.status === 'inactive', 'Super Admin deactivated test admin');

  // Verify deactivated admin cannot log in
  const deactLogin = await callApi('POST', '/api/auth/login', {
    username: testNewAdminUsername,
    password: 'Officer@123'
  });
  assert(deactLogin.status === 401 && deactLogin.body.error.includes('deactivated'), 'Deactivated admin login is rejected');

  // Re-activate admin
  const reactRes = await callApi('PATCH', `/api/admins/${createdAdminId}/status`, {
    status: 'active'
  }, superToken);
  assert(reactRes.status === 200 && reactRes.body.data.status === 'active', 'Super Admin re-activated test admin');

  // Delete test admin
  const deleteRes = await callApi('DELETE', `/api/admins/${createdAdminId}`, null, superToken);
  assert(deleteRes.status === 200, 'Super Admin deleted test admin account');

  // TEST 9: Super Admin Verification & Record Creation Restriction Checks
  console.log('\n--- TEST 9: Super Admin Role Restrictions ---');
  // Super admin must NOT be able to verify students or add records
  const superVerifyRes = await callApi('POST', '/api/students/verify', {
    student_id: '123456789012',
    education_level: 'Undergraduate (UG)'
  }, superToken);
  assert(superVerifyRes.status === 403, 'Super Admin forbidden from verifying students (403 Forbidden)');

  const superAddRecordRes = await callApi('POST', '/api/records', {
    student_id: '123456789012',
    student_name: 'Test Student',
    education_level: 'Undergraduate (UG)',
    scholarship_name: 'Super Admin Scholarship',
    academic_year: '2025-2026',
    amount: 10000,
    selection_status: 'Selected'
  }, superToken);
  assert(superAddRecordRes.status === 403, 'Super Admin forbidden from adding scholarship records (403 Forbidden)');

  // TEST 10: Manual Organization Name in Admin Creation
  console.log('\n--- TEST 10: Manual Organization Name Admin Creation ---');
  const uniqueOrgName = 'Tata Capital Trust ' + Date.now();
  const manualOrgAdminRes = await callApi('POST', '/api/admins', {
    username: 'tata_officer_' + Date.now(),
    password: 'TataPassword@123',
    full_name: 'Tata Verification Lead',
    email: 'officer@tatacapital.example.org',
    organization_name: uniqueOrgName
  }, superToken);
  assert(manualOrgAdminRes.status === 200 && manualOrgAdminRes.body.success, 'Super Admin created admin with manual organization name');
  assert(manualOrgAdminRes.body.data.organization_name === uniqueOrgName, 'Admin is bound to newly created organization');

  // Verify the new organization shows up in organizations list
  const orgsAfterRes = await callApi('GET', '/api/organizations', null, superToken);
  const foundDynamicOrg = orgsAfterRes.body.data.find(o => o.name === uniqueOrgName);
  assert(foundDynamicOrg !== undefined, 'Dynamically created organization persists in database');

  // Case-insensitive duplicate check: create another admin with lowercase organization name
  const secondTataAdminRes = await callApi('POST', '/api/admins', {
    username: 'tata_officer_2_' + Date.now(),
    password: 'TataPassword@123',
    full_name: 'Tata Second Officer',
    email: 'officer2@tatacapital.example.org',
    organization_name: uniqueOrgName.toLowerCase()
  }, superToken);
  assert(secondTataAdminRes.status === 200, 'Second admin created using same organization with case variation');
  assert(secondTataAdminRes.body.data.organization_id === foundDynamicOrg.id, 'Reused existing organization ID without creating duplicate');

  // TEST 11: Document Upload & Validation
  console.log('\n--- TEST 11: Document Upload & Validation ---');
  // Read sample files for uploading
  const fs = require('fs');
  const pathMod = require('path');
  const tamperedPdfBuffer = fs.readFileSync(pathMod.join(__dirname, 'sample_documents', 'marksheet_tampered.pdf'));
  const originalPdfBuffer = fs.readFileSync(pathMod.join(__dirname, 'sample_documents', 'marksheet_original.pdf'));

  // Invalid 12-digit student ID
  const invalidUploadRes = await callApi('POST', '/api/documents/upload', {
    student_id: '12345',
    student_name: 'Rajesh Kumar',
    document_category: 'marksheet',
    education_level: 'Undergraduate (UG)',
    file_name: 'marksheet_tampered.pdf',
    file_type: 'application/pdf',
    file_data: tamperedPdfBuffer.toString('base64')
  }, hdfcToken);
  assert(invalidUploadRes.status === 400, 'Reject document upload with invalid 12-digit student ID');

  // Invalid document category
  const invalidCategoryRes = await callApi('POST', '/api/documents/upload', {
    student_id: '987654321098',
    student_name: 'Rajesh Kumar',
    document_category: 'invalid_category',
    education_level: 'Undergraduate (UG)',
    file_name: 'marksheet_tampered.pdf',
    file_type: 'application/pdf',
    file_data: tamperedPdfBuffer.toString('base64')
  }, hdfcToken);
  assert(invalidCategoryRes.status === 400, 'Reject document upload with invalid category');

  // Valid document upload by HDFC Admin
  const validUploadRes = await callApi('POST', '/api/documents/upload', {
    student_id: '987654321098',
    student_name: 'Rajesh Kumar',
    document_category: 'marksheet',
    education_level: 'Undergraduate (UG)',
    academic_year: '2025-2026',
    file_name: 'marksheet_tampered.pdf',
    file_type: 'application/pdf',
    file_data: tamperedPdfBuffer.toString('base64'),
    notes: 'Uploaded for duplicate verification check'
  }, hdfcToken);
  assert(validUploadRes.status === 200 && validUploadRes.body.success, 'Valid document uploaded successfully');
  const uploadedDocId = validUploadRes.body.data.id || (validUploadRes.body.data.document && validUploadRes.body.data.document.id);
  assert(uploadedDocId > 0, 'Generated valid document ID');
  const uploadAnalysis = validUploadRes.body.data.initial_analysis || validUploadRes.body.data.analysis;
  assert(uploadAnalysis !== null, 'Initial analysis automatically triggered on upload');
  assert(uploadAnalysis.status === 'POTENTIAL_MODIFICATION_DETECTED', 'Tampered document correctly flagged as POTENTIAL_MODIFICATION_DETECTED');

  // TEST 12: Forensic Document Analysis Pipeline
  console.log('\n--- TEST 12: Forensic Document Analysis Pipeline ---');
  // Re-run explicit analysis endpoint
  const reanalyzeRes = await callApi('POST', `/api/documents/${uploadedDocId}/analyze`, null, hdfcToken);
  assert(reanalyzeRes.status === 200 && reanalyzeRes.body.success, 'Re-run document forensic analysis');
  const analysisData = reanalyzeRes.body.data.analysis || reanalyzeRes.body.data;
  assert((analysisData.riskScore || analysisData.risk_score) >= 50, `High risk score detected for tampered document (score: ${analysisData.riskScore || analysisData.risk_score})`);
  assert(analysisData.suspiciousRegions && analysisData.suspiciousRegions.length > 0, 'Identified localized suspicious regions with bounding coordinates');
  assert(analysisData.metadataFindings !== undefined, 'PDF metadata analysis check present');
  assert(analysisData.structureFindings !== undefined, 'Structural revision analysis check present');
  assert(analysisData.textFindings !== undefined, 'Text consistency check present');
  assert(analysisData.ocrFindings !== undefined, 'Visual quality / OCR check present');
  assert(analysisData.imageFindings !== undefined, 'Image forensic markers check present');
  assert(analysisData.mlFindings !== undefined, 'Modular ML evaluation layer check present');

  // Also upload original authentic document and verify it is classified as NO_OBVIOUS_MODIFICATIONS
  const origUploadRes = await callApi('POST', '/api/documents/upload', {
    student_id: '987654321098',
    student_name: 'Rajesh Kumar',
    document_category: 'marksheet',
    education_level: 'Undergraduate (UG)',
    academic_year: '2025-2026',
    file_name: 'marksheet_original.pdf',
    file_type: 'application/pdf',
    file_data: originalPdfBuffer.toString('base64'),
    notes: 'Original marksheet fixture'
  }, hdfcToken);
  assert(origUploadRes.status === 200, 'Original marksheet uploaded successfully');
  const origAnalysis = origUploadRes.body.data.initial_analysis || origUploadRes.body.data.analysis;
  assert(origAnalysis.status === 'NO_OBVIOUS_MODIFICATIONS', 'Original marksheet classified as NO_OBVIOUS_MODIFICATIONS');
  const origRisk = (origAnalysis.riskScore !== undefined ? origAnalysis.riskScore : origAnalysis.risk_score);
  assert(origRisk < 35, `Low risk score for authentic document (score: ${origRisk})`);

  // TEST 13: Administrator Final Review Decision Recording
  console.log('\n--- TEST 13: Administrator Final Review Decision ---');
  const reviewRes = await callApi('POST', `/api/documents/${uploadedDocId}/review`, {
    review_decision: 'Reject',
    review_remarks: 'Verified with university exam board: grade discrepancies confirmed in Mathematics and Physics.'
  }, hdfcToken);
  assert(reviewRes.status === 200 && reviewRes.body.success, 'Administrator final review decision recorded');
  assert(reviewRes.body.data.status === 'REJECTED', 'Document status updated to REJECTED');

  // Verify review log appears in document details
  const docDetailRes = await callApi('GET', `/api/documents/${uploadedDocId}`, null, hdfcToken);
  assert(docDetailRes.status === 200, 'Fetched document details with review log');
  assert(docDetailRes.body.data.reviews && docDetailRes.body.data.reviews.length >= 1, 'Document review history array populated');
  assert(docDetailRes.body.data.reviews[0].final_decision.includes('Reject'), 'Review decision logged correctly');
  console.log('         Review object recorded:', JSON.stringify(docDetailRes.body.data.reviews[0]));
  assert(Boolean(docDetailRes.body.data.reviews[0].reviewer_name), 'Reviewing admin attributed');

  // TEST 14: Multi-Tenant Document Access Isolation
  console.log('\n--- TEST 14: Multi-Tenant Document Isolation ---');
  // Reliance Admin should NOT be able to view or review HDFC's uploaded document
  const crossOrgViewRes = await callApi('GET', `/api/documents/${uploadedDocId}`, null, relianceToken);
  assert(crossOrgViewRes.status === 403, 'Reliance Admin blocked from viewing HDFC document (403 Forbidden)');

  const crossOrgReviewRes = await callApi('POST', `/api/documents/${uploadedDocId}/review`, {
    review_decision: 'Accept',
    review_remarks: 'Illegal cross-org approval attempt'
  }, relianceToken);
  assert(crossOrgReviewRes.status === 403, 'Reliance Admin blocked from reviewing HDFC document (403 Forbidden)');

  // Reliance Admin document list should NOT contain HDFC document
  const relianceDocList = await callApi('GET', '/api/documents', null, relianceToken);
  const hdfcDocInReliance = relianceDocList.body.data.some(d => d.id === uploadedDocId);
  assert(!hdfcDocInReliance, 'Reliance Admin document list is isolated from HDFC documents');

  // TEST 15: Super Admin Stats Overview with Document Metrics
  console.log('\n--- TEST 15: Super Admin Stats Overview with Document Metrics ---');
  const superStatsRes = await callApi('GET', '/api/stats/overview', null, superToken);
  assert(superStatsRes.status === 200, 'Super Admin fetched stats overview');
  assert(superStatsRes.body.data.total_documents !== undefined && superStatsRes.body.data.total_documents > 0, 'Total documents metric present');
  assert(superStatsRes.body.data.total_reviews_needed !== undefined, 'Documents requiring review metric present');
  assert(superStatsRes.body.data.total_organizations > 0, 'Total organizations count accurate');

  // TEST 16: Bonafide Certificate Forensic Image Analysis (Original vs Edited)
  console.log('\n--- TEST 16: Bonafide Certificate Forensic Image Analysis ---');
  const bonafideOrigBuf = fs.readFileSync(pathMod.join(__dirname, 'sample_documents', 'bonafide_original.jpeg'));
  const bonafideEditBuf = fs.readFileSync(pathMod.join(__dirname, 'sample_documents', 'bonafide_edited.jpeg'));

  // Upload bonafide original
  const origBonafideRes = await callApi('POST', '/api/documents/upload', {
    student_id: '123456789012',
    document_category: 'Bonafide Certificate',
    document_description: 'Official UoH Bonafide Certificate (Original)',
    filename: 'bonafide_original.jpeg',
    file_type: 'image/jpeg',
    file_data_base64: bonafideOrigBuf.toString('base64')
  }, hdfcToken);
  assert(origBonafideRes.status === 200, 'Uploaded bonafide original image');
  const origBonafideAnalysis = origBonafideRes.body.data.analysis;
  assert(origBonafideAnalysis.status === 'NO_OBVIOUS_MODIFICATIONS', 'Original bonafide classified as NO_OBVIOUS_MODIFICATIONS');
  assert(origBonafideAnalysis.riskScore <= 15, `Original bonafide has low risk score (${origBonafideAnalysis.riskScore}%)`);
  assert(origBonafideAnalysis.textFindings.fontPitchType.includes('Proportional Serif'), 'Original bonafide uses Proportional Serif typography');
  assert(origBonafideAnalysis.textFindings.hasMarginOverflow === false, 'Original bonafide has no right margin overflow');
  assert(origBonafideAnalysis.structureFindings.lineCount === 4, 'Original bonafide contains 4 lines in body text');
  const origBonafideId = origBonafideRes.body.data.id;

  // Upload bonafide edited (monospace alteration)
  const editBonafideRes = await callApi('POST', '/api/documents/upload', {
    student_id: '234567890123',
    document_category: 'Bonafide Certificate',
    document_description: 'Suspected UoH Bonafide Certificate (Edited Monospace)',
    filename: 'bonafide_edited.jpeg',
    file_type: 'image/jpeg',
    file_data_base64: bonafideEditBuf.toString('base64')
  }, hdfcToken);
  assert(editBonafideRes.status === 200, 'Uploaded bonafide edited image');
  const editBonafideAnalysis = editBonafideRes.body.data.analysis;
  assert(editBonafideAnalysis.status === 'POTENTIAL_MODIFICATION_DETECTED', 'Edited bonafide correctly flagged as POTENTIAL_MODIFICATION_DETECTED');
  assert(editBonafideAnalysis.riskScore >= 80, `Edited bonafide has high risk score (${editBonafideAnalysis.riskScore}%)`);
  assert(editBonafideAnalysis.textFindings.fontPitchType.includes('Monospaced'), 'Edited bonafide detected as Monospaced Courier typography');
  assert(editBonafideAnalysis.textFindings.hasMarginOverflow === true, 'Edited bonafide detected with right margin character clipping');
  assert(editBonafideAnalysis.structureFindings.lineCount === 7, 'Edited bonafide detected with 7 fragmented lines');
  assert(editBonafideAnalysis.suspiciousRegions.length >= 4, `Detected ${editBonafideAnalysis.suspiciousRegions.length} suspicious bounding boxes`);
  const editBonafideId = editBonafideRes.body.data.id;

  // TEST 17: Side-by-Side Document Comparison API
  console.log('\n--- TEST 17: Side-by-Side Document Comparison API ---');
  const compareRes = await callApi('POST', '/api/documents/compare', {
    reference_document_id: origBonafideId,
    test_document_id: editBonafideId
  }, hdfcToken);
  assert(compareRes.status === 200 && compareRes.body.success, 'Document comparison API executed successfully');
  const comp = compareRes.body.data.comparison;
  assert(comp.comparisonVerdict === 'POTENTIAL_MODIFICATION_DETECTED', 'Comparison verdict is POTENTIAL_MODIFICATION_DETECTED');
  assert(comp.riskScore >= 80, `Comparison risk score is ${comp.riskScore}%`);
  assert(comp.differingPixelsPercentage > 2.0 && comp.differingPixelsPercentage < 5.0, `Differing pixel percentage measured accurately (${comp.differingPixelsPercentage}%)`);
  assert(comp.differingPixelsCount > 40000, `Differing pixel count measured accurately (${comp.differingPixelsCount} pixels)`);
  assert(comp.layoutDifferences.length >= 4, `Detected ${comp.layoutDifferences.length} layout discrepancies`);
  assert(comp.differingRegions.length >= 4, `Detected ${comp.differingRegions.length} highlighted difference regions`);
  console.log('         Layout discrepancies:', JSON.stringify(comp.layoutDifferences, null, 2));

  // TEST 18: Fetch Comparison History
  console.log('\n--- TEST 18: Comparison History Endpoint ---');
  const listCompRes = await callApi('GET', '/api/documents/comparisons', null, hdfcToken);
  assert(listCompRes.status === 200, 'Fetched document comparisons list');
  assert(listCompRes.body.data.length >= 1, 'Comparisons list contains recorded comparison');

  // TEST 19: Marksheet Forensic Image Analysis (marksheetOO.jpeg vs markssheetEED.jpeg)
  console.log('\n--- TEST 19: Marksheet Forensic Image Analysis (Real Test Images) ---');
  const marksheetOrigBuf = fs.readFileSync(pathMod.join(__dirname, 'sample_documents', 'marksheetOO.jpeg'));
  const marksheetTamperedBuf = fs.readFileSync(pathMod.join(__dirname, 'sample_documents', 'markssheetEED.jpeg'));

  // Upload marksheet original
  const origMarksheetRes = await callApi('POST', '/api/documents/upload', {
    student_id: '345678901234',
    document_category: 'Marksheet',
    document_description: 'University of Hyderabad Marksheet (Original Reference)',
    filename: 'marksheetOO.jpeg',
    file_type: 'image/jpeg',
    file_data_base64: marksheetOrigBuf.toString('base64')
  }, hdfcToken);
  assert(origMarksheetRes.status === 200, 'Uploaded marksheet original image (marksheetOO.jpeg)');
  const origMarksheetAnalysis = origMarksheetRes.body.data.analysis;
  assert(origMarksheetAnalysis.status === 'NO_OBVIOUS_MODIFICATIONS', 'Original marksheet classified as NO_OBVIOUS_MODIFICATIONS');
  assert(origMarksheetAnalysis.riskScore <= 15, `Original marksheet has low risk score (${origMarksheetAnalysis.riskScore}%)`);
  assert(origMarksheetAnalysis.ocrFindings.extractedTranscript.includes('UNIVERSITY OF HYDERABAD'), 'OCR extracted University of Hyderabad header');
  assert(origMarksheetAnalysis.ocrFindings.extractedTranscript.includes('MT206'), 'OCR extracted subject row MT206');
  assert(origMarksheetAnalysis.checksPassed.some(c => c.includes('Table Grid Integrity')), 'Table Grid Integrity check passed');
  assert(origMarksheetAnalysis.checksPassed.some(c => c.includes('Row Pitch Regularity')), 'Row Pitch Regularity check passed');
  const origMarksheetId = origMarksheetRes.body.data.id;

  // Upload marksheet tampered (markssheetEED.jpeg)
  const tamperedMarksheetRes = await callApi('POST', '/api/documents/upload', {
    student_id: '456789012345',
    document_category: 'Marksheet',
    document_description: 'Suspected University of Hyderabad Marksheet (Tampered Table)',
    filename: 'markssheetEED.jpeg',
    file_type: 'image/jpeg',
    file_data_base64: marksheetTamperedBuf.toString('base64')
  }, hdfcToken);
  assert(tamperedMarksheetRes.status === 200, 'Uploaded marksheet tampered image (markssheetEED.jpeg)');
  const tamperedMarksheetAnalysis = tamperedMarksheetRes.body.data.analysis;
  assert(tamperedMarksheetAnalysis.status === 'POTENTIAL_MODIFICATION_DETECTED', 'Tampered marksheet correctly flagged as POTENTIAL_MODIFICATION_DETECTED');
  assert(tamperedMarksheetAnalysis.riskScore >= 85, `Tampered marksheet has high risk score (${tamperedMarksheetAnalysis.riskScore}%)`);
  assert(tamperedMarksheetAnalysis.checksSuspicious.some(c => c.includes('Pitch Irregularity')), 'Flagged Table Row Pitch Irregularity (78px height)');
  assert(tamperedMarksheetAnalysis.checksSuspicious.some(c => c.includes('Grid Discontinuity')), 'Flagged Table Grid Discontinuity (severed column dividers)');
  assert(tamperedMarksheetAnalysis.suspiciousRegions.length >= 1, 'Detected suspicious bounding box at MT206');
  assert(tamperedMarksheetAnalysis.suspiciousRegions[0].reason.includes('MT206'), 'Bounding box pinpointed at course row MT206');
  const tamperedMarksheetId = tamperedMarksheetRes.body.data.id;

  // TEST 20: Marksheet Cross-Resolution Document Comparison
  console.log('\n--- TEST 20: Marksheet Cross-Resolution Document Comparison ---');
  const marksheetCompRes = await callApi('POST', '/api/documents/compare', {
    reference_document_id: origMarksheetId,
    test_document_id: tamperedMarksheetId
  }, hdfcToken);
  assert(marksheetCompRes.status === 200 && marksheetCompRes.body.success, 'Marksheet comparison API executed successfully');
  const mComp = marksheetCompRes.body.data.comparison;
  assert(mComp.comparisonVerdict === 'POTENTIAL_MODIFICATION_DETECTED', 'Comparison verdict is POTENTIAL_MODIFICATION_DETECTED');
  assert(mComp.riskScore >= 85, `Marksheet comparison risk score is ${mComp.riskScore}%`);
  assert(mComp.differingPixelsPercentage >= 8.0, `Differing pixel percentage measured accurately (${mComp.differingPixelsPercentage}%)`);
  assert(mComp.layoutDifferences.some(d => d.includes('pitch')), 'Layout differences report table row pitch anomaly');
  assert(mComp.layoutDifferences.some(d => d.includes('severed')), 'Layout differences report severed column dividers');
  assert(mComp.differingRegions.some(r => r.reason.includes('MT206')), 'Differing region highlights spliced MT206 row');
  console.log('         Marksheet comparison summary:', mComp.comparisonSummary);

  console.log('\n=======================================================');
  console.log(`   TEST RESULTS: ${passed} PASSED, ${failed} FAILED     `);
  console.log('=======================================================\n');

  if (failed > 0) {
    process.exit(1);
  } else {
    console.log('All backend and security tests passed successfully!\n');
  }
}

runTests().catch(err => {
  console.error('Fatal test execution error:', err);
  process.exit(1);
});
