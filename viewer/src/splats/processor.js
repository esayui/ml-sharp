/**
 * Process raw splat data: SH→RGB, activation functions, covariance matrices.
 * Matches the transformations in sharp.utils.gaussians.load_ply.
 */
const SH_C0 = 0.28209479177387814; // sqrt(1 / (4*PI))

export function processSplats(positions, shCoeffs, opacities, scales, rotations, onProgress) {
  const N = opacities.length;
  const processedColors = new Float32Array(N * 3);
  const processedOpacities = new Float32Array(N);
  const covariances = new Float32Array(N * 6); // 6 unique elements of symmetric 3x3

  const CHUNK = 100000;
  for (let start = 0; start < N; start += CHUNK) {
    const end = Math.min(start + CHUNK, N);

    for (let i = start; i < end; i++) {
      // SH DC → RGB: color = f_dc * SH_C0 + 0.5
      const r = clamp(shCoeffs[i * 3] * SH_C0 + 0.5, 0, 1);
      const g = clamp(shCoeffs[i * 3 + 1] * SH_C0 + 0.5, 0, 1);
      const b = clamp(shCoeffs[i * 3 + 2] * SH_C0 + 0.5, 0, 1);
      processedColors[i * 3] = r;
      processedColors[i * 3 + 1] = g;
      processedColors[i * 3 + 2] = b;

      // Opacity: sigmoid
      processedOpacities[i] = sigmoid(opacities[i]);

      // Scale: exp
      const s0 = Math.exp(scales[i * 3]);
      const s1 = Math.exp(scales[i * 3 + 1]);
      const s2 = Math.exp(scales[i * 3 + 2]);

      // Normalize quaternion
      const qw = rotations[i * 4];
      const qx = rotations[i * 4 + 1];
      const qy = rotations[i * 4 + 2];
      const qz = rotations[i * 4 + 3];
      const qn = Math.sqrt(qw * qw + qx * qx + qy * qy + qz * qz) || 1;
      const rw = qw / qn, rx = qx / qn, ry = qy / qn, rz = qz / qn;

      // Quaternion to rotation matrix
      const R = quatToMat3(rw, rx, ry, rz);

      // Scale squared
      const S2 = [s0 * s0, s1 * s1, s2 * s2];

      // cov3d = R @ diag(S²) @ Rᵀ (6 unique elements, upper triangle)
      // R is column-major: [r0,r1,r2, r3,r4,r5, r6,r7,r8]
      const cov00 = S2[0] * R[0] * R[0] + S2[1] * R[3] * R[3] + S2[2] * R[6] * R[6];
      const cov01 = S2[0] * R[0] * R[1] + S2[1] * R[3] * R[4] + S2[2] * R[6] * R[7];
      const cov02 = S2[0] * R[0] * R[2] + S2[1] * R[3] * R[5] + S2[2] * R[6] * R[8];
      const cov11 = S2[0] * R[1] * R[1] + S2[1] * R[4] * R[4] + S2[2] * R[7] * R[7];
      const cov12 = S2[0] * R[1] * R[2] + S2[1] * R[4] * R[5] + S2[2] * R[7] * R[8];
      const cov22 = S2[0] * R[2] * R[2] + S2[1] * R[5] * R[5] + S2[2] * R[8] * R[8];

      covariances[i * 6]     = cov00;
      covariances[i * 6 + 1] = cov01;
      covariances[i * 6 + 2] = cov02;
      covariances[i * 6 + 3] = cov11;
      covariances[i * 6 + 4] = cov12;
      covariances[i * 6 + 5] = cov22;
    }

    if (onProgress) onProgress(Math.min(end / N, 1));
  }

  return { colors: processedColors, opacities: processedOpacities, covariances };
}

function sigmoid(x) {
  return 1.0 / (1.0 + Math.exp(-x));
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Quaternion to 3x3 rotation matrix (column-major).
 * q = [w, x, y, z]
 */
function quatToMat3(qw, qx, qy, qz) {
  const xx = qx * qx, yy = qy * qy, zz = qz * qz;
  const xy = qx * qy, xz = qx * qz, yz = qy * qz;
  const wx = qw * qx, wy = qw * qy, wz = qw * qz;

  return [
    1 - 2 * (yy + zz), 2 * (xy + wz),     2 * (xz - wy),
    2 * (xy - wz),     1 - 2 * (xx + zz), 2 * (yz + wx),
    2 * (xz + wy),     2 * (yz - wx),     1 - 2 * (xx + yy),
  ];
}
