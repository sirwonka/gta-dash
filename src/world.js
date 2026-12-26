import * as T from 'three'
import { makeCar } from './car.js'
import { skyline } from './sky.js'
import { makeHighway, batch } from './highway.js'
import { LANE } from './race.js'

function roadObject(kind) {
  const { cube, add, mesh } = batch()
  const dark = 0x19122e,
    red = 0xff2350,
    white = 0xffede1,
    aqua = 0x41ffff,
    gold = 0xffc21a
  if (kind === 'wall') {
    cube(dark, 0, 1.05, 0, 3.28, 2.1, 1.34)
    for (const s of [-1, 1]) {
      cube(red, s * 1.59, 1.1, 0, 0.12, 2.15, 1.43)
      cube(0xff9b8f, s * 1.59, 1.1, 0.72, 0.05, 2.15, 0.02)
      cube(red, 0, 1.24, 0.73, 0.19, 1.5, 0.08, s * 0.78)
      cube(white, 0, 1.24, 0.78, 0.064, 1.5, 0.03, s * 0.78)
    }
    cube(red, 0, 2.09, 0, 3.22, 0.16, 1.45)
    for (let i = -4; i <= 4; i++) cube(i % 2 ? white : red, i * 0.326, 0.3, 0.73, 0.32, 0.42, 0.05, -0.35)
  } else if (kind === 'patrol') {
    cube(0x121027, 0, 0.55, 0, 2.49, 0.71, 3.38)
    cube(white, 0, 0.87, 0, 2.54, 0.23, 3.4)
    cube(0x242346, 0, 1.22, -0.24, 2.08, 0.64, 1.88)
    cube(white, 0, 1.58, -0.24, 2.15, 0.1, 1.94)
    for (const s of [-1, 1]) {
      cube(s < 0 ? 0x008cff : red, s * 0.48, 1.74, -0.3, 0.88, 0.24, 0.26)
      cube(red, s * 0.87, 0.74, 1.71, 0.54, 0.21, 0.05)
      for (const f of [-1, 1]) cube(dark, s * 1.09, 0.33, f * 1.12, 0.45, 0.64, 0.64)
    }
    cube(white, 0, 0.54, 1.71, 0.47, 0.19, 0.03)
  } else if (kind === 'spikes') {
    cube(0x7a1348, 0, 0.1, 0, 11.65, 0.2, 0.87)
    cube(red, 0, 0.13, 0.45, 11.65, 0.11, 0.08)
    for (let i = -8; i <= 8; i++) {
      add(new T.ConeGeometry(0.45, 0.85, 4), i % 2 ? 0xff3757 : 0xff7943, i * 0.68, 0.58, 0, 0, 0.78)
      add(new T.ConeGeometry(0.14, 0.27, 4), white, i * 0.68, 0.89, 0, 0, 0.78)
    }
    for (let l = -1; l <= 1; l++)
      for (let j = 0; j < 3; j++)
        for (const s of [-1, 1])
          cube(0xff7759, l * LANE + s * 0.47, 0.03, 1.5 + j * 0.84, 1.12, 0.03, 0.2, 0, -s * 0.54)
  } else if (kind === 'pad') {
    cube(0x381e42, 0, 0.045, 0, 11.9, 0.09, 3.1)
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const s of [-1, 1])
          cube(gold, i * LANE + s * 0.68, 0.11, j * 0.87, 1.56, 0.025, 0.35, 0, -s * 0.48)
  } else if (kind === 'finish') {
    for (const s of [-1, 1]) {
      cube(dark, s * 6.15, 3.6, 0, 0.65, 7.2, 0.72)
      cube(aqua, s * 6.15, 3.6, 0.4, 0.22, 7.2, 0.12)
    }
    for (let i = 0; i < 24; i++)
      for (let j = 0; j < 3; j++) {
        const k = (i + j) % 2 ? white : dark
        cube(k, (i - 11.5) * 0.5, 6 + j * 0.5, 0, 0.5, 0.5, 0.2)
        cube(k, (i - 11.5) * 0.5, 0.025, j * 0.5, 0.5, 0.04, 0.5)
      }
  } else {
    for (const s of [-1, 1]) {
      cube(aqua, s * 0.23, 0.23, 0, 0.115, 0.75, 0.19, s * 0.785)
      cube(aqua, s * 0.23, -0.23, 0, 0.115, 0.75, 0.19, -s * 0.785)
    }
    add(new T.OctahedronGeometry(0.245), 0xeaffff, 0, 0, 0)
  }
  return mesh()
}

