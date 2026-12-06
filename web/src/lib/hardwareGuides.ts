import * as THREE from "three";
import type { LanguageCode } from "../types/repair";

export type HardwareKind =
  | "wood-dowel"
  | "cam-screw"
  | "cam-wheel"
  | "back-pin"
  | "wall-pencil"
  | "wall-screw"
  | "wall-bracket-arm"
  | "top-lock-screw"
  | "shelf-pin"
  | "lack-double-screw"
  | "lack-square-leg"
  | "lack-corner-brace"
  | "fridge-retaining-pin"
  | "fridge-dovetail-clip";

interface PinPlacement {
  holePos: THREE.Vector3;
  /** Unit vector pointing FROM outside STRAIGHT INTO the wood hole */
  insertDir: THREE.Vector3;
  travelDist?: number;
}

export interface AnimatedPinItem {
  movingGroup: THREE.Group;
  ringMesh: THREE.Mesh;
  holePos: THREE.Vector3;
  insertDir: THREE.Vector3;
  travelDist: number;
  phaseOffset: number;
}

export interface HardwareGuideBundle {
  root: THREE.Group;
  items: AnimatedPinItem[];
  focusCenter: THREE.Vector3;
  /** Optional suggested camera position so grandma immediately sees front or back holes */
  recommendedCameraPos?: THREE.Vector3;
  simpleHint: Record<LanguageCode, string>;
}

const UP = new THREE.Vector3(0, 1, 0);

function orientAlongDir(obj: THREE.Object3D, dir: THREE.Vector3) {
  const n = dir.clone().normalize();
  if (n.y < -0.9999) {
    obj.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
  } else {
    obj.quaternion.setFromUnitVectors(UP, n);
  }
}

/**
 * Realistic 3D hardware models oriented along local +Y:
 *  - y = 0 is the front TIP entering the hole
 *  - negative y extends backward toward the pin head
 */
