import * as THREE from 'three'

// Build directly into a few colored triangle buffers. All dimensions in meters,
// from the contact patch, with the front axle toward -Z.
class Panels {
  positions = []
  colors = []

  face(color, a, b, c, d) {
    const rgb = typeof color === 'number' ? new THREE.Color(color).toArray() : color
    this.positions.push(...a, ...b, ...c)
    this.colors.push(...rgb, ...rgb, ...rgb)
    if (d) {
      this.positions.push(...a, ...c, ...d)
      this.colors.push(...rgb, ...rgb, ...rgb)
    }
  }

  box(color, x, y, z, w, h, l, tilt = 0) {
    const half = w / 2
    const end = (a, b) => {
      const v = y + a * Math.cos(tilt) - b * Math.sin(tilt)
      const u = z + a * Math.sin(tilt) + b * Math.cos(tilt)
      return [
        [x - half, v, u],
        [x + half, v, u],
      ]
    }
    const pair = [end(-h / 2, -l / 2), end(h / 2, -l / 2), end(h / 2, l / 2), end(-h / 2, l / 2)]
    for (let i = 0; i < 4; i++) {
      const [a, b] = pair[i],
        [d, c] = pair[(i + 1) % 4]
      this.face(color, a, b, c, d)
    }
    for (let side = 0; side < 2; side++) this.face(color, ...pair.map((p) => p[side]))
  }

  mesh(material) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    geometry.computeVertexNormals()
    return new THREE.Mesh(geometry, material)
  }
}

