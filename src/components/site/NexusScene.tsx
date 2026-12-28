import { useEffect, useRef, useState } from "react";

// Client-loaded three.js: an abstract infrastructure schematic, not a claim of live telemetry.
export default function NexusScene({
  paused,
  activeIndex = 0,
}: {
  paused: boolean;
  activeIndex?: number;
}) {
  const [fallback, setFallback] = useState(false);
  const holder = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(paused);
  const activeRef = useRef(activeIndex);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    activeRef.current = activeIndex;
  }, [activeIndex]);

  useEffect(() => {
    const element = holder.current;
    if (!element) return;
    let disposed = false;
    let cleanup = () => {};
    import("three").then((THREE) => {
      if (disposed) return;
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      } catch {
        element.dataset["sceneFallback"] = "true";
        setFallback(true);
        return;
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 100);
      camera.position.set(0, 4.6, 12.2);
      camera.lookAt(0, 0, 0);

      const group = new THREE.Group();
      scene.add(group);

      const resources: { dispose: () => void }[] = [];

      // Central Nexus core
      const coreGeo = new THREE.OctahedronGeometry(0.72, 1);
      const coreMat = new THREE.MeshStandardMaterial({
        color: 0xdac78c,
        metalness: 0.65,
        roughness: 0.22,
        emissive: 0x3a2f12,
        emissiveIntensity: 0.45,
      });
      const core = new THREE.Mesh(coreGeo, coreMat);
      group.add(core);
      resources.push(coreGeo, coreMat);

      // Six outer division nodes around the Nexus core
      const sectorPositions = [
        new THREE.Vector3(-3.3, 0.65, -0.8),
        new THREE.Vector3(3.1, 0.4, -1.6),
        new THREE.Vector3(-2.4, -0.45, 2.2),
        new THREE.Vector3(2.9, -0.35, 2.0),
        new THREE.Vector3(0.2, 1.2, -3.4),
        new THREE.Vector3(-0.3, -1.1, -2.2),
      ];
      const sectorColors = [0x82b7ef, 0x83c69b, 0xdfe6ef, 0xf3af83, 0xbb9be0, 0x76ced4];
      const sectorNodes: InstanceType<typeof THREE.Mesh>[] = [];
      const sectorLines: InstanceType<typeof THREE.LineBasicMaterial>[] = [];

      sectorPositions.forEach((position, index) => {
        const geometry = new THREE.IcosahedronGeometry(0.32, 1);
        const material = new THREE.MeshStandardMaterial({
          color: sectorColors[index],
          metalness: 0.5,
          roughness: 0.28,
          emissive: sectorColors[index],
          emissiveIntensity: 0.12,
        });
        const node = new THREE.Mesh(geometry, material);
        node.position.copy(position);
        group.add(node);
        sectorNodes.push(node);
        resources.push(geometry, material);

        const lineGeometry = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, 0, 0),
          position,
        ]);
        const lineMaterial = new THREE.LineBasicMaterial({
          color: sectorColors[index],
          transparent: true,
          opacity: 0.45,
        });
        group.add(new THREE.Line(lineGeometry, lineMaterial));
        sectorLines.push(lineMaterial);
        resources.push(lineGeometry, lineMaterial);
      });

      // Subtle orbital reference rings
      const outerRingGeo = new THREE.TorusGeometry(4.35, 0.014, 8, 120);
      const outerRingMat = new THREE.MeshBasicMaterial({
        color: 0xdac78c,
        transparent: true,
        opacity: 0.34,
      });
      const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
      outerRing.rotation.x = Math.PI / 2.45;
      group.add(outerRing);
      resources.push(outerRingGeo, outerRingMat);

      const innerRingGeo = new THREE.TorusGeometry(2.35, 0.01, 8, 96);
      const innerRingMat = new THREE.MeshBasicMaterial({
        color: 0xdac78c,
        transparent: true,
        opacity: 0.18,
      });
      const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
      innerRing.rotation.x = Math.PI / 2.1;
      innerRing.rotation.y = Math.PI / 7;
      group.add(innerRing);
      resources.push(innerRingGeo, innerRingMat);

      scene.add(new THREE.HemisphereLight(0xcbd8f5, 0x1d222c, 1.8));
      const keyLight = new THREE.DirectionalLight(0xffe7c1, 2.8);
      keyLight.position.set(3.5, 5.5, 4.5);
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x8bb6f0, 0.9);
      rimLight.position.set(-4, -2, -5);
      scene.add(rimLight);

      element.appendChild(renderer.domElement);

      let targetX = 0;
      let targetY = 0;
      const move = (event: PointerEvent) => {
        const box = element.getBoundingClientRect();
        targetY = ((event.clientX - box.left) / box.width - 0.5) * 0.45;
        targetX = ((event.clientY - box.top) / box.height - 0.5) * 0.18;
      };
      const leave = () => {
        targetX = 0;
        targetY = 0;
      };
      const resize = () => {
        renderer.setSize(element.clientWidth, element.clientHeight);
        camera.aspect = element.clientWidth / Math.max(1, element.clientHeight);
        camera.updateProjectionMatrix();
      };
      const observer = new ResizeObserver(resize);
      observer.observe(element);
      resize();
      element.addEventListener("pointermove", move);
      element.addEventListener("pointerleave", leave);

      const clock = new THREE.Clock();
      renderer.setAnimationLoop(() => {
        if (document.hidden) return;
        const time = clock.getElapsedTime();
        const isPaused = pausedRef.current;
        const active = activeRef.current;

        const idleY = isPaused ? 0 : Math.sin(time * 0.28) * 0.14;
        group.rotation.y += (targetY + idleY - group.rotation.y) * 0.04;
        group.rotation.x += (targetX - group.rotation.x) * 0.04;

        if (!isPaused) {
          group.position.y = Math.sin(time * 0.55) * 0.08;
          core.rotation.y = time * 0.22;
          outerRing.rotation.z = time * 0.05;
          innerRing.rotation.z = -time * 0.07;
        }

        sectorNodes.forEach((node, index) => {
          const isSelected = index === active;
          const targetScale = isSelected ? 1.38 : 0.96;
          const nextScale = node.scale.x + (targetScale - node.scale.x) * 0.08;
          node.scale.setScalar(nextScale);
          const mat = node.material as InstanceType<typeof THREE.MeshStandardMaterial>;
          mat.emissiveIntensity = isSelected ? 0.52 : 0.12;
          sectorLines[index]!.opacity = isSelected ? 0.85 : 0.28;
        });

        renderer.render(scene, camera);
        element.dataset["sceneReady"] = "true";
      });

      cleanup = () => {
        observer.disconnect();
        element.removeEventListener("pointermove", move);
        element.removeEventListener("pointerleave", leave);
        renderer.setAnimationLoop(null);
        resources.forEach((resource) => resource.dispose());
        renderer.dispose();
        renderer.domElement.remove();
      };
    });
    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  return (
    <div
      ref={holder}
      className="h-full w-full"
      aria-label="Interactive schematic connecting six UIG sectors"
      role="img"
    >{fallback && <div className="flex h-full items-center justify-center border border-border bg-surface text-sm text-muted-foreground">Six sectors connected through UIG Nexus · 3D unavailable on this device</div>}</div>
  );
}
