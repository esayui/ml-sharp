/**
 * Parse binary PLY vertex data.
 * Reads vertices into TypedArrays, then skips metadata.
 */
export function parseVertices(buffer, header) {
  const { vertexCount, properties, dataOffset } = header;
  const view = new DataView(buffer, dataOffset);

  // Build property map
  const propMap = {};
  let byteOffset = 0;
  for (const prop of properties) {
    propMap[prop.name] = { offset: byteOffset, type: prop.type };
    byteOffset += prop.type === 'float' ? 4 : prop.type === 'uint' ? 4 : prop.type === 'int' ? 4 : prop.type === 'uchar' ? 1 : 4;
  }
  const vertexStride = byteOffset;

  // Allocate typed arrays
  const positions = new Float32Array(vertexCount * 3);
  const colors = new Float32Array(vertexCount * 3);   // RGB after SH conversion
  const opacities = new Float32Array(vertexCount);
  const scales = new Float32Array(vertexCount * 3);
  const rotations = new Float32Array(vertexCount * 4);

  // Determine if binary data is big enough
  const totalBinarySize = buffer.byteLength - dataOffset;
  const expectedVertexSize = vertexCount * vertexStride;
  if (totalBinarySize < expectedVertexSize) {
    console.warn(`Binary data shorter than expected: ${totalBinarySize} vs ${expectedVertexSize}`);
  }

  // Read all vertices (DataView starts at dataOffset, so vertexBase is relative)
  for (let i = 0; i < vertexCount; i++) {
    const vertexBase = i * vertexStride;

    // Position
    positions[i * 3]     = view.getFloat32(vertexBase + propMap.x.offset, true);
    positions[i * 3 + 1] = view.getFloat32(vertexBase + propMap.y.offset, true);
    positions[i * 3 + 2] = view.getFloat32(vertexBase + propMap.z.offset, true);

    // Color (SH DC coefficients — raw, will be processed later)
    colors[i * 3]     = view.getFloat32(vertexBase + propMap.f_dc_0.offset, true);
    colors[i * 3 + 1] = view.getFloat32(vertexBase + propMap.f_dc_1.offset, true);
    colors[i * 3 + 2] = view.getFloat32(vertexBase + propMap.f_dc_2.offset, true);

    // Opacity (logit)
    opacities[i] = view.getFloat32(vertexBase + propMap.opacity.offset, true);

    // Scale (log)
    scales[i * 3]     = view.getFloat32(vertexBase + propMap.scale_0.offset, true);
    scales[i * 3 + 1] = view.getFloat32(vertexBase + propMap.scale_1.offset, true);
    scales[i * 3 + 2] = view.getFloat32(vertexBase + propMap.scale_2.offset, true);

    // Rotation quaternion (w, x, y, z order from SHARP)
    if (propMap.rot_0 !== undefined) {
      rotations[i * 4]     = view.getFloat32(vertexBase + propMap.rot_0.offset, true);
      rotations[i * 4 + 1] = view.getFloat32(vertexBase + propMap.rot_1.offset, true);
      rotations[i * 4 + 2] = view.getFloat32(vertexBase + propMap.rot_2.offset, true);
      rotations[i * 4 + 3] = view.getFloat32(vertexBase + propMap.rot_3.offset, true);
    }
  }

  return { positions, colors, opacities, scales, rotations };
}
