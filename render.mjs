/**
 * Render the full catalog: node render.mjs
 * Check the delivered set without opening Chrome: node render.mjs --verify
 * Render specific images for review: node render.mjs --only IK-SK-02,medicines
 * Render transparent product PNGs into banners/src/cut: node render.mjs --transparent IK-SK-02,IK-SK-03
 * Set IKSEER_BROWSER to the executable path to select a different Chrome/Edge.
 * Requires Node.js 24+, a Chromium browser, and Python with Pillow. No npm dependencies.
 * Set IKSEER_PYTHON to select a Python executable for the PNG optimizer.
 */
import { execFile, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { crc32 } from 'node:zlib';
import { makeAssets, renderScene, reviewPage, settleType } from './renderer/scenes.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const catalog = JSON.parse(await readFile(join(root, 'catalog.json'), 'utf8'));
const { assets, manifest } = makeAssets(catalog);
const manifestText = JSON.stringify(manifest, null, 2) + '\n';
const indexText = reviewPage(catalog, assets);
const imageBudget = 20_000_000;
const execute = promisify(execFile);

function browserExecutable() {
  const roots = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA];
  const paths = roots.filter(Boolean).flatMap(base => [
    join(base, 'Google/Chrome/Application/chrome.exe'),
    join(base, 'Microsoft/Edge/Application/msedge.exe'),
  ]);
  const browser = [process.env.IKSEER_BROWSER, ...paths].find(path => path && existsSync(path));
  if (!browser) throw new Error('Set IKSEER_BROWSER to an installed Chrome or Edge executable.');
  return browser;
}

async function localPath(relativePath) {
  const path = resolve(root, relativePath);
  const workspace = await realpath(root);
  const directory = await realpath(dirname(path));
  const fromRoot = relative(workspace, directory);
  if (isAbsolute(fromRoot) || fromRoot === '..' || fromRoot.startsWith('..' + sep)) {
    throw new Error('Refusing to write outside the render workspace: ' + path);
  }
  if (existsSync(path) && relative(workspace, await realpath(path)) !== relative(workspace, path)) {
    throw new Error('Refusing to replace a linked file: ' + path);
  }
  return path;
}

async function prepareDirectory(assetPath) {
  let directory = '';
  for (const piece of assetPath.split('/').slice(0, -1)) {
    directory = join(directory, piece);
    const checked = await localPath(directory);
    await mkdir(checked, { recursive: true });
  }
}

function startBrowser(browser, scratch) {
  const child = spawn(browser, [
    '--headless=new', '--remote-debugging-pipe', '--user-data-dir=' + join(scratch, 'profile'),
    '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
    '--host-resolver-rules=MAP * ~NOTFOUND',
    '--disable-component-update', '--disable-sync', '--disable-breakpad', '--disable-crash-reporter',
    '--disable-extensions', '--disable-gpu', '--disable-features=Translate',
    // This browser only receives the local catalog and renderer via its inherited pipe.
    '--no-sandbox', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding',
    '--force-color-profile=srgb', '--force-device-scale-factor=1', '--hide-scrollbars', 'about:blank',
  ], {
    cwd: root, windowsHide: true,
    env: { ...process.env, TEMP: scratch, TMP: scratch, CHROME_LOG_FILE: join(scratch, 'chrome.log') },
    stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'],
  });
  const [input, output] = child.stdio.slice(3);
  let id = 0;
  let buffer = '';
  let diagnostics = '';
  let failure;
  const pending = new Map();
  const fail = cause => {
    failure = new Error(cause + (diagnostics.trim() ? '\n' + diagnostics.trim() : ''));
    for (const { reject } of pending.values()) reject(failure);
    pending.clear();
  };
  child.stderr.setEncoding('utf8').on('data', part => {
    diagnostics = (diagnostics + part).slice(-3000);
  });
  child.on('error', error => fail(error.message));
  child.on('exit', code => fail('Browser exited with code ' + code));
  input.on('error', error => fail(error.message));
  output.setEncoding('utf8').on('data', part => {
    buffer += part;
    const messages = buffer.split('\0');
    buffer = messages.pop();
    for (const line of messages) {
      const message = JSON.parse(line);
      const entry = pending.get(message.id);
      if (!entry) continue;
      pending.delete(message.id);
      if (message.error) entry.reject(new Error(entry.method + ': ' + message.error.message));
      else entry.resolve(message.result);
    }
  });
  function send(method, params, sessionId) {
    if (failure) return Promise.reject(failure);
    return new Promise((resolve, reject) => {
      const commandId = ++id;
      const timer = setTimeout(() => fail('Timed out waiting for ' + method), 25000);
      pending.set(commandId, {
        method,
        resolve: value => { clearTimeout(timer); resolve(value); },
        reject: error => { clearTimeout(timer); reject(error); },
      });
      input.write(JSON.stringify({ id: commandId, method, params, sessionId }) + '\0');
    });
  }
  return { child, send };
}

