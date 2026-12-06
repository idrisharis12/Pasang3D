import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import type { LanguageCode, RepairSession } from "../types/repair";
import { computeAutoExplosionVector, computePartOffset } from "../lib/explosionMath";
import { buildProceduralAssembly } from "../lib/proceduralAssemblies";
import {
  buildBoldInsertionArrow,
  buildHardwareGuideForStep,
  buildPanelGuideForStep,
  classifyBillyGlbMesh,
  type BillyGlbRole,
  type HardwareGuideBundle,
  type PanelGuideSpec,
} from "../lib/hardwareGuides";
import { exportObjectToBinarySTL, triggerBinaryDownload } from "../lib/stlExport";
import { UI_COPY } from "../lib/i18n";

interface ExplodedViewerProps {
  session: RepairSession;
  language: LanguageCode;
  useHi3dMesh: boolean;
  currentStepNumber: number;
  totalSteps: number;
  canUndoStep: boolean;
  canDoStep: boolean;
  onUndoStep: () => void;
  onDoStep: () => void;
  explodePct: number;
  onExplodePctChange: (pct: number) => void;
  activePartId: string;
  onRegisterStlExporter: (fn: (partId: string, filename: string) => boolean) => void;
  onRegisterCanvasGetter?: (getCanvas: () => HTMLCanvasElement | null) => void;
}

interface PartEntry {
  partId: string;
  object: THREE.Object3D;
  restPos: THREE.Vector3;
  explodeVec: [number, number, number];
  introducedAtStep?: number;
  isHi3d: boolean;
  rootScale: number;
  glbRole?: BillyGlbRole;
  meshes: THREE.Mesh[];
  originalOpacity: Map<THREE.Material, number>;
  originalColor: Map<THREE.Material, THREE.Color>;
}

const DEFAULT_CAMERA_POS: [number, number, number] = [3.1, 2.0, 4.1];

