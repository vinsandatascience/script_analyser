import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4173);
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.fountain': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8'
};

function sendJson(res, status, obj) {
  const payload = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(payload);
}

async function extractPdfText(buffer) {
  const data = new Uint8Array(buffer);
  const loadingTask = pdfjsLib.getDocument({
    data,
    useSystemFonts: true,
    isEvalSupported: false,
    verbosity: 0
  });
  const doc = await loadingTask.promise;
  const pageTexts = [];

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent({ normalizeWhitespace: true });
    const items = (content.items || [])
      .filter((it) => typeof it.str === 'string' && it.str.length > 0)
      .map((it) => {
        const tx = it.transform || [1, 0, 0, 1, 0, 0];
        const fontSize = Math.max(6, Math.hypot(tx[0], tx[1]) || it.height || 12);
        return {
          str: it.str,
          x: tx[4],
          y: tx[5],
          w: it.width || 0,
          h: fontSize
        };
      });

    if (!items.length) continue;

    // Sort top-to-bottom (higher Y first), then left-to-right (lower X first)
    items.sort((a, b) => (Math.abs(b.y - a.y) > 3.2 ? b.y - a.y : a.x - b.x));

    // Group items into visual lines
    const lines = [];
    for (const it of items) {
      let line = lines[lines.length - 1];
      if (!line || Math.abs(line.y - it.y) > Math.max(3.2, it.h * 0.42)) {
        line = { y: it.y, h: it.h, items: [it] };
        lines.push(line);
      } else {
        line.items.push(it);
      }
    }

    // Reconstruct each line with clean spacing and blank lines on paragraph breaks
    const outLines = [];
    let prevY = null;
    let typicalStep = 14;
    if (lines.length >= 2) {
      const diffs = [];
      for (let i = 1; i < lines.length; i++) {
        const d = lines[i - 1].y - lines[i].y;
        if (d > 4 && d < 40) diffs.push(d);
      }
      if (diffs.length) {
        diffs.sort((a, b) => a - b);
        typicalStep = diffs[Math.floor(diffs.length * 0.45)] || 14;
      }
    }

    for (const line of lines) {
      if (prevY !== null && prevY - line.y > typicalStep * 1.55) {
        outLines.push('');
      }
      line.items.sort((a, b) => a.x - b.x);
      let text = '';
      let lastEnd = null;
      for (const it of line.items) {
        const piece = it.str;
        if (lastEnd !== null) {
          const gap = it.x - lastEnd;
          if (gap > it.h * 0.2 && !text.endsWith(' ') && !piece.startsWith(' ')) {
            text += ' ';
          }
        }
        text += piece;
        lastEnd = it.x + it.w;
      }
      const cleaned = text.replace(/\s{2,}/g, ' ').trim();
      if (cleaned) outLines.push(cleaned);
      prevY = line.y;
    }

    if (outLines.length) {
      pageTexts.push(outLines.join('\n'));
    }
  }

  return {
    pages: doc.numPages,
    text: pageTexts.join('\n\n').trim()
  };
}

function readRequestBuffer(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('File is too large (max 25 MB).'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);

  // API: Extract clean text from uploaded PDF, DOCX, TXT, or Fountain file
  if (urlPath === '/api/extract' && req.method === 'POST') {
    try {
      const filename = decodeURIComponent(String(req.headers['x-filename'] || 'script.txt'));
      const ext = path.extname(filename).toLowerCase();
      const buffer = await readRequestBuffer(req, MAX_UPLOAD_BYTES);

      if (!buffer.length) {
        sendJson(res, 400, { ok: false, error: 'The uploaded file is empty.' });
        return;
      }

      const isPdf = ext === '.pdf' || buffer.subarray(0, 5).toString('latin1') === '%PDF-';
      const isDocx = ext === '.docx' || (buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04);

      if (isPdf) {
        const result = await extractPdfText(buffer);
        if (!result.text || result.text.replace(/\s+/g, '').length < 5) {
          sendJson(res, 422, {
            ok: false,
            error: 'This PDF appears to be scanned images with no selectable text. Please export a text-based PDF, upload a .docx/.txt file, or paste your script text.'
          });
          return;
        }
        sendJson(res, 200, {
          ok: true,
          fileType: 'pdf',
          filename,
          pages: result.pages,
          text: result.text
        });
        return;
      }

      if (isDocx) {
        const result = await mammoth.extractRawText({ buffer });
        const text = (result.value || '').trim();
        if (!text) {
          sendJson(res, 422, { ok: false, error: 'No readable text was found inside this Word (.docx) document.' });
          return;
        }
        sendJson(res, 200, {
          ok: true,
          fileType: 'docx',
          filename,
          pages: null,
          text
        });
        return;
      }

      if (ext === '.doc') {
        sendJson(res, 415, {
          ok: false,
          error: 'Old .doc format is not supported directly. Please save it as .docx, .pdf, or .txt and upload again.'
        });
        return;
      }

      const text = buffer.toString('utf8').replace(/^\uFEFF/, '').trim();
      sendJson(res, 200, {
        ok: true,
        fileType: ext.replace('.', '') || 'txt',
        filename,
        pages: null,
        text
      });
    } catch (err) {
      console.error('Extract error:', err);
      sendJson(res, 500, {
        ok: false,
        error: err && err.message ? err.message : 'Could not read the uploaded file.'
      });
    }
    return;
  }

  // Static files
  const safePath = path.normalize(urlPath).replace(/^(\.\.[\/\\])+/, '');
  let filePath = path.join(__dirname, safePath === '/' ? 'index.html' : safePath);

  if (!filePath.startsWith(__dirname)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      if (urlPath === '/favicon.ico') {
        filePath = path.join(__dirname, 'favicon.svg');
      } else {
        filePath = path.join(__dirname, 'index.html');
      }
    }

    fs.readFile(filePath, (readErr, data) => {
      if (readErr) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': 'no-cache'
      });
      res.end(data);
    });
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`\n  WRITER AI Studio running at http://localhost:${PORT}\n`);
});
