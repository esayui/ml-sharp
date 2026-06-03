// 3D Gaussian Splatting fragment shader
// Evaluates the 2D Gaussian function at the current fragment.

in vec3 vColor;
in float vOpacity;
in vec3 vConic;
in vec2 vCenter;

out vec4 fragColor;

uniform vec2 uViewport;

void main() {
    // Compute offset from splat center in normalized device coords
    vec2 dx = (gl_FragCoord.xy - vCenter * uViewport * 0.5 - uViewport * 0.5) / uViewport;

    // Evaluate 2D Gaussian: exp(-0.5 * d^T Σ⁻¹ d)
    // conic already has the -0.5 pre-multiplied
    float power = vConic.x * dx.x * dx.x + 2.0 * vConic.y * dx.x * dx.y + vConic.z * dx.y * dx.y;

    // Fast early-out: if power > 0 we're outside the core
    if (power > 0.0) discard;

    float alpha = min(0.99, exp(power) * vOpacity);
    if (alpha < 1.0 / 255.0) discard;

    fragColor = vec4(vColor * alpha, alpha);
}
