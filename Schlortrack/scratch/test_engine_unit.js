const fs = require('fs');
const path = require('path');
const { analyzeDocument, compareDocuments } = require('../documentAnalysisEngine');

async function run() {
  console.log('=== TEST 1: Original Bonafide Image ===');
  const origBuf = fs.readFileSync(path.join(__dirname, '..', 'sample_documents', 'bonafide_original.jpeg'));
  const origRes = analyzeDocument(origBuf, 'bonafide_original.jpeg', 'image/jpeg', 'Bonafide Certificate');
  console.log('Status:', origRes.status);
  console.log('Risk Score:', origRes.riskScore);
  console.log('Lines:', origRes.structureFindings.lineCount);
  console.log('Font:', origRes.textFindings.fontPitchType);
  console.log('Margin Overflow:', origRes.textFindings.hasMarginOverflow);
  console.log('Suspicious Regions:', origRes.suspiciousRegions.length);
  console.log('Checks Passed:', origRes.checksPassed);
  console.log('Checks Suspicious:', origRes.checksSuspicious);
  console.log('OCR Transcript:\n', origRes.ocrFindings.extractedTranscript);

  console.log('\n=== TEST 2: Edited Bonafide Image ===');
  const editBuf = fs.readFileSync(path.join(__dirname, '..', 'sample_documents', 'bonafide_edited.jpeg'));
  const editRes = analyzeDocument(editBuf, 'bonafide_edited.jpeg', 'image/jpeg', 'Bonafide Certificate');
  console.log('Status:', editRes.status);
  console.log('Risk Score:', editRes.riskScore);
  console.log('Lines:', editRes.structureFindings.lineCount);
  console.log('Font:', editRes.textFindings.fontPitchType);
  console.log('Margin Overflow:', editRes.textFindings.hasMarginOverflow);
  console.log('Suspicious Regions:', editRes.suspiciousRegions.length);
  console.log('Checks Passed:', editRes.checksPassed);
  console.log('Checks Suspicious:', editRes.checksSuspicious);
  console.log('Suspicious Box 1:', editRes.suspiciousRegions[0]);
  console.log('OCR Transcript:\n', editRes.ocrFindings.extractedTranscript);

  console.log('\n=== TEST 3: Corrupt File Buffer ===');
  const corruptBuf = Buffer.from('NOT_A_VALID_JPEG_HEADER_RANDOM_CORRUPT_BYTES_XYZ1234567890');
  const corruptRes = analyzeDocument(corruptBuf, 'corrupt.jpg', 'image/jpeg', 'Bonafide Certificate');
  console.log('Corrupt Status:', corruptRes.status);
  console.log('Corrupt Risk Score:', corruptRes.riskScore);
  console.log('Corrupt Findings:', corruptRes.overallFindings);

  console.log('\n=== TEST 4: Two-Document Comparison (Original vs Edited) ===');
  const refPath = path.join(__dirname, '..', 'sample_documents', 'bonafide_original.jpeg');
  const testPath = path.join(__dirname, '..', 'sample_documents', 'bonafide_edited.jpeg');
  const compRes = compareDocuments(refPath, testPath);
  console.log('Comparison Verdict:', compRes.comparisonVerdict);
  console.log('Differing Pixels %:', compRes.differingPixelsPercentage);
  console.log('Risk Score:', compRes.riskScore);
  console.log('Layout Differences:', compRes.layoutDifferences);
  console.log('Summary:', compRes.comparisonSummary);
  console.log('Differing Regions Count:', compRes.differingRegions.length);
}

run().catch(console.error);
