const fs = require('fs');

function inspectJpeg(filePath) {
  const buf = fs.readFileSync(filePath);
  console.log('=== File:', filePath, 'Size:', buf.length, '===');
  let pos = 2;
  const markers = [];
  while (pos < buf.length - 1) {
    if (buf[pos] === 0xFF) {
      const marker = buf[pos + 1];
      if (marker !== 0x00 && marker !== 0xFF) {
        const markerHex = marker.toString(16).toUpperCase();
        if (marker === 0xD9) { // EOI
          markers.push({ marker: 'EOI (FFD9)', pos });
          break;
        }
        if (marker === 0xDA) { // SOS (Start of Scan)
          const len = buf.readUInt16BE(pos + 2);
          markers.push({ marker: 'SOS (FFDA)', pos, len });
          break; // image data follows
        }
        const len = buf.readUInt16BE(pos + 2);
        let info = '';
        if (marker === 0xE0) info = 'APP0 (JFIF)';
        else if (marker === 0xE1) info = 'APP1 (Exif/XMP): ' + buf.slice(pos + 4, Math.min(pos + 2 + len, pos + 100)).toString('latin1').replace(/[^\x20-\x7E]/g, '.');
        else if (marker === 0xEE) info = 'APP14 (Adobe)';
        else if (marker === 0xFE) info = 'COM (Comment): ' + buf.slice(pos + 4, pos + 2 + len).toString('latin1');
        else if (marker === 0xDB) info = 'DQT (Quantization Table)';
        else if (marker === 0xC0) {
          const precision = buf[pos + 4];
          const height = buf.readUInt16BE(pos + 5);
          const width = buf.readUInt16BE(pos + 7);
          const components = buf[pos + 9];
          info = 'SOF0 Baseline: ' + width + 'x' + height + ' comp:' + components;
        } else if (marker === 0xC2) {
          const height = buf.readUInt16BE(pos + 5);
          const width = buf.readUInt16BE(pos + 7);
          info = 'SOF2 Progressive: ' + width + 'x' + height;
        } else if (marker === 0xC4) info = 'DHT (Huffman Table)';
        markers.push({ marker: 'FF' + markerHex, pos, len, info });
        pos += 2 + len;
        continue;
      }
    }
    pos++;
  }
  console.log(markers);

  // Look for any string indicators in the whole file
  const str = buf.toString('latin1');
  const softwareMatches = str.match(/(Photoshop|Canva|GIMP|Snapseed|PicsArt|Lightroom|Pixelmator|Paint\.NET|Adobe|InDesign|WhatsApp)/gi);
  if (softwareMatches) {
    console.log('Software signatures found:', [...new Set(softwareMatches)]);
  } else {
    console.log('No obvious graphic editor strings found in raw binary.');
  }
}

inspectJpeg('sample_documents/bonafide_original.jpeg');
inspectJpeg('sample_documents/bonafide_edited.jpeg');