function pngChunks(bytes) {
  const signature = '89504e470d0a1a0a';
  if (bytes.subarray(0, 8).toString('hex') !== signature) throw new Error('Invalid PNG signature');
  const chunks = new Map();
  let cursor = 8;
  while (cursor + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(cursor);
    const end = cursor + 8 + length;
    const tag = bytes.toString('ascii', cursor + 4, cursor + 8);
    if (end + 4 > bytes.length || crc32(bytes.subarray(cursor + 4, end)) !== bytes.readUInt32BE(end)) {
      throw new Error('Invalid PNG ' + tag + ' chunk');
    }
    chunks.set(tag, bytes.subarray(cursor + 8, end));
    cursor = end + 4;
    if (tag === 'IEND') break;
  }
  if (cursor !== bytes.length || !chunks.has('IEND')) throw new Error('Incomplete PNG');
  return chunks;
}

function checkPng(asset, bytes, transparent = false) {
  const chunks = pngChunks(bytes);
  const header = chunks.get('IHDR');
  const colorType = transparent ? 6 : 3;
  if (header?.readUInt32BE(0) !== asset.width || header.readUInt32BE(4) !== asset.height ||
      header[9] !== colorType || !chunks.has('IDAT') ||
      (!transparent && (!chunks.has('PLTE') || !chunks.has('sRGB')))) {
    throw new Error('Unexpected PNG properties for ' + asset.path);
  }
}

async function verify() {
  const foundManifest = JSON.parse(await readFile(join(root, 'manifest.json'), 'utf8'));
  if (JSON.stringify(foundManifest) !== JSON.stringify(manifest)) throw new Error('Manifest does not match catalog.');
  if (await readFile(join(root, 'index.html'), 'utf8') !== indexText) throw new Error('Contact sheet is out of date.');
  const hashes = new Set();
  let bytes = 0;
  for (const asset of assets) {
    const png = await readFile(join(root, asset.path));
    checkPng(asset, png);
    const hash = createHash('sha256').update(png).digest('hex');
    if (hashes.has(hash)) throw new Error('Duplicate image: ' + asset.path);
    hashes.add(hash);
    bytes += png.length;
  }
  if (bytes >= imageBudget) throw new Error('Image set exceeds 20 MB: ' + bytes + ' bytes.');
  console.log('Verified ' + assets.length + ' unique indexed sRGB PNGs (' + bytes + ' bytes).');
}

