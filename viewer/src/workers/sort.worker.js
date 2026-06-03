/**
 * Web Worker for depth-sorting Gaussian splats.
 * Computes view-space depth for all splats and returns sorted indices.
 */

self.onmessage = function (e) {
  const { positions, viewMatrix, count } = e.data;

  // Compute depth for each splat
  const depths = new Float32Array(count);
  const indices = new Uint32Array(count);

  const vm = viewMatrix; // row-major 4x4 (Three.js format)
  // View matrix row3 = [m8, m9, m10, m11] = z direction in view space
  const m8 = vm[8], m9 = vm[9], m10 = vm[10], m11 = vm[11];

  // Process in blocks for better cache usage
  const BLOCK = 65536;
  for (let base = 0; base < count; base += BLOCK) {
    const end = Math.min(base + BLOCK, count);
    for (let i = base; i < end; i++) {
      const x = positions[i * 3];
      const y = positions[i * 3 + 1];
      const z = positions[i * 3 + 2];
      // View-space Z (depth): positive = further from camera
      depths[i] = m8 * x + m9 * y + m10 * z + m11;
      indices[i] = i;
    }
  }

  // Sort back-to-front (descending depth for far-to-near alpha blending)
  indices.sort((a, b) => depths[b] - depths[a]);

  // Transfer sorted indices
  self.postMessage({ sortedIndices: indices.buffer }, [indices.buffer]);
};
