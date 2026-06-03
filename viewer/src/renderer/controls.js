/**
 * Hybrid camera controller: OrbitControls (mouse) + WASD (keyboard movement).
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export class HybridControls {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;

    this.orbit = new OrbitControls(camera, domElement);
    this.orbit.enableDamping = true;
    this.orbit.dampingFactor = 0.08;
    this.orbit.target.set(0, 0, 5);
    this.orbit.update();

    this.keys = { w: false, a: false, s: false, d: false, q: false, e: false, shift: false };
    this.moveSpeed = 1.0;
    this._setupKeyboard();

    // Transformation vectors (reused)
    this._right = new THREE.Vector3();
    this._forward = new THREE.Vector3();
    this._move = new THREE.Vector3();
    this._delta = new THREE.Vector3();
  }

  _setupKeyboard() {
    const onKey = (e, down) => {
      switch (e.code) {
        case 'KeyW': this.keys.w = down; break;
        case 'KeyA': this.keys.a = down; break;
        case 'KeyS': this.keys.s = down; break;
        case 'KeyD': this.keys.d = down; break;
        case 'KeyQ': this.keys.q = down; break;
        case 'KeyE': this.keys.e = down; break;
        case 'ShiftLeft': case 'ShiftRight': this.keys.shift = down; break;
        // Reset view with R
        case 'KeyR': if (down) this.resetView(); break;
      }
    };
    window.addEventListener('keydown', e => { if (!e.repeat) onKey(e, true); });
    window.addEventListener('keyup', e => onKey(e, false));
  }

  update(deltaTime) {
    const dt = Math.min(deltaTime, 0.1); // cap to avoid jumps on tab switch
    const speed = this.moveSpeed * (this.keys.shift ? 3 : 1);

    // Compute camera-local movement
    this.camera.getWorldDirection(this._forward);
    this._right.crossVectors(this._forward, this.camera.up).normalize();

    // WASD: w/s = forward/back, a/d = left/right
    this._move.set(0, 0, 0);
    if (this.keys.w) this._move.z += 1;
    if (this.keys.s) this._move.z -= 1;
    if (this.keys.a) this._move.x -= 1;
    if (this.keys.d) this._move.x += 1;
    if (this.keys.q) this._move.y -= 1;
    if (this.keys.e) this._move.y += 1;

    if (this._move.lengthSq() > 0) {
      this._move.normalize();
      this._delta.set(0, 0, 0);
      this._delta.addScaledVector(this._right, this._move.x * speed * dt);
      this._delta.addScaledVector(this.camera.up, this._move.y * speed * dt);
      // Forward in XZ plane only for more natural movement
      const forwardXZ = new THREE.Vector3(this._forward.x, 0, this._forward.z).normalize();
      this._delta.addScaledVector(forwardXZ, this._move.z * speed * dt);

      this.orbit.target.add(this._delta);
      this.camera.position.add(this._delta);
    }

    this.orbit.update();
  }

  resetView() {
    this.camera.position.set(0, 0, 5);
    this.orbit.target.set(0, 0, 5);
    this.orbit.update();
  }

  dispose() {
    this.orbit.dispose();
  }
}
