const { execFileSync } = require('child_process');
const path = require('path');

const ENGINE_EXE = path.join(__dirname, '..', 'ImageForensicEngine.exe');
const refPath = path.join(__dirname, '..', 'sample_documents', 'bonafide_original.jpeg');
const testPath = path.join(__dirname, '..', 'sample_documents', 'bonafide_edited.jpeg');

const t0 = Date.now();
const res1 = JSON.parse(execFileSync(ENGINE_EXE, ['analyze', refPath], { encoding: 'utf8' }));
console.log('Original analyzed in', Date.now() - t0, 'ms. Status:', res1.authenticityStatus, 'Risk:', res1.riskScore);

const t1 = Date.now();
const res2 = JSON.parse(execFileSync(ENGINE_EXE, ['analyze', testPath], { encoding: 'utf8' }));
console.log('Edited analyzed in', Date.now() - t1, 'ms. Status:', res2.authenticityStatus, 'Risk:', res2.riskScore);

const t2 = Date.now();
const res3 = JSON.parse(execFileSync(ENGINE_EXE, ['compare', refPath, testPath], { encoding: 'utf8' }));
console.log('Comparison in', Date.now() - t2, 'ms. Verdict:', res3.comparisonVerdict, 'Diff%:', res3.differingPixelsPercentage);