function buildRealisticFastenerMesh(kind: HardwareKind): THREE.Group {
  const g = new THREE.Group();

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdce3ec,
    metalness: 0.88,
    roughness: 0.22,
  });
  const brushedZincMat = new THREE.MeshStandardMaterial({
    color: 0xb8c2cf,
    metalness: 0.78,
    roughness: 0.32,
  });
  const darkSlotMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.4,
    roughness: 0.6,
  });
  const birchWoodMat = new THREE.MeshStandardMaterial({
    color: 0xd9b382,
    roughness: 0.72,
    metalness: 0.02,
  });
  const birchGrooveMat = new THREE.MeshStandardMaterial({
    color: 0xb88b55,
    roughness: 0.85,
  });
  const whiteNylonMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.35,
    metalness: 0.04,
  });
  const warmAccentMat = new THREE.MeshStandardMaterial({
    color: 0xea6d2f,
    roughness: 0.32,
    metalness: 0.15,
  });
  const pencilYellowMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.45,
    metalness: 0.05,
  });
  const pencilGraphiteMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.6,
  });
  const eraserPinkMat = new THREE.MeshStandardMaterial({
    color: 0xf472b6,
    roughness: 0.7,
  });

  if (kind === "wood-dowel") {
    // Ribbed birch IKEA dowel (101351) with chamfered ends
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.19, 18), birchWoodMat);
    body.position.y = -0.105;
    g.add(body);

    const tipCone = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.028, 0.022, 18), birchWoodMat);
    tipCone.position.y = -0.005;
    g.add(tipCone);

    const tailCone = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.018, 0.022, 18), birchWoodMat);
    tailCone.position.y = -0.205;
    g.add(tailCone);

    // Fluted wood ribs around cylinder
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.16, 0.006), birchGrooveMat);
      rib.position.set(Math.cos(angle) * 0.027, -0.105, Math.sin(angle) * 0.027);
      rib.rotation.y = -angle;
      g.add(rib);
    }
  } else if (kind === "cam-screw") {
    // IKEA Cam Lock Stud Screw (118331): threaded tip + collar + neck + spherical head
    const threadShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.08, 14), chromeMat);
    threadShaft.position.y = -0.04;
    g.add(threadShaft);

    // Subtle thread rings
    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0155, 0.0028, 8, 16), brushedZincMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -0.018 - i * 0.016;
      g.add(ring);
    }

    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.014, 18), brushedZincMat);
    flange.position.y = -0.088;
    g.add(flange);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.095, 14), chromeMat);
    neck.position.y = -0.14;
    g.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.026, 18, 14), chromeMat);
    head.scale.set(1, 0.72, 1);
    head.position.y = -0.195;
    g.add(head);

    // Phillips + cross on head
    const slotA = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.006, 0.006), darkSlotMat);
    slotA.position.y = -0.213;
    g.add(slotA);
    const slotB = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 0.026), darkSlotMat);
    slotB.position.y = -0.213;
    g.add(slotB);
  } else if (kind === "cam-wheel") {
    // IKEA Cam Lock Wheel (119081): metallic circular drum with Phillips cross + arrow indicator
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.042, 24), brushedZincMat);
    drum.position.y = -0.021;
    g.add(drum);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.005, 10, 24), chromeMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.042;
    g.add(rim);

    // Phillips cross slot
    const slotA = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.008, 0.01), darkSlotMat);
    slotA.position.y = -0.044;
    g.add(slotA);
    const slotB = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.008, 0.046), darkSlotMat);
    slotB.position.y = -0.044;
    g.add(slotB);

    // Alignment triangle arrow pointing toward edge
    const pointer = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.022, 3), warmAccentMat);
    pointer.rotation.x = Math.PI / 2;
    pointer.position.set(0, -0.046, 0.032);
    g.add(pointer);
  } else if (kind === "back-pin") {
    // IKEA Backboard Fastener Pin (151705 steel pin + 151706 white plastic expansion plug!)
    // White split plastic sleeve at tip
    const plugBody = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.085, 16), whiteNylonMat);
    plugBody.position.y = -0.042;
    g.add(plugBody);

    const plugCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.014, 18), whiteNylonMat);
    plugCollar.position.y = -0.092;
    g.add(plugCollar);

    // Rib rings on plastic sleeve
    for (let i = 0; i < 3; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.003, 8, 16), whiteNylonMat);
      rib.rotation.x = Math.PI / 2;
      rib.position.y = -0.022 - i * 0.022;
      g.add(rib);
    }

    // Steel push-pin (151705) sliding right behind/into the white plug
    const pinShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.013, 0.095, 14), chromeMat);
    pinShaft.position.y = -0.145;
    g.add(pinShaft);

    const pinHead = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.016, 20), chromeMat);
    pinHead.position.y = -0.198;
    g.add(pinHead);

    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.034, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), chromeMat);
    dome.rotation.x = Math.PI;
    dome.scale.set(1, 0.4, 1);
    dome.position.y = -0.205;
    g.add(dome);
  } else if (kind === "wall-pencil") {
    // Realistic 3D IKEA marking pencil (tip at y=0 pointing into the wall mark!)
    const graphiteTip = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.028, 12), pencilGraphiteMat);
    graphiteTip.position.y = -0.014;
    g.add(graphiteTip);

    const woodCone = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.022, 0.048, 12), birchWoodMat);
    woodCone.position.y = -0.052;
    g.add(woodCone);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.22, 6), pencilYellowMat);
    shaft.position.y = -0.186;
    g.add(shaft);

    const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.026, 16), chromeMat);
    ferrule.position.y = -0.308;
    g.add(ferrule);

    const eraser = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.028, 16), eraserPinkMat);
    eraser.position.y = -0.335;
    g.add(eraser);
  } else if (kind === "wall-screw") {
    // Wall Anchor Screw + Washer (100823) driving horizontally into wall through L-bracket (Step 10)
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.032, 14), chromeMat);
    tip.position.y = -0.016;
    g.add(tip);

    const threadShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.12, 14), chromeMat);
    threadShaft.position.y = -0.09;
    g.add(threadShaft);

    for (let i = 0; i < 5; i++) {
      const thread = new THREE.Mesh(new THREE.TorusGeometry(0.017, 0.003, 8, 16), brushedZincMat);
      thread.rotation.x = Math.PI / 2;
      thread.position.y = -0.035 - i * 0.02;
      g.add(thread);
    }

    const washer = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.008, 10, 20), brushedZincMat);
    washer.rotation.x = Math.PI / 2;
    washer.position.y = -0.155;
    g.add(washer);

    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.026, 0.018, 18), warmAccentMat);
    head.position.y = -0.172;
    g.add(head);
  } else if (kind === "wall-bracket-arm") {
    // Steel L-Bracket (106989) sliding forward through rear cutout under Top Panel (Step 11)
    const horizArm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.016, 0.2), brushedZincMat);
    horizArm.position.set(0, -0.095, 0);
    // Align arm along +Y since orientAlongDir maps +Y -> insertDir (+Z forward)
    horizArm.rotation.x = Math.PI / 2;
    g.add(horizArm);

    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.095, 0.02), darkSlotMat);
    slot.position.set(0, -0.075, 0);
    g.add(slot);

    const wallFlange = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.016, 0.14), chromeMat);
    wallFlange.position.set(0, -0.195, -0.062);
    g.add(wallFlange);
  } else if (kind === "top-lock-screw") {
    // Top Lock Screw (109041) + Washer (100823) driven STRAIGHT UPWARD into Top Panel underside (Step 12)
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.013, 0.028, 14), chromeMat);
    tip.position.y = -0.014;
    g.add(tip);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.095, 14), chromeMat);
    shaft.position.y = -0.075;
    g.add(shaft);

    for (let i = 0; i < 4; i++) {
      const thread = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0028, 8, 16), brushedZincMat);
      thread.rotation.x = Math.PI / 2;
      thread.position.y = -0.032 - i * 0.018;
      g.add(thread);
    }

    const washer = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.007, 10, 20), brushedZincMat);
    washer.rotation.x = Math.PI / 2;
    washer.position.y = -0.132;
    g.add(washer);

    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.022, 0.018, 18), warmAccentMat);
    head.position.y = -0.148;
    g.add(head);

    // Phillips + cross visible on bottom of screw head
    const slotA = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.006, 0.006), darkSlotMat);
    slotA.position.y = -0.158;
    g.add(slotA);
    const slotB = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 0.024), darkSlotMat);
    slotB.position.y = -0.158;
    g.add(slotB);
  } else if (kind === "shelf-pin") {
    // IKEA 131372 Shelf Support Pin: ribbed peg + curved cradle ledge with locating nub
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.022, 0.11, 16), chromeMat);
    peg.position.y = -0.055;
    g.add(peg);

    // Subtle grip collar (warm terracotta accent so printable pin pops clearly!)
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.02, 18), warmAccentMat);
    collar.position.y = -0.115;
    g.add(collar);

    // Flat shelf-support cradle extending from collar
    const cradle = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.095, 0.026), brushedZincMat);
    cradle.position.set(0, -0.165, 0.01);
    g.add(cradle);

    // Tiny shelf-dimple locator nub
    const nub = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.022, 12), chromeMat);
    nub.rotation.x = Math.PI / 2;
    nub.position.set(0, -0.175, 0.028);
    g.add(nub);
  } else if (kind === "lack-double-screw") {
    // Official IKEA LACK Double-Ended Screw (115980, AA-207276-4):
    // pointed wood threads on BOTH ends + solid middle stop collar!
    const topTip = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.036, 14), chromeMat);
    topTip.position.y = -0.018;
    g.add(topTip);

    const upperShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.018, 0.13, 14), chromeMat);
    upperShaft.position.y = -0.1;
    g.add(upperShaft);

    for (let i = 0; i < 6; i++) {
      const th = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.0038, 8, 16), brushedZincMat);
      th.rotation.x = Math.PI / 2;
      th.position.y = -0.045 - i * 0.021;
      g.add(th);
    }

    // Center stop flange collar (sits flush against tabletop underside!)
    const midCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.018, 18), warmAccentMat);
    midCollar.position.y = -0.175;
    g.add(midCollar);

    const lowerShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.017, 0.13, 14), chromeMat);
    lowerShaft.position.y = -0.25;
    g.add(lowerShaft);

    for (let i = 0; i < 6; i++) {
      const th = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.0038, 8, 16), brushedZincMat);
      th.rotation.x = Math.PI / 2;
      th.position.y = -0.205 - i * 0.021;
      g.add(th);
    }

    const botTip = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.036, 14), chromeMat);
    botTip.rotation.x = Math.PI;
    botTip.position.y = -0.332;
    g.add(botTip);
  } else if (kind === "lack-square-leg") {
    // Official IKEA LACK Square Leg with clockwise twist ring indicator (AA-207276-4 Step 2!)
    const legMat = new THREE.MeshStandardMaterial({
      color: 0xf4f1ea,
      roughness: 0.42,
      metalness: 0.03,
    });
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.62, 0.19), legMat);
    leg.position.y = -0.31;
    g.add(leg);

    // Subtle crisp edge outline so white leg stands out cleanly against white studio
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(0.192, 0.622, 0.192)),
      new THREE.LineBasicMaterial({ color: 0x94a3b8 })
    );
    edges.position.y = -0.31;
    g.add(edges);

    // Green circular twist-clockwise ring around upper leg
    const twistRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.014, 10, 28, Math.PI * 1.55),
      new THREE.MeshStandardMaterial({
        color: 0x16a34a,
        emissive: 0x16a34a,
        emissiveIntensity: 0.3,
        roughness: 0.3,
      })
    );
    twistRing.rotation.x = Math.PI / 2;
    twistRing.position.y = -0.18;
    g.add(twistRing);

    const twistTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.032, 0.075, 14),
      new THREE.MeshStandardMaterial({
        color: 0x16a34a,
        emissive: 0x16a34a,
        emissiveIntensity: 0.3,
      })
    );
    twistTip.position.set(0.16, -0.18, 0.02);
    twistTip.rotation.x = Math.PI / 2;
    g.add(twistTip);
  } else if (kind === "lack-corner-brace") {
    // Printable Reinforced Corner L-Brace (120298-style gusseted bracket in warm orange PLA+)
    const topArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.024, 0.22), warmAccentMat);
    topArm.position.set(0, -0.012, -0.09);
    g.add(topArm);

    const sideArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.024), warmAccentMat);
    sideArm.position.set(0, -0.11, 0);
    g.add(sideArm);

    // Triangular strength gusset ribs on both sides
    const ribA = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.15, 0.15), warmAccentMat);
    ribA.position.set(-0.06, -0.09, -0.07);
    g.add(ribA);
    const ribB = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.15, 0.15), warmAccentMat);
    ribB.position.set(0.06, -0.09, -0.07);
    g.add(ribB);

    // Two chrome mounting screws
    const screwTop = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.05, 14), chromeMat);
    screwTop.position.set(0, -0.04, -0.13);
    g.add(screwTop);
    const screwSide = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.05, 14), chromeMat);
    screwSide.rotation.x = Math.PI / 2;
    screwSide.position.set(0, -0.14, -0.03);
    g.add(screwSide);
  } else if (kind === "fridge-retaining-pin") {
    // Brass/gold vertical retaining pin for Panasonic NR-BL307 right bracket
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      metalness: 0.72,
      roughness: 0.25,
    });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.26, 18), brassMat);
    shaft.position.y = -0.13;
    g.add(shaft);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.048, 0.045, 20), brassMat);
    cap.position.y = -0.27;
    g.add(cap);

    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.014), darkSlotMat);
    slot.position.y = -0.292;
    g.add(slot);
  } else if (kind === "fridge-dovetail-clip") {
    // Printable orange Right Locking Bracket (45° dovetail retainer clip)
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.18), warmAccentMat);
    body.position.set(0, -0.13, 0);
    g.add(body);

    const dovetailRib = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.1), warmAccentMat);
    dovetailRib.position.set(0, -0.12, -0.1);
    dovetailRib.rotation.y = Math.PI / 6;
    g.add(dovetailRib);

    const traySeat = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.16), warmAccentMat);
    traySeat.position.set(0, -0.22, 0.08);
    g.add(traySeat);
  }

  g.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  return g;
}

