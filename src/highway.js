import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { randomSequence } from './sky.js'

const box = new T.BoxGeometry()
export function batch() {
  const parts = []
  function add(geo, color, x, y, z, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo
    g.deleteAttribute('normal')
    g.deleteAttribute('uv')
    g.rotateX(rx)
    g.rotateZ(rz)
    g.rotateY(ry)
    g.translate(x, y, z)
    const a = new Float32Array(g.getAttribute('position').count * 3)
    const tint = new T.Color(color)
    for (let i = 0; i < a.length; i += 3) tint.toArray(a, i)
    g.setAttribute('color', new T.BufferAttribute(a, 3))
    parts.push(g)
  }
  const cube = (color, x, y, z, w, h, d, rz = 0, ry = 0) =>
    add(box.clone().scale(w, h, d), color, x, y, z, 0, ry, rz)
  const mesh = () =>
    new T.Mesh(
      mergeGeometries(parts),
      new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    )
  return { cube, add, mesh }
}

function palm() {
  const rnd = randomSequence(33)
  const { add, mesh } = batch()
  const dark = 0x100d28
  for (let i = 0; i < 8; i++) {
    const offset = (j) => 0.011 * j * j
    const tilt = offset(i + 1) - offset(i)
    add(
      new T.CylinderGeometry(0.11 + 0.013 * i, 0.135 + 0.013 * i, 0.84, 7),
      i % 2 ? dark : 0x180e32,
      offset(i) + tilt / 2,
      6 - i * 0.79,
      0,
      0,
      0,
      tilt,
    )
  }
  // Ribbons and individual drooping leaflets share a single buffer.
  const points = []
  for (let f = 0; f < 16; f++) {
    const angle = 2.4 * f
    const length = 2 + rnd() * 1.75,
      slope = (f / 15) * 1.65 - 0.8
    function point(t, w = 0, drop = 0) {
      const a = length * t
      return [
        a * Math.sin(angle) + w * Math.cos(angle),
        6.22 + t * (1.52 + slope * 2.7) - t * t * 2.55 - drop,
        a * Math.cos(angle) - w * Math.sin(angle),
      ]
    }
    for (let i = 0; i < 18; i++) {
      const t = i / 18,
        s = (i + 1) / 18
      const width = Math.sin(Math.PI * s) ** 0.58 * (0.36 + rnd() * 0.24)
      for (const sign of [-1, 1]) {
        const u = sign * width
        points.push(
          ...point(t),
          ...point(s),
          ...point(s + 0.06, u, width * 0.72),
          ...point(t),
          ...point(s + 0.06, u, width * 0.72),
          ...point(t + 0.065, u * 0.83, width * 0.65),
          ...point(t),
          ...point(s, 0.05 * sign),
          ...point(s),
        )
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  add(g, dark, 0, 0, 0)
  return mesh()
}

function street(side) {
  const { cube, mesh } = batch()
  const neon = side < 0 ? 0xff369c : 0x44edff
  cube(0x1d1537, 0, 3.22, 0, 0.14, 6.44, 0.18)
  cube(neon, -side * 0.076, 3.45, 0.065, 0.023, 5.82, 0.035)
  cube(0x261738, -side * 0.54, 6.7, 0, 1.56, 0.15, 0.2, -side * 0.52)
  cube(0x191331, -side * 1.91, 7.09, 0, 1.66, 0.16, 0.35)
  cube(0xffede0, -side * 1.95, 7, 0, 1.51, 0.09, 0.32)
  cube(neon, -side * 1.95, 7.08, 0.18, 1.54, 0.1, 0.02)
  return mesh()
}

function routeScenery(index) {
  const { cube, mesh } = batch()
  const night = 0x17132d,
    trim = 0x483566,
    pink = 0xff519e,
    mint = 0x76f9ff
  const rnd = randomSequence(index * 654)
  for (const s of [-1, 1]) {
    const color = s === 1 ? mint : pink
    if (index === 1) {
      // Twin bridge pylons with cable stays fanning out along both verges.
      cube(night, s * 9, 9, 0, 1.2, 19, 1.2)
      cube(color, s * 8.35, 9, 0, 0.14, 19, 1.26)
      cube(0xffed8d, s * 9, 18.68, 0, 1.25, 0.34, 1.26)
      cube(trim, s * 6, 12.7, 0, 8.65, 1.3, 1.1, -s * 0.72)
      for (let k = 0; k < 6; k++)
        for (const dir of [-1, 1]) {
          const d = dir * (7 + k * 3),
            h = 12 + k
          cube(
            0xffb19d,
            s * 9,
            h * 0.5,
            d * 0.5,
            0.062,
            Math.hypot(h, d),
            0.062,
            Math.atan(d / h),
            Math.PI / 2,
          )
        }
    } else if (index === 2 || index === 3) {
      // Low beach houses give way to a canyon of illuminated office towers.
      for (let i = 0; i < 3; i++) {
        const z = (i - 1) * 11
        const h = index === 2 ? 3 + i * 1.22 : 11 + Math.floor(rnd() * 18)
        const x = s * (14 + rnd() * 5),
          front = x - s * 3.55
        cube(index === 2 ? 0x532958 : night, x, h / 2 - 1, z, 7, h + 2, 9)
        cube(trim, x, h, z, 7.6, 0.43, 9.6)
        cube(color, x, h + 0.22, z, 7.6, 0.1, 9.6)
        cube(night, x, h + 1, z, 4, 1.7, 4)
        for (let j = 1; j < h - 0.5; j += 1.5) {
          cube(0x33244f, front, j, z, 0.08, 1, 8.75)
          for (let k = -3; k <= 3; k++)
            if (rnd() > 0.31) {
              cube(rnd() > 0.55 ? 0xffb06a : 0x957ffb, front - s * 0.06, j, z + k * 1.2, 0.05, 0.69, 0.92)
            }
        }
        if (index === 3) {
          cube(color, front, h * 0.5, z + 4.5, 0.13, h, 0.18)
          cube(color, x + 2 * s, h * 0.5, z + 4.52, 0.12, h, 0.22)
        }
      }
    } else {
      for (let i = 0; i < 6; i++) {
        const a = ((i + 0.5) * Math.PI) / 12
        const x = s * Math.cos(a) * 10,
          y = Math.sin(a) * 10
        cube(night, x, y, 0, 0.46, 2.76, 0.53, s * a)
        cube(i % 3 === 0 ? 0xffcaff : color, x, y, 0.296, 0.18, 2.43, 0.08, s * a)
      }
    }
  }
  if (index === 1) {
    cube(night, 0, 15.5, 0, 18, 1.25, 1.2)
    cube(0xffb471, 0, 15.5, 0.63, 18, 0.24, 0.1)
  }
  return mesh()
}

const uniforms = {
  travel: { value: 0 },
  amplitude: { value: 0 },
  pulse: { value: 0 },
  carX: { value: 0 },
  height: { value: 0 },
  hue: { value: new T.Vector3() },
}
const bendGLSL = `
 uniform float travel;
 uniform float amplitude;
 float bend(float d){
   float a=travel*.012;
   return amplitude*(sin(a+d*.012)-sin(a)-d*.012*cos(a));
 }`
function asphalt() {
  const geo = new T.PlaneGeometry(14.2, 206, 1, 148)
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, 0, -85)
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader:
      bendGLSL +
      `
    varying vec2 road;
    void main(){
      road=position.xz;
      vec3 v=position;
      v.x+=bend(-v.z);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
    }`,
    // Color ramps below are authored in display space and written directly to the screen.
    fragmentShader: `
    varying vec2 road;
    uniform float pulse,travel,carX,height;
    uniform vec3 hue;
    float hash(vec2 p){
      vec3 v=fract(vec3(p.xyx)*.1031);
      v+=dot(v,v.yzx+33.33);
      return fract((v.x+v.y)*v.z);
    }
    float line(float x, float w){
      return 1.-smoothstep(w,w+max(fwidth(x),.005),abs(x));
    }
    void main(){
      float x=road.x,z=road.y-travel;
      float ax=abs(x),farFade=smoothstep(14.,120.,-road.y);
      float n=hash(floor(vec2(x*19.,z*74.)));
      float grain=hash(floor(vec2(x*244.,z*246.)));
      float rough=(n*.23+grain*.19+.58);
      vec3 pink=vec3(1.,.095,.43),ice=vec3(.08,.76,1.);
      vec3 edge=x<0.?pink:ice;
      vec3 col=vec3(.065,.045,.137)+(.035*n+.036*grain)*vec3(.6,.72,1.);
      float wet=rough*(.69+.31*hash(floor(vec2(x*4.,z*45.))));
      col+=wet*(vec3(.48,.09,.27)*exp(-abs(x-.5)*.45)+edge*.53*exp(-abs(ax-5.8)*.53));
      col+=vec3(.07,.02,.12)*(1.-smoothstep(.08,.31,abs(abs(mod(x+1.875,3.75)-1.875)-.82)));
      float dash=step(4.,mod(z,7.));
      float marks=line(ax-1.875,.066)*dash+line(ax-5.65,.074);
      col=mix(col,vec3(.8,.74,.94),.85*marks);
      col+=edge*(.25+.21*pulse)*exp(-abs(ax-6.3)*2.1);
      col+=edge*(line(ax-6.3,.048)+line(ax-6.51,.02));
      col+=vec3(.44,.32,.51)*line(ax-6.83,.1)*step(.6,mod(z,1.2));
      float cx=x-carX;
      float under=exp(-.8*cx*cx-.26*road.y*road.y);
      col+=hue*under*(.48+.27*pulse);
      col*=1.-.94*(1.-smoothstep(.85,1.42,length(vec2(cx,road.y*.46))))/(1.+height*.8);
      col+=vec3(1.,.038,.14)*exp(-abs(abs(cx)-.69)*3.25-max(0.,road.y-2.)*.73)*smoothstep(1.64,2.4,road.y)*rough*.94;
      col+=vec3(.5,.64,.83)*exp(-abs(abs(cx)-.8)*1.63-abs(road.y+3.)*.65)*rough*.42;
      gl_FragColor=vec4(mix(col,vec3(.62,.25,.52),farFade*.79),1.);
    }`,
  })
  return new T.Mesh(geo, material)
}
function guardrails() {
  const { cube, mesh } = batch()
  for (const s of [-1, 1]) {
    const light = s < 0 ? 0xff299a : 0x22dbff
    for (let i = -6; i < 61; i++) {
      const z = -i * 3
      cube(0x1c1738, s * 7, 0.12, z, 0.25, 0.24, 3.01)
      cube(0x161130, s * 9, -0.16, z, 4.25, 0.29, 3.01)
      cube(0x15112a, s * 7, 0.57, z, 0.18, 0.18, 3.01)
      cube(0x372750, s * 7, 0.35, z, 0.15, 0.53, 0.1)
      cube(light, s * 6.9, 0.59, z, 0.04, 0.08, 3.01)
      cube(0xfdf1ff, s * 7, 0.67, z, 0.15, 0.022, 2.94)
      cube(light, s * 6.86, 0.15, z, 0.04, 0.05, 3.01)
    }
  }
  const rail = mesh()
  rail.material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader =
      bendGLSL +
      '\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        'vec3 transformed=position; transformed.x+=bend(-position.z);',
      )
  }
  return rail
}

