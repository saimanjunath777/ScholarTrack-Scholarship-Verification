# ScholarTrack
### Centralized Scholarship Verification and Document Checking System

ScholarTrack is a web-based scholarship administration system designed to help authorized scholarship administrators verify existing scholarship records and review supporting documents in one centralized platform.

The main objective is to support fair scholarship distribution, reduce possible misuse of scholarship benefits, and help administrators make informed decisions.

## 1. Problem Statement

Students may apply for scholarships from multiple government and private organizations without disclosing their existing scholarship details.

This can result in multiple scholarship benefits being received by the same student, while other deserving students may miss financial assistance.

Additionally, administrators need to inspect supporting documents to identify possible signs of modification.

ScholarTrack provides a centralized platform to support these verification activities.

## 2. Main Objectives

- Centralize scholarship record verification.
- Identify existing scholarship records at the same education level.
- Help administrators review possible duplicate scholarship selections.
- Provide document analysis for possible modification indicators.
- Improve the scholarship verification workflow.
- Support transparent and informed administrative decisions.

## 3. User Roles

### Super Admin
- Manage organization administrator accounts.
- Create and manage administrator access.
- View centralized administration information.
- Manage administrator account status.

### Organization Admin
- Manage scholarship records.
- Verify student scholarship information.
- Upload supporting documents.
- Review document analysis results.
- Record administrative review decisions.

**Note:** ScholarTrack is an administrator-only application. It does not provide student login or student registration.

## 4. Main Features

### Scholarship Verification
- Search scholarship records using a fictional 12-digit test identifier.
- Check records according to education level.
- Identify existing active or selected scholarship records at the same level.
- Display relevant verification information to administrators.

### Education-Level Classification
- Class 1–10
- Class 11–12
- Undergraduate (UG)
- Postgraduate (PG)

### Document Checking
Supported document categories include:

- Marksheet
- Income Certificate
- Caste Certificate
- Study Certificate
- Bonafide Certificate
- Fee Receipt
- Other Supporting Documents

The document analysis module examines available document information and reports possible modification indicators for administrator review.

**Important:** Analysis results are indicators for further inspection, not proof that a document is genuine or fraudulent. The final decision remains with the administrator.

## 5. Technology Stack

| Component | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Backend | Node.js |
| Database | SQLite |
| Authentication | JavaScript-based authentication and sessions |
| Document Analysis | JavaScript document analysis module |
| Image Forensics | C# |
| Development Environment | Visual Studio Code / Windows |

## 6. Project Structure

```text
ScholarTrack/
│
├── Schlortrack/
│   ├── public/
│   │   ├── css/
│   │   │   └── style.css
│   │   ├── js/
│   │   │   └── app.js
│   │   └── index.html
│   │
│   ├── server.js
│   ├── apiRoutes.js
│   ├── auth.js
│   ├── database.js
│   ├── documentAnalysisEngine.js
│   ├── ImageForensicEngine.cs
│   ├── imageForensicWorker.ps1
│   ├── package.json
│   ├── run.bat
│   └── README.md
│
├── Documentation/
│   ├── Project_Presentation.pptx
│   ├── HCI_Term_Paper.pdf
│   └── Code_Execution_Documentation.pdf
│
└── README.md
```

## 7. Software Requirements

- Windows 10 or Windows 11
- Node.js v22 or compatible version
- Google Chrome, Microsoft Edge, or another modern browser
- Visual Studio Code (recommended)
- Command Prompt or PowerShell

The supplied project uses Node.js built-in SQLite support and does not require external npm packages according to its package configuration.

## 8. How to Run the Project

**Step 1: Clone the repository**

```bash
git clone https://github.com/saimanjunath777/ScholarTrack-Scholarship-Verification.git
```

**Step 2: Open the project folder**

Open the cloned repository and navigate to:

```text
Schlortrack
```

**Step 3: Start the application**

Open Command Prompt or PowerShell inside the `Schlortrack` folder.

Run:

```bash
node server.js
```

Alternatively, on Windows, run:

```text
run.bat
```

**Step 4: Open the website**

Open your browser and visit:

```text
http://localhost:5000
```

Keep the terminal running while using the application.

## 9. Human-Computer Interaction (HCI) Principles

ScholarTrack demonstrates important HCI principles:

- **Simplicity:** Clear and understandable interface.
- **Visibility of System Status:** Displays relevant system information and verification results.
- **Feedback:** Provides responses to administrator actions.
- **Error Prevention:** Helps reduce incorrect data entry.
- **Consistency:** Maintains a consistent interface across pages.
- **User Control:** Administrators remain responsible for final decisions.
- **Recognition Rather Than Recall:** Uses visible options and categories.
- **Accessibility:** Aims to provide a readable and understandable interface.
- **Cognitive Load Reduction:** Organizes administrative tasks into manageable sections.

## 10. Privacy and Security

- Use fictional student identifiers for demonstrations.
- Do not publish real student certificates or personal information.
- Do not publish passwords, secret keys, or production database files.
- Use secure credentials for any real deployment.
- Restrict access to uploaded documents.
- Do not treat automated document analysis as a final authenticity decision.

## 11. Project Documentation

The repository includes supporting academic documents:

- HCI Project Presentation
- HCI Term Paper
- Project Work with Code
- Code Execution Documentation

## 12. Future Enhancements

- Improved document analysis and reporting.
- Enhanced security and access control.
- More comprehensive automated testing.
- Improved document comparison features.
- Additional reporting and analytics.

## 13. Conclusion

ScholarTrack brings scholarship record verification and supporting-document review into one centralized administrative platform. It aims to support scholarship administrators, improve the verification process, and encourage fair distribution of scholarship benefits.

---

**Project:** ScholarTrack  
**Domain:** Education Technology (i.mTech)  
**Subject:** Human-Computer Interaction (HCI)  
**Developed by:** R. Sai Manjunath  
**Semester:** 5th Semester