/**
 * Bold, grandma-clear 3D emerald-green directional arrow pointing along +Y (tip at y = 0)
 */
export function buildBoldInsertionArrow(length = 0.26, colorHex = 0x16a34a): THREE.Group {
  const arrow = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.32,
    roughness: 0.3,
    metalness: 0.08,
  });

  const headLen = Math.min(0.11, length * 0.42);
  const shaftLen = Math.max(0.06, length - headLen);

  const head = new THREE.Mesh(new THREE.ConeGeometry(0.044, headLen, 18), mat);
  head.position.y = -headLen / 2;
  arrow.add(head);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, shaftLen, 14), mat);
  shaft.position.y = -headLen - shaftLen / 2;
  arrow.add(shaft);

  return arrow;
}

/**
 * Target drilled hole + bright pulsing target ring placed directly on the wood surface
 */
function buildTargetHoleMarker(holePos: THREE.Vector3, insertDir: THREE.Vector3): {
  group: THREE.Group;
  ringMesh: THREE.Mesh;
} {
  const group = new THREE.Group();
  // Sit 0.008 units proudly off the wood surface so it never z-fights
  group.position.copy(holePos).addScaledVector(insertDir, -0.008);
  orientAlongDir(group, insertDir);

  // Dark drilled hole center
  const holeDot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.026, 0.006, 20),
    new THREE.MeshBasicMaterial({ color: 0x181512 })
  );
  group.add(holeDot);

  // Bright pulsing emerald ring around the hole
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x16a34a,
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
  });
  const ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.036, 0.064, 28), ringMat);
  ringMesh.rotation.x = Math.PI / 2;
  ringMesh.position.y = -0.002;
  group.add(ringMesh);

  return { group, ringMesh };
}

/**
 * Dotted alignment guide line connecting hovering pin tip directly into the glowing hole
 */
function buildGuideTrack(holePos: THREE.Vector3, insertDir: THREE.Vector3, dist: number): THREE.Group {
  const track = new THREE.Group();
  const dotMat = new THREE.MeshBasicMaterial({
    color: 0x16a34a,
    transparent: true,
    opacity: 0.72,
  });
  const steps = 6;
  for (let i = 1; i <= steps; i++) {
    const t = (i / (steps + 1)) * dist;
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.01, 10, 10), dotMat);
    dot.position.copy(holePos).addScaledVector(insertDir, -t);
    track.add(dot);
  }
  return track;
}

export function isBillyHardwarePart(partId: string): boolean {
  return (
    partId === "billy-wood-dowels" ||
    partId === "billy-cam-screws" ||
    partId === "billy-cam-locks-r" ||
    partId === "billy-cam-locks-l" ||
    partId === "billy-back-pins" ||
    partId === "billy-wall-brackets" ||
    partId === "billy-shelf-pins"
  );
}

/**
 * Real semantic role of each of the 13 split meshes inside `hi3d-billy-split.glb`
 * (verified directly from each mesh's quantized bounding box).
 */
export type BillyGlbRole = "frame" | "bottom" | "backboard" | "shelf";

export function classifyBillyGlbMesh(meshIndex: number): BillyGlbRole {
  if (meshIndex === 10) return "frame";
  if (meshIndex === 12) return "bottom";
  if (meshIndex === 0 || meshIndex === 5 || meshIndex === 6 || meshIndex === 7 || meshIndex === 9 || meshIndex === 11) {
    return "backboard";
  }
  return "shelf"; // 1, 2, 3, 4, 8
}

export interface PanelGuideSpec {
  /** Which Hi3D GLB mesh roles should animate sliding into place for this panel step */
  activeRoles: BillyGlbRole[];
  /** Unit world direction FROM hovering position INTO seated position */
  insertDir: THREE.Vector3;
  /** World-unit travel distance for the smooth slide-in animation */
  slideDist: number;
  /** Optional realistic moving board overlay (used when GLB merges a panel into the frame, e.g. Step 5 Left Side) */
  movingBoard?: {
    mesh: THREE.Object3D;
    seatedPos: THREE.Vector3;
    insertDir: THREE.Vector3;
  };
  /** Bold green arrows showing where the panel slides in */
  arrowGroup: THREE.Group;
  arrowOffsets: Array<{ arrow: THREE.Group; basePos: THREE.Vector3; insertDir: THREE.Vector3 }>;
  focusCenter: THREE.Vector3;
  recommendedCameraPos: THREE.Vector3;
  simpleHint: Record<LanguageCode, string>;
}

/**
 * Builds grandma-clear 3D directional arrow guides + camera framing for BILLY wooden
 * panel/board assembly steps (Steps 3, 5, 7, 14) so the whole bookcase stays centered
 * and the active panel slides unmistakably INTO its slot.
 */
