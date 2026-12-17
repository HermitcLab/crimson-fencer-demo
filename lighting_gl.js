/* Real-Time WebGL 2D Pixel-Art Deferred Lighting Engine (Normal + Depth + Relief Shadow)
 * Renders crisp 1x pixel-art (640x360) multi-light shading with NEAREST sampling:
 *   - Directional Moonlight with depth-height raymarched self-shadowing
 *   - Up to 8 dynamic 3D point lights (braziers, player dash/thrust flash, boss slam, hit sparks, optional cursor torch)
 *   - Depth-stratified atmospheric indigo mist + pixel-art cel/specular relief
 *   - 5 live view modes: LIT, ALBEDO, NORMAL, DEPTH, LIGHT ONLY
 */
window.PixelLightRenderer = (() => {
  const VS = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const FS = `
    precision highp float;
    varying vec2 vUv;

    uniform sampler2D uAlb;
    uniform sampler2D uNor;
    uniform sampler2D uDep;

    uniform vec2 uSize;
    uniform vec3 uMoonDir;
    uniform vec3 uMoonCol;
    uniform float uMoonInt;
    uniform vec3 uAmbient;
    uniform float uRelief;
    uniform float uShadow;
    uniform float uSpec;
    uniform float uFogAmt;
    uniform vec3 uFogCol;
    uniform float uQuantize;
    uniform float uViewMode; // 0=LIT, 1=ALBEDO, 2=NORMAL, 3=DEPTH, 4=LIGHT_ONLY

    uniform int uNumLights;
    uniform vec4 uLightPos[8]; // xy = screen px, z = height above depth=0, w = radius px
    uniform vec4 uLightCol[8]; // rgb = color, w = intensity

    vec2 pxToUv(vec2 q) {
      return clamp(q, vec2(0.5), uSize - 0.5) / uSize;
    }

    float sampleDepth(vec2 q) {
      return texture2D(uDep, pxToUv(q)).r;
    }

    float quant(float v) {
      return uQuantize > 0.5 ? floor(v * 6.0 + 0.35) / 6.0 : v;
    }

    void main() {
      vec2 q = vUv * uSize;
      vec2 uv = pxToUv(q);
      vec3 alb = texture2D(uAlb, uv).rgb;
      vec3 rawNor = texture2D(uNor, uv).rgb;
      float d = texture2D(uDep, uv).r;

      if (uViewMode > 3.5) {
        // handled below after lighting calc
      } else if (uViewMode > 2.5) {
        gl_FragColor = vec4(vec3(d), 1.0);
        return;
      } else if (uViewMode > 1.5) {
        gl_FragColor = vec4(rawNor, 1.0);
        return;
      } else if (uViewMode > 0.5) {
        gl_FragColor = vec4(alb, 1.0);
        return;
      }

      // OpenGL normal (+X right, +Y up, +Z out) -> screen space (+Y down)
      vec3 n = rawNor * 2.0 - 1.0;
      n = normalize(vec3(n.x, -n.y, max(n.z, 0.06)));

      float zSurf = d * uRelief;
      vec3 P = vec3(q, zSurf);

      // Detect self-emissive pixels: moon disc in far sky OR hot fiery brazier flames
      float maxC = max(alb.r, max(alb.g, alb.b));
      float isMoon = (d < 0.25 && maxC > 0.62) ? smoothstep(0.62, 0.85, maxC) : 0.0;
      float isFire = (d > 0.65 && alb.r > 0.72 && alb.r - alb.b > 0.38) ? smoothstep(0.68, 0.92, alb.r) : 0.0;
      float emissive = clamp(max(isMoon * 0.95, isFire), 0.0, 1.0);

      // 1) Directional Moonlight + 16-step depth-height raymarched self-shadowing (foreground & mid arches!)
      vec3 mDir = normalize(uMoonDir);
      float mLam = max(dot(n, mDir), 0.0);
      float mOcc = 0.0;
      if (uShadow > 0.01 && d > 0.26) {
        float stepSpan = 72.0;
        for (int i = 1; i <= 16; i++) {
          vec3 s = P + mDir * (stepSpan * float(i) / 16.0);
          if (s.x < 0.0 || s.y < 0.0 || s.x > uSize.x || s.y > uSize.y) break;
          float hSamp = sampleDepth(s.xy) * uRelief;
          // Only let same-or-closer layer cast relief shadow (prevents far sky shadow artifacts)
          if (hSamp > zSurf + 2.0) {
            mOcc = max(mOcc, clamp((hSamp - s.z - 2.0) / 8.0, 0.0, 1.0));
          }
        }
      }
      float mSh = 1.0 - uShadow * mOcc;
      float mDiff = quant(mLam * mSh);
      vec3 mHalf = normalize(mDir + vec3(0.0, 0.0, 1.0));
      float mSpec = pow(max(dot(n, mHalf), 0.0), 28.0) * uSpec * 0.45 * mSh * smoothstep(0.28, 0.45, d);

      // Sky stays softly lit by moon/ambient; foreground masonry has richer moody contrast
      float skyWeight = 1.0 - smoothstep(0.18, 0.30, d);
      vec3 ambTerm = mix(uAmbient, vec3(0.82, 0.80, 0.92), skyWeight * 0.78);
      vec3 totalDiff = ambTerm + uMoonCol * (mDiff * uMoonInt * (1.0 - skyWeight * 0.55));
      vec3 totalSpec = uMoonCol * mSpec;

      // 2) Up to 8 Dynamic Point Lights (braziers, dash flash, boss slam, hit spark, cursor torch!)
      //
      // Pixel-art-faithful point-light model (fixes the "magnifying lens" look when a light passes over the background):
      //   - The light hangs at ONE height above the whole scene plane. Per-pixel depth no longer bends the light
      //     direction or the falloff: Depth-Anything depth is a smooth blob per layer, and feeding it into a light
      //     only ~25-80px above the surface made a dome of shading that bulged columns and bricks outward.
      //   - Falloff is in screen XY only, so every layer gets the same pool size instead of a per-layer hotspot disc.
      //   - No broad Blinn highlight on flat stone. With nearly flat normals and the view straight on, Blinn makes a
      //     round, additive, albedo-independent sheen under the light, which reads as a glass lens on the wall.
      //     Only carved bevels (normals that tilt) catch a small glint, tinted by the stone's own colour.
      //   - Normals are softened for point lights, and only relief within the SAME layer casts a point shadow, so a
      //     near light cannot throw a magnified copy of a brazier or platform silhouette onto the parallax arches.
      float fgMask = smoothstep(0.16, 0.34, d);
      vec3 nP = normalize(vec3(n.xy * 0.72, n.z));
      float bevel = smoothstep(0.10, 0.38, length(n.xy));
      for (int i = 0; i < 8; i++) {
        if (i >= uNumLights) break;
        vec4 lp = uLightPos[i];
        vec4 lc = uLightCol[i];
        if (lc.w <= 0.001) continue;

        vec2 dxy = lp.xy - q;
        float dist = length(dxy);
        float rad = max(lp.w, 1.0);
        if (dist > rad * 2.4) continue;

        // Constant light height above the scene plane (independent of per-pixel depth)
        float lh = max(lp.z - uRelief * 0.35, 48.0);
        vec3 lDir = normalize(vec3(dxy, lh));
        // Gentle wrap diffuse (0.22) so carved pixel stone bevels catch rim light
        float wrapLam = clamp((dot(nP, lDir) + 0.22) / 1.22, 0.0, 1.0);
        float att = 1.0 / (1.0 + (dist * dist) / (rad * rad));
        att *= smoothstep(rad * 2.4, rad * 0.55, dist);

        // Short relief shadow from carvings in the same layer only (no cross-layer silhouette projection)
        float pOcc = 0.0;
        if (uShadow > 0.01 && d > 0.30 && lc.w > 0.85 && dist < rad * 1.5) {
          vec3 P0 = vec3(q, zSurf);
          float pFar = min(dist, 24.0);
          for (int k = 1; k <= 8; k++) {
            vec3 ps = P0 + lDir * (pFar * float(k) / 8.0);
            if (ps.x < 0.0 || ps.y < 0.0 || ps.x > uSize.x || ps.y > uSize.y) break;
            float hs = sampleDepth(ps.xy) * uRelief;
            if (hs > zSurf + 2.5 && hs < zSurf + 14.0) {
              pOcc = max(pOcc, clamp((hs - ps.z - 2.5) / 9.0, 0.0, 1.0));
            }
          }
        }
        float pSh = 1.0 - (uShadow * 0.5) * pOcc;
        // 1.3x diffuse gain gives back the warmth the removed sheen used to add, but as albedo-tinted light
        float contrib = quant(wrapLam * att * pSh) * lc.w * mix(0.18, 1.0, fgMask) * 1.3;

        // Small bevel glint only (no flat-surface sheen disc), coloured by the albedo
        vec3 hVec = normalize(lDir + vec3(0.0, 0.0, 1.0));
        float sp = pow(max(dot(n, hVec), 0.0), 40.0) * uSpec * 0.35 * bevel * att * pSh * lc.w * fgMask;

        totalDiff += lc.rgb * contrib;
        totalSpec += lc.rgb * (0.35 + alb) * sp;
      }

      vec3 litCol = alb * totalDiff + totalSpec;
      // Preserve self-luminous moon & brazier fire glow!
      litCol = mix(litCol, alb * 1.22 + vec3(0.10, 0.04, 0.02) * isFire, emissive);

      // Subtle atmospheric depth fog on distant midground arches & horizon
      float fogFactor = (1.0 - smoothstep(0.22, 0.72, d)) * uFogAmt * (1.0 - skyWeight);
      litCol = mix(litCol, uFogCol, fogFactor);

      if (uViewMode > 3.5) {
        // Pure lighting pass view ("LIGHT ONLY")
        gl_FragColor = vec4(clamp(totalDiff * 0.65 + totalSpec, 0.0, 1.0), 1.0);
      } else {
        gl_FragColor = vec4(clamp(litCol, 0.0, 1.0), 1.0);
      }
    }
  `;

  function create(w, h) {
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const gl = cv.getContext("webgl", { antialias: false, alpha: false, preserveDrawingBuffer: false });
    if (!gl) return null;

    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.error("PixelLightRenderer shader error:", gl.getShaderInfoLog(s));
        return null;
      }
      return s;
    };
    const vs = compile(gl.VERTEX_SHADER, VS);
    const fs = compile(gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return null;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error("PixelLightRenderer link error:", gl.getProgramInfoLog(prog));
      return null;
    }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);

    const makeTex = () => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      return t;
    };
    const texAlb = makeTex();
    const texNor = makeTex();
    const texDep = makeTex();

    const uNames = [
      "uAlb", "uNor", "uDep", "uSize", "uMoonDir", "uMoonCol", "uMoonInt",
      "uAmbient", "uRelief", "uShadow", "uSpec", "uFogAmt", "uFogCol",
      "uQuantize", "uViewMode", "uNumLights", "uLightPos", "uLightCol",
    ];
    const U = {};
    for (const n of uNames) U[n] = gl.getUniformLocation(prog, n);

    const posArr = new Float32Array(8 * 4);
    const colArr = new Float32Array(8 * 4);

    function render(albCanvas, norCanvas, depCanvas, params) {
      gl.useProgram(prog);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texAlb);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, albCanvas);
      gl.uniform1i(U.uAlb, 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, texNor);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, norCanvas);
      gl.uniform1i(U.uNor, 1);

      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, texDep);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, depCanvas);
      gl.uniform1i(U.uDep, 2);

      gl.uniform2f(U.uSize, w, h);
      gl.uniform3fv(U.uMoonDir, params.moonDir || [0.35, -0.72, 0.58]);
      gl.uniform3fv(U.uMoonCol, params.moonCol || [0.76, 0.80, 1.0]);
      gl.uniform1f(U.uMoonInt, params.moonInt ?? 0.62);
      gl.uniform3fv(U.uAmbient, params.ambient || [0.24, 0.24, 0.34]);
      gl.uniform1f(U.uRelief, params.relief ?? 96.0);
      gl.uniform1f(U.uShadow, params.shadow ?? 0.48);
      gl.uniform1f(U.uSpec, params.spec ?? 0.42);
      gl.uniform1f(U.uFogAmt, params.fogAmt ?? 0.28);
      gl.uniform3fv(U.uFogCol, params.fogCol || [0.10, 0.12, 0.22]);
      gl.uniform1f(U.uQuantize, params.quantize ? 1.0 : 0.0);
      gl.uniform1f(U.uViewMode, params.viewMode ?? 0);

      const lights = params.lights || [];
      const count = Math.min(8, lights.length);
      posArr.fill(0);
      colArr.fill(0);
      for (let i = 0; i < count; i++) {
        const L = lights[i];
        posArr[i * 4 + 0] = L.x;
        posArr[i * 4 + 1] = L.y;
        posArr[i * 4 + 2] = L.z;
        posArr[i * 4 + 3] = L.radius;
        colArr[i * 4 + 0] = L.r;
        colArr[i * 4 + 1] = L.g;
        colArr[i * 4 + 2] = L.b;
        colArr[i * 4 + 3] = L.intensity;
      }
      gl.uniform1i(U.uNumLights, count);
      gl.uniform4fv(U.uLightPos, posArr);
      gl.uniform4fv(U.uLightCol, colArr);

      gl.viewport(0, 0, w, h);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return cv;
    }

    return { canvas: cv, render };
  }

  return { create };
})();