export function makeHighway(scene) {
  scene.add(asphalt(), guardrails())
  const tree = palm(),
    tiled = []
  const landmarks = [1, 2, 3, 4].map((index) => {
    const proto = routeScenery(index)
    const sections = Array.from({ length: index === 4 ? 12 : 6 }, () => proto.clone())
    scene.add(...sections)
    return sections
  })
  for (const s of [-1, 1]) {
    const light = street(s)
    for (let i = 0; i < 9; i++) {
      const a = tree.clone(),
        b = light.clone()
      scene.add(a, b)
      tiled.push({ a, b, i, s })
    }
  }
  const bend = (d) => {
    const a = uniforms.travel.value * 0.012
    return uniforms.amplitude.value * (Math.sin(a + d * 0.012) - Math.sin(a) - d * 0.012 * Math.cos(a))
  }
  return {
    bend,
    update(menu, index, travel, pulse, x, y) {
      uniforms.travel.value = travel
      uniforms.amplitude.value = menu ? 0 : [10, 14, 20, 23, 27][index]
      uniforms.pulse.value = pulse
      uniforms.carX.value = x
      uniforms.height.value = y
      uniforms.hue.value.set(0.97, 0.03, 0.42)
      landmarks.forEach((parts, k) => {
        const spacing = [76, 45, 33, 14][k]
        const start = Math.floor((travel - 24) / spacing)
        parts.forEach((part, i) => {
          const tile = start + i,
            d = tile * spacing - travel
          part.visible = !menu && index === k + 1 && d < 148 && (k !== 3 || tile % 9 < 5)
          if (!part.visible) return
          part.position.set(bend(d), 0, -d)
          part.rotation.y = -Math.atan((bend(d + 1) - bend(d - 1)) * 0.5)
        })
      })
      for (const { a, b, i, s } of tiled) {
        const tile = Math.floor((travel + 18) / 19) + i
        const d = tile * 19 - travel - 18
        b.visible = !menu && d < 138 && index !== 4
        b.position.set(bend(d) + s * 6.91, 0, -d)
        let depth = d + 7
        if (menu) depth = [-4, 1.5, 5, 23, 32, 45, 53, 70, 92][i]
        a.visible =
          (menu ? s === -1 && i !== 2 : index === 0 || index === 2 || (index === 3 && tile % 2 === 0)) &&
          depth < 125
        a.position.set(bend(depth) + s * (menu ? 10 : 8.4), -0.82, -depth)
        a.scale.setScalar(
          menu
            ? [1.22, 0.91, 1.22, 1.04, 1.5, 1, 1.3, 1.6, 2][i]
            : 1.19 + 0.32 * Math.cos(tile * 0.9 + s),
        )
        a.rotation.y = menu ? i * 3 : tile * 0.35
      }
    },
  }
}
