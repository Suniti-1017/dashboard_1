import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { ColladaLoader } from 'three/examples/jsm/loaders/ColladaLoader.js';
import api from '../api/client';

export const MODEL_EXTS = ['glb', 'gltf', 'obj', 'stl', 'fbx', 'dae', 'ifc'];
export const isModelExt = (e) => MODEL_EXTS.includes((e || '').toLowerCase());
const MAX_BYTES = 200 * 1024 * 1024;

async function parseModel(buf, ext) {
  const text = () => new TextDecoder().decode(buf);
  switch (ext) {
    case 'glb': case 'gltf':
      return new Promise((res, rej) => new GLTFLoader().parse(buf, '', (g) => res(g.scene), rej));
    case 'obj': return new OBJLoader().parse(text());
    case 'stl': {
      const g = new STLLoader().parse(buf);
      return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xb9a68a, roughness: 0.8, side: THREE.DoubleSide }));
    }
    case 'fbx': return new FBXLoader().parse(buf, '');
    case 'dae': return new ColladaLoader().parse(text(), '').scene;
    case 'ifc': return (await import('../utils/ifc.js')).loadIfc(buf);
    default: throw new Error('This format cannot be previewed in the browser.');
  }
}

export default function ModelViewer({ path, ext, size = 0 }) {
  const mount = useRef(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');

  useEffect(() => {
    const el = mount.current;
    let disposed = false, raf = 0;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(el.clientWidth, el.clientHeight);
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf4ede0);
    const camera = new THREE.PerspectiveCamera(50, el.clientWidth / el.clientHeight, 0.01, 1e6);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, 1.2));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(5, 10, 7); scene.add(sun);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;

    const ro = new ResizeObserver(() => {
      if (!el.clientWidth) return;
      renderer.setSize(el.clientWidth, el.clientHeight);
      camera.aspect = el.clientWidth / el.clientHeight; camera.updateProjectionMatrix();
    });
    ro.observe(el);

    (async () => {
      try {
        if (size > MAX_BYTES) throw new Error('This file is too large for an in-browser preview. Please download it.');
        const { data } = await api.get(path, { responseType: 'arraybuffer' });
        if (disposed) return;
        const obj = await parseModel(data, ext);
        if (disposed) return;
        scene.add(obj);
        const box = new THREE.Box3().setFromObject(obj);
        if (box.isEmpty()) throw new Error('The model contains no visible geometry.');
        const sz = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
        const dim = Math.max(sz.x, sz.y, sz.z) || 1;
        camera.near = dim / 1000; camera.far = dim * 200;
        camera.position.copy(c).add(new THREE.Vector3(1, 0.7, 1).normalize().multiplyScalar(dim * 1.8));
        camera.updateProjectionMatrix();
        controls.target.copy(c); controls.update();
        const grid = new THREE.GridHelper(dim * 3, 30, 0xb0903f, 0xd9c6a3);
        grid.position.set(c.x, box.min.y, c.z); scene.add(grid);
        setStatus('ready');
      } catch (e) { if (!disposed) { setError(e.message || 'Failed to load model'); setStatus('error'); } }
    })();

    const tick = () => { raf = requestAnimationFrame(tick); controls.update(); renderer.render(scene, camera); };
    tick();

    return () => {
      disposed = true; cancelAnimationFrame(raf); ro.disconnect(); controls.dispose();
      scene.traverse((o) => {
        o.geometry?.dispose?.();
        [].concat(o.material || []).forEach((m) => { Object.values(m).forEach((v) => v?.isTexture && v.dispose()); m.dispose?.(); });
      });
      renderer.dispose(); renderer.domElement.remove();
    };
  }, [path, ext, size]);

  return (
    <div className="relative">
      <div ref={mount} className="h-[60vh] w-full overflow-hidden rounded border border-beige-200" />
      {status === 'loading' && <div className="absolute inset-0 grid place-items-center text-sm text-brown-500">Loading 3D model…</div>}
      {status === 'error' && <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-red-700">{error}</div>}
      {status === 'ready' && <p className="mt-2 text-xs text-brown-400">Drag to rotate · scroll to zoom · right-drag to pan</p>}
    </div>
  );
}