// The enamel and glass use a shared analytic sunset reflection. The channels
// encode paint weight, lacquer shine and glass tint, respectively.
function enamel() {
  return new THREE.ShaderMaterial({
    uniforms: { paint: { value: new THREE.Color(0xff1537) } },
    vertexColors: true,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec3 eye, n, surface, local;
      void main(){
        local = position;
        vec4 world = modelMatrix * vec4(position,1.);
        eye = cameraPosition - world.xyz;
        n = (vec4(normalMatrix * normal, 0.) * viewMatrix).xyz;
        surface = color;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      varying vec3 eye, n, surface, local;
      uniform vec3 paint;
      void main(){
        vec3 N = normalize(n) * (gl_FrontFacing ? 1. : -1.);
        vec3 V = normalize(eye);
        vec3 R = reflect(-V,N);
        float rim = pow(1.-clamp(dot(N,V),0.,1.), 3.);
        float light = .56 + .36*N.y + .08*N.x - .14*N.z;
        float height = smoothstep(.16,.80,local.y);
        vec3 base = paint * surface.x * (.16 + light) * (.30 + .7*height);
        vec3 horizon = mix(vec3(.025,.39,1.),vec3(1.,.15,.032),smoothstep(-.65,.15,R.x));
        float glow = exp(-abs(R.y-.08)*8.);
        float strip = smoothstep(.965,1.,1.-abs(R.y-.13));
        vec3 sky = vec3(.10,.01,.15)*max(0.,R.y) + horizon*(glow+strip);
        vec3 color = base + (sky*(.11+rim) + vec3(.79,.19,.18)*rim) * surface.y;
        // Reflected city lights in the side windows and polished shoulder.
        float lightBar = .53 + .04*sin(local.z*4.6) - .1*R.z;
        float glint = exp(-abs(local.y-lightBar-.1)*44.);
        float edge = max(0.,N.y)*min(1.,abs(N.x)*4.);
        color += vec3(.38,.09,.03)*edge*surface.x;
        color += vec3(.01,.085,.41)*(glint+.13)*abs(N.x)*surface.y;
        float skyline = smoothstep(.94,1.15,local.y) * (.62+.38*cos(R.z*14.));
        vec3 window = mix(vec3(.004,.003,.018),vec3(.026,.18,.43),skyline);
        color += surface.z * (window + .04*sky);
        gl_FragColor = vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}

const black = 0x090718,
  carbon = 0x242039,
  steel = 0x595378
const red = [1, 1, 0],
  deep = [0.51, 0.6, 0],
  gloss = [1.36, 1.55, 0],
  glass = [0, 0.18, 1]
const front = -1.34,
  rear = 1.34,
  tire = 0.345
const sides = [-1, 1]

function body(shell, trim, led) {
  // z, half-width at shoulder, ridge height, hood/deck height
  const profile = [
    [-2.18, 0.87, 0.48, 0.46],
    [-2.02, 0.948, 0.59, 0.54],
    [-1.74, 0.99, 0.75, 0.61],
    [-1.52, 1, 0.811, 0.736],
    [-1.16, 1, 0.82, 0.74],
    [-0.89, 0.97, 0.779, 0.752],
    [-0.33, 0.953, 0.762, 0.755],
    [0.36, 0.961, 0.782, 0.773],
    [0.84, 1.018, 0.832, 0.797],
    [1.22, 1.055, 0.874, 0.813],
    [1.58, 1.055, 0.895, 0.835],
    [1.93, 1.04, 0.881, 0.849],
    [2.13, 0.969, 0.852, 0.848],
  ]
  const range = (z, index) => {
    let i = 1
    while (i < profile.length - 1 && profile[i][0] < z) i++
    const a = profile[i - 1],
      b = profile[i]
    return THREE.MathUtils.lerp(a[index], b[index], (z - a[0]) / (b[0] - a[0]))
  }
  // The wheel openings are cut out of the continuous side profile.
  const archPoints = []
  for (const axle of [front, rear]) {
    archPoints.push([axle - 0.399, 0.13])
    for (let i = -8; i <= 8; i++) {
      const a = (i * Math.PI) / 16
      archPoints.push([axle + 0.386 * Math.sin(a), tire + 0.386 * Math.cos(a)])
    }
    archPoints.push([axle + 0.399, 0.13])
  }
  const cuts = [[-2.18, 0.175], ...archPoints, [2.13, 0.19]]
  const floor = (z) => {
    const i = cuts.findIndex(([t]) => t >= z)
    if (i === 0) return cuts[0][1]
    const [a, u] = cuts[i - 1],
      [b, v] = cuts[i]
    return THREE.MathUtils.lerp(u, v, (z - a) / (b - a))
  }
  const stations = [...new Set([...profile, ...cuts].map((p) => p[0]))].sort((a, b) => a - b)
  for (const s of sides) {
    let last
    for (const z of stations) {
      const w = range(z, 1),
        h = range(z, 2),
        deck = range(z, 3),
        base = floor(z)
      const lip = Math.min(Math.abs(z - front), Math.abs(z - rear)) <= 0.3991
      const line = Math.max(h - 0.11, base + 0.012)
      const section = [
        [0, deck, z],
        [s * w * 0.62, deck, z],
        [s * w * 0.86, h, z],
        [s * (w - 0.04), h - 0.017, z],
        [s * w, h - 0.055, z],
        [s * w, line, z],
        [s * (lip ? w : w - 0.03), base, z],
        [s * 0.632, base, z],
      ]
      if (last) {
        const tones = [red, red, gloss, red, red, deep, black]
        for (let i = 0; i < tones.length; i++) {
          const parts = i === 6 ? trim : shell
          parts.face(tones[i], last[i], last[i + 1], section[i + 1], section[i])
        }
      }
      last = section
    }

    const side = (x, y, z) => [s * x, y, z]
    for (const axle of [front, rear]) {
      const arch = (i, r, inset) => {
        const a = ((i - 8) * Math.PI) / 16
        const z = axle + r * Math.sin(a)
        return side(range(z, 1) + inset, tire + r * Math.cos(a), z)
      }
      for (let i = 0; i < 16; i++) {
        trim.face(
          black,
          arch(i, 0.367, 0.013),
          arch(i + 1, 0.367, 0.013),
          arch(i + 1, 0.386, 0.023),
          arch(i, 0.386, 0.023),
        )
        shell.face(
          red,
          arch(i, 0.386, 0.023),
          arch(i + 1, 0.386, 0.023),
          arch(i + 1, 0.405, 0.015),
          arch(i, 0.405, 0.015),
        )
        shell.face(
          gloss,
          arch(i, 0.405, 0.015),
          arch(i + 1, 0.405, 0.015),
          arch(i + 1, 0.426, -0.005),
          arch(i, 0.426, -0.005),
        )
      }
    }

    // Deep air intake behind the door, with floating horizontal strakes.
    trim.face(
      black,
      side(0.972, 0.25, -0.326),
      side(0.986, 0.62, 0.217),
      side(1.045, 0.689, 0.868),
      side(1.045, 0.242, 0.865),
    )
    for (let j = 0; j < 5; j++) {
      const y = 0.293 + j * 0.076,
        start = -0.315 + j * 0.12
      shell.face(
        red,
        side(0.982, y, start),
        side(1.065, y - 0.01, 0.89),
        side(1.065, y + 0.018, 0.89),
        side(0.982, y + 0.016, start),
      )
      trim.face(
        carbon,
        side(0.982, y, start),
        side(1.065, y - 0.01, 0.89),
        side(1.035, y - 0.03, 0.89),
        side(0.966, y - 0.022, start),
      )
    }
    shell.face(
      gloss,
      side(0.986, 0.24, -0.934),
      side(1.06, 0.238, 0.94),
      side(1.03, 0.179, 0.94),
      side(0.98, 0.159, -0.934),
    )
    trim.face(
      black,
      side(0.98, 0.159, -0.934),
      side(1.03, 0.179, 0.94),
      side(1.024, 0.098, 0.94),
      side(0.973, 0.1, -0.934),
    )
    led.face(
      0x529cff,
      side(0.989, 0.146, -0.927),
      side(1.042, 0.154, 0.93),
      side(1.041, 0.135, 0.93),
      side(0.989, 0.126, -0.927),
    )
    trim.box(black, s * 0.964, 0.683, 0.235, 0.022, 0.034, 0.16)
    trim.box(steel, s * 0.978, 0.688, 0.224, 0.012, 0.012, 0.115)
    trim.face(
      black,
      side(0.97, 0.687, -0.789),
      side(0.968, 0.683, -0.775),
      side(0.954, 0.251, -0.64),
      side(0.954, 0.251, -0.652),
    )
    // Small amber markers in the bumper corners.
    led.box(0xff9930, s * 0.948, 0.435, -1.998, 0.022, 0.038, 0.148)
    led.box(0xff1247, s * 1.034, 0.51, 1.949, 0.025, 0.038, 0.14)
  }
  trim.box(black, 0, 0.332, 0, 1.36, 0.43, 3.91)
  trim.box(black, 0, 0.302, 0, 1.82, 0.35, 1.87)
  trim.box(carbon, 0, 0.139, 0, 1.84, 0.041, 1.86)
  for (const z of [-1.89, 1.89]) trim.box(black, 0, 0.254, z, 1.82, 0.203, 0.291)
}

function cockpit(shell, trim, led) {
  const roof = [
    [-1.01, 0.835, 0.71],
    [-0.24, 0.636, 1.137],
    [-0.139, 0.618, 1.172],
    [0.392, 0.62, 1.17],
    [0.564, 0.653, 1.141],
    [1.653, 0.837, 0.826],
  ]
  for (const s of sides) {
    const section = roof.map(([z, w, h]) => [
      [0, h + 0.03, z],
      [w * 0.942 * s, h + 0.017, z],
      [w * s, h, z],
      [w * s * 1.017, h - 0.032, z],
    ])
    for (let i = 1; i < section.length; i++) {
      const a = section[i - 1],
        b = section[i]
      const window = i === 1 || i === 5
      shell.face(window ? glass : red, a[0], a[1], b[1], b[0])
      shell.face(gloss, a[1], a[2], b[2], b[1])
      shell.face(red, a[2], a[3], b[3], b[2])
    }
    const [a, b, c, d, e, f] = section.map((p) => p[3])
    const sill = [s * 0.857, 0.735, -0.87],
      door = [s * 0.875, 0.763, 0.456]
    const intake = [s * 0.864, 0.787, 0.927]
    shell.face(red, a, b, sill)
    shell.face(glass, sill, b, d, door)
    shell.face(glass, d, e, intake, door)
    shell.face(red, e, f, intake)
    shell.face(red, b, c, d)
    trim.face(
      black,
      [s * 0.639, 1.132, 0.328],
      [s * 0.646, 1.133, 0.396],
      [s * 0.897, 0.768, 0.493],
      [s * 0.894, 0.768, 0.416],
    )
    trim.box(carbon, s * 0.886, 0.826, -0.723, 0.305, 0.036, 0.061)
    shell.box(red, s * 1.019, 0.856, -0.736, 0.193, 0.081, 0.124)
    trim.box(black, s * 1.015, 0.85, -0.67, 0.179, 0.069, 0.012)
    shell.box(glass, s * 1.016, 0.855, -0.662, 0.152, 0.048, 0.006)
    led.box(0xff606f, s * 1.116, 0.849, -0.732, 0.006, 0.013, 0.1)
  }
  // Rear cooling slats and engine cover.
  for (let i = 0; i < 9; i++) {
    const z = 0.672 + i * 0.121,
      y = 1.158 - i * 0.0351,
      width = 1.255 + 0.034 * i
    trim.box(black, 0, y, z, width, 0.031, 0.106, 0.167)
    trim.box(steel, 0, y + 0.004, z + 0.051, width, 0.009, 0.011, 0.167)
  }
}

function wingsAndBumpers(shell, trim, led) {
  // Full-width carbon insert, wraparound bumper, center brake lamp.
  trim.box(black, 0, 0.624, 2.086, 1.94, 0.416, 0.128)
  shell.box(red, 0, 0.823, 2.136, 1.929, 0.06, 0.061)
  shell.box(deep, 0, 0.375, 2.093, 1.925, 0.286, 0.118)
  shell.box(red, 0, 0.496, 2.127, 1.964, 0.096, 0.15)
  shell.box(gloss, 0, 0.541, 2.149, 1.946, 0.022, 0.102)
  trim.box(black, 0, 0.187, 2.027, 1.899, 0.148, 0.256)
  trim.box(carbon, 0, 0.134, 2.071, 1.893, 0.037, 0.286)
  trim.box(black, 0, 0.432, 2.174, 0.476, 0.234, 0.067)
  for (let i = -2; i <= 2; i++) trim.box(carbon, i * 0.181, 0.165, 2.112, 0.028, 0.162, 0.16, -0.231)
  for (let i = 0; i < 4; i++) trim.box(carbon, 0, 0.601 + i * 0.047, 2.158, 0.542, 0.011, 0.017)

  // The wing's endplates and supports carry through the engine cover.
  trim.box(black, 0, 1.071, 1.981, 2.009, 0.054, 0.202, -0.104)
  shell.box(red, 0, 1.098, 1.978, 2.008, 0.027, 0.215, -0.104)
  shell.box(gloss, 0, 1.099, 2.088, 2, 0.043, 0.016, -0.104)
  led.box(0xff0733, 0, 1.068, 2.086, 0.761, 0.018, 0.015)
  for (const s of sides) {
    trim.box(black, s * 0.613, 0.954, 1.936, 0.055, 0.265, 0.131, 0.308)
    shell.box(deep, s * 0.666, 0.944, 1.936, 0.034, 0.275, 0.124, 0.308)
    shell.box(red, s * 0.998, 1.067, 1.979, 0.026, 0.137, 0.302, -0.18)
    trim.box(black, s * 1.014, 1.061, 1.978, 0.011, 0.061, 0.234, -0.18)

    // Three inset LED blades per bank. The white-hot core sits inside a ruby lens.
    trim.box(0x5c0420, s * 0.599, 0.676, 2.16, 0.672, 0.184, 0.036)
    for (let i = 0; i < 3; i++) {
      const lamp = (x, y, z) => [s * (x + 0.222 * i), y, z]
      led.face(
        0xff0021,
        lamp(0.272, 0.596, 2.18),
        lamp(0.452, 0.596, 2.18),
        lamp(0.501, 0.759, 2.18),
        lamp(0.319, 0.759, 2.18),
      )
      led.face(
        0xff5154,
        lamp(0.291, 0.618, 2.181),
        lamp(0.445, 0.618, 2.181),
        lamp(0.479, 0.736, 2.181),
        lamp(0.326, 0.736, 2.181),
      )
      led.face(
        0xffdfac,
        lamp(0.315, 0.657, 2.182),
        lamp(0.449, 0.657, 2.182),
        lamp(0.461, 0.701, 2.182),
        lamp(0.329, 0.701, 2.182),
      )
    }
    trim.box(black, s * 0.592, 0.31, 2.161, 0.633, 0.128, 0.026)
    for (let i = 0; i < 6; i++) trim.box(carbon, s * (0.35 + i * 0.095), 0.31, 2.178, 0.017, 0.101, 0.013)
    // Twin titanium tailpipes.
    for (const x of [0.621, 0.792]) {
      for (let i = 0; i < 16; i++) {
        const p = (j, r, z) => [
          x * s + Math.cos((j * Math.PI) / 8) * r,
          0.218 + Math.sin((j * Math.PI) / 8) * r,
          z,
        ]
        trim.face(
          steel,
          p(i, 0.08, 2.137),
          p(i + 1, 0.08, 2.137),
          p(i + 1, 0.08, 2.239),
          p(i, 0.08, 2.239),
        )
        trim.face(
          0xa698c8,
          p(i, 0.08, 2.239),
          p(i + 1, 0.08, 2.239),
          p(i + 1, 0.067, 2.239),
          p(i, 0.067, 2.239),
        )
        trim.face(
          black,
          p(i, 0.067, 2.239),
          p(i + 1, 0.067, 2.239),
          p(i + 1, 0.067, 2.19),
          p(i, 0.067, 2.19),
        )
        led.face(0x5c073a, p(i, 0.067, 2.19), p(i + 1, 0.067, 2.19), p(i, 0, 2.19))
      }
    }
    trim.box(black, s * 0.62, 0.404, -2.175, 0.412, 0.109, 0.068)
    led.box(0xfffcce, s * 0.62, 0.414, -2.212, 0.366, 0.04, 0.005)
    trim.box(black, s * 0.544, 0.283, -2.196, 0.492, 0.091, 0.03)
    shell.box(red, s * 0.546, 0.206, -2.179, 0.741, 0.069, 0.065)
  }
  shell.box(red, 0, 0.309, -2.125, 1.75, 0.298, 0.117)
  trim.box(black, 0, 0.257, -2.186, 0.761, 0.136, 0.068)
  trim.box(carbon, 0, 0.148, -2.123, 1.89, 0.054, 0.226)
}

function wheelGeometry() {
  const wheel = new Panels()
  const ring = (color, r1, x1, r2, x2) => {
    const p = (i, r, x) => [x, r * Math.cos((i * Math.PI) / 20), r * Math.sin((i * Math.PI) / 20)]
    for (let i = 0; i < 40; i++) {
      wheel.face(color, p(i, r1, x1), p(i + 1, r1, x1), p(i + 1, r2, x2), p(i, r2, x2))
    }
  }
  ring(black, 0.001, -0.152, 0.321, -0.152)
  ring(0x16121e, 0.321, -0.152, tire, -0.121)
  ring(0x151121, tire, -0.121, tire, 0.108)
  ring(0x211d2d, tire, 0.108, 0.322, 0.139)
  ring(black, 0.322, 0.139, 0.281, 0.141)
  ring(steel, 0.281, 0.141, 0.269, 0.141)
  ring(0xe1c4ea, 0.269, 0.141, 0.26, 0.14)
  ring(0x322440, 0.26, 0.14, 0.233, 0.085)
  ring(black, 0.233, 0.085, 0.001, 0.085)
  ring(0x413650, 0.207, 0.092, 0.01, 0.092)
  ring(0x695579, 0.206, 0.093, 0.2, 0.093)
  ring(0x171631, 0.264, 0.141, 0.258, 0.136)
  for (let i = 0; i < 24; i++) {
    const vent = (r, angle) => [
      0.094,
      r * Math.cos((i * Math.PI) / 12 + angle),
      r * Math.sin((i * Math.PI) / 12 + angle),
    ]
    wheel.face(black, vent(0.188, 0), vent(0.161, 0.06), vent(0.161, 0.12), vent(0.188, 0.06))
  }
  for (let i = 0; i < 6; i++) {
    const ray = (x, r, t) => [x, r * Math.cos((i * Math.PI) / 3 + t), r * Math.sin((i * Math.PI) / 3 + t)]
    wheel.face(
      carbon,
      ray(0.153, 0.048, -0.393),
      ray(0.136, 0.252, -0.018),
      ray(0.136, 0.252, 0.214),
      ray(0.153, 0.048, 0.48),
    )
    wheel.face(
      0xc7c5ec,
      ray(0.154, 0.056, -0.393),
      ray(0.138, 0.25, -0.018),
      ray(0.138, 0.25, 0.053),
      ray(0.154, 0.056, -0.18),
    )
    wheel.face(
      0x867ba6,
      ray(0.154, 0.056, 0.097),
      ray(0.138, 0.25, 0.142),
      ray(0.138, 0.25, 0.215),
      ray(0.154, 0.056, 0.474),
    )
    wheel.face(
      steel,
      ray(0.154, 0.056, -0.393),
      ray(0.138, 0.25, -0.018),
      ray(0.114, 0.25, -0.018),
      ray(0.122, 0.056, -0.393),
    )
    wheel.face(
      0xe1c4ea,
      ray(0.162, 0.034, 0.13),
      ray(0.162, 0.049, 0.13),
      ray(0.162, 0.049, 0.53),
      ray(0.162, 0.034, 0.53),
    )
  }
  ring(0x9c9bcc, 0.069, 0.155, 0.056, 0.158)
  ring(black, 0.056, 0.158, 0.029, 0.16)
  ring(0xff2136, 0.029, 0.16, 0.001, 0.161)
  return wheel
}

function plate() {
  const canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = 176
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#dfe2ff'
  ctx.fillRect(0, 0, 384, 176)
  ctx.strokeStyle = '#665b88'
  ctx.lineWidth = 4
  ctx.strokeRect(6, 6, 372, 164)
  ctx.textAlign = 'center'
  ctx.fillStyle = '#f52a5e'
  ctx.font = 'italic bold 28px sans-serif'
  ctx.fillText('S U N S E T', 192, 38)
  ctx.fillStyle = '#171635'
  ctx.font = 'italic 1000 111px sans-serif'
  ctx.fillText('DASH', 184, 140)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.408, 0.187), new THREE.MeshBasicMaterial({ map }))
  mesh.position.set(0, 0.431, 2.21)
  return mesh
}

function taillightBloom() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  gradient.addColorStop(0, 'rgba(255,12,29,0.86)')
  gradient.addColorStop(0.52, 'rgba(255,0,35,0.37)')
  gradient.addColorStop(1, 'rgba(255,0,24,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 128, 128)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  const material = new THREE.MeshBasicMaterial({
    map,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  })
  const geometry = new THREE.PlaneGeometry(1.44, 0.76)
  const glow = new THREE.Group()
  for (const s of sides) {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(s * 0.611, 0.676, 2.236)
    glow.add(mesh)
  }
  return glow
}

export function makeCar() {
  const group = new THREE.Group()
  group.name = 'Dash • Interceptor'
  const shell = new Panels(),
    trim = new Panels(),
    led = new Panels()
  body(shell, trim, led)
  cockpit(shell, trim, led)
  wingsAndBumpers(shell, trim, led)
  const coat = enamel()
  const metal = new THREE.MeshPhongMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    specular: 0x34314c,
    shininess: 36,
  })
  const lamps = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
  group.add(shell.mesh(coat), trim.mesh(metal), led.mesh(lamps), plate(), taillightBloom())
  const wheel = wheelGeometry().mesh(metal)
  const wheels = []
  for (const s of sides) {
    for (const z of [front, rear]) {
      const part = wheel.clone()
      part.position.set(s * (z === rear ? 0.882 : 0.836), tire, z)
      part.scale.x = s
      wheels.push(part)
      group.add(part)
    }
  }
  group.userData.paint = (hex) => coat.uniforms.paint.value.set(hex)
  group.userData.roll = (radians) => {
    for (const part of wheels) part.rotation.x = radians
  }
  return group
}