async function render(selected, full, transparent = false) {
  const browser = browserExecutable();
  const scratch = await mkdtemp(join(root, '.ikseer-render-'));
  const { child, send } = startBrowser(browser, scratch);
  const exited = new Promise(resolve => {
    child.once('exit', resolve);
    child.once('error', resolve);
  });
  try {
    const raw = join(scratch, 'raw');
    const optimized = join(scratch, 'optimized');
    await mkdir(raw);
    const version = await send('Browser.getVersion');
    console.log('Rendering with ' + version.product);
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const page = (method, params) => send(method, params, sessionId);
    if (transparent) {
      await page('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
    }
    const fonts = await Promise.all([
      [400, 'Regular'], [700, 'Bold'], [800, 'ExtraBold'],
    ].map(async ([weight, name]) => {
      const font = await readFile(join(root, 'renderer/fonts/Tajawal-' + name + '.ttf'));
      return '@font-face{font-family:Tajawal;src:url(data:font/ttf;base64,' + font.toString('base64') +
        ') format("truetype");font-weight:' + weight + '}';
    }));
    const { frameTree } = await page('Page.getFrameTree');
    await page('Page.setDocumentContent', {
      frameId: frameTree.frame.id,
      html: '<!doctype html><meta charset="utf-8"><style>' + fonts.join('') +
        'html,body{margin:0;overflow:hidden}svg{display:block}*{box-sizing:border-box}' +
        'body{font-family:Tajawal,Arial,sans-serif}</style><main></main>',
    });
    let viewport;
    const fills = [];
    for (const [index, asset] of selected.entries()) {
      const size = asset.width + 'x' + asset.height;
      if (viewport !== size) {
        await page('Emulation.setDeviceMetricsOverride', {
          width: asset.width, height: asset.height, deviceScaleFactor: 1, mobile: false,
        });
        viewport = size;
      }
      const settlement = await page('Runtime.evaluate', {
        expression: '(' + settleType.toString() + ')(' + JSON.stringify(renderScene(asset, { transparent })) + ')',
        awaitPromise: true, returnByValue: true,
      });
      const layout = settlement.result.value;
      if (settlement.exceptionDetails || !layout || layout.issues.length) {
        throw new Error('Label layout failed for ' + asset.key + ': ' +
          JSON.stringify(layout?.issues ?? settlement.exceptionDetails));
      }
      if (asset.kind === 'product' && !Number.isFinite(layout.fill)) throw new Error('Missing silhouette for ' + asset.key);
      if (layout.fill !== undefined) fills.push(layout.fill);
      const { data } = await page('Page.captureScreenshot', {
        format: 'png', fromSurface: true, captureBeyondViewport: true,
        clip: { x: 0, y: 0, width: asset.width, height: asset.height, scale: 1 },
      });
      await writeFile(join(raw, index + '.png'), Buffer.from(data, 'base64'));
      if ((index + 1) % 20 === 0 || index + 1 === selected.length) {
        console.log((index + 1) + '/' + selected.length + ' PNGs rendered');
      }
    }
    if (fills.length) {
      const percent = fraction => (fraction * 100).toFixed(2) + '%';
      console.log('Centered product silhouettes: ' + fills.length + ', ' +
        percent(Math.min(...fills)) + '–' + percent(Math.max(...fills)) + ' frame fill.');
    }
    if (!transparent) {
      try {
        await execute(process.env.IKSEER_PYTHON ?? 'python',
          ['-B', join(root, 'renderer/optimize.py'), raw, optimized], {
            cwd: root, windowsHide: true, env: { ...process.env, TEMP: scratch, TMP: scratch },
          });
      } catch (error) {
        throw new Error('PNG optimizer needs Python with Pillow. ' + (error.stderr?.trim() || error.message));
      }
    }
    const output = transparent ? raw : optimized;
    let total = 0;
    for (const [index, asset] of selected.entries()) {
      const bytes = await readFile(join(output, index + '.png'));
      checkPng(asset, bytes, transparent);
      total += bytes.length;
    }
    if (full && total >= imageBudget) throw new Error('Indexed PNG set exceeds 20 MB: ' + total + ' bytes.');
    console.log((transparent ? 'Transparent' : 'Indexed') + ' PNG output: ' + total + ' bytes.');
    for (const [index, asset] of selected.entries()) {
      await prepareDirectory(asset.path);
      await rename(join(output, index + '.png'), await localPath(asset.path));
    }
    if (full) {
      await writeFile(await localPath('manifest.json'), manifestText);
      await writeFile(await localPath('index.html'), indexText);
      await verify();
    }
  } finally {
    if (child.exitCode === null && child.signalCode === null && child.pid) {
      await send('Browser.close').catch(() => child.kill());
      const closeTimer = setTimeout(() => child.kill(), 3000);
      await exited;
      clearTimeout(closeTimer);
    }
    const checked = await localPath(relative(root, scratch));
    await rm(checked, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
  }
}

const args = process.argv.slice(2);
if (args.length === 1 && args[0] === '--verify') {
  await verify();
} else if (!args.length) {
  await render(assets, true);
} else if (['--only', '--transparent'].includes(args[0]) && args.length === 2) {
  const transparent = args[0] === '--transparent';
  const keys = new Set(args[1].split(',').filter(Boolean));
  const selected = assets.filter(asset => (!transparent || asset.kind === 'product') && keys.delete(asset.key));
  if (keys.size || !selected.length) throw new Error('Unknown image keys: ' + [...keys].join(', '));
  const targets = transparent
    ? selected.map(asset => ({ ...asset, path: 'banners/src/cut/' + asset.key + '.png' }))
    : selected;
  await render(targets, false, transparent);
} else {
  throw new Error('Usage: node render.mjs [--verify | --only A,B | --transparent SKU,SKU]');
}
