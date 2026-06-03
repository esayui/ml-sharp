// 3D Gaussian Splatting vertex shader
// Renders each Gaussian as a screen-facing billboard quad.
// The quad size is derived from projecting the 3D covariance matrix.

uniform sampler2D uCenter;
uniform sampler2D uCovA;
uniform sampler2D uCovB;
uniform sampler2D uColor;
uniform vec2 uTexSize;
uniform vec2 uViewport;
uniform mat4 uView;
uniform mat4 uProjection;
uniform float uFocalX;
uniform float uFocalY;

out vec3 vColor;
out float vOpacity;
out vec3 vConic;
out vec2 vCenter;

const vec2 corners[4] = vec2[4](
    vec2(-1.0, -1.0),
    vec2( 1.0, -1.0),
    vec2(-1.0,  1.0),
    vec2( 1.0,  1.0)
);

void main() {
    int idx = gl_InstanceID;
    ivec2 tc = ivec2(idx % int(uTexSize.x), idx / int(uTexSize.x));

    vec4 center = texelFetch(uCenter, tc, 0);
    vec4 covA = texelFetch(uCovA, tc, 0);
    vec4 covB = texelFetch(uCovB, tc, 0);
    vec4 colOp = texelFetch(uColor, tc, 0);

    vec3 pos = center.xyz;
    vec3 cov_0 = vec3(covA.x, covA.y, covA.z);
    vec3 cov_1 = vec3(covA.y, covA.w, covB.x);
    vec3 cov_2 = vec3(covA.z, covB.x, covB.y);
    mat3 cov3d = mat3(cov_0, cov_1, cov_2);

    vColor = colOp.rgb;
    vOpacity = colOp.a;

    // Transform position to view space
    vec4 viewPos = uView * vec4(pos, 1.0);

    // Projective Jacobian at this point
    // J = [[fx/z, 0, -fx*x/z²], [0, fy/z, -fy*y/z²], [0, 0, 0]]
    float vz = viewPos.z;
    float vx = viewPos.x;
    float vy = viewPos.y;

    // Compute the 3x3 affine approximation of the projective transform
    // W = view_rotation * J (top 3x3 of view matrix times Jacobian)
    mat3 Vrk = mat3(uView);
    mat3 J = mat3(
        uFocalX / vz, 0.0, -uFocalX * vx / (vz * vz),
        0.0, uFocalY / vz, -uFocalY * vy / (vz * vz),
        0.0, 0.0, 0.0
    );

    mat3 W = transpose(Vrk) * J;

    // Project 3D covariance to 2D
    mat3 cov2d_full = transpose(W) * cov3d * W;

    // Top-left 2x2 of the projected covariance
    float a = cov2d_full[0][0];
    float b = cov2d_full[0][1];
    float c = cov2d_full[1][1];

    // Add a small epsilon to prevent singular matrices
    a += 0.001;
    c += 0.001;

    // Compute conic (inverse of 2D cov, pre-multiplied by -0.5)
    float det = a * c - b * b;
    if (det <= 0.0) det = 1e-10;
    float invDet = 1.0 / det;

    vConic = vec3(
        c * invDet * (-0.5),
        -b * invDet * (-0.5),
        a * invDet * (-0.5)
    );

    // Compute bounding box of the 3-sigma ellipse
    // Eigenvalues: λ = (trace ± sqrt(trace² - 4*det)) / 2
    float trace = a + c;
    float disc = sqrt(max(trace * trace - 4.0 * det, 0.0));
    float lambda1 = (trace + disc) * 0.5;
    float lambda2 = (trace - disc) * 0.5;

    // Bounding square size
    float s = 3.0 * sqrt(max(lambda1, lambda2)) * 2.0;

    // Clip-space position of the splat center
    vec4 clipCenter = uProjection * viewPos;

    // Generate billboard quad that encompasses the 3-sigma ellipse
    vec2 corner = corners[gl_VertexID];
    vec2 screenOffset = corner * s / uViewport;

    gl_Position = clipCenter + vec4(screenOffset.x * clipCenter.w, screenOffset.y * clipCenter.w, 0.0, 0.0);
    vCenter = gl_Position.xy;
}
