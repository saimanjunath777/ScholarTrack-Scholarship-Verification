const { execFile } = require('child_process');
const path = require('path');

function runForensicWorker(args) {
  return new Promise((resolve, reject) => {
    const workerScript = path.join(__dirname, '..', 'imageForensicWorker.ps1');
    const psArgs = [
      '-NoProfile',
      '-ExecutionPolicy', 'Bypass',
      '-File', workerScript,
      ...args
    ];

    execFile('powershell.exe', psArgs, { maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        return reject(new Error(stderr || err.message));
      }
      try {
        const parsed = JSON.parse(stdout.trim());
        resolve(parsed);
      } catch (e) {
        reject(new Error('Failed to parse worker output: ' + stdout));
      }
    });
  });
}

async function test() {
  const originalPath = path.join(__dirname, '..', 'sample_documents', 'bonafide_original.jpeg');
  const editedPath = path.join(__dirname, '..', 'sample_documents', 'bonafide_edited.jpeg');

  console.log('--- 1. Single Analysis: Original ---');
  const resOrig = await runForensicWorker(['-Action', 'analyze', '-ImagePath', originalPath]);
  console.log('Original status:', resOrig.authenticityStatus, 'Risk:', resOrig.riskScore, 'Lines:', resOrig.lineCount, 'Overflow:', resOrig.hasMarginOverflow);

  console.log('\n--- 2. Single Analysis: Edited ---');
  const resEdited = await runForensicWorker(['-Action', 'analyze', '-ImagePath', editedPath]);
  console.log('Edited status:', resEdited.authenticityStatus, 'Risk:', resEdited.riskScore, 'Lines:', resEdited.lineCount, 'Overflow:', resEdited.hasMarginOverflow);
  console.log('Edited anomalies:', resEdited.anomalies);
  console.log('Edited boxes:', resEdited.suspiciousBoxes);

  console.log('\n--- 3. Comparison: Original vs Edited ---');
  const resComp = await runForensicWorker(['-Action', 'compare', '-RefPath', originalPath, '-TestPath', editedPath]);
  console.log('Comparison verdict:', resComp.comparisonVerdict, 'Risk:', resComp.riskScore);
  console.log('Differing pixels %:', resComp.differingPixelsPercentage);
  console.log('Layout differences:', resComp.layoutDifferences);
  console.log('Summary:', resComp.comparisonSummary);
  console.log('Differing regions count:', resComp.differingRegions.length);
}

test().catch(console.error);
