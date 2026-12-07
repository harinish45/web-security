'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Activity,
  ArrowRight,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
} from 'lucide-react';

export interface VulnerabilityNodeSpec {
  id: string;
  label: string;
  surface: string;
  severity: 'critical' | 'high' | 'medium' | 'guarded';
  colorHex: number;
  cssColor: string;
  href: string;
  orbitRadius: number;
  orbitSpeed: number;
  phase: number;
  tilt: number;
  telemetryRate: string;
  description: string;
}

const VULN_NODES: VulnerabilityNodeSpec[] = [
  {
    id: 'sqli',
    label: 'SQLi Vector',
    surface: 'Database Query Layer',
    severity: 'critical',
    colorHex: 0xff3366,
    cssColor: '#ff3366',
    href: '/vuln-scanner',
    orbitRadius: 3.1,
    orbitSpeed: 0.36,
    phase: 0.2,
    tilt: 0.38,
    telemetryRate: '42 probes/s',
    description: 'Detects tautologies, UNION SELECT chains, and blind sleep injections.',
  },
  {
    id: 'xss',
    label: 'XSS Surface',
    surface: 'DOM & Script Sink',
    severity: 'high',
    colorHex: 0xffb800,
    cssColor: '#ffb800',
    href: '/payloads',
    orbitRadius: 2.85,
    orbitSpeed: 0.44,
    phase: 1.15,
    tilt: -0.45,
    telemetryRate: '31 vectors',
    description: 'Context-aware HTML, attribute, JSON, and SVG active payload synthesis.',
  },
  {
    id: 'jwt',
    label: 'JWT Auth',
    surface: 'Stateless Token Gate',
    severity: 'high',
    colorHex: 0x00d4ff,
    cssColor: '#00d4ff',
    href: '/jwt',
    orbitRadius: 3.35,
    orbitSpeed: 0.28,
    phase: 2.05,
    tilt: 0.62,
    telemetryRate: 'HS256 / none',
    description: 'Audits alg:none bypasses, expiry claims, and weak HMAC secrets locally.',
  },
  {
    id: 'headers',
    label: 'CSP & Headers',
    surface: 'HTTP Perimeter Shield',
    severity: 'guarded',
    colorHex: 0x00ff9d,
    cssColor: '#00ff9d',
    href: '/headers',
    orbitRadius: 2.65,
    orbitSpeed: 0.4,
    phase: 2.95,
    tilt: -0.22,
    telemetryRate: 'Grade A+..F',
    description: 'Scores HSTS, CSP directives, X-Frame-Options, and SRI integrity tags.',
  },
  {
    id: 'cors',
    label: 'CORS Policy',
    surface: 'Cross-Origin Boundary',
    severity: 'critical',
    colorHex: 0xff3366,
    cssColor: '#ff3366',
    href: '/cors',
    orbitRadius: 3.25,
    orbitSpeed: 0.33,
    phase: 3.8,
    tilt: 0.5,
    telemetryRate: 'Preflight SIM',
    description: 'Detects wildcard+credentials flaws and arbitrary Origin reflection.',
  },
  {
    id: 'cookies',
    label: 'Cookie Flags',
    surface: 'Session Transport',
    severity: 'medium',
    colorHex: 0x00d4ff,
    cssColor: '#00d4ff',
    href: '/cookies',
    orbitRadius: 2.95,
    orbitSpeed: 0.37,
    phase: 4.55,
    tilt: -0.58,
    telemetryRate: '__Host- check',
    description: 'Verifies Secure, HttpOnly, SameSite, and prefix hardening rules.',
  },
  {
    id: 'tls',
    label: 'TLS / Certs',
    surface: 'Transport Encryption',
    severity: 'guarded',
    colorHex: 0x00ff9d,
    cssColor: '#00ff9d',
    href: '/ssl-checker',
    orbitRadius: 3.4,
    orbitSpeed: 0.26,
    phase: 5.35,
    tilt: 0.18,
    telemetryRate: 'TLS 1.3 + CT',
    description: 'Inspects live TLS handshakes, cipher suites, SANs, and crt.sh logs.',
  },
  {
    id: 'regex',
    label: 'SSRF & Regex',
    surface: 'Input Filter Engine',
    severity: 'high',
    colorHex: 0xffb800,
    cssColor: '#ffb800',
    href: '/regex-tester',
    orbitRadius: 2.75,
    orbitSpeed: 0.46,
    phase: 5.95,
    tilt: -0.34,
    telemetryRate: 'Live match',
    description: 'Tests input filters against SSRF, SQLi, XSS, and custom ECMAScript patterns.',
  },
];

