/**
 * Parse the ASCII header of a PLY file.
 * Returns vertex count, property metadata, and byte offset to binary data.
 */
export function parseHeader(buffer) {
  const headerText = new TextDecoder().decode(buffer.slice(0, 8192));
  const lines = headerText.split('\n');

  if (!lines[0].startsWith('ply')) throw new Error('Not a PLY file');

  const format = lines.find(l => l.startsWith('format'));
  if (!format?.includes('binary_little_endian')) {
    throw new Error('Only binary_little_endian PLY is supported');
  }

  const vertexLine = lines.find(l => l.startsWith('element vertex'));
  const vertexCount = vertexLine ? parseInt(vertexLine.split(' ')[2], 10) : 0;
  if (!vertexCount) throw new Error('No vertex element found');

  const properties = [];
  let inVertex = false;
  const metadataElements = [];
  let inMeta = false;
  let metaName = '';
  let metaCount = 0;

  for (const line of lines) {
    if (line.startsWith('element vertex')) {
      inVertex = true;
      inMeta = false;
      continue;
    }
    if (inVertex && line.startsWith('property')) {
      const parts = line.split(' ');
      properties.push({ name: parts[2], type: parts[1] });
    }
    if (inVertex && line.startsWith('element ') && !line.startsWith('element vertex')) {
      inVertex = false;
      const parts = line.split(' ');
      metaName = parts[1];
      metaCount = parseInt(parts[2], 10);
      inMeta = true;
      continue;
    }
    if (inMeta && line.startsWith('property')) {
      const parts = line.split(' ');
      metadataElements.push({ element: metaName, count: metaCount, type: parts[1] });
      inMeta = false;
    }
    if (!inVertex && line.startsWith('element ') && !line.startsWith('element vertex')) {
      const parts = line.split(' ');
      metaName = parts[1];
      metaCount = parseInt(parts[2], 10);
      inMeta = true;
      continue;
    }
  }

  const dataOffset = headerText.indexOf('end_header\n') + 'end_header\n'.length;

  return { vertexCount, properties, metadataElements, dataOffset };
}
