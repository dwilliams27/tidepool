import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadWarriors, loadWarriorSources } from './warriors.js';
import { GameLoop } from './game-loop.js';
import { EcoLoop } from './eco-loop.js';
import { setupWebSocket } from './ws.js';
import { createClient } from '@tidepool/intelligence';

const PORT = parseInt(process.env.PORT ?? '3000', 10);

// Resolve paths
const __dirname = fileURLToPath(new URL('.', import.meta.url));
const projectRoot = join(__dirname, '..', '..', '..');
const warriorsDir = join(projectRoot, 'warriors');
const clientDist = join(projectRoot, 'packages', 'client', 'dist');

// MIME types
const MIME: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
};

// Load warriors
console.log(`Loading warriors from ${warriorsDir}`);
const warriors = loadWarriors(warriorsDir);
const warriorSources = loadWarriorSources(warriorsDir);
console.log(`Loaded ${warriors.length} warriors: ${warriors.map(w => w.name).join(', ')}`);

// Create LLM client
const backend = (process.env.LLM_BACKEND ?? 'anthropic') as 'mlx' | 'anthropic';
const llmClient = createClient(backend, {
  apiKey: process.env.ANTHROPIC_API_KEY,
  mlxUrl: process.env.MLX_URL,
});
console.log(`LLM backend: ${backend} (${llmClient.name})`);

// Create eco loop
const ecoLoop = new EcoLoop(warriors, llmClient, warriorSources);

// HTTP server for static files
const server = createServer((req, res) => {
  let filePath = req.url === '/' ? '/index.html' : req.url!;

  // Security: prevent path traversal
  if (filePath.includes('..')) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  const fullPath = join(clientDist, filePath);

  if (!existsSync(fullPath)) {
    res.writeHead(404);
    res.end('Not Found');
    return;
  }

  const ext = extname(fullPath);
  const contentType = MIME[ext] ?? 'application/octet-stream';

  try {
    const content = readFileSync(fullPath);
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(content);
  } catch {
    res.writeHead(500);
    res.end('Internal Server Error');
  }
});

// WebSocket
setupWebSocket(server, ecoLoop);

server.listen(PORT, () => {
  console.log(`Tidepool server running at http://localhost:${PORT}`);
});
