import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

// Parse a GLB that was embedded in the page as base64 (so file:// works). Marks and groups come from the CAD export.
export function loadGLB(b64) {
  const bin = atob(b64), buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return new Promise((res, rej) => new GLTFLoader().parse(buf.buffer, "", g => {
    g.scene.traverse(o => {
      if (o.userData && o.userData.mark) o.traverse(c => { if (c.isMesh) { c.userData.mark = o.userData.mark; c.userData.group = o.userData.group; } });
    });
    res(g.scene);
  }, rej));
}

export function meshesOf(root) { const out = []; root.traverse(o => { if (o.isMesh) out.push(o); }); return out; }
