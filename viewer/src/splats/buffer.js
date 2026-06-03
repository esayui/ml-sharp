/**
 * GPU texture management for splat data.
 * Stores splat attributes in 2D float textures for vertex shader access.
 */
import * as THREE from 'three';

export function createSplatTextures(positions, colors, opacities, covariances, count) {
  // Compute texture dimensions: w*h >= count, square-ish
  const w = 1024;
  const h = Math.ceil(count / w);

  // Pad data to fill texture
  const padded = w * h;

  function padArray(src, channels) {
    const dst = new Float32Array(padded * channels);
    dst.set(src.subarray(0, count * channels));
    return dst;
  }

  // Position texture: xyz
  const posData = padArray(positions, 3);
  const posTex = new THREE.DataTexture(
    new Float32Array(padded * 4).map((_, i) => i % 4 < 3 ? posData[Math.floor(i / 4) * 3 + (i % 4)] : 0),
    w, h, THREE.RGBAFormat, THREE.FloatType
  );
  posTex.internalFormat = 'RGBA32F';
  posTex.needsUpdate = true;

  // Actually, DataTexture width must match stride. Let's use a different approach:
  // RGBA texture: R=x, G=y, B=z, A=unused
  const posRGBA = new Float32Array(padded * 4);
  for (let i = 0; i < padded; i++) {
    if (i < count) {
      posRGBA[i * 4] = positions[i * 3];
      posRGBA[i * 4 + 1] = positions[i * 3 + 1];
      posRGBA[i * 4 + 2] = positions[i * 3 + 2];
      posRGBA[i * 4 + 3] = 0;
    }
  }
  const centerTex = createFloatTex(posRGBA, w, h);

  // CovA: cov00, cov01, cov02, cov11
  const covAData = new Float32Array(padded * 4);
  for (let i = 0; i < padded; i++) {
    if (i < count) {
      covAData[i * 4] = covariances[i * 6];
      covAData[i * 4 + 1] = covariances[i * 6 + 1];
      covAData[i * 4 + 2] = covariances[i * 6 + 2];
      covAData[i * 4 + 3] = covariances[i * 6 + 3];
    }
  }
  const covATex = createFloatTex(covAData, w, h);

  // CovB: cov12, cov22, 0, 0
  const covBData = new Float32Array(padded * 4);
  for (let i = 0; i < padded; i++) {
    if (i < count) {
      covBData[i * 4] = covariances[i * 6 + 4];
      covBData[i * 4 + 1] = covariances[i * 6 + 5];
      covBData[i * 4 + 2] = 0;
      covBData[i * 4 + 3] = 0;
    }
  }
  const covBTex = createFloatTex(covBData, w, h);

  // Color + opacity: R, G, B, A
  const colData = new Float32Array(padded * 4);
  for (let i = 0; i < padded; i++) {
    if (i < count) {
      colData[i * 4] = colors[i * 3];
      colData[i * 4 + 1] = colors[i * 3 + 1];
      colData[i * 4 + 2] = colors[i * 3 + 2];
      colData[i * 4 + 3] = opacities[i];
    }
  }
  const colorTex = createFloatTex(colData, w, h);

  return {
    centerTex, covATex, covBTex, colorTex,
    texWidth: w, texHeight: h, texCount: padded,
  };
}

function createFloatTex(data, width, height) {
  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
  tex.internalFormat = 'RGBA32F';
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  tex.flipY = false;
  return tex;
}
