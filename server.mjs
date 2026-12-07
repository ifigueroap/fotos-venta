#!/usr/bin/env node
// Servidor local mínimo (sin dependencias) para "Fotos con precio".
// - Sirve index.html
// - GET  /api/providers  -> qué CLIs locales hay (claude, codex)
// - POST /api/identify   -> ejecuta `claude -p` o `codex exec` sobre las fotos enviadas
// Uso: node server.mjs [puerto]   (por defecto 5178, solo escucha en 127.0.0.1)

import http from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.argv[2] || process.env.PORT || 5178);
const TIMEOUT_MS = 15 * 60 * 1000;

function which(cmd) {
  try { return execFileSync('which', [cmd], { encoding: 'utf8' }).trim() || null; }
  catch { return null; }
}
const CLIS = { claude: which('claude'), codex: which('codex') };

function run(cmd, args, { cwd, stdin } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { cwd, stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '', err = '';
    const t = setTimeout(() => { p.kill('SIGTERM'); reject(new Error(`${cmd} superó el tiempo límite`)); }, TIMEOUT_MS);
    p.stdout.on('data', d => (out += d));
    p.stderr.on('data', d => (err += d));
    p.on('error', e => { clearTimeout(t); reject(e); });
    p.on('close', code => {
      clearTimeout(t);
      if (code === 0) resolve({ out, err });
      else reject(new Error(`${cmd} terminó con código ${code}: ${(err || out).slice(-2000)}`));
    });
    p.stdin.end(stdin ?? '');
  });
}

function extractJson(text) {
  try { return JSON.parse(text); } catch {}
  const m = text.match(/\{[\s\S]*\}/);
  if (m) return JSON.parse(m[0]);
  throw new Error('La respuesta no contenía JSON: ' + text.slice(0, 500));
}

async function identify({ provider, model, prompt, schema, images }) {
  if (!Array.isArray(images) || !images.length) throw new Error('No se enviaron imágenes');
  const work = await mkdtemp(path.join(tmpdir(), 'fotos-venta-'));
  try {
    const files = [];
    for (let i = 0; i < images.length; i++) {
      const f = path.join(work, `foto-${String(i).padStart(3, '0')}.jpg`);
      await writeFile(f, Buffer.from(images[i].data, 'base64'));
      files.push(f);
    }
    const listing = files.map((f, i) => `Foto ${i}: ${f}`).join('\n');

    if (provider === 'claude-cli') {
      if (!CLIS.claude) throw new Error('No se encontró `claude` en el PATH');
      const fullPrompt = `${prompt}\n\nLas fotos están en estos archivos; ábrelas todas con la herramienta Read antes de responder:\n${listing}`;
      const args = ['-p', fullPrompt, '--output-format', 'json', '--json-schema', JSON.stringify(schema),
        '--tools', 'Read', '--allowedTools', 'Read', '--add-dir', work];
      if (model) args.push('--model', model);
      const { out } = await run(CLIS.claude, args, { cwd: work });
      const res = JSON.parse(out);
      if (res.is_error) throw new Error('claude -p: ' + (res.result || res.subtype));
      return res.structured_output ?? extractJson(res.result || '');
    }

    if (provider === 'codex-cli') {
      if (!CLIS.codex) throw new Error('No se encontró `codex` en el PATH');
      const schemaFile = path.join(work, 'schema.json');
      const outFile = path.join(work, 'salida.json');
      await writeFile(schemaFile, JSON.stringify(schema));
      const args = ['exec', '--skip-git-repo-check', '--ephemeral', '-s', 'read-only',
        '--output-schema', schemaFile, '-o', outFile];
      if (model) args.push('-m', model);
      for (const f of files) args.push(`--image=${f}`);
      const fullPrompt = `${prompt}\n\nLas imágenes adjuntas están en este orden:\n${listing}`;
      await run(CLIS.codex, args, { cwd: work, stdin: fullPrompt });
      return extractJson(await readFile(outFile, 'utf8'));
    }

    throw new Error('Proveedor desconocido: ' + provider);
  } finally {
    rm(work, { recursive: true, force: true }).catch(() => {});
  }
}

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
      return send(res, 200, await readFile(path.join(DIR, 'index.html')), 'text/html; charset=utf-8');
    }
    if (req.method === 'GET' && url.pathname === '/api/providers') {
      return send(res, 200, { claude: !!CLIS.claude, codex: !!CLIS.codex });
    }
    if (req.method === 'POST' && url.pathname === '/api/identify') {
      // Bloquea peticiones de otros sitios: solo se acepta desde esta misma página.
      const origin = req.headers.origin;
      if (origin && origin !== `http://${req.headers.host}`) return send(res, 403, { error: 'Origen no permitido' });
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      console.log(`[identify] ${body.provider} · ${body.images?.length ?? 0} fotos…`);
      const t0 = Date.now();
      const result = await identify(body);
      console.log(`[identify] listo en ${((Date.now() - t0) / 1000).toFixed(1)}s`);
      return send(res, 200, result);
    }
    send(res, 404, { error: 'No encontrado' });
  } catch (e) {
    console.error(e);
    send(res, 500, { error: String(e.message || e) });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Fotos con precio → http://localhost:${PORT}`);
  console.log(`CLIs: claude=${CLIS.claude ? 'sí' : 'no'} · codex=${CLIS.codex ? 'sí' : 'no'}`);
});
