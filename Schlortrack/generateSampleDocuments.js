/**
 * ScholarTrack - Sample Document Generator
 * Generates valid PDF and image documents for testing document authenticity checks
 */
const fs = require('node:fs');
const path = require('node:path');

const SAMPLE_DIR = path.join(__dirname, 'sample_documents');
if (!fs.existsSync(SAMPLE_DIR)) {
  fs.mkdirSync(SAMPLE_DIR, { recursive: true });
}

/**
 * Helper to build a minimal valid PDF with custom metadata and text content
 */
function createPdfBuffer({ title, author, creator, producer, creationDate, modDate, contentLines, hasIncrementalUpdate = false }) {
  const cDate = creationDate || 'D:20250610103000+05\'30\'';
  const mDate = modDate || cDate;

  // Stream text
  let streamText = 'BT\n/F1 14 Tf\n50 720 Td\n';
  contentLines.forEach((line, idx) => {
    if (idx > 0) streamText += `0 -24 Td\n`;
    // escape parentheses
    const safeLine = line.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
    streamText += `(${safeLine}) Tj\n`;
  });
  streamText += 'ET\n';

  const streamLen = Buffer.byteLength(streamText, 'utf8');

  let body = `%PDF-1.4\n`;
  const offsets = [];

  function addObj(str) {
    offsets.push(Buffer.byteLength(body, 'utf8'));
    body += str;
  }

  // Obj 1: Catalog
  addObj(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`);

  // Obj 2: Pages
  addObj(`2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n`);

  // Obj 3: Page
  addObj(`3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n`);

  // Obj 4: Contents Stream
  addObj(`4 0 obj\n<< /Length ${streamLen} >>\nstream\n${streamText}endstream\nendobj\n`);

  // Obj 5: Font
  addObj(`5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`);

  // Obj 6: Info
  addObj(`6 0 obj\n<< /Title (${title}) /Author (${author}) /Creator (${creator}) /Producer (${producer}) /CreationDate (${cDate}) /ModDate (${mDate}) >>\nendobj\n`);

  const xrefOffset = Buffer.byteLength(body, 'utf8');
  body += `xref\n0 7\n0000000000 65535 f \n`;
  for (let i = 0; i < offsets.length; i++) {
    const offStr = String(offsets[i]).padStart(10, '0');
    body += `${offStr} 00000 n \n`;
  }

  body += `trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  if (hasIncrementalUpdate) {
    // Append an incremental update (simulating modification in a PDF editor)
    const updateOffset = Buffer.byteLength(body, 'utf8');
    const updateText = 'BT\n/F1 16 Tf\n50 500 Td\n(MODIFIED: Total Marks Changed from 340 to 485) Tj\nET\n';
    const updateLen = Buffer.byteLength(updateText, 'utf8');

    const obj7Offset = Buffer.byteLength(body, 'utf8');
    body += `7 0 obj\n<< /Length ${updateLen} >>\nstream\n${updateText}endstream\nendobj\n`;

    const obj8Offset = Buffer.byteLength(body, 'utf8');
    body += `8 0 obj\n<< /Title (${title} [Modified]) /Author (PDF Editor User) /Creator (WPS Office PDF Editor) /Producer (iTextSharp / Modified via Acrobat) /CreationDate (${cDate}) /ModDate (D:20261115164500+05\'30\') >>\nendobj\n`;

    const secondXrefOffset = Buffer.byteLength(body, 'utf8');
    body += `xref\n0 1\n0000000000 65535 f \n7 2\n${String(obj7Offset).padStart(10, '0')} 00000 n \n${String(obj8Offset).padStart(10, '0')} 00000 n \n`;
    body += `trailer\n<< /Size 9 /Root 1 0 R /Info 8 0 R /Prev ${xrefOffset} >>\nstartxref\n${secondXrefOffset}\n%%EOF\n`;
  }

  return Buffer.from(body, 'utf8');
}

/**
 * Generate 1x1 or sample PNG buffer with text metadata
 */
function createSamplePngBuffer(isTampered = false) {
  // Minimal valid 100x100 PNG with header, IHDR, IDAT, and tEXt chunks
  const signature = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);

  // IHDR chunk (width=200, height=100, bit depth=8, color type=2 (RGB))
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(200, 0);
  ihdrData.writeUInt32BE(100, 4);
  ihdrData[8] = 8; // bit depth
  ihdrData[9] = 2; // RGB
  ihdrData[10] = 0; // compression
  ihdrData[11] = 0; // filter
  ihdrData[12] = 0; // interlace

  function makeChunk(type, data) {
    const len = data.length;
    const buf = Buffer.alloc(8 + len + 4);
    buf.writeUInt32BE(len, 0);
    buf.write(type, 4, 4, 'ascii');
    data.copy(buf, 8);
    // CRC placeholder (standard minimal test)
    buf.writeUInt32BE(0x12345678, 8 + len);
    return buf;
  }

  const ihdrChunk = makeChunk('IHDR', ihdrData);

  // tEXt chunk with software tag
  const softwareTag = isTampered ? 'Software\0Adobe Photoshop CC 2024 (Windows)' : 'Software\0Government Treasury Billing System v3.2';
  const textChunk = makeChunk('tEXt', Buffer.from(softwareTag, 'latin1'));

  // Minimal dummy IDAT (uncompressed raw stream)
  const zlibHeader = Buffer.from([0x78, 0x9C, 0x63, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01]);
  const idatChunk = makeChunk('IDAT', zlibHeader);

  // IEND chunk
  const iendChunk = makeChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdrChunk, textChunk, idatChunk, iendChunk]);
}

