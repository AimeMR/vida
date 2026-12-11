import * as THREE from 'three';

const BARRETINA_VERT = /* glsl */ `
varying vec3 vNormalView;
varying vec3 vViewPos;
varying vec2 vUv;

void main() {
  vUv = uv;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vViewPos = -mvPosition.xyz;
  vNormalView = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mvPosition;
}
`;

const BARRETINA_FRAG = /* glsl */ `
uniform vec3 uColorShadow;
uniform vec3 uColorMid;
uniform vec3 uColorHighlight;
uniform float uWarmRim;
uniform float uWeaveScale;
uniform float uWeaveStrength;

varying vec3 vNormalView;
varying vec3 vViewPos;
varying vec2 vUv;

void main() {
  vec3 N = normalize(vNormalView);
  vec3 V = normalize(vViewPos);

  // Mateixa direcció de llum càlida que l'orbe principal (dalt a l'esquerra)
  vec3 L = normalize(vec3(-0.34, 0.44, 0.83));
  float ndl = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0);
  float softGlow = pow(clamp(dot(N, L), 0.0, 1.0), 2.4);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, 2.5);

  vec3 col = mix(uColorShadow, uColorMid, smoothstep(0.14, 0.72, ndl));
  col = mix(col, uColorHighlight, softGlow * 0.42);

  // Subtil textura de teixit de llana per donar volum artesanal sense soroll brusc
  float weave =
    sin(vUv.x * uWeaveScale * 6.28318) * sin(vUv.y * (uWeaveScale * 0.55) * 6.28318);
  col += weave * uWeaveStrength;

  // Reflex càlid molt suau de l'orbe groc a la part inferior/vora
  vec3 warmBounce = vec3(1.0, 0.86, 0.48);
  col = mix(col, warmBounce, fresnel * uWarmRim);

  gl_FragColor = vec4(col, 1.0);
}
`;

interface ProfileSample {
  rx: number;
  rz: number;
}

/**
 * Genera una geometria orgànica al llarg d'una corba 3D fent servir un marc de transport paral·lel
 * (sense torsions de Frenet) i normals suaus cap a fora.
 */
