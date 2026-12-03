const fs = require('node:fs');
const path = require('node:path');
const { analyzeDocument } = require('./documentAnalysisEngine');

const tests = [
  { name: 'marksheet_original.pdf', cat: 'Marksheet', type: 'application/pdf' },
  { name: 'marksheet_tampered.pdf', cat: 'Marksheet', type: 'application/pdf' },
  { name: 'income_certificate_original.pdf', cat: 'Income Certificate', type: 'application/pdf' },
  { name: 'income_certificate_tampered.pdf', cat: 'Income Certificate', type: 'application/pdf' },
  { name: 'fee_receipt_original.png', cat: 'Fee Receipt', type: 'image/png' },
  { name: 'fee_receipt_modified.png', cat: 'Fee Receipt', type: 'image/png' }
];

console.log('--- TESTING DOCUMENT ANALYSIS ENGINE ---');
for (const t of tests) {
  const filePath = path.join(__dirname, 'sample_documents', t.name);
  const buf = fs.readFileSync(filePath);
  const res = analyzeDocument(buf, t.name, t.type, t.cat);
  console.log(`File: ${t.name.padEnd(32)} Status: ${res.status.padEnd(32)} Risk: ${(res.riskScore + '%').padEnd(6)} Regions: ${res.suspiciousRegions.length}`);
}
