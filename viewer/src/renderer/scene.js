/**
 * Three.js scene setup: renderer, camera, lights, background, animation loop.
 */
import * as THREE from 'three';

export function createScene(container) {
  // Renderer
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  // Scene
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xffffff);

  // Camera
  const camera = new THREE.PerspectiveCamera(
    60,
    container.clientWidth / container.clientHeight,
    0.1,
    1000
  );
  camera.position.set(0, 0, 5);
  camera.lookAt(0, 0, 5);

  // Coordinate grid on XZ plane (ground)
  const gridSize = 50;
  const gridHelper = new THREE.GridHelper(gridSize, 50, 0xcccccc, 0xe8e8e8);
  gridHelper.position.y = -10;
  scene.add(gridHelper);

  // XYZ axes — thin colored lines
  const axisLen = 20;
  const axisGroup = new THREE.Group();

  function addAxis(dir, color) {
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0), dir.clone().multiplyScalar(axisLen)
    ]);
    const mat = new THREE.LineBasicMaterial({ color, linewidth: 1, transparent: true, opacity: 0.7 });
    axisGroup.add(new THREE.Line(geo, mat));
    // Small arrowhead cone
    const coneGeo = new THREE.ConeGeometry(0.15, 0.5, 8, 8);
    const coneMat = new THREE.MeshBasicMaterial({ color });
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.copy(dir.clone().multiplyScalar(axisLen));
    cone.rotation.z = -Math.PI / 2;
    if (dir.y !== 0) cone.rotation.set(0, 0, 0);
    if (dir.z !== 0) cone.rotation.set(-Math.PI / 2, 0, 0);
    axisGroup.add(cone);
  }
  addAxis(new THREE.Vector3(1, 0, 0), 0xef4444); // X red
  addAxis(new THREE.Vector3(0, 1, 0), 0x22c55e); // Y green
  addAxis(new THREE.Vector3(0, 0, 1), 0x3b82f6); // Z blue
  scene.add(axisGroup);

  return { renderer, scene, camera, axisGroup };
}

export function resizeScene({ renderer, camera }, container) {
  const w = container.clientWidth;
  const h = container.clientHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