function generateAllSamples() {
  console.log('[Sample Generator] Generating demonstration test documents...');

  // 1. Original Marksheet (Clean)
  const originalMarksheet = createPdfBuffer({
    title: 'Semester 4 Grade Sheet - B.Tech Computer Science',
    author: 'State Technical Examination Board',
    creator: 'University ERP Examination Portal',
    producer: 'Apache FOP Version 2.8 / Official Digital Certification',
    creationDate: 'D:20240715100000+05\'30\'',
    modDate: 'D:20240715100000+05\'30\'',
    contentLines: [
      'STATE TECHNICAL UNIVERSITY - OFFICIAL TRANSCRIPT',
      'Student Name: Aarav Sharma   |   Roll No: 2022-CSE-042',
      'Course: B.Tech Computer Science & Engineering',
      'Academic Semester: IV (Spring 2024)',
      '----------------------------------------------------------------',
      'Subject Code   Subject Name              Max Marks   Obtained',
      'CS401          Data Structures & Alg.    100         86',
      'CS402          Database Management       100         82',
      'CS403          Operating Systems         100         88',
      'CS404          Discrete Mathematics      100         84',
      '----------------------------------------------------------------',
      'Total Marks: 340 / 400     Percentage: 85.0%    Status: PASSED',
      'Issued on: 15-July-2024    Controller of Examinations'
    ],
    hasIncrementalUpdate: false
  });
  fs.writeFileSync(path.join(SAMPLE_DIR, 'marksheet_original.pdf'), originalMarksheet);

  // 2. Tampered Marksheet (Altered marks + Incremental update in WPS Office)
  const tamperedMarksheet = createPdfBuffer({
    title: 'Semester 4 Grade Sheet - B.Tech Computer Science',
    author: 'State Technical Examination Board',
    creator: 'University ERP Examination Portal',
    producer: 'Apache FOP Version 2.8',
    creationDate: 'D:20240715100000+05\'30\'',
    modDate: 'D:20261115164500+05\'30\'', // 2 years later!
    contentLines: [
      'STATE TECHNICAL UNIVERSITY - OFFICIAL TRANSCRIPT',
      'Student Name: Aarav Sharma   |   Roll No: 2022-CSE-042',
      'Course: B.Tech Computer Science & Engineering',
      'Academic Semester: IV (Spring 2024)',
      '----------------------------------------------------------------',
      'Subject Code   Subject Name              Max Marks   Obtained',
      'CS401          Data Structures & Alg.    100         98', // Altered
      'CS402          Database Management       100         96', // Altered
      'CS403          Operating Systems         100         97', // Altered
      'CS404          Discrete Mathematics      100         94', // Altered
      '----------------------------------------------------------------',
      'Total Marks: 485 / 500     Percentage: 97.0%    Status: PASSED',
      'Issued on: 15-July-2024    Controller of Examinations'
    ],
    hasIncrementalUpdate: true
  });
  fs.writeFileSync(path.join(SAMPLE_DIR, 'marksheet_tampered.pdf'), tamperedMarksheet);

  // 3. Original Income Certificate (Clean)
  const originalIncome = createPdfBuffer({
    title: 'Revenue Department - Annual Income Certificate',
    author: 'Tahsildar Office Revenue Department',
    creator: 'National e-District Portal (NIC)',
    producer: 'National Informatics Centre / e-Governance Portal',
    creationDate: 'D:20250420091500+05\'30\'',
    modDate: 'D:20250420091500+05\'30\'',
    contentLines: [
      'GOVERNMENT OF MAHARASHTRA - REVENUE DEPARTMENT',
      'OFFICE OF THE TAHSILDAR & EXECUTIVE MAGISTRATE',
      'INCOME CERTIFICATE (FOR SCHOLARSHIP PURPOSES)',
      'Certificate No: REV/2025/INC/894120',
      '----------------------------------------------------------------',
      'This is to certify that Shri/Kum: Aarav Sharma',
      'Father Name: Rajesh Sharma, Resident of: Mumbai Suburban',
      'Annual family income from all sources is Rs. 1,80,000/-',
      '(Rupees One Lakh Eighty Thousand Only)',
      '----------------------------------------------------------------',
      'Valid for Academic Year: 2025-2026',
      'Digitally Signed by: Tahsildar, Division IV'
    ],
    hasIncrementalUpdate: false
  });
  fs.writeFileSync(path.join(SAMPLE_DIR, 'income_certificate_original.pdf'), originalIncome);

  // 4. Tampered Income Certificate (Created via Canva / LibreOffice with modified income)
  const tamperedIncome = createPdfBuffer({
    title: 'Income Certificate',
    author: 'Unknown User',
    creator: 'Canva Design Platform',
    producer: 'Skia/PDF m120 / Canva Export',
    creationDate: 'D:20261012142200+05\'30\'',
    modDate: 'D:20261012142500+05\'30\'',
    contentLines: [
      'GOVERNMENT OF MAHARASHTRA - REVENUE DEPARTMENT',
      'OFFICE OF THE TAHSILDAR & EXECUTIVE MAGISTRATE',
      'INCOME CERTIFICATE (FOR SCHOLARSHIP PURPOSES)',
      'Certificate No: REV/2025/INC/894120',
      '----------------------------------------------------------------',
      'This is to certify that Shri/Kum: Aarav Sharma',
      'Father Name: Rajesh Sharma, Resident of: Mumbai Suburban',
      'Annual family income from all sources is Rs. 45,000/-', // Suspiciously low!
      '(Rupees Forty Five Thousand Only)',
      '----------------------------------------------------------------',
      'Valid for Academic Year: 2025-2026',
      'Digitally Signed by: Tahsildar'
    ],
    hasIncrementalUpdate: false
  });
  fs.writeFileSync(path.join(SAMPLE_DIR, 'income_certificate_tampered.pdf'), tamperedIncome);

  // 5. Original Fee Receipt (PNG)
  const originalFeeReceipt = createSamplePngBuffer(false);
  fs.writeFileSync(path.join(SAMPLE_DIR, 'fee_receipt_original.png'), originalFeeReceipt);

  // 6. Modified Fee Receipt (PNG with Photoshop Exif tag)
  const modifiedFeeReceipt = createSamplePngBuffer(true);
  fs.writeFileSync(path.join(SAMPLE_DIR, 'fee_receipt_modified.png'), modifiedFeeReceipt);

  console.log('[Sample Generator] All 6 sample test fixtures generated successfully in sample_documents/.');
}

generateAllSamples();