interface NodeRuntime {
  spec: VulnerabilityNodeSpec;
  group: THREE.Group;
  sphere: THREE.Mesh;
  halo: THREE.Mesh;
  line: THREE.Line;
  pulse: THREE.Mesh;
  pulseProgress: number;
  currentPos: THREE.Vector3;
}

export default function AttackSurfaceShield() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const resetViewRef = useRef<(() => void) | null>(null);
  const pulseBoostRef = useRef<number>(0);

  const [selectedNodeId, setSelectedNodeId] = useState<string>('headers');
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [paused, setPaused] = useState<boolean>(false);
  const [webglAvailable, setWebglAvailable] = useState<boolean>(true);
  const [pulseCount, setPulseCount] = useState<number>(128);

  const pausedRef = useRef<boolean>(false);
  const reducedMotionRef = useRef<boolean>(false);
  const selectedIdRef = useRef<string>(selectedNodeId);

  useEffect(() => {
    selectedIdRef.current = selectedNodeId;
  }, [selectedNodeId]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const applyMq = () => {
      setReducedMotion(mq.matches);
      reducedMotionRef.current = mq.matches;
    };
    applyMq();
    mq.addEventListener('change', applyMq);
    return () => mq.removeEventListener('change', applyMq);
  }, []);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglAvailable(false);
      return;
    }

    const width = Math.max(container.clientWidth, 300);
    const height = Math.max(container.clientHeight, 300);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    const getResponsiveDistance = (w: number) => (w < 540 ? 9.6 : 7.8);
    camera.position.set(0, 2.2, getResponsiveDistance(width));

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 4.6;
    controls.maxDistance = 13.5;

    resetViewRef.current = () => {
      const w = container.clientWidth || 600;
      camera.position.set(0, 2.2, getResponsiveDistance(w));
      controls.target.set(0, 0, 0);
      controls.update();
    };

    // Lighting
    const ambient = new THREE.AmbientLight(0xd8f3ff, 0.75);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0x00ff9d, 1.4);
    keyLight.position.set(5, 6, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x00d4ff, 1.1);
    rimLight.position.set(-5, -4, -4);
    scene.add(rimLight);

    // Central Shield Lattice
    const shieldGroup = new THREE.Group();
    scene.add(shieldGroup);

    const coreGeo = new THREE.IcosahedronGeometry(0.85, 1);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x062921,
      emissive: 0x00ff9d,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.7,
      flatShading: true,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    shieldGroup.add(coreMesh);

    const latticeGeo = new THREE.IcosahedronGeometry(1.42, 1);
    const latticeEdges = new THREE.EdgesGeometry(latticeGeo);
    const latticeMat = new THREE.LineBasicMaterial({
      color: 0x00ff9d,
      transparent: true,
      opacity: 0.65,
    });
    const latticeWire = new THREE.LineSegments(latticeEdges, latticeMat);
    shieldGroup.add(latticeWire);

    const outerShieldGeo = new THREE.IcosahedronGeometry(1.82, 2);
    const outerShieldMat = new THREE.MeshBasicMaterial({
      color: 0x00d4ff,
      wireframe: true,
      transparent: true,
      opacity: 0.14,
    });
    const outerShieldMesh = new THREE.Mesh(outerShieldGeo, outerShieldMat);
    shieldGroup.add(outerShieldMesh);

    // Counter-rotating perimeter rings
    const ringGeoA = new THREE.TorusGeometry(2.15, 0.018, 12, 96);
    const ringMatA = new THREE.MeshBasicMaterial({
      color: 0x00ff9d,
      transparent: true,
      opacity: 0.45,
    });
    const ringA = new THREE.Mesh(ringGeoA, ringMatA);
    ringA.rotation.x = Math.PI / 2.4;
    shieldGroup.add(ringA);

    const ringGeoB = new THREE.TorusGeometry(2.4, 0.014, 12, 96);
    const ringMatB = new THREE.MeshBasicMaterial({
      color: 0x00d4ff,
      transparent: true,
      opacity: 0.35,
    });
    const ringB = new THREE.Mesh(ringGeoB, ringMatB);
    ringB.rotation.y = Math.PI / 3;
    ringB.rotation.x = -Math.PI / 4;
    shieldGroup.add(ringB);

    // Ambient cyber particle field
    const particleCount = 260;
    const particlePositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const r = 3.8 + Math.random() * 4.5;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      particlePositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      particlePositions[i * 3 + 1] = r * Math.cos(phi) * 0.7;
      particlePositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const particlesGeo = new THREE.BufferGeometry();
    particlesGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    const particlesMat = new THREE.PointsMaterial({
      color: 0x00d4ff,
      size: 0.04,
      transparent: true,
      opacity: 0.55,
    });
    const particleField = new THREE.Points(particlesGeo, particlesMat);
    scene.add(particleField);

    // Vulnerability & Telemetry Nodes
    const nodeGeo = new THREE.SphereGeometry(0.16, 20, 20);
    const haloGeo = new THREE.RingGeometry(0.22, 0.27, 32);
    const pulseGeo = new THREE.SphereGeometry(0.055, 10, 10);

    const nodeRuntimes: NodeRuntime[] = [];
    const clickableMeshes: THREE.Mesh[] = [];
    const disposableGeos: THREE.BufferGeometry[] = [
      coreGeo,
      latticeGeo,
      latticeEdges,
      outerShieldGeo,
      ringGeoA,
      ringGeoB,
      particlesGeo,
      nodeGeo,
      haloGeo,
      pulseGeo,
    ];
    const disposableMats: THREE.Material[] = [
      coreMat,
      latticeMat,
      outerShieldMat,
      ringMatA,
      ringMatB,
      particlesMat,
    ];

    for (let i = 0; i < VULN_NODES.length; i++) {
      const spec = VULN_NODES[i];
      const group = new THREE.Group();

      const sphereMat = new THREE.MeshStandardMaterial({
        color: spec.colorHex,
        emissive: spec.colorHex,
        emissiveIntensity: 0.7,
        roughness: 0.2,
        metalness: 0.4,
      });
      disposableMats.push(sphereMat);

      const sphere = new THREE.Mesh(nodeGeo, sphereMat);
      sphere.userData = { nodeId: spec.id };
      clickableMeshes.push(sphere);
      group.add(sphere);

      const haloMat = new THREE.MeshBasicMaterial({
        color: spec.colorHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.6,
      });
      disposableMats.push(haloMat);
      const halo = new THREE.Mesh(haloGeo, haloMat);
      group.add(halo);

      scene.add(group);

      const linePositions = new Float32Array(6);
      const lineGeo = new THREE.BufferGeometry();
      lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
      disposableGeos.push(lineGeo);

      const lineMat = new THREE.LineBasicMaterial({
        color: spec.colorHex,
        transparent: true,
        opacity: 0.38,
      });
      disposableMats.push(lineMat);

      const line = new THREE.Line(lineGeo, lineMat);
      scene.add(line);

      const pulseMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
      });
      disposableMats.push(pulseMat);
      const pulse = new THREE.Mesh(pulseGeo, pulseMat);
      scene.add(pulse);

      nodeRuntimes.push({
        spec,
        group,
        sphere,
        halo,
        line,
        pulse,
        pulseProgress: (i * 0.17) % 1,
        currentPos: new THREE.Vector3(),
      });
    }

    // Raycasting for hover & click
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2(-99, -99);
    let pointerDownPos = { x: 0, y: 0 };
    let currentHovered: string | null = null;

    const updatePointer = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerMove = (e: PointerEvent) => {
      updatePointer(e.clientX, e.clientY);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      const hitId = hits.length > 0 ? (hits[0].object.userData.nodeId as string) : null;
      if (hitId !== currentHovered) {
        currentHovered = hitId;
        setHoveredNodeId(hitId);
        renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return;
      updatePointer(e.clientX, e.clientY);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.nodeId as string;
        setSelectedNodeId(hitId);
        pulseBoostRef.current = 1.0;
        setPulseCount((c) => c + 1);
      }
    };

    const onPointerLeave = () => {
      currentHovered = null;
      setHoveredNodeId(null);
      renderer.domElement.style.cursor = 'grab';
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    // Responsive ResizeObserver
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(entry.contentRect.width, 280);
      const h = Math.max(entry.contentRect.height, 260);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Position updater shared between static & animated ticks
    const updateSceneState = (elapsed: number, delta: number, animateMotion: boolean) => {
      if (animateMotion) {
        shieldGroup.rotation.y += delta * 0.25;
        latticeWire.rotation.x += delta * 0.12;
        outerShieldMesh.rotation.y -= delta * 0.16;
        ringA.rotation.z += delta * 0.3;
        ringB.rotation.z -= delta * 0.24;
        particleField.rotation.y += delta * 0.03;
      }

      const boost = pulseBoostRef.current;
      if (boost > 0) {
        pulseBoostRef.current = Math.max(0, boost - delta * 1.4);
      }

      for (const rt of nodeRuntimes) {
        const angle = rt.spec.phase + (animateMotion ? elapsed * rt.spec.orbitSpeed : 0);
        const x = Math.cos(angle) * rt.spec.orbitRadius;
        const z = Math.sin(angle) * rt.spec.orbitRadius;
        const y = Math.sin(angle * 1.4 + rt.spec.phase) * rt.spec.tilt * 1.65;

        rt.currentPos.set(x, y, z);
        rt.group.position.copy(rt.currentPos);
        rt.halo.lookAt(camera.position);

        const isSelected = rt.spec.id === selectedIdRef.current;
        const isHovered = rt.spec.id === currentHovered;
        const targetScale = isSelected ? 1.45 : isHovered ? 1.28 : 1.0;
        rt.group.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.18);

        const lineAttr = rt.line.geometry.getAttribute('position') as THREE.BufferAttribute;
        lineAttr.setXYZ(0, 0, 0, 0);
        lineAttr.setXYZ(1, x, y, z);
        lineAttr.needsUpdate = true;

        const lineMat = rt.line.material as THREE.LineBasicMaterial;
        lineMat.opacity = isSelected ? 0.9 : isHovered ? 0.72 : 0.3;

        if (animateMotion) {
          rt.pulseProgress = (rt.pulseProgress + delta * (0.45 + boost * 0.9)) % 1;
        }
        rt.pulse.position.set(
          x * rt.pulseProgress,
          y * rt.pulseProgress,
          z * rt.pulseProgress
        );
      }
    };

    // Initial placement
    updateSceneState(0, 0.016, false);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const delta = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const animateMotion = !reducedMotionRef.current && !pausedRef.current;
      if (animateMotion) {
        elapsed += delta;
      }

      updateSceneState(elapsed, delta, animateMotion);
      controls.update();
      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      controls.dispose();
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const selectedNode =
    VULN_NODES.find((n) => n.id === selectedNodeId) ?? VULN_NODES[0];
  const hoveredNode = hoveredNodeId
    ? VULN_NODES.find((n) => n.id === hoveredNodeId) ?? null
    : null;

  const severityBadgeClass = (sev: VulnerabilityNodeSpec['severity']) => {
    if (sev === 'critical') return 'bg-cyber-danger/15 text-cyber-danger border-cyber-danger/40';
    if (sev === 'high') return 'bg-cyber-warning/15 text-cyber-warning border-cyber-warning/40';
    if (sev === 'medium') return 'bg-cyber-secondary/15 text-cyber-secondary border-cyber-secondary/40';
    return 'bg-cyber-primary/15 text-cyber-primary border-cyber-primary/40';
  };

  return (
    <section className="cyber-panel p-4 sm:p-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-cyber-primary uppercase tracking-wider mb-1">
            <Activity className="w-3.5 h-3.5" />
            <span>Interactive 3D Attack-Surface Topology</span>
          </div>
          <h2 className="text-xl font-bold text-white">
            Shield Lattice &amp; Vulnerability Node Graph
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              pulseBoostRef.current = 1.0;
              setPulseCount((c) => c + 8);
            }}
            className="cyber-btn-secondary py-1.5 px-3 text-xs"
          >
            <Sparkles className="w-3.5 h-3.5" /> Telemetry Pulse
          </button>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="cyber-btn-secondary py-1.5 px-3 text-xs"
          >
            {paused || reducedMotion ? (
              <>
                <Play className="w-3.5 h-3.5" /> {reducedMotion ? 'Reduced Motion' : 'Resume Orbit'}
              </>
            ) : (
              <>
                <Pause className="w-3.5 h-3.5" /> Pause Orbit
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => resetViewRef.current?.()}
            className="cyber-btn-secondary py-1.5 px-3 text-xs"
            title="Reset 3D camera"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset View
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-stretch">
        <div className="xl:col-span-2 relative rounded-lg border border-cyber-border bg-gradient-to-b from-[#070a10] via-[#090d14] to-[#05070b] overflow-hidden">
          {webglAvailable ? (
            <div
              ref={containerRef}
              className="w-full h-[320px] sm:h-[380px] lg:h-[430px]"
              aria-label="Interactive 3D attack-surface shield and vulnerability node graph"
            />
          ) : (
            <div className="w-full h-[320px] sm:h-[380px] lg:h-[430px] flex flex-col items-center justify-center p-6 text-center">
              <Shield className="w-12 h-12 text-cyber-primary mb-3" />
              <p className="text-sm font-semibold text-white">
                WebGL Context Unavailable — Interactive Graph Mode
              </p>
              <p className="text-xs text-gray-400 mt-1 max-w-md">
                Use the attack-surface node selector below to inspect each security layer and jump directly to its analyzer.
              </p>
            </div>
          )}

          {/* Top-left telemetry pill */}
          <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 rounded bg-cyber-black/80 border border-cyber-border text-[11px] font-mono text-cyber-primary">
              8 NODES ACTIVE
            </span>
            <span className="px-2.5 py-1 rounded bg-cyber-black/80 border border-cyber-border text-[11px] font-mono text-cyber-secondary">
              PULSES: {pulseCount}
            </span>
          </div>

          {/* Hover tooltip */}
          {hoveredNode && (
            <div className="pointer-events-none absolute bottom-3 left-3 right-3 sm:right-auto sm:max-w-xs px-3 py-2 rounded bg-cyber-black/90 border border-cyber-primary/50 backdrop-blur">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono font-semibold text-white">
                  {hoveredNode.label}
                </span>
                <span className="text-[10px] font-mono uppercase text-cyber-secondary">
                  {hoveredNode.telemetryRate}
                </span>
              </div>
              <p className="text-[11px] text-gray-400 mt-0.5">{hoveredNode.surface}</p>
            </div>
          )}

          <div className="pointer-events-none absolute bottom-3 right-3 hidden sm:block text-[10px] font-mono text-gray-500 bg-cyber-black/70 px-2 py-1 rounded border border-cyber-border/70">
            Drag to orbit • Scroll to zoom • Click node to inspect
          </div>
        </div>

        {/* Selected Node Telemetry Inspector */}
        <div className="bg-cyber-black/80 border border-cyber-border rounded-lg p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-mono text-gray-500 uppercase">Selected Surface</span>
              <span
                className={`text-[11px] font-mono uppercase px-2 py-0.5 rounded border ${severityBadgeClass(
                  selectedNode.severity
                )}`}
              >
                {selectedNode.severity}
              </span>
            </div>

            <div>
              <div className="flex items-center gap-2.5">
                <span
                  className="w-3 h-3 rounded-full flex-shrink-0"
                  style={{ backgroundColor: selectedNode.cssColor }}
                />
                <h3 className="text-lg font-bold text-white">{selectedNode.label}</h3>
              </div>
              <p className="text-xs font-mono text-cyber-secondary mt-1">
                {selectedNode.surface} • {selectedNode.telemetryRate}
              </p>
            </div>

            <p className="text-sm text-gray-300 leading-relaxed">{selectedNode.description}</p>

            <div>
              <div className="text-[11px] font-mono text-gray-500 uppercase mb-2">
                Quick Node Switch
              </div>
              <div className="flex flex-wrap gap-1.5">
                {VULN_NODES.map((node) => {
                  const active = node.id === selectedNode.id;
                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => {
                        setSelectedNodeId(node.id);
                        pulseBoostRef.current = 0.85;
                      }}
                      className={`px-2.5 py-1 rounded text-xs font-mono transition-colors border ${
                        active
                          ? 'bg-cyber-primary/15 text-cyber-primary border-cyber-primary'
                          : 'bg-cyber-panel text-gray-400 border-cyber-border hover:text-white'
                      }`}
                    >
                      {node.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <Link href={selectedNode.href} className="cyber-btn w-full text-sm">
            Open {selectedNode.label} Tool <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
