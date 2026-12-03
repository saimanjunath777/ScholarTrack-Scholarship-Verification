/**
 * ScholarTrack - Centralized Scholarship Verification and Management System
 * Production-ready HTTP Server (Node.js 24)
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { handleApiRequest } = require('./apiRoutes');

const PORT = parseInt(process.env.PORT, 10) || 5000;
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.pdf': 'application/pdf',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf'
};

/**
 * Serve static files from /public
 */
function serveStaticFile(res, filePath) {
  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      // Fallback to index.html for SPA client-side routing
      const indexPath = path.join(PUBLIC_DIR, 'index.html');
      fs.readFile(indexPath, (readErr, content) => {
        if (readErr) {
          res.writeHead(404, { 'Content-Type': 'text/plain' });
          res.end('404 Not Found');
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(content);
      });
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    const headers = { 'Content-Type': contentType };
    if (ext !== '.html') {
      headers['Cache-Control'] = 'public, max-age=3600';
    } else {
      headers['Cache-Control'] = 'no-cache, no-store, must-revalidate';
    }

    res.writeHead(200, headers);
    fs.createReadStream(filePath).pipe(res);
  });
}

/**
 * Parse incoming request body (Supports up to 15MB for base64 documents)
 */
function parseRequestBody(req) {
  return new Promise((resolve) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      return resolve(null);
    }

    let rawData = '';
    req.on('data', (chunk) => {
      rawData += chunk;
      // Allow up to 15MB payload for 10MB document uploads
      if (rawData.length > 15 * 1024 * 1024) {
        req.destroy();
      }
    });

    req.on('end', () => {
      if (!rawData) return resolve(null);
      const contentType = req.headers['content-type'] || '';
      if (contentType.includes('application/json')) {
        try {
          resolve(JSON.parse(rawData));
        } catch {
          resolve(null);
        }
      } else if (contentType.includes('application/x-www-form-urlencoded')) {
        const parsed = {};
        new URLSearchParams(rawData).forEach((v, k) => { parsed[k] = v; });
        resolve(parsed);
      } else {
        resolve(rawData);
      }
    });

    req.on('error', () => resolve(null));
  });
}

/**
 * Main HTTP Request Handler
 */
const server = http.createServer(async (req, res) => {
  const host = req.headers.host || `localhost:${PORT}`;
  const parsedUrl = new URL(req.url, `http://${host}`);
  const pathname = parsedUrl.pathname;
  const query = Object.fromEntries(parsedUrl.searchParams.entries());

  // 1. API Route Handler
  if (pathname.startsWith('/api/')) {
    const body = await parseRequestBody(req);
    return handleApiRequest(req, res, pathname, query, body);
  }

  // 2. Static Assets Handler
  let safePath = path.normalize(pathname).replace(/^(\.\.[\/\\])+/, '');
  if (safePath === '/' || safePath === '\\') {
    safePath = '/index.html';
  }

  const fullFilePath = path.join(PUBLIC_DIR, safePath);
  serveStaticFile(res, fullFilePath);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`=======================================================`);
  console.log(` ScholarTrack - Centralized Scholarship Verification `);
  console.log(` Server is running at: http://localhost:${PORT}        `);
  console.log(` Environment: Production Ready                         `);
  console.log(`=======================================================`);
});

module.exports = server;