export function createWorld(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(43, 1, 0.13, 230)
  const car = makeCar()
  const jets = new T.Group()
  for (const sign of [-1, 1]) {
    for (const offset of [0.621, 0.792]) {
      const flame = new T.Mesh(
        new T.ConeGeometry(0.071, 1, 8),
        new T.MeshBasicMaterial({
          color: offset === 0.621 ? 0xffffff : 0x24ecff,
          transparent: true,
          opacity: 0.85,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      )
      flame.rotation.x = Math.PI / 2
      flame.position.set(sign * offset, 0.218, 0.5)
      jets.add(flame)
    }
  }
  jets.position.z = 2.24
  car.add(jets)
  const hemisphere = new T.HemisphereLight(0xffd4f3, 0x8357c4, 1.7)
  const key = new T.DirectionalLight(0xffd6a1, 2.4),
    rim = new T.DirectionalLight(0x7abaff, 2)
  key.position.set(5, 8, -4)
  rim.position.set(-5, 3, 2)
  scene.add(car, hemisphere, key, rim)
  scene.fog = new T.Fog(0xac4986, 55, 157)
  const highway = makeHighway(scene)
  const pools = {}
  for (const kind of ['gem', 'pad', 'spikes', 'wall', 'patrol', 'finish']) {
    const source = roadObject(kind)
    const group = new T.InstancedMesh(source.geometry, source.material, 40)
    group.frustumCulled = false
    group.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(group)
    pools[kind] = group
  }
  const dummy = new T.Object3D()
  const particles = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial(), 80)
  particles.frustumCulled = false
  scene.add(particles)
  const fx = []
  const tint = new T.Color()
  function burst(color, count) {
    for (let i = 0; i < count; i++) {
      const t = i * 2.4
      fx.push({
        x: car.position.x,
        y: 0.48 + car.position.y,
        z: 1.7,
        vx: Math.sin(t) * (2 + (i % 6)),
        vy: 1 + (i % 8),
        vz: Math.cos(t) * 5,
        life: 0.53,
        color,
      })
    }
    if (fx.length > 80) fx.splice(0, fx.length - 80)
  }
  function effects(dt) {
    particles.count = fx.length
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i]
      f.x += f.vx * dt
      f.y += f.vy * dt
      f.z += f.vz * dt
      f.vy -= 17 * dt
      f.life -= dt
      dummy.position.set(f.x, f.y, f.z)
      dummy.scale.setScalar(Math.max(0, f.life) * 0.22)
      dummy.rotation.set(f.life * 9, i, f.life * 17)
      dummy.updateMatrix()
      particles.setMatrixAt(i, dummy.matrix)
      particles.setColorAt(i, tint.set(f.color))
      if (f.life <= 0) fx.splice(i, 1)
    }
    particles.instanceMatrix.needsUpdate = true
    if (particles.instanceColor) particles.instanceColor.needsUpdate = true
  }

  let skyKey = '',
    w = 0,
    h = 0,
    aspect = 1
  function resize() {
    w = innerWidth
    h = innerHeight
    aspect = w / h
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65, Math.sqrt(2800000 / (w * h))))
    renderer.setSize(w, h, false)
    camera.aspect = aspect
    skyKey = ''
  }
  resize()
  window.addEventListener('resize', resize)
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  let spin = 0
  function render({ race, index, time, garage, dt, bass }) {
    const menu = !race,
      mobile = aspect < 0.94
    if (skyKey !== index + '-' + menu) {
      scene.background?.dispose()
      scene.background = skyline(index, aspect, menu)
      skyKey = index + '-' + menu
      fx.length = 0
    }
    const travel = menu ? 0 : race.d * 3
    const pulse = menu ? 0.28 : Math.max((1 - (race.beat % 1)) ** 4, bass)
    const x = menu ? 0 : race.x * LANE,
      y = menu ? 0 : (race.y / 60) * 1.19
    highway.update(menu, index, travel, pulse, x, y)
    car.position.set(x, 0.012 + y, 0)
    jets.visible = !menu && (race.heat >= 3 || y > 0.1)
    jets.scale.z = menu ? 0 : 0.3 + race.heat * 0.085 + pulse * 0.53
    for (const pool of Object.values(pools)) pool.count = 0
    if (menu) {
      const t = reduce ? 0 : time
      const angle = 0.76 + Math.sin(t * 0.35) * 0.053
      const dist = mobile ? Math.max(6.9 / aspect, 10.3) : Math.max(6.64, 11.98 / aspect)
      camera.fov = 42
      camera.position.set(Math.sin(angle) * dist, 0.74 + dist * 0.166, Math.cos(angle) * dist)
      camera.lookAt(0, 0.67, 0)
      camera.setViewOffset(
        w,
        h,
        !mobile ? w * (garage ? -0.19 : -0.221) : -0.025 * w,
        -h * (mobile ? 0.08 : 0.14),
        w,
        h,
      )
      car.rotation.set(0, -spin, 0)
      car.userData.roll(0)
    } else {
      spin = 0
      const steer = race.lane - race.x
      const lean = reduce ? 0 : T.MathUtils.clamp(steer, -1, 1)
      car.rotation.set(y ? race.vy * 0.000155 : 0, -lean * 0.24, -lean * 0.06)
      car.userData.roll(-travel / 0.344)
      camera.clearViewOffset()
      camera.fov = (mobile ? 69 : 58) + (reduce ? 0 : race.heat * 0.82)
      const back = mobile ? Math.max(9, 6.5 / aspect) : 9.1
      const elevation = back * (mobile ? 0.57 : 0.5)
      camera.position.set(x * 0.78, elevation + y * 0.18, back)
      camera.lookAt(
        x * 0.55 + highway.bend(16) * 0.38,
        elevation - (back + 14) * (mobile ? 0.18 : 0.184) + y * 0.07,
        -14,
      )
      if (!reduce) camera.rotateZ(-lean * 0.022)
      for (const o of race.objects) {
        const d = o.d * 3 - travel
        if (o.done || d < -6) continue
        if (d > 150) break
        const pool = pools[o.kind]
        const gem = o.kind === 'gem'
        dummy.position.set(
          highway.bend(d) + o.lane * LANE,
          gem ? 0.98 + o.y + 0.08 * Math.cos(time * 5 + o.beat) : 0,
          -d,
        )
        dummy.rotation.set(
          0,
          gem
            ? Math.sin(time * 3 + o.beat * 0.4) * 0.82
            : Math.atan((highway.bend(d + 1) - highway.bend(d - 1)) * 0.5) * -1,
          0,
        )
        dummy.scale.setScalar(gem ? 0.91 + pulse * 0.3 : 1)
        dummy.updateMatrix()
        pool.setMatrixAt(pool.count++, dummy.matrix)
      }
      for (const pool of Object.values(pools)) pool.instanceMatrix.needsUpdate = true
    }
    camera.updateProjectionMatrix()
    effects(dt)
    renderer.render(scene, camera)
  }
  return {
    render,
    burst,
    paint: car.userData.paint,
    turn: (dx) => {
      spin += dx
    },
    resetSpin: () => {
      spin = 0
    },
  }
}