export function buildPanelGuideForStep(
  sessionId: string,
  partId: string,
  overallBox: THREE.Box3
): PanelGuideSpec | null {
  if (
    sessionId !== "ikea-billy-bookcase" &&
    sessionId !== "ikea-lack-cam-bracket" &&
    sessionId !== "panasonic-fridge-shelf-clip"
  ) {
    return null;
  }

  const min = overallBox.min;
  const max = overallBox.max;
  const w = Math.max(0.6, max.x - min.x);
  const h = Math.max(0.6, max.y - min.y);
  const d = Math.max(0.25, max.z - min.z);
  const cx = (min.x + max.x) * 0.5;
  const cy = (min.y + max.y) * 0.5;
  const cz = (min.z + max.z) * 0.5;

  const arrowGroup = new THREE.Group();
  const arrowOffsets: Array<{ arrow: THREE.Group; basePos: THREE.Vector3; insertDir: THREE.Vector3 }> = [];

  const addSlideArrow = (targetPos: THREE.Vector3, insertDir: THREE.Vector3, dist: number) => {
    const dir = insertDir.clone().normalize();
    arrowGroup.add(buildGuideTrack(targetPos, dir, dist));
    const arrow = buildBoldInsertionArrow(0.36, 0x16a34a);
    orientAlongDir(arrow, dir);
    const basePos = targetPos.clone().addScaledVector(dir, -dist);
    arrow.position.copy(basePos);
    arrowGroup.add(arrow);
    arrowOffsets.push({ arrow, basePos, insertDir: dir });
  };

  if (sessionId === "panasonic-fridge-shelf-clip") {
    if (partId === "acrylic-bottle-tray") {
      // Step 1: Lift clear acrylic bottle tray straight UP (+Y) out of door liner slots!
      const insertDir = new THREE.Vector3(0, 1, 0);
      const slideDist = 0.44;
      addSlideArrow(new THREE.Vector3(cx - w * 0.28, max.y + 0.35, cz + d * 0.15), insertDir, slideDist);
      addSlideArrow(new THREE.Vector3(cx + w * 0.28, max.y + 0.35, cz + d * 0.15), insertDir, slideDist);
      return {
        activeRoles: [],
        insertDir,
        slideDist,
        arrowGroup,
        arrowOffsets,
        focusCenter: new THREE.Vector3(cx, cy, cz),
        recommendedCameraPos: new THREE.Vector3(cx + 1.9, cy + 1.35, max.z + 2.85),
        simpleHint: {
          en: "Lift clear bottle tray straight UP 15mm to unhook ↑",
          ms: "Angkat rak botol akrilik lurus KE ATAS 15mm ↑",
          zh: "将透明瓶架垂直向上抬起 15mm 脱离卡槽 ↑",
        },
      };
    }

    if (partId === "door-liner-rail") {
      // Step 4: Lower bottle tray straight DOWN (-Y) onto both clips until it clicks!
      const insertDir = new THREE.Vector3(0, -1, 0);
      const slideDist = 0.42;
      addSlideArrow(new THREE.Vector3(cx - w * 0.28, cy + h * 0.1, cz + d * 0.15), insertDir, slideDist);
      addSlideArrow(new THREE.Vector3(cx + w * 0.28, cy + h * 0.1, cz + d * 0.15), insertDir, slideDist);
      return {
        activeRoles: [],
        insertDir,
        slideDist,
        arrowGroup,
        arrowOffsets,
        focusCenter: new THREE.Vector3(cx, cy, cz),
        recommendedCameraPos: new THREE.Vector3(cx + 2.1, cy + 1.25, max.z + 2.95),
        simpleHint: {
          en: "Lower bottle tray straight DOWN onto both clips until click ↓",
          ms: "Turunkan rak botol lurus KE BAWAH hingga berbunyi klik ↓",
          zh: "将瓶架垂直下压至两侧卡扣发出清脆卡合声 ↓",
        },
      };
    }
    return null;
  }

  if (sessionId === "ikea-lack-cam-bracket" && partId === "top-shelf-panel") {
    // Step 4: Finished IKEA LACK Table standing upright & level on all 4 legs!
    return {
      activeRoles: [],
      insertDir: new THREE.Vector3(0, -1, 0),
      slideDist: 0.28,
      arrowGroup,
      arrowOffsets,
      focusCenter: new THREE.Vector3(cx, cy, cz),
      recommendedCameraPos: new THREE.Vector3(cx + 2.4, max.y + 1.35, max.z + 2.5),
      simpleHint: {
        en: "Flip upright onto all 4 legs — table is ready! ✓",
        ms: "Terbalikkan berdiri di atas 4 kaki — meja sudah siap! ✓",
        zh: "翻转正放于四条桌腿上 — 边桌组装完成！✓",
      },
    };
  }

  if (sessionId !== "ikea-billy-bookcase") return null;

  if (partId === "billy-backboard") {
    // Step 7: Full Folded Backboard Panel sliding straight forward (+Z) into rear groove!
    const insertDir = new THREE.Vector3(0, 0, 1);
    const slideDist = 0.58;
    const ys = [min.y + h * 0.25, cy, max.y - h * 0.22];
    for (const y of ys) {
      addSlideArrow(new THREE.Vector3(cx, y, min.z), insertDir, slideDist);
    }
    return {
      activeRoles: ["backboard"],
      insertDir,
      slideDist,
      arrowGroup,
      arrowOffsets,
      focusCenter: new THREE.Vector3(cx, cy, min.z - 0.15),
      recommendedCameraPos: new THREE.Vector3(cx + 2.1, cy + 0.75, min.z - 2.9),
      simpleHint: {
        en: "Slide flat back panel straight into rear groove →",
        ms: "Luncurkan panel belakang terus ke alur belakang →",
        zh: "将折叠背板沿后槽水平推入贴合 →",
      },
    };
  }

  if (partId === "billy-bottom-panel" || partId === "billy-plinth-rail") {
    // Step 3: Bottom panel + plinth sliding cleanly IN from the front (-Z) above the floor!
    const insertDir = new THREE.Vector3(0, 0, -1);
    const slideDist = 0.56;
    const botY = min.y + h * 0.06;
    addSlideArrow(new THREE.Vector3(cx - w * 0.24, botY, max.z), insertDir, slideDist);
    addSlideArrow(new THREE.Vector3(cx + w * 0.24, botY, max.z), insertDir, slideDist);
    return {
      activeRoles: ["bottom"],
      insertDir,
      slideDist,
      arrowGroup,
      arrowOffsets,
      focusCenter: new THREE.Vector3(cx, min.y + h * 0.28, cz + 0.1),
      recommendedCameraPos: new THREE.Vector3(cx + 2.3, min.y + 1.05, max.z + 3.0),
      simpleHint: {
        en: "Slide bottom board & plinth straight into base →",
        ms: "Luncurkan papan bawah terus ke tapak rangka →",
        zh: "将底板与踢脚板水平推入框架底部 →",
      },
    };
  }

  if (partId === "billy-left-side") {
    // Step 5: Left Side Panel pressed inward (+X) onto wooden dowels!
    // Add a crisp highlighted oak Left Side Panel overlay so grandma literally watches
    // the full side board glide straight onto the left edge of the bookcase.
    const insertDir = new THREE.Vector3(1, 0, 0);
    const slideDist = 0.52;
    const boardThickness = Math.max(0.045, w * 0.048);
    const leftBoard = new THREE.Mesh(
      new THREE.BoxGeometry(boardThickness, h * 0.99, d * 0.98),
      new THREE.MeshStandardMaterial({
        color: 0xd2b48c,
        emissive: 0x9a5b3d,
        emissiveIntensity: 0.16,
        roughness: 0.55,
        metalness: 0.04,
        transparent: true,
        opacity: 0.92,
      })
    );
    leftBoard.castShadow = true;
    leftBoard.receiveShadow = true;
    const seatedPos = new THREE.Vector3(min.x - boardThickness * 0.15, cy, cz);
    leftBoard.position.copy(seatedPos).addScaledVector(insertDir, -slideDist);
    arrowGroup.add(leftBoard);

    const ys = [min.y + h * 0.2, cy, max.y - h * 0.2];
    for (const y of ys) {
      addSlideArrow(new THREE.Vector3(min.x, y, cz), insertDir, slideDist + 0.12);
    }
    return {
      activeRoles: [],
      insertDir,
      slideDist,
      movingBoard: {
        mesh: leftBoard,
        seatedPos,
        insertDir,
      },
      arrowGroup,
      arrowOffsets,
      focusCenter: new THREE.Vector3(min.x + w * 0.15, cy, cz),
      recommendedCameraPos: new THREE.Vector3(min.x - 2.4, cy + 0.5, cz + 2.9),
      simpleHint: {
        en: "Press Left Side Panel straight onto dowels →",
        ms: "Tekan Panel Sisi Kiri rapat pada pin kayu →",
        zh: "将左侧立板水平压紧对准木销 →",
      },
    };
  }

  if (partId === "billy-adjustable-shelves") {
    // Step 14: Adjustable Oak Shelves sliding straight IN (-Z) onto shelf pins!
    const insertDir = new THREE.Vector3(0, 0, -1);
    const slideDist = 0.48;
    const ys = [min.y + h * 0.34, cy, max.y - h * 0.3];
    for (const y of ys) {
      addSlideArrow(new THREE.Vector3(cx, y, max.z), insertDir, slideDist);
    }
    return {
      activeRoles: ["shelf"],
      insertDir,
      slideDist,
      arrowGroup,
      arrowOffsets,
      focusCenter: new THREE.Vector3(cx, cy, max.z),
      recommendedCameraPos: new THREE.Vector3(cx + 2.1, cy + 0.45, max.z + 3.0),
      simpleHint: {
        en: "Slide oak shelves straight onto support pins →",
        ms: "Luncurkan rak oak terus ke atas pin sokongan →",
        zh: "将可调橡木层板推入并平放于支撑销上 →",
      },
    };
  }

  return null;
}

