"use client";

import {
  drawCoverTexture,
  type TextureItem,
  toneRgb,
} from "@/components/site/coverTexture";
import {
  BOWL,
  BOWL_VEL,
  CARD_H,
  CARD_W,
  STRETCH,
  STRETCH_VEL,
  bendFromVelocity,
  curve,
  stageScale,
  pitch,
  wrapOffset,
} from "@/lib/carousel";
import { useEffect, useRef } from "react";

/**
 * Kanvas WebGL carousel beranda — renderer tulisan sendiri, TANPA pustaka.
 * Dimuat dinamis (`next/dynamic`, ssr: false) oleh WorkCarouselStage, jadi
 * tidak ikut bundel halaman lain.
 *
 * Satu kanvas, satu program shader, satu mesh pita (SEGMENTS × 2 kotak) yang
 * digambar sekali per kartu dengan uniform berbeda. Pemanggil yang memegang
 * fisika: komponen ini hanya mendaftarkan `draw(pos, vel)` lewat `onReady`.
 * Gagal membuat konteks atau konteks hilang → `onFail`, dan pemanggil tetap
 * memakai pita DOM.
 */

export interface CarouselItemGl extends TextureItem {
  /** URL gambar SAMA ORIGIN (optimizer Next) atau null → sampul cadangan. */
  textureSrc: string | null;
}

export interface CarouselRenderer {
  draw(pos: number, velocity: number): void;
}

const SEGMENTS = 32;
const MAX_DPR = 1.75;
const TEX_W = 1110;
const TEX_H = 700;

const VERT = `
attribute vec2 aUv;
uniform vec2 uRes;      // ukuran panggung (px CSS)
uniform float uCenter;  // posisi x tengah kartu dari tengah panggung (px)
uniform vec2 uSize;     // ukuran kartu (px)
uniform float uStretch;
uniform float uBowl;
varying vec2 vUv;
varying float vNx;
varying float vSx;
void main() {
  float hw = uRes.x * 0.5;
  float x = uCenter + (aUv.x - 0.5) * uSize.x;
  float y = (aUv.y - 0.5) * uSize.y;
  float nx = x / hw;
  // Layar cekung dilihat dari dalam: kartu samping memanjang ke tepi, dan
  // pita mengembang tegak menurut nx² (tepi atas naik, tepi bawah turun).
  float xs = x * (1.0 + uStretch * nx * nx);
  float ys = y * (1.0 + uBowl * nx * nx);
  vUv = aUv;
  vNx = nx;
  vSx = xs / hw;
  gl_Position = vec4(xs / hw, -ys / (uRes.y * 0.5), 0.0, 1.0);
}`;

const FRAG = `
precision mediump float;
uniform sampler2D uTex;
uniform float uHasTex;
uniform vec3 uTone;
// Ukuran kartu, uniform TERPISAH dari milik vertex shader: uniform sama nama
// dengan presisi berbeda (highp vs mediump) membuat program gagal di-link.
uniform vec2 uSizeF;
uniform float uRadius;
uniform float uAberr;
varying vec2 vUv;
varying float vNx;
varying float vSx;
float sdRound(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
void main() {
  vec2 p = (vUv - 0.5) * uSizeF;
  float d = sdRound(p, uSizeF * 0.5, uRadius);
  float alpha = 1.0 - smoothstep(-1.0, 1.0, d);
  // Pudar ke tepi panggung (18% terluar): isi kartu yang teregang dan
  // terpecah warna di dekat tepi layar tidak muncul sebagai garis tajam.
  alpha *= 1.0 - smoothstep(0.82, 0.985, abs(vSx));
  if (alpha <= 0.0) discard;
  // Aberasi kromatik: R dan B bergeser berlawanan arah ke luar, menguat
  // menurut jarak dari tengah (nx²) — uAberr sudah memuat dasar + kecepatan.
  float a = uAberr * vNx * abs(vNx);
  vec2 off = vec2(a, 0.0);
  vec2 uv = vUv;
  vec3 col;
  if (uHasTex > 0.5) {
    col.r = texture2D(uTex, uv - off).r;
    col.g = texture2D(uTex, uv).g;
    col.b = texture2D(uTex, uv + off).b;
  } else {
    col = uTone;
  }
  // Penggelapan tipis ke tepi panggung.
  col *= 1.0 - 0.16 * smoothstep(0.55, 1.25, abs(vNx));
  gl_FragColor = vec4(col * alpha, alpha);
}`;