export const ExplodedViewer: React.FC<ExplodedViewerProps> = ({
  session,
  language,
  useHi3dMesh,
  currentStepNumber,
  totalSteps,
  canUndoStep,
  canDoStep,
  onUndoStep,
  onDoStep,
  explodePct,
  onExplodePctChange,
  activePartId,
  onRegisterStlExporter,
  onRegisterCanvasGetter,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [glbLoading, setGlbLoading] = useState<boolean>(false);
  const [flashArrow, setFlashArrow] = useState<"left" | "right" | null>(null);
  const [simpleHint, setSimpleHint] = useState<Record<LanguageCode, string> | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  const copy = UI_COPY[language];

  const triggerArrowFlash = (dir: "left" | "right") => {
    setFlashArrow(dir);
    if (flashTimerRef.current) {
      window.clearTimeout(flashTimerRef.current);
    }
    flashTimerRef.current = window.setTimeout(() => {
      setFlashArrow(null);
    }, 450);
  };

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    };
  }, []);

  const explodeRef = useRef(explodePct);
  const activePartRef = useRef(activePartId);
  const stepNumRef = useRef(currentStepNumber);
  const onUndoStepRef = useRef(onUndoStep);
  const onDoStepRef = useRef(onDoStep);

  explodeRef.current = explodePct;
  activePartRef.current = activePartId;
  stepNumRef.current = currentStepNumber;
  onUndoStepRef.current = onUndoStep;
  onDoStepRef.current = onDoStep;

  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const partsMapRef = useRef<Map<string, PartEntry>>(new Map());
  const floatingLabelRef = useRef<HTMLDivElement | null>(null);
  const assemblyBoxRef = useRef<THREE.Box3 | null>(null);
  const hardwareGuideRef = useRef<HardwareGuideBundle | null>(null);
  const panelGuideRef = useRef<PanelGuideSpec | null>(null);
  const desiredCamPosRef = useRef<THREE.Vector3 | null>(null);
  const refreshHardwareGuideRef = useRef<((partId: string, stepNumber: number) => void) | null>(null);

  useEffect(() => {
    onRegisterStlExporter((partId: string, filename: string) => {
      const entry = partsMapRef.current.get(partId) ?? Array.from(partsMapRef.current.values())[0];
      if (!entry) return false;
      const stlBuffer = exportObjectToBinarySTL(entry.object);
      triggerBinaryDownload(stlBuffer, filename);
      return true;
    });
  }, [onRegisterStlExporter]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#ffffff");

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 460;
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(...DEFAULT_CAMERA_POS);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);
    if (onRegisterCanvasGetter) {
      onRegisterCanvasGetter(() => renderer.domElement);
    }

    // Studio IBL environment so Hi3D PBR wood & metallic-roughness maps look lifelike
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 1.4;
    controls.maxDistance = 13;
    // If the user drags/rotates manually, stop any automatic camera glide immediately
    const handleControlsStart = () => {
      desiredCamPosRef.current = null;
    };
    controls.addEventListener("start", handleControlsStart);
    controlsRef.current = controls;

    // Bright pure-white gallery studio lighting with soft cast shadows
    scene.add(new THREE.HemisphereLight(0xffffff, 0xeae4d8, 0.75));
    const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.35);
    keyLight.position.set(4.5, 7.5, 5.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 22;
    keyLight.shadow.camera.left = -3.8;
    keyLight.shadow.camera.right = 3.8;
    keyLight.shadow.camera.top = 3.8;
    keyLight.shadow.camera.bottom = -3.8;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xf6f3ec, 0.55);
    fillLight.position.set(-5, 4, 4);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xeef2ee, 0.45);
    rimLight.position.set(-4, 4, -5);
    scene.add(rimLight);

    // Soft studio shadow-catching floor
    const shadowFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
      new THREE.ShadowMaterial({ opacity: 0.14 })
    );
    shadowFloor.rotation.x = -Math.PI / 2;
    shadowFloor.position.y = -1.43;
    shadowFloor.receiveShadow = true;
    scene.add(shadowFloor);

    const grid = new THREE.GridHelper(10, 20, 0xe6dfd3, 0xf2ede4);
    grid.position.y = -1.45;
    scene.add(grid);

    const assemblyHolder = new THREE.Group();
    scene.add(assemblyHolder);

    const hardwareGuideHolder = new THREE.Group();
    scene.add(hardwareGuideHolder);

    // Bold emerald-green 3D directional insertion arrow for board/panel steps
    const panelArrow = buildBoldInsertionArrow(0.46, 0x16a34a);
    panelArrow.visible = false;
    scene.add(panelArrow);

    const rebuildHardwareGuide = (targetPartId: string, stepNumber: number) => {
      hardwareGuideHolder.clear();
      hardwareGuideRef.current = null;
      panelGuideRef.current = null;
      const box = assemblyBoxRef.current;
      if (!box) {
        setSimpleHint(null);
        return;
      }
      const bundle = buildHardwareGuideForStep(session.id, targetPartId, box, stepNumber);
      if (bundle) {
        hardwareGuideHolder.add(bundle.root);
        hardwareGuideRef.current = bundle;
        setSimpleHint(bundle.simpleHint);
        if (bundle.recommendedCameraPos) {
          desiredCamPosRef.current = bundle.recommendedCameraPos.clone();
        }
        return;
      }
      const panelSpec = buildPanelGuideForStep(session.id, targetPartId, box);
      if (panelSpec) {
        hardwareGuideHolder.add(panelSpec.arrowGroup);
        panelGuideRef.current = panelSpec;
        setSimpleHint(panelSpec.simpleHint);
        desiredCamPosRef.current = panelSpec.recommendedCameraPos.clone();
        return;
      }
      setSimpleHint(null);
      if (session.id === "ikea-billy-bookcase") {
        desiredCamPosRef.current = new THREE.Vector3(...DEFAULT_CAMERA_POS);
      }
    };
    refreshHardwareGuideRef.current = rebuildHardwareGuide;

    const partsMap = new Map<string, PartEntry>();
    partsMapRef.current = partsMap;

    const registerAssembly = (rootObj: THREE.Object3D, isHi3dGlb = false) => {
      assemblyHolder.clear();
      partsMap.clear();

      if (isHi3dGlb) {
        rootObj.updateMatrixWorld(true);
        const rawBox = new THREE.Box3().setFromObject(rootObj);
        const rawSize = rawBox.getSize(new THREE.Vector3());
        const maxDim = Math.max(rawSize.x, rawSize.y, rawSize.z) || 1;
        const scale = 2.7 / maxDim;
        rootObj.scale.multiplyScalar(scale);
        rootObj.updateMatrixWorld(true);
        const scaledBox = new THREE.Box3().setFromObject(rootObj);
        const scaledCenter = scaledBox.getCenter(new THREE.Vector3());
        rootObj.position.set(-scaledCenter.x, -1.42 - scaledBox.min.y, -scaledCenter.z);
        rootObj.updateMatrixWorld(true);
      }

      assemblyHolder.add(rootObj);

      const overallBox = new THREE.Box3().setFromObject(rootObj);
      assemblyBoxRef.current = overallBox.clone();
      const overallCenter = overallBox.getCenter(new THREE.Vector3());
      const partSpecs = new Map(session.parts.map((p) => [p.partId, p]));

      let targets: THREE.Object3D[] = rootObj.children;
      if (isHi3dGlb) {
        const directMeshes: THREE.Object3D[] = [];
        rootObj.traverse((node) => {
          if ((node as THREE.Mesh).isMesh) {
            directMeshes.push(node);
          }
        });
        if (directMeshes.length > 0) {
          targets = directMeshes;
        }
      }

      targets.forEach((child, idx) => {
        const partId =
          (child.userData.partId as string | undefined) ||
          (isHi3dGlb && session.parts[idx]?.partId) ||
          child.name ||
          session.parts[idx]?.partId ||
          `part-${idx}`;
        const spec = partSpecs.get(partId);

        const meshes: THREE.Mesh[] = [];
        const originalOpacity = new Map<THREE.Material, number>();
        const originalColor = new Map<THREE.Material, THREE.Color>();
        const maxAniso = renderer.capabilities.getMaxAnisotropy();
        const configureMaterial = (mat: THREE.Material) => {
          const cloned = mat.clone();
          const std = cloned as THREE.MeshStandardMaterial;
          if (isHi3dGlb) {
            // Hi3D Split-to-Print embeds pastel part-ID vertex colors (COLOR_0) on top of
            // the real 4K V3.0 wood PBR baseColorTexture. Disabling vertexColors reveals
            // the authentic photorealistic oak wood texture on every split part.
            std.vertexColors = false;
            if (std.color) {
              std.color.setHex(0xffffff);
            }
            if (std.map) {
              std.map.colorSpace = THREE.SRGBColorSpace;
              std.map.anisotropy = maxAniso;
              std.map.needsUpdate = true;
            }
            if (std.roughnessMap) {
              std.roughnessMap.anisotropy = maxAniso;
            }
            std.envMapIntensity = 0.85;
            std.needsUpdate = true;
          }
          originalOpacity.set(cloned, cloned.opacity);
          if (std.color) {
            originalColor.set(cloned, std.color.clone());
          }
          return cloned;
        };

        child.traverse((node) => {
          if ((node as THREE.Mesh).isMesh) {
            const mesh = node as THREE.Mesh;
            mesh.userData.partId = partId;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            if (Array.isArray(mesh.material)) {
              mesh.material = mesh.material.map(configureMaterial);
            } else if (mesh.material) {
              mesh.material = configureMaterial(mesh.material);
            }
            meshes.push(mesh);
          }
        });

        const partBox = new THREE.Box3().setFromObject(child);
        const partCenter = partBox.getCenter(new THREE.Vector3());
        const explodeVec = isHi3dGlb
          ? computeAutoExplosionVector(
              [partCenter.x, partCenter.y, partCenter.z],
              [overallCenter.x, overallCenter.y, overallCenter.z]
            )
          : spec?.explodeVector ??
            computeAutoExplosionVector(
              [partCenter.x, partCenter.y, partCenter.z],
              [overallCenter.x, overallCenter.y, overallCenter.z]
            );

        const activeRootScale = isHi3dGlb ? rootObj.scale.x || 1 : 1;
        const glbRole =
          isHi3dGlb && session.id === "ikea-billy-bookcase" ? classifyBillyGlbMesh(idx) : undefined;

        partsMap.set(partId, {
          partId,
          object: child,
          restPos: child.position.clone(),
          explodeVec,
          introducedAtStep: isHi3dGlb ? idx + 1 : spec?.introducedAtStep,
          isHi3d: isHi3dGlb,
          rootScale: activeRootScale,
          glbRole,
          meshes,
          originalOpacity,
          originalColor,
        });
      });

      rebuildHardwareGuide(activePartRef.current, stepNumRef.current);
    };

    let cancelled = false;
    const procedural = buildProceduralAssembly(session.id);
    registerAssembly(procedural, false);
    setGlbLoading(false);

    if (session.splitGlbUrl && useHi3dMesh) {
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      setGlbLoading(true);
      fetch(session.splitGlbUrl, { method: "HEAD" })
        .then((res) => {
          const contentType = res.headers.get("content-type") || "";
          if (!res.ok || contentType.includes("text/html")) {
            if (!cancelled) setGlbLoading(false);
            return;
          }
          loader.load(
            session.splitGlbUrl,
            (gltf) => {
              if (cancelled) return;
              registerAssembly(gltf.scene, true);
              setGlbLoading(false);
            },
            undefined,
            () => {
              if (!cancelled) setGlbLoading(false);
            }
          );
        })
        .catch(() => {
          if (!cancelled) setGlbLoading(false);
        });
    }

    let downInfo: { x: number; y: number; button: number; pointerType: string; time: number } | null = null;

    const handlePointerDown = (event: PointerEvent) => {
      downInfo = {
        x: event.clientX,
        y: event.clientY,
        button: event.button,
        pointerType: event.pointerType,
        time: performance.now(),
      };
    };

    const handlePointerUp = (event: PointerEvent) => {
      if (!downInfo) return;
      const dx = event.clientX - downInfo.x;
      const dy = event.clientY - downInfo.y;
      const dt = performance.now() - downInfo.time;
      const { button, pointerType } = downInfo;
      downInfo = null;

      if (Math.hypot(dx, dy) > 8 || dt > 350) return;

      if (button === 2) {
        triggerArrowFlash("left");
        onUndoStepRef.current();
        return;
      }

      if (button !== 0) return;

      if (pointerType === "touch") {
        const rect = renderer.domElement.getBoundingClientRect();
        const relX = (event.clientX - rect.left) / Math.max(1, rect.width);
        if (relX < 0.35) {
          triggerArrowFlash("left");
          onUndoStepRef.current();
        } else {
          triggerArrowFlash("right");
          onDoStepRef.current();
        }
        return;
      }

      triggerArrowFlash("right");
      onDoStepRef.current();
    };

    const handleContextMenu = (event: MouseEvent) => {
      event.preventDefault();
    };

    renderer.domElement.addEventListener("pointerdown", handlePointerDown);
    renderer.domElement.addEventListener("pointerup", handlePointerUp);
    renderer.domElement.addEventListener("contextmenu", handleContextMenu);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 460;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    const targetVec = new THREE.Vector3();
    const desiredFocus = new THREE.Vector3();
    const partWorldCenter = new THREE.Vector3();
    const restWorldCenter = new THREE.Vector3();
    const insertDirVec = new THREE.Vector3();
    const projectedPos = new THREE.Vector3();
    const tempBox = new THREE.Box3();
    const upAxis = new THREE.Vector3(0, 1, 0);
    const startTime = performance.now();
    let frameId = 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const elapsedSec = (performance.now() - startTime) * 0.001;
      const pct = explodeRef.current;
      const activeId = activePartRef.current;
      const stepNum = stepNumRef.current;
      const hwBundle = hardwareGuideRef.current;
      const panelGuide = panelGuideRef.current;
      const hasHwGuide = hwBundle !== null;
      const hasPanelGuide = panelGuide !== null;

      let foundActive = false;

      partsMap.forEach((entry) => {
        const isBillyGlb = entry.isHi3d && entry.glbRole !== undefined;
        const isPanelGuideActiveMesh =
          hasPanelGuide &&
          ((isBillyGlb && panelGuide.activeRoles.includes(entry.glbRole!)) ||
            (!isBillyGlb && entry.partId === activeId));
        const isActive = (!hasHwGuide && !hasPanelGuide && entry.partId === activeId) || isPanelGuideActiveMesh;

        // Strictly remove middle oak shelves before Step 14 (no shelves in the middle while installing pins!)
        const hideMiddleShelfBeforeStep14 =
          session.id === "ikea-billy-bookcase" &&
          stepNum < 14 &&
          ((isBillyGlb && entry.glbRole === "shelf") || entry.partId === "billy-adjustable-shelves");

        if (hideMiddleShelfBeforeStep14) {
          entry.object.visible = false;
          return;
        }

        entry.object.visible = true;

        // Determine chronological build state:
        //  - Already assembled parts -> solid 100% realistic oak wood
        //  - Not yet assembled parts -> soft translucent ghost so user builds step-by-step!
        //  - Step 10 (mounting brackets onto wall): softly fade bookcase aside so wall brackets are 100% visible!
        let ghostOpacity: number | null = null;
        if (isBillyGlb) {
          if (stepNum === 10) {
            ghostOpacity = 0.14;
          } else if (entry.glbRole === "bottom" && stepNum < 3) {
            ghostOpacity = 0.2;
          } else if (entry.glbRole === "frame") {
            if (stepNum <= 2) ghostOpacity = 0.22;
            else if (stepNum <= 4) ghostOpacity = 0.45;
            else if (stepNum === 5) ghostOpacity = 0.62;
          } else if (entry.glbRole === "backboard" && stepNum < 7) {
            ghostOpacity = 0.14;
          }
        } else if (session.id === "ikea-lack-cam-bracket" && entry.isHi3d) {
          // True step-by-step translucent build for IKEA LACK Side Table (AA-207276-4):
          // Steps 1-2: unattached legs render as soft translucent grey glass ghost while tabletop is solid
          // Step 3: semi-solid so printable Corner L-Brace pops clearly in the inner corner
          // Step 4: 100% solid finished white IKEA LACK table!
          if (stepNum <= 2) ghostOpacity = 0.16;
          else if (stepNum === 3) ghostOpacity = 0.72;
        } else if (session.id === "panasonic-fridge-shelf-clip" && entry.isHi3d) {
          // True step-by-step translucent build for Panasonic NR-BL307 Door Bottle Shelf:
          // Step 1: semi-solid while lifting bottle tray upward with bold emerald arrows
          // Steps 2-3: translucent ghost so animated brass pin & orange printable bracket pop clearly
          // Step 4: 100% solid photorealistic Hi3D v3.0 quality Panasonic shelf seated!
          if (stepNum === 1) ghostOpacity = 0.78;
          else if (stepNum === 2) ghostOpacity = 0.24;
          else if (stepNum === 3) ghostOpacity = 0.35;
        } else if (session.id === "ikea-billy-bookcase" && stepNum === 10) {
          ghostOpacity = 0.14;
        } else if (entry.introducedAtStep !== undefined && entry.introducedAtStep > stepNum && !isActive) {
          ghostOpacity = 0.16;
        }

        let wx = 0;
        let wy = 0;
        let wz = 0;

        if (hasHwGuide) {
          // Hardware pin steps: keep oak bookcase boards seated so pins hit exact wood holes
          wx = 0;
          wy = 0;
          wz = 0;
        } else if (hasPanelGuide) {
          if (isPanelGuideActiveMesh) {
            // Slide ONLY the active panel group cleanly along -insertDir (stays tightly framed!)
            const baseDist = Math.max(0.22, pct * panelGuide.slideDist);
            const glideWave = 0.5 + 0.5 * Math.sin(elapsedSec * 2.4);
            const animatedDist = baseDist * (0.45 + 0.55 * glideWave);
            wx = -panelGuide.insertDir.x * animatedDist;
            wy = -panelGuide.insertDir.y * animatedDist;
            wz = -panelGuide.insertDir.z * animatedDist;
          } else {
            wx = 0;
            wy = 0;
            wz = 0;
          }
        } else {
          // General exploded view: safe world-space offset (divided by rootScale below!)
          const maxWorldSpread = entry.isHi3d ? 0.65 : 1.35;
          [wx, wy, wz] = computePartOffset(entry.explodeVec, pct, maxWorldSpread);
        }

        const invScale = 1 / (entry.rootScale || 1);
        targetVec.set(
          entry.restPos.x + wx * invScale,
          entry.restPos.y + wy * invScale,
          entry.restPos.z + wz * invScale
        );
        entry.object.position.lerp(targetVec, 0.14);

        for (const mesh of entry.meshes) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            const std = m as THREE.MeshStandardMaterial;
            const baseOp = entry.originalOpacity.get(m) ?? 1;
            const baseColor = entry.originalColor.get(m);
            const prevTransparent = std.transparent;

            if (ghostOpacity !== null) {
              // Not-yet-attached part: true translucent ghost silhouette (tinted softly so
              // white furniture like IKEA LACK is clearly readable as translucent on white!)
              std.opacity = ghostOpacity;
              std.transparent = true;
              std.depthWrite = false;
              if (std.color) {
                std.color.setHex(0x94a3b8);
              }
              if (std.emissive) {
                std.emissive.setHex(0x000000);
                std.emissiveIntensity = 0;
              }
            } else if (isActive) {
              std.opacity = Math.max(baseOp, 0.98);
              std.transparent = std.opacity < 0.99;
              std.depthWrite = true;
              if (std.color && baseColor) {
                std.color.copy(baseColor);
              }
              if (std.emissive) {
                std.emissive.setHex(0x9a5b3d);
                std.emissiveIntensity = entry.isHi3d ? 0.16 : 0.22;
              }
            } else if (entry.isHi3d || hasHwGuide || hasPanelGuide) {
              // Already-assembled solid part
              std.opacity = baseOp;
              std.transparent = baseOp < 0.99;
              std.depthWrite = true;
              if (std.color && baseColor) {
                std.color.copy(baseColor);
              }
              if (std.emissive) {
                std.emissive.setHex(0x000000);
                std.emissiveIntensity = 0;
              }
            } else {
              std.opacity = Math.min(baseOp, 0.52);
              std.transparent = true;
              std.depthWrite = false;
              if (std.color && baseColor) {
                std.color.copy(baseColor);
              }
              if (std.emissive) {
                std.emissive.setHex(0x000000);
                std.emissiveIntensity = 0;
              }
            }

            // Three.js WebGL requires needsUpdate=true whenever transparent flips false <-> true!
            if (std.transparent !== prevTransparent) {
              std.needsUpdate = true;
            }
          }
        }

        if (isActive && !hasPanelGuide) {
          foundActive = true;
          tempBox.setFromObject(entry.object);
          tempBox.getCenter(partWorldCenter);
          desiredFocus.copy(partWorldCenter);

          // Point bold green insertion arrow FROM the floating part STRAIGHT INTO its resting slot!
          const curWorldOffset = entry.object.position.clone().sub(entry.restPos).multiplyScalar(entry.rootScale || 1);
          if (curWorldOffset.lengthSq() > 0.002) {
            restWorldCenter.copy(partWorldCenter).sub(curWorldOffset);
            insertDirVec.copy(restWorldCenter).sub(partWorldCenter).normalize();
            const pulse = 0.5 + 0.5 * Math.sin(elapsedSec * 4.2);
            panelArrow.position
              .copy(partWorldCenter)
              .addScaledVector(insertDirVec, 0.18 + pulse * 0.14);
            if (insertDirVec.y < -0.9999) {
              panelArrow.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
            } else {
              panelArrow.quaternion.setFromUnitVectors(upAxis, insertDirVec);
            }
            panelArrow.visible = true;
          } else {
            panelArrow.visible = false;
          }
        }
      });

      // Animate bold green arrows for BILLY panel-slide steps (Steps 3, 5, 7, 14)
      if (panelGuide) {
        panelArrow.visible = false;
        foundActive = true;
        partWorldCenter.copy(panelGuide.focusCenter);
        desiredFocus.copy(panelGuide.focusCenter);

        const slidePulse = (elapsedSec * 0.55) % 1;
        const smoothSlide = slidePulse < 0.72 ? slidePulse / 0.72 : 1;
        for (const a of panelGuide.arrowOffsets) {
          a.arrow.position
            .copy(a.basePos)
            .addScaledVector(a.insertDir, smoothSlide * (panelGuide.slideDist * 0.65));
        }
        if (panelGuide.movingBoard) {
          const baseDist = Math.max(0.22, pct * panelGuide.slideDist);
          const remainingDist = baseDist * (1 - smoothSlide * 0.78);
          panelGuide.movingBoard.mesh.position
            .copy(panelGuide.movingBoard.seatedPos)
            .addScaledVector(panelGuide.movingBoard.insertDir, -remainingDist);
        }
      }

      // Animate realistic 3D hardware pins gliding smoothly INTO their glowing target holes
      if (hwBundle) {
        panelArrow.visible = false;
        foundActive = true;
        partWorldCenter.copy(hwBundle.focusCenter);
        desiredFocus.copy(hwBundle.focusCenter);

        for (const item of hwBundle.items) {
          // 2.0-second cycle: glide smoothly into hole (0..0.68), brief seated pause (0.68..0.84), smooth reset
          const cycle = (elapsedSec * 0.52 + item.phaseOffset) % 1;
          let progress = 0;
          if (cycle < 0.68) {
            const t = cycle / 0.68;
            progress = t * t * (3 - 2 * t); // smoothstep
          } else if (cycle < 0.86) {
            progress = 1;
          } else {
            const t = (cycle - 0.86) / 0.14;
            progress = 1 - t;
          }
          const distFromHole = item.travelDist * (1 - progress) + 0.025;
          item.movingGroup.position
            .copy(item.holePos)
            .addScaledVector(item.insertDir, -distFromHole);

          // Pulse glowing green hole ring brighter right as the pin seats!
          const ringScale = 1 + 0.28 * Math.sin(elapsedSec * 4.5 + item.phaseOffset * 6) + (progress > 0.9 ? 0.18 : 0);
          item.ringMesh.scale.set(ringScale, ringScale, 1);
        }
      } else if (!foundActive) {
        panelArrow.visible = false;
        desiredFocus.set(0, 0, 0);
      }

      if (desiredCamPosRef.current) {
        camera.position.lerp(desiredCamPosRef.current, 0.07);
        if (camera.position.distanceTo(desiredCamPosRef.current) < 0.05) {
          desiredCamPosRef.current = null;
        }
      }

      controls.target.lerp(desiredFocus, 0.07);
      controls.update();
      renderer.render(scene, camera);

      const labelEl = floatingLabelRef.current;
      if (labelEl) {
        if (foundActive) {
          projectedPos.copy(partWorldCenter).project(camera);
          const inFront = projectedPos.z >= -1 && projectedPos.z <= 1;
          if (inFront) {
            const cw = renderer.domElement.clientWidth || width;
            const ch = renderer.domElement.clientHeight || height;
            const sx = Math.max(92, Math.min(cw - 92, (projectedPos.x * 0.5 + 0.5) * cw));
            const sy = Math.max(54, Math.min(ch - 72, (-projectedPos.y * 0.5 + 0.5) * ch));
            labelEl.style.opacity = "1";
            labelEl.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -130%)`;
          } else {
            labelEl.style.opacity = "0";
          }
        } else {
          labelEl.style.opacity = "0";
        }
      }
    };

    animate();

    return () => {
      cancelled = true;
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", handleResize);
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      renderer.domElement.removeEventListener("pointerup", handlePointerUp);
      renderer.domElement.removeEventListener("contextmenu", handleContextMenu);
      controls.removeEventListener("start", handleControlsStart);
      refreshHardwareGuideRef.current = null;
      hardwareGuideRef.current = null;
      controls.dispose();
      envRT.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
    };
  }, [session, useHi3dMesh]);

  // Refresh realistic 3D hardware pins & hole arrows whenever active step/part changes
  useEffect(() => {
    refreshHardwareGuideRef.current?.(activePartId, currentStepNumber);
  }, [activePartId, currentStepNumber]);

  const handleResetView = () => {
    desiredCamPosRef.current = null;
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(...DEFAULT_CAMERA_POS);
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  };

  const activePart = session.parts.find((p) => p.partId === activePartId);

  return (
    <div className="relative flex h-full min-h-[430px] flex-col overflow-hidden rounded-3xl border border-sand/80 bg-white shadow-editorial sm:min-h-[520px]">
      {/* Pure White 3D Picture — Zero Top Toolbar Clutter */}
      <div className="relative flex-1 bg-white">
        <div
          ref={mountRef}
          className="h-[52vh] min-h-[340px] w-full cursor-grab touch-none active:cursor-grabbing sm:h-full sm:min-h-[440px]"
        />

        {/* Quiet Single Reset Camera Icon (Top-Right) */}
        <button
          type="button"
          onClick={handleResetView}
          aria-label={copy.viewerReset}
          title={copy.viewerReset}
          className="pointer-events-auto absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-sand/80 bg-ivory/90 text-taupe-dark shadow-sm backdrop-blur transition hover:bg-oat hover:text-ink"
        >
          <RotateCcw className="h-4 w-4" />
        </button>

        {/* Loading indicator when decoding Hi3D Meshopt GLB */}
        {glbLoading && (
          <div className="pointer-events-none absolute left-3 top-3 z-10 rounded-full border border-sand bg-ivory/95 px-3 py-1 text-[11px] font-bold text-sage-dark shadow-sm">
            Loading 3D...
          </div>
        )}

        {/* Live 3D-Tracked Callout Label pointing to the active item */}
        {activePart && (
          <div
            ref={floatingLabelRef}
            style={{ opacity: 0 }}
            className="pointer-events-none absolute left-0 top-0 z-10 transition-opacity duration-150"
          >
            <div className="flex items-center gap-2 rounded-2xl border border-sage bg-white/95 px-3 py-1.5 shadow-lg backdrop-blur">
              <span
                className="h-3 w-3 shrink-0 rounded-full ring-2 ring-sage/30"
                style={{ backgroundColor: activePart.color || "#9A5B3D" }}
              />
              <div className="whitespace-nowrap">
                <div className="text-xs font-extrabold leading-tight text-ink">
                  {activePart.label[language]}
                </div>
                {(activePart.quantity || activePart.partCode) && (
                  <div className="font-mono text-[10px] font-bold text-sage-dark">
                    {activePart.quantity}
                    {activePart.partCode ? ` · ${activePart.partCode}` : ""}
                  </div>
                )}
                {simpleHint && (
                  <div className="mt-0.5 text-[11px] font-extrabold text-emerald-700">
                    {simpleHint[language]}
                  </div>
                )}
              </div>
            </div>
            <div className="mx-auto h-3 w-0.5 bg-sage" />
            <div className="mx-auto h-2 w-2 rounded-full border-2 border-white bg-sage shadow" />
          </div>
        )}

        {/* Left Edge Grey Translucent Arrow (Undo) — appears on hover or click */}
        <button
          type="button"
          disabled={!canUndoStep}
          onClick={() => {
            triggerArrowFlash("left");
            onUndoStep();
          }}
          aria-label={copy.prevStepAria}
          className="group pointer-events-auto absolute inset-y-12 left-0 z-10 flex w-16 items-center justify-start pl-3 focus:outline-none disabled:pointer-events-none sm:w-24"
        >
          <span
            className={`flex h-12 w-12 items-center justify-center rounded-full bg-neutral-500/35 text-neutral-800 backdrop-blur-sm transition-all duration-200 group-hover:opacity-100 group-active:scale-95 group-active:bg-neutral-600/50 ${
              flashArrow === "left" ? "scale-105 opacity-100" : "opacity-0"
            }`}
          >
            <ChevronLeft className="h-7 w-7 stroke-[2.5]" />
          </span>
        </button>

        {/* Right Edge Grey Translucent Arrow (Next / Done) — appears on hover or click */}
        <button
          type="button"
          onClick={() => {
            triggerArrowFlash("right");
            onDoStep();
          }}
          aria-label={canDoStep ? copy.nextStepAria : "Finish and check alignment"}
          title={canDoStep ? copy.nextStepAria : "Finish and check alignment"}
          className="group pointer-events-auto absolute inset-y-12 right-0 z-10 flex w-16 items-center justify-end pr-3 focus:outline-none sm:w-24"
        >
          <span
            className={`flex h-12 w-12 items-center justify-center rounded-full bg-neutral-500/35 text-neutral-800 backdrop-blur-sm transition-all duration-200 group-hover:opacity-100 group-active:scale-95 group-active:bg-neutral-600/50 ${
              flashArrow === "right" ? "scale-105 opacity-100" : "opacity-0"
            }`}
          >
            <ChevronRight className="h-7 w-7 stroke-[2.5]" />
          </span>
        </button>

        {/* Large Centered Step Number Pill */}
        <div className="pointer-events-none absolute bottom-3.5 left-1/2 z-10 -translate-x-1/2 rounded-full border border-sand/90 bg-ivory/95 px-6 py-2 font-mono text-xl font-extrabold tracking-wide text-ink shadow-pill backdrop-blur sm:text-2xl">
          {currentStepNumber} <span className="text-taupe">/</span> {totalSteps}
        </div>
      </div>

      {/* Single Friendly Slider */}
      <div className="border-t border-sand/60 bg-oat/55 px-5 py-3.5">
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="text-xs font-extrabold text-ink">{copy.viewerExpandLabel}</span>
          <span className="rounded-lg bg-white px-2.5 py-0.5 font-mono text-xs font-bold text-ink ring-1 ring-sand">
            {Math.round(explodePct * 100)}%
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={explodePct}
          onChange={(e) => onExplodePctChange(parseFloat(e.target.value))}
          aria-label="3D Exploded-View Slider"
          style={{ accentColor: "#465C4B" }}
          className="h-3 w-full cursor-pointer rounded-full bg-sand"
        />
      </div>
    </div>
  );
};