/**
 * Helper: build a clean static steel L-bracket (106989) seated in world space
 * (vertical arm against wall along -Y, horizontal arm extending forward along +Z)
 */
function buildStaticLBracket(pos: THREE.Vector3): THREE.Group {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xb8c2cf,
    metalness: 0.82,
    roughness: 0.28,
  });
  const slotMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });

  // Vertical flange flush against wall
  const vert = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.15, 0.015), steelMat);
  vert.position.set(0, -0.075, 0);
  g.add(vert);

  // Horizontal arm projecting forward (+Z) under Top Panel
  const horiz = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.015, 0.2), steelMat);
  horiz.position.set(0, 0, 0.095);
  g.add(horiz);

  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.018, 0.1), slotMat);
  slot.position.set(0, 0, 0.11);
  g.add(slot);

  g.position.copy(pos);
  return g;
}

/**
 * Helper: clean subtle translucent home wall plane behind the bookcase (Steps 9–12)
 */
function buildWallBackdrop(min: THREE.Vector3, max: THREE.Vector3, zPos: number): THREE.Group {
  const wallGroup = new THREE.Group();
  const w = Math.max(2.2, (max.x - min.x) * 2.1);
  const h = Math.max(2.8, (max.y - min.y) * 1.12);
  const cx = (min.x + max.x) * 0.5;
  const cy = (min.y + max.y) * 0.5 + 0.06;

  const wallMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({
      color: 0xebe5da,
      roughness: 0.92,
      metalness: 0,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    })
  );
  wallMesh.position.set(cx, cy, zPos);
  wallGroup.add(wallMesh);

  // Subtle wall outline border so grandma clearly recognizes "THIS IS YOUR ROOM WALL"
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(w, h)),
    new THREE.LineBasicMaterial({ color: 0xc4b8a5 })
  );
  edges.position.copy(wallMesh.position);
  wallGroup.add(edges);

  return wallGroup;
}

export function isLackManualStep(sessionId: string): boolean {
  return sessionId === "ikea-lack-cam-bracket";
}

/**
 * Builds realistic 3D pins + glowing target holes + animated insertion arrows
 * dynamically anchored to the loaded model's exact bounding box (supports BOTH
 * IKEA BILLY 14-Step Manual AND IKEA LACK 4-Step Manual!).
 */