function buildLoftedGeometry(
  curve: THREE.CatmullRomCurve3,
  profileAt: (t: number, angle: number) => ProfileSample,
  lengthSegments: number,
  radialSegments: number,
  options: { closeTip?: boolean; closeBase?: boolean } = {},
): THREE.BufferGeometry {
  const ringCount = lengthSegments + 1;
  const stride = radialSegments + 1;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const tangents: THREE.Vector3[] = [];
  const points: THREE.Vector3[] = [];
  for (let i = 0; i < ringCount; i += 1) {
    const t = i / lengthSegments;
    points.push(curve.getPoint(t));
    tangents.push(curve.getTangent(t).normalize());
  }

  // Marc inicial ortonormal (u ~ +X, v ~ +Z, T ~ +Y) amb (T × v) = -u i (u × T) = -v, o (T × u) = -v
  // Triem u = dreta (+X), v = davant (+Z) de manera que (T × v) = +u => normals cap a fora.
  const uFrames: THREE.Vector3[] = [];
  const vFrames: THREE.Vector3[] = [];

  const t0 = tangents[0]!;
  const initU = new THREE.Vector3(1, 0, 0)
    .addScaledVector(t0, -t0.x)
    .normalize();
  const initV = new THREE.Vector3().crossVectors(initU, t0).normalize();
  // Ajustem el signe perquè initV apunti cap a +Z (davant)
  if (initV.z < 0) {
    initV.negate();
  }
  uFrames.push(initU);
  vFrames.push(initV);

  const rotAxis = new THREE.Vector3();
  const q = new THREE.Quaternion();
  for (let i = 1; i < ringCount; i += 1) {
    const prevT = tangents[i - 1]!;
    const currT = tangents[i]!;
    const prevU = uFrames[i - 1]!;
    const dot = THREE.MathUtils.clamp(prevT.dot(currT), -1, 1);
    const nextU = prevU.clone();
    if (dot < 0.99999) {
      rotAxis.crossVectors(prevT, currT);
      const axisLen = rotAxis.length();
      if (axisLen > 1e-6) {
        rotAxis.divideScalar(axisLen);
        q.setFromAxisAngle(rotAxis, Math.acos(dot));
        nextU.applyQuaternion(q);
      }
    }
    // Reortogonalitza respecte a currT
    nextU.addScaledVector(currT, -nextU.dot(currT)).normalize();
    const nextV = new THREE.Vector3().crossVectors(nextU, currT).normalize();
    if (nextV.dot(vFrames[i - 1]!) < 0) {
      nextV.negate();
    }
    uFrames.push(nextU);
    vFrames.push(nextV);
  }

  const vertex = new THREE.Vector3();
  for (let i = 0; i < ringCount; i += 1) {
    const t = i / lengthSegments;
    const center = points[i]!;
    const u = uFrames[i]!;
    const v = vFrames[i]!;

    for (let j = 0; j <= radialSegments; j += 1) {
      const frac = j / radialSegments;
      const angle = frac * Math.PI * 2;
      const { rx, rz } = profileAt(t, angle);
      const cx = Math.cos(angle) * rx;
      const cz = Math.sin(angle) * rz;

      vertex
        .copy(center)
        .addScaledVector(u, cx)
        .addScaledVector(v, cz);

      positions.push(vertex.x, vertex.y, vertex.z);
      uvs.push(frac, t);
    }
  }

  for (let i = 0; i < lengthSegments; i += 1) {
    for (let j = 0; j < radialSegments; j += 1) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, c, d);
      indices.push(a, d, b);
    }
  }

  if (options.closeTip) {
    const tipIndex = positions.length / 3;
    const tipPoint = points[ringCount - 1]!;
    positions.push(tipPoint.x, tipPoint.y, tipPoint.z);
    uvs.push(0.5, 1);
    const lastRingStart = (ringCount - 1) * stride;
    for (let j = 0; j < radialSegments; j += 1) {
      indices.push(lastRingStart + j, tipIndex, lastRingStart + j + 1);
    }
  }

  if (options.closeBase) {
    const baseIndex = positions.length / 3;
    const basePoint = points[0]!;
    positions.push(basePoint.x, basePoint.y, basePoint.z);
    uvs.push(0.5, 0);
    for (let j = 0; j < radialSegments; j += 1) {
      indices.push(j + 1, baseIndex, j);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export interface BarretinaResources {
  group: THREE.Group;
  dispose: () => void;
}

/**
 * Construeix una barretina catalana 3D encaixada sobre una esfera de radi 1.0:
 * - Franja/vora negra ajustada a la corona de l'orbe.
 * - Cos vermell tradicional de llana caigut orgànicament cap a un costat.
 */
export function createBarretina3D(): BarretinaResources {
  const group = new THREE.Group();
  group.name = 'barretina-catalana';

  // 1. Franja negra inferior ajustada fidelment al contorn de la corona de l'esfera (radi 1.0)
  const bandCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.62, 0.0),
    new THREE.Vector3(0.002, 0.685, 0.002),
    new THREE.Vector3(0.008, 0.76, 0.005),
    new THREE.Vector3(0.016, 0.835, 0.008),
  ]);

  const bandGeometry = buildLoftedGeometry(
    bandCurve,
    (t, angle) => {
      // Segueix la curvatura real sqrt(1 - y²) de l'esfera amb marge uniforme de llana (sense sortints ni penetracions)
      const y = THREE.MathUtils.lerp(0.62, 0.835, t);
      const sphereR = Math.sqrt(Math.max(0.04, 1 - y * y));
      const fabricThickness = THREE.MathUtils.lerp(0.022, 0.115, t);
      const cuffRoll = Math.sin(t * Math.PI) * 0.022;
      const lowerLipTuck = t < 0.14 ? -0.048 * (1 - t / 0.14) : 0;
      const microFold = Math.sin(angle * 3.0 + t * 2.0) * 0.003;
      const r = sphereR + fabricThickness + cuffRoll + lowerLipTuck + microFold;
      return { rx: r, rz: r * 0.995 };
    },
    18,
    48,
    { closeBase: true },
  );

  const bandMaterial = new THREE.ShaderMaterial({
    vertexShader: BARRETINA_VERT,
    fragmentShader: BARRETINA_FRAG,
    uniforms: {
      uColorShadow: { value: new THREE.Color('#17161a') },
      uColorMid: { value: new THREE.Color('#2b2930') },
      uColorHighlight: { value: new THREE.Color('#47434d') },
      uWarmRim: { value: 0.14 },
      uWeaveScale: { value: 22.0 },
      uWeaveStrength: { value: 0.012 },
    },
  });

  const bandMesh = new THREE.Mesh(bandGeometry, bandMaterial);
  bandMesh.name = 'barretina-franja-negra';
  group.add(bandMesh);

  // 2. Cos vermell tradicional amb caiguda orgànica suau cap a la dreta (folgança neta sobre l'esfera)
  const bodyCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.014, 0.80, 0.008),
    new THREE.Vector3(0.05, 0.995, 0.016),
    new THREE.Vector3(0.20, 1.175, 0.03),
    new THREE.Vector3(0.49, 1.235, 0.052),
    new THREE.Vector3(0.78, 1.135, 0.08),
    new THREE.Vector3(0.98, 0.955, 0.10),
    new THREE.Vector3(1.055, 0.86, 0.108),
  ]);

  const bodyGeometry = buildLoftedGeometry(
    bodyCurve,
    (t, angle) => {
      // La barretina neix rodona dins la franja negra, guanya plec natural i s'aplana suaument cap a la punta arrodonida
      let rx: number;
      let rz: number;

      if (t < 0.78) {
        const u = t / 0.78;
        rx = THREE.MathUtils.lerp(0.652, 0.295, Math.pow(u, 0.92));
        rz = THREE.MathUtils.lerp(0.648, 0.195, Math.pow(u, 0.85));
      } else {
        // Punta tova arrodonida (coixinet de llana, sense punta cònica aguda)
        const u = (t - 0.78) / 0.22;
        const dome = Math.sqrt(Math.max(0, 1 - u * u));
        rx = 0.295 * dome;
        rz = 0.195 * dome;
      }

      // Plecs suaus de tela al revolt de la caiguda
      const bendZone = Math.sin(Math.min(1, t * 1.15) * Math.PI);
      const crease =
        (Math.sin(t * Math.PI * 3.0) * 0.014 + Math.cos(angle * 2.0) * 0.008) * bendZone;

      return {
        rx: Math.max(0.002, rx + crease),
        rz: Math.max(0.002, rz + crease * 0.6),
      };
    },
    34,
    48,
    { closeTip: true },
  );

  const bodyMaterial = new THREE.ShaderMaterial({
    vertexShader: BARRETINA_VERT,
    fragmentShader: BARRETINA_FRAG,
    uniforms: {
      uColorShadow: { value: new THREE.Color('#8e1820') },
      uColorMid: { value: new THREE.Color('#cf2a2f') },
      uColorHighlight: { value: new THREE.Color('#ea5449') },
      uWarmRim: { value: 0.12 },
      uWeaveScale: { value: 26.0 },
      uWeaveStrength: { value: 0.015 },
    },
  });

  const bodyMesh = new THREE.Mesh(bodyGeometry, bodyMaterial);
  bodyMesh.name = 'barretina-cos-vermell';
  group.add(bodyMesh);

  // Inclinació natural característica sobre la part superior de l'orbe
  group.rotation.set(0.06, -0.14, -0.09);

  return {
    group,
    dispose: () => {
      bandGeometry.dispose();
      bandMaterial.dispose();
      bodyGeometry.dispose();
      bodyMaterial.dispose();
    },
  };
}
