/**
 * 仁谷3D图像生成器 — Upload images, SHARP converts to PLY, Supersplat renders.
 */
import { setupFileInput } from './ui/panel.js';

const API_URL = 'http://localhost:8765';
// URL with white background override
const SUPERSPLAT_URL = 'http://localhost:3000/?bgClr.r=1&bgClr.g=1&bgClr.b=1&bgClr.a=1';

// --- Supersplat iframe ---
const viewerEl = document.getElementById('viewer');
const iframe = document.createElement('iframe');
iframe.id = 'supersplat-frame';
iframe.src = SUPERSPLAT_URL;
iframe.style.cssText = 'width:100%;height:100%;border:none;display:block;';
viewerEl.appendChild(iframe);

// Show loading in supersplat
function loadInSupersplat(url) {
  // Append white background params
  const sep = url.includes('?') ? '&' : '?';
  iframe.src = url + sep + 'bgClr.r=1&bgClr.g=1&bgClr.b=1&bgClr.a=1';
}

// --- File input ---
const IMG_EXTS = ['.jpg','.jpeg','.png','.heic','.heif','.bmp','.webp','.tiff','.tif'];
const isImage = (n) => IMG_EXTS.some(e => n.toLowerCase().endsWith(e));
const isPly = (n) => n.toLowerCase().endsWith('.ply');

const panel = setupFileInput({
  onFile: async (file) => {
    try {
      if (isImage(file.name)) {
        await predictImage(file);
      } else if (isPly(file.name)) {
        // For direct PLY: upload to backend to host it, then display
        await hostPly(file);
      }
    } catch (err) {
      console.error(err);
      panel.showError(`失败: ${err.message}`);
      panel.hideProgress();
    }
  },
  onError: (msg) => console.error(msg),
});

async function predictImage(file) {
  panel.showProgress(0.1, `上传图片: ${file.name}`);

  const fd = new FormData();
  fd.append('file', file);

  let resp;
  try {
    resp = await fetch(`${API_URL}/predict`, { method: 'POST', body: fd });
  } catch (e) {
    throw new Error(`无法连接后端 (${API_URL})，请启动 server.py`);
  }

  if (!resp.ok) {
    const t = await resp.text();
    throw new Error(`预测失败 (${resp.status}): ${t.slice(0, 200)}`);
  }

  const data = await resp.json();
  panel.showProgress(0.9, '加载 Supersplat...');
  console.log('PLY ready:', data.ply_url);
  console.log('Supersplat URL:', data.supersplat_url);

  loadInSupersplat(data.supersplat_url);
  setTimeout(() => panel.hideProgress(), 1000);
}

async function hostPly(file) {
  panel.showProgress(0.1, '上传 PLY...');
  const fd = new FormData();
  fd.append('file', file);

  let resp;
  try {
    resp = await fetch(`${API_URL}/predict`, { method: 'POST', body: fd });
  } catch (e) {
    // If backend doesn't accept PLY, load directly in supersplat via blob
    const blobUrl = URL.createObjectURL(file);
    loadInSupersplat(`${SUPERSPLAT_URL}/?load=${encodeURIComponent(blobUrl)}&filename=${file.name}`);
    panel.hideProgress();
    return;
  }

  if (resp.ok) {
    const data = await resp.json();
    loadInSupersplat(data.supersplat_url);
  }
  panel.hideProgress();
}

// FPS counter (simple — just shows supersplat is active)
const fpsEl = document.getElementById('fps-counter');
fpsEl.textContent = 'Supersplat';

console.log('仁谷3D图像生成器 ready. 后端: ' + API_URL + ' | Supersplat: ' + SUPERSPLAT_URL);
