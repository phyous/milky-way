// Start a static HTTP server for public/ on 127.0.0.1:8862 (override with PORT).
// Requires Chrome, Playwright, FFmpeg, ffprobe, cwebp (poster), gifsicle (optional).
//   node bake/film.cjs                 24 s movie, mobile copy, and animated GIF
//   node bake/film.cjs --test          3 s orbit at 720px and a GIF in work/
//   node bake/film.cjs --poster 0.125  one poster at this fraction of an orbit
//   node bake/film.cjs --test --poster 0.5   work/poster-test.webp only
// capture.js exports async setup(canvas) returning draw(normalizedTime).
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {parseArgs} = require('node:util');
const {chromium} = require('playwright');

async function capture({size, fps, count, poster}) {
  const {setup} = await import('./capture.js');
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const draw = await setup(canvas);
  if (typeof draw !== 'function') throw Error('setup(canvas) must return draw(t)');
  if (poster !== null) {
    await draw(poster);
    await window.saveBytes(canvas.toDataURL('image/png').split(',')[1]);
    return;
  }

  const cfg = {
    codec: 'avc1.640034', width: size, height: size, framerate: fps,
    bitrate: size === 2160 ? 31000000 : 5500000,
    latencyMode: 'realtime', avc: {format: 'annexb'}
  };
  if (!(await VideoEncoder.isConfigSupported(cfg)).supported)
    throw Error('Chrome needs a WebCodecs H.264 level 5.2 encoder');

  // Feed WebCodecs by frame index, independently of display refresh or GPU time.
  // Annex B is remuxed at a constant frame rate, so reject missing/reordered frames.
  const time = i => Math.round(i * 1e6 / fps);
  let failed, encoded = 0, writes = Promise.resolve();
  const encoder = new VideoEncoder({
    output(packet) {
      if (packet.timestamp !== time(encoded)) {
        failed = Error('Unexpected video timestamp at frame ' + encoded);
        return;
      }
      const data = new Uint8Array(packet.byteLength);
      packet.copyTo(data);
      let binary = '';
      for (let j = 0; j < data.length; j += 24576)
        binary += String.fromCharCode(...data.subarray(j, j + 24576));
      const bytes = btoa(binary);
      writes = writes.then(() => window.saveBytes(bytes)).catch(err => { failed = err; });
      encoded++;
    },
    error(err) { failed = err; }
  });
  encoder.configure(cfg);
  for (let i = 0; i < count; i++) {
    if (failed) throw failed;
    await draw(i / count);
    const frame = new VideoFrame(canvas, {
      timestamp: time(i), duration: time(i + 1) - time(i), alpha: 'discard'
    });
    encoder.encode(frame, {keyFrame: i % (fps * 2) === 0});
    frame.close();
    while (encoder.encodeQueueSize > 4 && !failed)
      await new Promise(resolve => setTimeout(resolve, 2));
    if ((i + 1) % 120 === 0 || i + 1 === count) {
      await writes;
      console.log('Rendered ' + (i + 1) + ' / ' + count);
    }
  }
  await encoder.flush();
  await writes;
  encoder.close();
  if (failed) throw failed;
  if (encoded !== count) throw Error('Expected ' + count + ' frames, received ' + encoded);
}

async function main() {
  process.chdir(path.resolve(__dirname, '..'));
  const {values: args} = parseArgs({options: {test: {type: 'boolean'}, poster: {type: 'string'}}});
  const port = Number(process.env.PORT || 8862);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid PORT');
  const poster = args.poster === undefined ? null : Number(args.poster);
  if (poster !== null && (!args.poster.trim() || !(poster >= 0 && poster <= 1)))
    throw Error('Provide a fractional orbit between 0 and 1 with --poster');
  const size = args.test ? 720 : 2160, fps = 60, count = fps * (args.test ? 3 : 24);
  fs.mkdirSync('work', {recursive: true});
  const dir = fs.mkdtempSync('work/capture-');
  const file = path.join(dir, poster === null ? 'orbit.h264' : 'poster.png');
  try {
    const browser = await chromium.launch({
      channel: 'chrome', args: ['--enable-gpu', '--disable-renderer-backgrounding']
    });
    try {
      const p = await browser.newPage({viewport: {width: size, height: size}});
      p.on('console', msg => console.log(msg.text()));
      p.on('pageerror', err => console.error(err.message));
      const url = 'http://127.0.0.1:' + port + '/';
      // Avoid starting the interactive viewer alongside the offline renderer.
      await p.route(url, r => r.fulfill({
        contentType: 'text/html', body: '<!doctype html><link rel="icon" href="data:,">'
      }));
      await p.goto(url);
      await p.exposeFunction('saveBytes', bytes => fs.appendFileSync(file, Buffer.from(bytes, 'base64')));
      await p.evaluate(capture, {size, fps, count, poster});
    } finally {
      await browser.close();
    }
    if (poster !== null) {
      const destination = args.test ? 'work/poster-test.webp' : 'public/poster.webp';
      const tmp = path.join(dir, 'poster.webp');
      execFileSync('cwebp', ['-quiet', '-q', '94', '-resize', args.test ? '720' : '1440', '0', file, '-o', tmp]);
      fs.renameSync(tmp, destination);
      console.log('Saved ' + destination + ' at t=' + poster);
    } else {
      fs.renameSync(file, args.test ? 'work/orbit-test.h264' : 'work/orbit.h264');
      execFileSync('bash', ['bake/media.sh', ...(args.test ? ['--test'] : [])], {stdio: 'inherit'});
    }
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
}
main().catch(err => { console.error(err); process.exitCode = 1; });
