/**
 * UI panel: file upload (drag-and-drop + click), info display, progress bar.
 */
export function setupFileInput({ onFile, onError }) {
  const dropZone = document.getElementById('drop-zone');
  const fileInput = document.getElementById('file-input');
  const progressDiv = document.getElementById('progress');
  const progressFill = document.getElementById('progress-fill');
  const progressText = document.getElementById('progress-text');
  const infoPanel = document.getElementById('info-panel');
  const errorToast = document.getElementById('error-toast');

  // Internal functions (used both by handlers and returned API)
  function showError(msg) {
    errorToast.textContent = msg;
    errorToast.style.display = 'block';
    setTimeout(() => { errorToast.style.display = 'none'; }, 3000);
    if (onError) onError(msg);
  }

  function showProgress(pct, text) {
    progressDiv.style.display = 'block';
    progressFill.style.width = `${Math.round(pct * 100)}%`;
    progressText.textContent = text;
    // Also update overlay
    const overlay = document.getElementById('loading-overlay');
    const overlayBar = document.getElementById('loading-bar-fill');
    const overlayText = document.getElementById('loading-text');
    if (overlay) overlay.classList.add('active');
    if (overlayBar) overlayBar.style.width = `${Math.round(pct * 100)}%`;
    if (overlayText) overlayText.textContent = text;
  }

  function hideProgress() {
    progressDiv.style.display = 'none';
    const overlay = document.getElementById('loading-overlay');
    if (overlay) overlay.classList.remove('active');
  }

  const IMG_EXTS = ['.jpg','.jpeg','.png','.heic','.heif','.bmp','.webp','.tiff','.tif'];
  const PLY_EXTS = ['.ply'];

  function handleFile(file) {
    const name = file.name.toLowerCase();
    const isImage = IMG_EXTS.some(e => name.endsWith(e));
    const isPly = PLY_EXTS.some(e => name.endsWith(e));
    if (!isImage && !isPly) {
      showError('请拖入图片 (.jpg/.png/...) 或 PLY 文件');
      return;
    }
    showProgress(0, isImage ? '上传到服务器...' : '加载文件中...');
    infoPanel.style.display = 'none';
    onFile(file);
  }

  // Click to browse
  dropZone.addEventListener('click', () => fileInput.click());

  // File input
  fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) handleFile(e.target.files[0]);
  });

  // Drag and drop
  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('active');
  });
  dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('active');
  });
  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('active');
    if (e.dataTransfer.files.length > 0) {
      handleFile(e.dataTransfer.files[0]);
    }
  });

  return {
    showProgress,
    hideProgress,
    showInfo({ vertexCount, fileSizeMB, imageSize, loadTimeMs }) {
      document.getElementById('info-verts').textContent = vertexCount?.toLocaleString() ?? '-';
      document.getElementById('info-size').textContent = fileSizeMB ? `${fileSizeMB.toFixed(1)} MB` : '-';
      document.getElementById('info-img').textContent = imageSize ?? '(origin)';
      document.getElementById('info-time').textContent = loadTimeMs ? `${loadTimeMs.toLocaleString()} ms` : '-';
      infoPanel.style.display = 'block';
    },
    showError,
  };
}
