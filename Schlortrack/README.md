# ScholarTrack: Centralized Scholarship Verification and Management System

[![Status](https://img.shields.io/badge/Status-Complete-success.svg)](#)
[![System](https://img.shields.io/badge/Portal-Government%20%2F%20Banking%20Grade-blue.svg)](#)
[![Security](https://img.shields.io/badge/Access-Admins%20Only%20(No%20Students)-red.svg)](#)
[![Document Checker](https://img.shields.io/badge/AI--Assisted-Document%20Authenticity%20Checker-indigo.svg)](#)
[![Automated Tests](https://img.shields.io/badge/Automated%20Tests-70%20Passed%20(0%20Failed)-brightgreen.svg)](#)

**ScholarTrack** is an enterprise-grade, centralized web platform engineered specifically for scholarship authorities, state departments, corporate CSR foundations, and financial institutions to eliminate duplicate scholarship allocations and detect potentially modified or tampered supporting documents.

In contemporary scholarship disbursement, students sometimes conceal pre-existing awards to draw duplicate funding from multiple independent agencies, depriving other economically deserving candidates of critical financial assistance. Furthermore, digital submissions are vulnerable to image and PDF alterations (e.g. altered marks, revised annual income figures, modified fee receipts).

ScholarTrack addresses both challenges:
1. **Centralized Scholarship Verification:** Instant cross-organization deduplication checks comparing records strictly within standardized education levels, with built-in educational progression support (e.g. UG to PG advancement).
2. **AI-Assisted Document Authenticity Checker:** Multi-layered forensic analysis pipeline for academic marksheet, income certificates, caste certificates, and fee receipts to detect structural revisions, metadata tampering, font anomalies, and image manipulation.

> **Access Policy:** This platform is strictly designed for authorized administrators. Students do **not** have accounts, self-registration, or portal access.

---

## 1. System Roles & Access Boundaries

The system enforces strict Role-Based Access Control (RBAC) with complete multi-tenant isolation:

### A. Super Admin (Central Platform Oversight)
- **Primary Responsibility:** Controls platform governance, oversees nationwide scholarship metrics, and provisions organization administrator accounts.
- **Role Restrictions (Updated):** Super Admins **cannot** verify individual students or add scholarship records (these are strictly operational tasks reserved for Organization Admins).
- **Sidebar Navigation:**
  1. `Dashboard` (Nationwide metrics & multi-organization trends)
  2. `Manage Admin Accounts` (View, toggle status, and delete administrators)
  3. `Add Organization Admin` (Provision accounts with **manual organization name entry**)
  4. `Organizations` (Directory of all registered private/government scholarship bodies)
  5. `Scholarship Overview` (Consolidated records across all participating organizations)
  6. `Activity Logs` (Centralized audit trail of all verification queries and administrative events)
  7. `Logout`
- **Dashboard Metrics (8 Key Cards):**
  - Total Organizations
  - Total Organization Admins
  - Total Student Records
  - Total Scholarship Selections
  - Total Verification Checks
  - Possible Duplicate Scholarship Cases
  - Total Documents Uploaded
  - Documents Requiring Review

### B. Organization Admin (Operational Verification Officer)
- **Primary Responsibility:** Manages scholarship awards for their designated organization (e.g. Reliance Foundation, HDFC Bank, Sitaram Jindal Foundation), executes real-time applicant deduplication checks, uploads documents for forensic screening, and makes final scholarship award decisions.
- **Tenant Isolation:** Org Admins can **only** view, edit, and delete their own organization's records and uploaded documents. All cross-tenant modifications are strictly blocked (`403 Forbidden`).
- **Sidebar Navigation:**
  1. `Dashboard` (Organization-specific performance metrics)
  2. `Verify Student` (12-digit fictional test ID search with duplicate warnings)
  3. `Add Scholarship Record` (Register awardees into the centralized database)
  4. `Scholarship Records` (View and manage organization-specific awardees)
  5. `Verification History` (Audit log of all checks executed by this organization)
  6. `Document Verification` (Upload documents or load 1-click test fixtures for forensic screening)
  7. `Document Analysis Reports` (Repository of forensic analysis reports and review history)
  8. `Reports` (Statistical analytics & exportable summaries)
  9. `Logout`
- **Dashboard Metrics (8 Key Cards):**
  - Total Students Recorded
  - Total Scholarship Selections
  - Total Verification Checks
  - Possible Duplicate Cases Detected
  - Total Documents Uploaded
  - Documents Analysed
  - Potentially Modified Documents
  - Documents Awaiting Review

---

## 2. Seeded Demonstration Credentials

For evaluation, presentations, and testing, the following accounts and data are pre-seeded in the database:

| Role | Username | Password | Organization / Scope |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `superadmin` | `Admin@123` | Central Oversight Authority (Full System Control) |
| **Org Admin** | `hdfc_admin` | `Hdfc@123` | HDFC Bank Scholarship |
| **Org Admin** | `reliance_admin` | `Reliance@123` | Reliance Foundation |
| **Org Admin** | `jindal_admin` | `Jindal@123` | Sitaram Jindal Foundation |

*(Note: The login page features **1-Click Demo Fill buttons** for instant, frictionless login during presentations.)*

---

## 3. Dynamic Organization Admin Provisioning (Manual Entry)

In accordance with system specifications, the Super Admin creation form (`Manage Admin Accounts → Add Organization Admin`) replaces the rigid dropdown with a **Manual Text Input Field**:

- **Field Label:** `Scholarship Organization Name`
- **Placeholder:** `Enter scholarship organization name`
- **Intelligent Creation Logic:**
  - Case-insensitive search on the `organizations` database.
  - If the organization already exists, the newly created admin is automatically linked to it.
  - If it is a new organization (e.g. *Tata Capital*, *Government Scholarship Department*, *Adani Foundation*), the system dynamically creates a new organization record, assigns an auto-generated unique code, and links the administrator immediately.

---

## 4. Verification Logic & Educational Progression

The core verification engine checks applicants using a **12-digit fictional test Identification Number** across **four strict educational categories**:
1. `Class 1 to Class 10`
2. `Class 11 to Class 12`
3. `Undergraduate (UG)`
4. `Postgraduate (PG)`

### Verification Scenarios:
1. **Duplicate Beneficiary in Same Tier (High Alert):**
   - **Student ID:** `123456789012` | **Level Checked:** `Undergraduate (UG)`
   - **Result:** **"⚠️ Existing Scholarship Record Found"**
   - Displays conflicting scholarship organization (**Reliance Foundation**), scheme name, award amount, and academic year.
   - Highlights that under centralized anti-duplication guidelines, an active scholarship at the same level requires administrator discretion before approval.
2. **Legitimate Educational Progression (Non-Blocking):**
   - **Student ID:** `123456789012` | **Level Checked:** `Postgraduate (PG)`
   - **Result:** **"✅ No Duplicate Found for Postgraduate (PG) - Eligible for Level Progression"**
   - System recognizes that prior undergraduate scholarships from Reliance do **not** block postgraduate applications. The prior UG grant is displayed purely as **Informational Academic History**.
3. **Clean Applicant:**
   - **Student ID:** `777788889999` (or any new 12-digit ID)
   - **Result:** **"✅ Verified Clean - No Existing Scholarship Records Found"**

---

## 5. AI-Assisted Document Authenticity Checker

The Document Authenticity Checker provides a structured, forensic pipeline to assist administrators in inspecting supporting scholarship documents:

### Supported Document Categories (7 Standardized Classes)
1. `Marksheet` (Academic score cards, university grade sheets)
2. `Income Certificate` (Tahasildar / Revenue department certificates)
3. `Caste Certificate` (Category eligibility certificates)
4. `Study Certificate` (Current institution enrollment proof)
5. `Bonafide Certificate` (College bonafide records)
6. `Fee Receipt` (Institutional tuition payment receipts)
7. `Other Supporting Documents` (Requires a custom description note)

### Supported File Formats
- **PDF Documents:** `.pdf` (Vector and raster elements, metadata, xref revisions)
- **Image Scans:** `.jpg`, `.jpeg`, `.png` (Up to 10 MB per file)

### Multi-Stage Forensic Inspection Pipeline
The engine executes real forensic checks (no hardcoded responses or simulated random numbers):
1. **PDF Metadata Analysis:** Inspects `/Producer`, `/Creator`, and editing software strings for graphic tools (`Photoshop`, `Canva`, `GIMP`, `Illustrator`, `iLovePDF`, `PDFescape`, `Sejda`). Cross-checks creation date vs modification date.
2. **Structural & Revision Analysis:** Analyzes incremental byte updates (`%%EOF`), cross-reference table counts, and `/Annots` modification streams indicating post-issuance edits.
3. **Text & Font Consistency:** Detects multiple discordant embedded fonts (`/Font` subsets), character spacing variance, and arithmetic cross-check failures (e.g. GPA calculations vs subject totals).
4. **Visual Quality & Scanned OCR Check:** Evaluates document resolution, compression artifacts, and high-frequency noise around text characters.
5. **Image Forensics:** Inspects EXIF metadata tags, software markers, and color depth patterns.
6. **Modular AI/ML Architecture Hook:** Integrates a statistical feature vector extraction layer (`metadata_risk_weight`, `structure_revision_count`, `text_anomaly_score`, `file_size_normalized`) prepared for modular neural network inference, clearly presented to the user with transparent confidence metrics.

### Three-Tier Result Classification
- **`NO_OBVIOUS_MODIFICATIONS` (Emerald Green):** No suspicious editing signatures or structural revisions detected.
- **`POTENTIAL_MODIFICATION_DETECTED` (Amber / Crimson):** High risk score (≥ 35) or presence of high-severity tampering signatures (e.g. graphic editor metadata, incremental edits over grade tables).
- **`UNABLE_TO_ANALYSE` (Muted Grey):** Severely corrupted or unreadable document stream.

### Interactive Review & Decision System
- **Suspicious Region Highlighting:** Interactive document viewer renders numbered bounding boxes (`.suspicious-box`) over affected coordinates (e.g. grade table modifications, altered income figures) with zoom controls (50% to 200%) and draggable panning.
- **Side-by-Side Comparison:** Compare uploaded documents with original reference templates side-by-side.
- **Administrator Final Decision:** The system provides decision support; the final verdict belongs to the administrator:
  - `Accept Document`
  - `Request Further Verification`
  - `Reject Document`
  - `Mark as Pending Review`
  - Required remarks field persists with administrator attribution in the permanent audit trail.

---

## 6. How to Run the Website

### Prerequisites
- Node.js (v18+ or v24 native)
- No external `npm install` required! ScholarTrack runs with zero external dependencies, leveraging native Node.js HTTP and `node:sqlite`.

### Launch Server
Open a terminal in the project directory:
```powershell
node server.js
```
*(Or double-click `run.bat` on Windows)*

The server starts on port `5000`:
```
=====================================================
  ScholarTrack - Scholarship Verification System     
=====================================================
  Portal URL : http://localhost:5000
  Database   : scholartrack.db (SQLite WAL Mode)
  Uploads    : ./uploads
=====================================================
```

### Access in Browser
Navigate to **[http://localhost:5000](http://localhost:5000)** in any modern web browser.

---

## 7. Running the Automated Test Suite

ScholarTrack includes an exhaustive automated verification test suite verifying all 15 operational requirements:

```powershell
node test.js
```

### Verification Coverage:
- **Test 1:** Super Admin login & invalid credential rejection
- **Test 2:** Super Admin creates organization admin
- **Test 3:** Organization Admin login & role verification
- **Test 4:** Adding scholarship records & 12-digit ID validation
- **Test 5:** Duplicate scholarship verification & red warning banner
- **Test 6:** UG-to-PG progression logic (non-blocking legitimate advancement)
- **Test 7:** Multi-tenant record isolation (403 Forbidden on cross-org edits/deletions)
- **Test 8:** Admin account deactivation and deletion
- **Test 9:** Super Admin role restrictions (blocked from verifying students and adding records)
- **Test 10:** Manual organization name provisioning (dynamic creation & deduplication)
- **Test 11:** Document upload validation (12-digit student ID, 7 categories, file type constraints)
- **Test 12:** Forensic Document Analysis Pipeline (identifying tampered vs authentic documents)
- **Test 13:** Administrator final review decision recording and audit persistence
- **Test 14:** Multi-tenant document isolation (cross-tenant document access blocked)
- **Test 15:** Super Admin stats overview with document metrics

**Current Suite Status:** `70 PASSED, 0 FAILED`.

---

## 8. Step-by-Step Demonstration Walkthrough

### Part A: Super Admin Modifications & Manual Org Provisioning
1. Open `http://localhost:5000`.
2. Click **"👑 Super Admin"** → **"Sign In to Portal"**.
3. **Verify Restrictions:** Notice that the Super Admin sidebar does **not** contain "Verify Student" or "Add Record".
4. **Inspect Dashboard Metrics:** Observe the 8 nationwide summary cards (including Total Documents Uploaded and Documents Requiring Review).
5. **Test Manual Organization Entry:**
   - In the sidebar, click **"Add Organization Admin"**.
   - Note the manual text field: **"Scholarship Organization Name"**.
   - Enter:
     - Admin Name: `Sunita Sharma`
     - Email: `sunita@tatacapital.org`
     - Username: `tata_admin`
     - Password: `Password@123`
     - Confirm Password: `Password@123`
     - Scholarship Organization Name: `Tata Capital Scholarship`
   - Click **"Create Administrator Account"**.
   - Go to **"Organizations"** in the sidebar: observe that `Tata Capital Scholarship` was dynamically registered and linked!

### Part B: Organization Admin Deduplication & Progression
1. Click **"Logout"** in the top navigation bar.
2. Click **"🏢 HDFC Admin"** → **"Sign In to Portal"**.
3. **Test Duplicate Verification:**
   - Click **"Verify Student"** in the sidebar.
   - Click the preset chip: **`⚠️ Test UG Duplicate (123456789012 - UG)`**.
   - Click **"Verify Student Record"**.
   - Observe the **Amber/Red Alert** showing the pre-existing award from **Reliance Foundation**.
4. **Test UG-to-PG Progression:**
   - Click the preset chip: **`✅ Test UG to PG Progression (123456789012 - PG)`**.
   - Click **"Verify Student Record"**.
   - Observe the **Green Banner**: No duplicate found; prior UG scholarship is cataloged as informational academic advancement.

### Part C: Document Authenticity Screening & Review
1. While logged in as Org Admin, click **"Document Verification"** in the sidebar.
2. Under **"Quick Test Fixtures"**, click **`⚠️ Tampered Marksheet (PDF)`**:
   - The form automatically loads `marksheet_tampered.pdf` and populates the 12-digit student test ID.
3. Click **"Upload & Run Forensic Analysis"**.
4. Observe the **Detailed Forensic Analysis Report**:
   - **Risk Gauge:** High risk detected (Crimson badge `POTENTIAL_MODIFICATION_DETECTED`).
   - **Interactive Document Preview:** Numbered red boxes highlighting altered marks and incremental updates. Use the `+` / `-` zoom controls to inspect details.
   - **Forensic Breakdown Cards:** View specific findings for Metadata, Structure Revisions, Font Consistency, Visual OCR, Image Forensics, and Modular AI/ML layer.
5. **Record Administrator Final Review:**
   - In the review card at the bottom, select **"Reject Document"**.
   - Enter remarks: *"Marks discrepancy confirmed with university records."*
   - Click **"Submit Final Review Decision"**.
   - Notice the status updates to `REJECTED` and is permanently recorded in the audit history.
6. Click **"Document Analysis Reports"** in the sidebar to view the full directory of screened documents with filtering and search.
7. Click **"Side-by-Side Compare"** to inspect the original template alongside the modified submission.
