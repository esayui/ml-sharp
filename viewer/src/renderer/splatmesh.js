/**
 * Custom instanced mesh for rendering 3D Gaussian splats.
 * Uses a quad base geometry instanced N times, with each instance
 * reading its splat data from GPU textures via texelFetch.
 */
import * as THREE from 'three';
import splatVert from './shaders/splat.vert?raw';
import splatFrag from './shaders/splat.frag?raw';

export class SplatMesh {
  constructor(gl, textures, splatCount) {
    this.gl = gl;
    this.textures = textures;
    this.splatCount = splatCount;

    // Base quad geometry (4 vertices for TRIANGLE_STRIP)
    const geom = new THREE.BufferGeometry();
    const verts = new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]);
    geom.setAttribute('position', new THREE.BufferAttribute(verts, 3));

    // Uniforms
    this.uniforms = {
      uCenter: { value: textures.centerTex },
      uCovA: { value: textures.covATex },
      uCovB: { value: textures.covBTex },
      uColor: { value: textures.colorTex },
      uTexSize: { value: new THREE.Vector2(textures.texWidth, textures.texHeight) },
      uViewport: { value: new THREE.Vector2(1, 1) },
      uView: { value: new THREE.Matrix4() },
      uProjection: { value: new THREE.Matrix4() },
      uFocalX: { value: 1000 },
      uFocalY: { value: 1000 },
    };

    this.material = new THREE.RawShaderMaterial({
      vertexShader: splatVert,
      fragmentShader: splatFrag,
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.NormalBlending,
    });

    this.mesh = new THREE.Mesh(geom, this.material);
    this.mesh.frustumCulled = false;
  }

  updateCamera(camera, viewportWidth, viewportHeight) {
    this.uniforms.uView.value.copy(camera.matrixWorldInverse);
    this.uniforms.uProjection.value.copy(camera.projectionMatrix);
    this.uniforms.uViewport.value.set(viewportWidth, viewportHeight);

    // Focal lengths from camera
    const fov = camera.fov * Math.PI / 180.0;
    const focalY = viewportHeight / (2.0 * Math.tan(fov / 2.0));
    const focalX = focalY * (viewportWidth / viewportHeight);
    this.uniforms.uFocalX.value = focalX;
    this.uniforms.uFocalY.value = focalY;
  }

  /**
   * Draw custom instanced draw call.
   * Three.js doesn't natively support drawArraysInstanced with custom shaders,
   * so we do a manual draw call.
   */
  render(camera, viewportWidth, viewportHeight) {
    this.updateCamera(camera, viewportWidth, viewportHeight);

    const gl = this.gl;
    const renderer = this._renderer;
    this.material.uniformsNeedUpdate = true;

    // Use Three.js's renderer to handle our custom material
    if (renderer) {
      const state = renderer.state;
      state.setCullFace(2); // THREE.CullFaceBack = 2... actually disable culling

      renderer.renderBufferDirect(camera, null, this.mesh.geometry, this.material, this.mesh, null);
    }
  }

  setRenderer(renderer) {
    this._renderer = renderer;
  }
}