export function buildHardwareGuideForStep(
  sessionId: string,
  partId: string,
  overallBox: THREE.Box3,
  stepNumber = 1
): HardwareGuideBundle | null {
  const isBilly = sessionId === "ikea-billy-bookcase" && isBillyHardwarePart(partId);
  const isLack = sessionId === "ikea-lack-cam-bracket" && stepNumber <= 3;
  const isFridge =
    sessionId === "panasonic-fridge-shelf-clip" &&
    (partId === "retaining-pin" || partId === "right-locking-bracket");
  if (!isBilly && !isLack && !isFridge) {
    return null;
  }

  const min = overallBox.min;
  const max = overallBox.max;
  const w = Math.max(0.6, max.x - min.x);
  const h = Math.max(1.2, max.y - min.y);
  const d = Math.max(0.25, max.z - min.z);
  const cx = (min.x + max.x) * 0.5;
  const cy = (min.y + max.y) * 0.5;
  const cz = (min.z + max.z) * 0.5;

  let kind: HardwareKind = "back-pin";
  let placements: PinPlacement[] = [];
  const staticExtras: THREE.Object3D[] = [];
  let recommendedCameraPos: THREE.Vector3 | undefined;
  let simpleHint: Record<LanguageCode, string> = {
    en: "Push pins into glowing holes →",
    ms: "Tolak pin ke lubang bercahaya →",
    zh: "将销钉按入发光孔位 →",
  };

  if (partId === "billy-wood-dowels") {
    kind = "wood-dowel";
    const yLevels = [max.y - h * 0.035, min.y + h * 0.085];
    const zOffsets = [cz - d * 0.28, cz + d * 0.28];
    for (const y of yLevels) {
      for (const z of zOffsets) {
        placements.push({
          holePos: new THREE.Vector3(min.x + 0.015, y, z),
          insertDir: new THREE.Vector3(1, 0, 0),
          travelDist: 0.42,
        });
        placements.push({
          holePos: new THREE.Vector3(max.x - 0.015, y, z),
          insertDir: new THREE.Vector3(-1, 0, 0),
          travelDist: 0.42,
        });
      }
    }
    recommendedCameraPos = new THREE.Vector3(cx + 2.4, cy + 0.8, cz + 3.2);
    simpleHint = {
      en: "Push wooden dowels into side holes →",
      ms: "Tekan pin kayu ke lubang tepi →",
      zh: "将木销按入两侧边缘孔位 →",
    };
  } else if (partId === "billy-cam-screws") {
    kind = "cam-screw";
    const yLevels = [max.y - h * 0.055, min.y + h * 0.11];
    const zOffsets = [cz - d * 0.24, cz + d * 0.24];
    for (const y of yLevels) {
      for (const z of zOffsets) {
        placements.push({
          holePos: new THREE.Vector3(min.x + w * 0.045, y, z),
          insertDir: new THREE.Vector3(-1, 0, 0),
          travelDist: 0.34,
        });
        placements.push({
          holePos: new THREE.Vector3(max.x - w * 0.045, y, z),
          insertDir: new THREE.Vector3(1, 0, 0),
          travelDist: 0.34,
        });
      }
    }
    recommendedCameraPos = new THREE.Vector3(cx + 2.1, cy + 0.5, cz + 3.1);
    simpleHint = {
      en: "Screw 8 metal studs into inside corners →",
      ms: "Skru 8 skru logam ke penjuru dalam →",
      zh: "将 8 颗螺杆拧入内侧角落孔位 →",
    };
  } else if (partId === "billy-cam-locks-r") {
    kind = "cam-wheel";
    const yLevels = [max.y - h * 0.045, min.y + h * 0.1];
    const zOffsets = [cz - d * 0.24, cz + d * 0.24];
    for (const y of yLevels) {
      for (const z of zOffsets) {
        placements.push({
          holePos: new THREE.Vector3(max.x - w * 0.11, y, z),
          insertDir: new THREE.Vector3(0, 1, 0),
          travelDist: 0.32,
        });
      }
    }
    recommendedCameraPos = new THREE.Vector3(cx + 2.5, cy + 0.3, cz + 2.8);
    simpleHint = {
      en: "Drop 4 round cam locks in & turn clockwise →",
      ms: "Masukkan 4 roda cam & pusing arah jam →",
      zh: "放入 4 个偏心锁轮并顺时针拧紧 →",
    };
  } else if (partId === "billy-cam-locks-l") {
    kind = "cam-wheel";
    const yLevels = [max.y - h * 0.045, min.y + h * 0.1];
    const zOffsets = [cz - d * 0.24, cz + d * 0.24];
    for (const y of yLevels) {
      for (const z of zOffsets) {
        placements.push({
          holePos: new THREE.Vector3(min.x + w * 0.11, y, z),
          insertDir: new THREE.Vector3(0, 1, 0),
          travelDist: 0.32,
        });
      }
    }
    recommendedCameraPos = new THREE.Vector3(cx - 2.5, cy + 0.3, cz + 2.8);
    simpleHint = {
      en: "Drop 4 round cam locks on left & turn clockwise →",
      ms: "Masukkan 4 roda cam kiri & pusing arah jam →",
      zh: "放入左侧 4 个偏心锁轮并顺时针拧紧 →",
    };
  } else if (partId === "billy-back-pins") {
    kind = "back-pin";
    // 6 real IKEA 151705/06 pins evenly spaced along the TOP BACK EDGE!
    const pinCount = 6;
    const topEdgeY = max.y - h * 0.025;
    const backZ = min.z;
    for (let i = 0; i < pinCount; i++) {
      const frac = 0.11 + (i / (pinCount - 1)) * 0.78;
      placements.push({
        holePos: new THREE.Vector3(min.x + frac * w, topEdgeY, backZ),
        insertDir: new THREE.Vector3(0, 0, 1), // push straight forward into back top edge!
        travelDist: 0.44,
      });
    }
    // Smoothly orbit to top-back 3/4 view so grandma sees all 6 pins going into the top rear edge!
    recommendedCameraPos = new THREE.Vector3(cx + 1.5, max.y + 0.85, min.z - 2.35);
    simpleHint = {
      en: "Push 6 white plugs & pins into top back holes →",
      ms: "Tolak 6 palam putih & pin ke lubang atas belakang →",
      zh: "将 6 组白塞与销钉按入顶部后缘孔位 →",
    };
  } else if (partId === "billy-wall-brackets") {
    // Official IKEA BILLY Manual AA-2289105-4 Pages 13–14:
    // Each of Steps 9, 10, 11, and 12 has its own exact physical action!
    const topUnderY = max.y - h * 0.06;
    const leftX = min.x + w * 0.16;
    const rightX = max.x - w * 0.16;
    const wallZ = min.z - 0.08;

    staticExtras.push(buildWallBackdrop(min, max, wallZ));

    if (stepNumber === 9) {
      // STEP 9 (Page 13 top): Stand bookcase against wall & mark 2× wall spots with a PENCIL
      // through the top inside rear cutouts!
      kind = "wall-pencil";
      placements = [
        {
          holePos: new THREE.Vector3(leftX, topUnderY, min.z + 0.02),
          insertDir: new THREE.Vector3(0, 0, -1), // reach from FRONT straight back to wall!
          travelDist: 0.36,
        },
        {
          holePos: new THREE.Vector3(rightX, topUnderY, min.z + 0.02),
          insertDir: new THREE.Vector3(0, 0, -1),
          travelDist: 0.36,
        },
      ];
      recommendedCameraPos = new THREE.Vector3(cx + 0.45, max.y - h * 0.08, max.z + 2.35);
      simpleHint = {
        en: "Mark 2 wall spots with a pencil through top back cutouts →",
        ms: "Tanda 2 titik di dinding dengan pensel melalui lubang atas belakang →",
        zh: "用铅笔透过顶部后方两个缺口在墙面做标记 →",
      };
    } else if (stepNumber === 10) {
      // STEP 10 (Page 13 bottom): Screw 2× steel L-brackets (106989) + washers (100823)
      // horizontally BACKWARD into the wall at the pencil marks!
      kind = "wall-screw";
      const wallMountZ = min.z - 0.065;
      staticExtras.push(buildStaticLBracket(new THREE.Vector3(leftX, topUnderY + 0.06, wallMountZ)));
      staticExtras.push(buildStaticLBracket(new THREE.Vector3(rightX, topUnderY + 0.06, wallMountZ)));
      placements = [
        {
          holePos: new THREE.Vector3(leftX, topUnderY - 0.01, wallMountZ + 0.01),
          insertDir: new THREE.Vector3(0, 0, -1), // screw horizontally into wall!
          travelDist: 0.36,
        },
        {
          holePos: new THREE.Vector3(rightX, topUnderY - 0.01, wallMountZ + 0.01),
          insertDir: new THREE.Vector3(0, 0, -1),
          travelDist: 0.36,
        },
      ];
      recommendedCameraPos = new THREE.Vector3(cx + 1.15, max.y + 0.25, max.z + 2.4);
      simpleHint = {
        en: "Screw 2 L-brackets & washers firmly into the wall →",
        ms: "Skru 2 kurungan L & sesendal kuat pada dinding →",
        zh: "将 2 个 L 形角码与垫片水平拧紧固定在墙面 →",
      };
    } else if (stepNumber === 11) {
      // STEP 11 (Page 14 top): Push bookcase against wall so both horizontal L-bracket arms
      // slide FORWARD (+Z) cleanly through the top rear cutouts under the Top Panel!
      kind = "wall-bracket-arm";
      placements = [
        {
          holePos: new THREE.Vector3(leftX, topUnderY + 0.03, min.z + 0.22),
          insertDir: new THREE.Vector3(0, 0, 1), // bracket arm pokes forward through cutout!
          travelDist: 0.3,
        },
        {
          holePos: new THREE.Vector3(rightX, topUnderY + 0.03, min.z + 0.22),
          insertDir: new THREE.Vector3(0, 0, 1),
          travelDist: 0.3,
        },
      ];
      recommendedCameraPos = new THREE.Vector3(cx + 0.55, max.y - h * 0.14, max.z + 2.25);
      simpleHint = {
        en: "Push bookcase to wall so both L-brackets slide through cutouts →",
        ms: "Tolak rak ke dinding supaya kurungan L masuk melalui lubang →",
        zh: "将书柜推靠墙面，使 2 个角码臂穿过后方缺口 →",
      };
    } else {
      // STEP 12 (Page 14 bottom): Drive 2× screws (109041) + washers (100823) STRAIGHT UPWARD (+Y)
      // through the seated L-bracket slots into the underside of the Top Panel!
      kind = "top-lock-screw";
      const bracketY = max.y - h * 0.032;
      staticExtras.push(buildStaticLBracket(new THREE.Vector3(leftX, bracketY, min.z)));
      staticExtras.push(buildStaticLBracket(new THREE.Vector3(rightX, bracketY, min.z)));
      placements = [
        {
          holePos: new THREE.Vector3(leftX, bracketY - 0.01, min.z + 0.12),
          insertDir: new THREE.Vector3(0, 1, 0), // drive STRAIGHT UP into Top Panel underside!
          travelDist: 0.34,
        },
        {
          holePos: new THREE.Vector3(rightX, bracketY - 0.01, min.z + 0.12),
          insertDir: new THREE.Vector3(0, 1, 0),
          travelDist: 0.34,
        },
      ];
      // Look slightly UP from inside front so grandma clearly sees the screws going UP into the top board!
      recommendedCameraPos = new THREE.Vector3(cx + 0.5, max.y - h * 0.36, max.z + 2.15);
      simpleHint = {
        en: "Screw 2 screws & washers UPWARD into Top Panel underside ↑",
        ms: "Skru 2 skru & sesendal KE ATAS ke bawah Panel Atas ↑",
        zh: "将 2 颗螺钉与垫片向上拧入顶板底面锁紧 ↑",
      };
    }
  } else if (partId === "billy-shelf-pins") {
    kind = "shelf-pin";
    // Show the real vertical IKEA peg-hole rows on both inner side walls so grandma sees
    // ALL the peg holes and IMMEDIATELY spots the exact glowing green target holes!
    const pegHoleDotMat = new THREE.MeshBasicMaterial({ color: 0x3f3428 });
    const pegGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.008, 12);
    const zOffsets = [cz - d * 0.24, cz + d * 0.26];
    const pegRows = 12;
    for (let r = 0; r < pegRows; r++) {
      const y = min.y + h * (0.16 + (r / (pegRows - 1)) * 0.72);
      for (const z of zOffsets) {
        const leftDot = new THREE.Mesh(pegGeo, pegHoleDotMat);
        leftDot.rotation.z = Math.PI / 2;
        leftDot.position.set(min.x + w * 0.056, y, z);
        staticExtras.push(leftDot);

        const rightDot = new THREE.Mesh(pegGeo, pegHoleDotMat);
        rightDot.rotation.z = Math.PI / 2;
        rightDot.position.set(max.x - w * 0.056, y, z);
        staticExtras.push(rightDot);
      }
    }

    // 8 realistic IKEA 131372 shelf pins: 4 on Left inner wall + 4 on Right inner wall
    // aligned directly onto exact peg holes (row 3 and row 8 -> matching heights!)
    const shelfHeights = [
      min.y + h * (0.16 + (3 / (pegRows - 1)) * 0.72),
      min.y + h * (0.16 + (8 / (pegRows - 1)) * 0.72),
    ];
    for (const y of shelfHeights) {
      for (const z of zOffsets) {
        placements.push({
          holePos: new THREE.Vector3(min.x + w * 0.055, y, z),
          insertDir: new THREE.Vector3(-1, 0, 0), // push left into left wall peg hole
          travelDist: 0.34,
        });
        placements.push({
          holePos: new THREE.Vector3(max.x - w * 0.055, y, z),
          insertDir: new THREE.Vector3(1, 0, 0), // push right into right wall peg hole
          travelDist: 0.34,
        });
      }
    }
    recommendedCameraPos = new THREE.Vector3(cx + 0.55, cy + 0.25, max.z + 2.55);
    simpleHint = {
      en: "Push 8 pins into the glowing matching holes (left & right) →",
      ms: "Tekan 8 pin ke lubang bercahaya yang sama tinggi (kiri & kanan) →",
      zh: "将 8 颗支撑销按入左右同一高度的发光孔位 →",
    };
  } else if (isLack) {
    // Official IKEA LACK Side Table (AA-207276-4) Steps 1–3:
    const topThickness = h * 0.14;
    const topUnderY = max.y - topThickness;
    const cornerXs = [min.x + w * 0.12, max.x - w * 0.12];
    const cornerZs = [min.z + d * 0.12, max.z - d * 0.12];

    // On Steps 1 & 2, render the ALREADY-PRESENT Tabletop slab as solid crisp white while
    // the unattached 4 legs underneath from lack-table.glb render as a soft translucent ghost!
    if (stepNumber === 1 || stepNumber === 2) {
      const solidTopMat = new THREE.MeshStandardMaterial({
        color: 0xf8f6f2,
        roughness: 0.45,
        metalness: 0.02,
      });
      const solidTop = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.99, topThickness, d * 0.99),
        solidTopMat
      );
      solidTop.position.set(cx, max.y - topThickness * 0.5, cz);
      solidTop.castShadow = true;
      solidTop.receiveShadow = true;
      staticExtras.push(solidTop);

      const topEdges = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(w * 0.992, topThickness + 0.002, d * 0.992)),
        new THREE.LineBasicMaterial({ color: 0xcbd5e1 })
      );
      topEdges.position.copy(solidTop.position);
      staticExtras.push(topEdges);
    }

    if (stepNumber === 1) {
      // Step 1: Screw 4× double-ended hanger bolts (115980) straight UP into the 4 underside tabletop corners!
      kind = "lack-double-screw";
      for (const x of cornerXs) {
        for (const z of cornerZs) {
          placements.push({
            holePos: new THREE.Vector3(x, topUnderY, z),
            insertDir: new THREE.Vector3(0, 1, 0),
            travelDist: 0.48,
          });
        }
      }
      recommendedCameraPos = new THREE.Vector3(cx + 2.1, min.y + h * 0.28, max.z + 2.1);
      simpleHint = {
        en: "Screw 4 double-ended bolts (115980) into 4 underside corners ↑",
        ms: "Skru 4 skru dua hujung (115980) ke 4 lubang penjuru bawah ↑",
        zh: "将 4 颗双头螺杆 (115980) 拧入桌面底面四个角孔 ↑",
      };
    } else if (stepNumber === 2) {
      // Step 2: Place all 4 square legs over the installed 115980 screws & twist clockwise until flush!
      kind = "lack-square-leg";
      for (const x of cornerXs) {
        for (const z of cornerZs) {
          // Keep the 4 already-installed double-ended screws protruding downward from each corner!
          const installedScrew = buildRealisticFastenerMesh("lack-double-screw");
          installedScrew.position.set(x, topUnderY + 0.16, z);
          staticExtras.push(installedScrew);

          placements.push({
            holePos: new THREE.Vector3(x, topUnderY - 0.02, z),
            insertDir: new THREE.Vector3(0, 1, 0),
            travelDist: 0.42,
          });
        }
      }
      recommendedCameraPos = new THREE.Vector3(cx + 2.35, cy + 0.25, max.z + 2.45);
      simpleHint = {
        en: "Twist all 4 square legs clockwise onto the 4 corner bolts ↑",
        ms: "Pusing keempat-empat kaki ikut arah jam pada skru penjuru ↑",
        zh: "将 4 根方形桌腿顺时针旋紧在四角螺杆上 ↑",
      };
    } else {
      // Step 3: Printable Reinforced Corner L-Brace fitting cleanly into the front-right inner corner!
      kind = "lack-corner-brace";
      const targetX = max.x - w * 0.16;
      const targetZ = max.z - d * 0.16;
      placements = [
        {
          holePos: new THREE.Vector3(targetX, topUnderY - 0.01, targetZ),
          insertDir: new THREE.Vector3(0, 1, 0),
          travelDist: 0.36,
        },
      ];
      recommendedCameraPos = new THREE.Vector3(max.x + 1.5, min.y + h * 0.38, max.z + 1.65);
      simpleHint = {
        en: "Fit printable Corner L-Brace into the inner leg corner ↑",
        ms: "Pasang Kurungan L cetak 3D pada sudut dalam kaki meja ↑",
        zh: "将可 3D 打印加强 L 形角码装入桌腿内角 ↑",
      };
    }
  } else if (isFridge) {
    const rightX = max.x - w * 0.1;
    const midY = cy + h * 0.05;
    const railZ = cz - d * 0.18;

    if (partId === "retaining-pin") {
      // Step 2: Pull vertical retaining pin upward out of right locking bracket channel!
      kind = "fridge-retaining-pin";
      placements = [
        {
          holePos: new THREE.Vector3(rightX, midY + h * 0.22, railZ),
          insertDir: new THREE.Vector3(0, -1, 0),
          travelDist: 0.42,
        },
      ];
      recommendedCameraPos = new THREE.Vector3(max.x + 1.55, midY + 0.95, max.z + 2.05);
      simpleHint = {
        en: "Pull vertical retaining pin straight UP out of right bracket ↑",
        ms: "Tarik pin penahan menegak KE ATAS keluar dari klip kanan ↑",
        zh: "将垂直固定销向上拔出破裂的右侧支架孔道 ↑",
      };
    } else {
      // Step 3: Slide printable orange Right Locking Bracket into the right dovetail rail!
      kind = "fridge-dovetail-clip";
      placements = [
        {
          holePos: new THREE.Vector3(rightX, midY, railZ),
          insertDir: new THREE.Vector3(-1, 0, 0),
          travelDist: 0.46,
        },
      ];
      recommendedCameraPos = new THREE.Vector3(max.x + 1.75, midY + 0.65, max.z + 2.15);
      simpleHint = {
        en: "Slide printable Right Locking Bracket into right dovetail rail ←",
        ms: "Luncurkan Kurungan Kunci Kanan cetak 3D ke rel dovetail kanan ←",
        zh: "将 3D 打印右侧锁扣支架滑入右侧燕尾导轨 ←",
      };
    }
  }

  const root = new THREE.Group();
  for (const extra of staticExtras) {
    root.add(extra);
  }
  const items: AnimatedPinItem[] = [];
  const focusCenter = new THREE.Vector3();

  placements.forEach((p, idx) => {
    const dir = p.insertDir.clone().normalize();
    const travel = p.travelDist ?? 0.4;

    // 1. Glowing target hole marker directly on the wood/wall surface
    const { group: markerGroup, ringMesh } = buildTargetHoleMarker(p.holePos, dir);
    root.add(markerGroup);

    // 2. Dotted alignment guide line into the hole
    root.add(buildGuideTrack(p.holePos, dir, travel));

    // 3. Moving group containing the REALISTIC 3D pin + BOLD green pushing arrow right behind it
    const movingGroup = new THREE.Group();
    orientAlongDir(movingGroup, dir);

    const pinMesh = buildRealisticFastenerMesh(kind);
    movingGroup.add(pinMesh);

    const pushArrow = buildBoldInsertionArrow(0.24, 0x16a34a);
    // Position arrow cleanly behind the pin/pencil/screw/leg head pushing straight toward the hole
    pushArrow.position.y =
      kind === "wall-pencil"
        ? -0.37
        : kind === "lack-square-leg"
        ? -0.66
        : kind === "lack-double-screw"
        ? -0.37
        : kind === "lack-corner-brace"
        ? -0.26
        : kind === "back-pin"
        ? -0.25
        : kind === "cam-wheel"
        ? -0.09
        : kind === "top-lock-screw" || kind === "wall-screw"
        ? -0.2
        : -0.24;
    movingGroup.add(pushArrow);

    movingGroup.position.copy(p.holePos).addScaledVector(dir, -travel);
    root.add(movingGroup);

    items.push({
      movingGroup,
      ringMesh,
      holePos: p.holePos.clone(),
      insertDir: dir,
      travelDist: travel,
      phaseOffset: idx * 0.08,
    });

    focusCenter.add(p.holePos);
  });

  if (placements.length > 0) {
    focusCenter.divideScalar(placements.length);
  } else {
    overallBox.getCenter(focusCenter);
  }

  return {
    root,
    items,
    focusCenter,
    recommendedCameraPos,
    simpleHint,
  };
}