export function CarouselCanvas({
  items,
  onReady,
  onFail,
  onDispose,
}: {
  items: CarouselItemGl[];
  onReady: (renderer: CarouselRenderer) => void;
  onFail: () => void;
  /** Dipanggil saat kanvas dilepas: renderer lama tidak boleh dipakai lagi. */
  onDispose?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Callback terbaru tanpa memicu ulang efek (dan membuat ulang konteks).
  const cb = useRef({ onReady, onFail, onDispose });
  useEffect(() => {
    cb.current = { onReady, onFail, onDispose };
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
      powerPreference: "low-power",
    });
    if (!gl) {
      cb.current.onFail();
      return;
    }

    let disposed = false;
    const program = link(gl, VERT, FRAG);
    if (!program) {
      cb.current.onFail();
      return;
    }
    gl.useProgram(program);
    const loc = (n: string) => gl.getUniformLocation(program, n);
    const u = {
      res: loc("uRes"),
      center: loc("uCenter"),
      size: loc("uSize"),
      sizeF: loc("uSizeF"),
      stretch: loc("uStretch"),
      bowl: loc("uBowl"),
      tex: loc("uTex"),
      hasTex: loc("uHasTex"),
      tone: loc("uTone"),
      radius: loc("uRadius"),
      aberr: loc("uAberr"),
    };

    // Mesh pita: (SEGMENTS + 1) × 2 titik, segitiga strip.
    const verts: number[] = [];
    for (let i = 0; i <= SEGMENTS; i++) {
      const x = i / SEGMENTS;
      verts.push(x, 0, x, 1);
    }
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    const aUv = gl.getAttribLocation(program, "aUv");
    gl.enableVertexAttribArray(aUv);
    gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1i(u.tex, 0);

    // Tekstur per kartu; null sampai siap (kartu memakai warna nada).
    const textures: (WebGLTexture | null)[] = items.map(() => null);
    const tones = items.map(toneRgb);
    const upload = (i: number, source: TexImageSource) => {
      if (disposed) return;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        source,
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      textures[i] = tex;
      redraw();
    };
    const styles = getComputedStyle(canvas);
    const font = styles.fontFamily || "sans-serif";
    const monoFont =
      styles.getPropertyValue("--font-geist-mono").trim() || "monospace";
    const fallback = (i: number) =>
      upload(i, drawCoverTexture(items[i], TEX_W, TEX_H, font, monoFont));
    // Tunggu huruf tema, supaya sampul cadangan tidak tergambar dengan huruf
    // sistem.
    const fontsReady = document.fonts?.ready ?? Promise.resolve();
    const loading: HTMLImageElement[] = [];
    items.forEach((item, i) => {
      if (!item.textureSrc) {
        void fontsReady.then(() => fallback(i));
        return;
      }
      const img = new Image();
      img.decoding = "async";
      img.onload = () => upload(i, coverCrop(img));
      img.onerror = () => void fontsReady.then(() => fallback(i));
      img.src = item.textureSrc;
      loading.push(img);
    });

    let last = { pos: 0, vel: 0 };
    let cssW = 0;
    let cssH = 0;
    const resize = () => {
      const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
      cssW = canvas.clientWidth;
      cssH = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(cssW * dpr));
      canvas.height = Math.max(1, Math.round(cssH * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    const draw = (pos: number, vel: number) => {
      if (disposed || gl.isContextLost()) return;
      last = { pos, vel };
      if (canvas.clientWidth !== cssW || canvas.clientHeight !== cssH) resize();
      const s = stageScale(cssW, cssH);
      const w = CARD_W * s;
      const h = CARD_H * s;
      const step = pitch(s);
      const k = bendFromVelocity(vel);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(u.res, cssW, cssH);
      gl.uniform2f(u.size, w, h);
      gl.uniform2f(u.sizeF, w, h);
      const stretch = STRETCH + STRETCH_VEL * k;
      gl.uniform1f(u.stretch, stretch);
      gl.uniform1f(u.bowl, BOWL + BOWL_VEL * k);
      gl.uniform1f(u.radius, 22 * s);
      gl.uniform1f(u.aberr, 0.006 + 0.03 * k);
      const half = cssW / 2;
      const n = items.length;
      for (let i = 0; i < n; i++) {
        const cx = wrapOffset(i, pos, n) * step;
        // Lewati kartu yang seluruhnya di luar panggung SETELAH diregangkan
        // lengkung (tepi dalamnya sudah melewati tepi layar).
        const inner = Math.max(0, Math.abs(cx) - w / 2);
        if (curve(inner, half, stretch, 0).x > half * 0.995) continue;
        gl.uniform1f(u.center, cx);
        const tex = textures[i];
        gl.uniform1f(u.hasTex, tex ? 1 : 0);
        gl.uniform3f(u.tone, ...tones[i]);
        if (tex) {
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, tex);
        }
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, (SEGMENTS + 1) * 2);
      }
    };
    const redraw = () => draw(last.pos, last.vel);

    const onLost = (e: Event) => {
      e.preventDefault();
      cb.current.onFail();
    };
    canvas.addEventListener("webglcontextlost", onLost);
    resize();
    cb.current.onReady({ draw });

    return () => {
      disposed = true;
      canvas.removeEventListener("webglcontextlost", onLost);
      // Batalkan gambar yang masih dimuat.
      for (const img of loading) {
        img.onload = null;
        img.onerror = null;
        img.src = "";
      }
      for (const t of textures) if (t) gl.deleteTexture(t);
      gl.deleteBuffer(buf);
      gl.deleteProgram(program);
      // Lepas konteks sekarang juga, jangan menunggu GC (peramban membatasi
      // jumlah konteks WebGL aktif).
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      cb.current.onDispose?.();
    };
  }, [items]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}

/** Potong gambar ke rasio kartu (object-fit: cover) sebelum diunggah. */
function coverCrop(img: HTMLImageElement): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = TEX_W;
  c.height = TEX_H;
  const g = c.getContext("2d");
  if (!g) return c;
  const r = Math.max(TEX_W / img.naturalWidth, TEX_H / img.naturalHeight);
  const w = img.naturalWidth * r;
  const h = img.naturalHeight * r;
  g.drawImage(img, (TEX_W - w) / 2, (TEX_H - h) / 2, w, h);
  return c;
}

function link(
  gl: WebGLRenderingContext,
  vs: string,
  fs: string,
): WebGLProgram | null {
  const compile = (type: number, src: string) => {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
  };
  const v = compile(gl.VERTEX_SHADER, vs);
  const f = compile(gl.FRAGMENT_SHADER, fs);
  const p = gl.createProgram();
  if (!v || !f || !p) return null;
  gl.attachShader(p, v);
  gl.attachShader(p, f);
  gl.linkProgram(p);
  gl.deleteShader(v);
  gl.deleteShader(f);
  return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
}
