import { useEffect, useRef } from "react";

// Client-loaded three.js: an abstract infrastructure schematic, not a claim of live telemetry.
export default function NexusScene({ paused }: { paused: boolean }) {
  const holder = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = holder.current;
    if (!element) return;
    let disposed = false;
    let cleanup = () => {};
    import("three").then((THREE) => {
      if (disposed) return;
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { element.dataset["sceneFallback"] = "true"; return; }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 100);
      camera.position.set(0, 5, 12);
      camera.lookAt(0, 0, 0);
      const group = new THREE.Group();
      scene.add(group);
      const positions = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(-3.4, 0.5, -1), new THREE.Vector3(3.1, 0.3, -2), new THREE.Vector3(-2.5, -0.5, 2), new THREE.Vector3(3, -0.3, 2), new THREE.Vector3(0, 1, -3.5)];
      const colors = [0xdac78c, 0x82b7ef, 0x83c69b, 0xdfe6ef, 0xf3af83, 0xbb9be0];
      const resources: { dispose: () => void }[] = [];
      positions.forEach((position, index) => {
        const geometry = new THREE.IcosahedronGeometry(index ? 0.32 : 0.75, 1);
        const material = new THREE.MeshStandardMaterial({ color: colors[index], metalness: 0.45, roughness: 0.25 });
        const node = new THREE.Mesh(geometry, material);
        node.position.copy(position); group.add(node); resources.push(geometry, material);
        if (index) {
          const lineGeometry = new THREE.BufferGeometry().setFromPoints([positions[0]!, position]);
          const lineMaterial = new THREE.LineBasicMaterial({ color: colors[index], transparent: true, opacity: 0.65 });
          group.add(new THREE.Line(lineGeometry, lineMaterial)); resources.push(lineGeometry, lineMaterial);
        }
      });
      const ringGeometry = new THREE.TorusGeometry(4.4, 0.018, 8, 100);
      const ringMaterial = new THREE.MeshBasicMaterial({ color: 0xdac78c, transparent: true, opacity: 0.4 });
      const ring = new THREE.Mesh(ringGeometry, ringMaterial); ring.rotation.x = Math.PI / 2.5; group.add(ring); resources.push(ringGeometry, ringMaterial);
      scene.add(new THREE.HemisphereLight(0xb4cfff, 0x2c333e, 2));
      const light = new THREE.DirectionalLight(0xffe7c1, 3); light.position.set(3, 5, 4); scene.add(light);
      element.appendChild(renderer.domElement);
      let targetX = 0, targetY = 0;
      const move = (event: PointerEvent) => { const box = element.getBoundingClientRect(); targetY = ((event.clientX - box.left) / box.width - 0.5) * 0.4; targetX = ((event.clientY - box.top) / box.height - 0.5) * 0.15; };
      const resize = () => { renderer.setSize(element.clientWidth, element.clientHeight); camera.aspect = element.clientWidth / Math.max(1, element.clientHeight); camera.updateProjectionMatrix(); };
      const observer = new ResizeObserver(resize); observer.observe(element); resize();
      element.addEventListener("pointermove", move);
      const clock = new THREE.Clock();
      renderer.setAnimationLoop(() => {
        if (document.hidden) return;
        const time = clock.getElapsedTime();
        group.rotation.y += (targetY - group.rotation.y) * 0.04;
        group.rotation.x += (targetX - group.rotation.x) * 0.04;
        if (!paused) { group.position.y = Math.sin(time * 0.6) * 0.08; ring.rotation.z = time * 0.06; }
        renderer.render(scene, camera);
        element.dataset["sceneReady"] = "true";
      });
      cleanup = () => { observer.disconnect(); element.removeEventListener("pointermove", move); renderer.setAnimationLoop(null); resources.forEach((resource) => resource.dispose()); renderer.dispose(); renderer.domElement.remove(); };
    });
    return () => { disposed = true; cleanup(); };
  }, [paused]);
  return <div ref={holder} className="h-full w-full" aria-label="Interactive schematic connecting six UIG sectors" role="img" />;
}