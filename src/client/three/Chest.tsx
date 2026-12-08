import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

export type ChestGlow = 'none' | 'correct' | 'misplaced' | 'danger';

export type ChestProps = {
  /** 0 to 5: how many keypad slots are currently filled. */
  filledSlots: number;
  glow: ChestGlow;
  /** 0 (closed) to 1 (fully open). */
  openAmount: number;
  shakeToken: number;
  autoRotate: boolean;
};

const GLOW_COLORS: Record<ChestGlow, THREE.Color> = {
  none: new THREE.Color('#facc15'),
  correct: new THREE.Color('#4ade80'),
  misplaced: new THREE.Color('#ff9f1c'),
  danger: new THREE.Color('#ff5a5f'),
};

const CHEST_MODEL_PATH = '/models/chest.glb';

/**
 * A named glTF node that uses more than one material (ChestBody, ChestLid)
 * loads as a THREE.Group wrapping one child Mesh per material, not a single
 * Mesh: this just needs the node to exist, whichever shape it takes.
 */
const getNode = (nodes: Record<string, THREE.Object3D>, name: string): THREE.Object3D => {
  const node = nodes[name];
  if (!node) {
    throw new Error(`chest.glb is missing the expected "${name}" node`);
  }
  return node;
};

/** The halo nodes use a single material each, so they do load as a plain Mesh. */
const getMeshNode = (nodes: Record<string, THREE.Object3D>, name: string): THREE.Mesh => {
  const node = getNode(nodes, name);
  if (!(node instanceof THREE.Mesh)) {
    throw new Error(`chest.glb's "${name}" node was expected to be a single-material mesh`);
  }
  return node;
};

/** Clones a halo mesh's material so each Chest instance can recolor its own copy at runtime. */
const cloneGlowMaterial = (mesh: THREE.Mesh): THREE.MeshStandardMaterial => {
  const material = mesh.material;
  if (Array.isArray(material) || !(material instanceof THREE.MeshStandardMaterial)) {
    throw new Error('Chest glow mesh material must be a single MeshStandardMaterial');
  }
  return material.clone();
};

/**
 * Chest built from a self-authored Blender model (tools/blender/build_chest.py),
 * not a downloaded third-party asset: see CREDITS.md.
 */
export const Chest = ({ filledSlots, glow, openAmount, shakeToken, autoRotate }: ChestProps) => {
  const { nodes } = useGLTF(CHEST_MODEL_PATH);

  const bodyNode = useMemo(() => getNode(nodes, 'ChestBody'), [nodes]);
  const lidNode = useMemo(() => getNode(nodes, 'ChestLid'), [nodes]);
  const glowFrontNode = useMemo(() => getMeshNode(nodes, 'ChestGlowFront'), [nodes]);
  const glowLidNode = useMemo(() => getMeshNode(nodes, 'ChestGlowLidTop'), [nodes]);

  // Refs, not useMemo: these materials are mutated every frame below (recolored
  // to match the current guess feedback), which the memo-based react-compiler
  // lint rule disallows for a hook-derived value. Lazily created once per
  // mesh and then owned entirely outside the render cycle, like the other
  // mutable Three.js refs in this component. The lazy-init read/write pair is
  // the pattern react-hooks/refs itself recommends, but it still flags reading
  // `.current` here as a false positive (same class of issue already noted in
  // DECISIONS.md for other r3f mutation patterns in this file).
  const glowFrontMaterialRef = useRef<THREE.MeshStandardMaterial | null>(null);
  // eslint-disable-next-line react-hooks/refs -- lazy ref init, see comment above
  if (!glowFrontMaterialRef.current) glowFrontMaterialRef.current = cloneGlowMaterial(glowFrontNode);
  // eslint-disable-next-line react-hooks/refs -- lazy ref init, see comment above
  const glowFrontMaterial = glowFrontMaterialRef.current;

  const glowLidMaterialRef = useRef<THREE.MeshStandardMaterial | null>(null);
  // eslint-disable-next-line react-hooks/refs -- lazy ref init, see comment above
  if (!glowLidMaterialRef.current) glowLidMaterialRef.current = cloneGlowMaterial(glowLidNode);
  // eslint-disable-next-line react-hooks/refs -- lazy ref init, see comment above
  const glowLidMaterial = glowLidMaterialRef.current;

  const groupRef = useRef<THREE.Group>(null);
  const lidRef = useRef<THREE.Group>(null);
  const glowLightRef = useRef<THREE.PointLight>(null);
  const shakeStartRef = useRef(0);
  const lastShakeTokenRef = useRef(shakeToken);
  const currentGlowColor = useRef(new THREE.Color('#facc15'));

  useFrame((frameState, delta) => {
    if (autoRotate && groupRef.current) {
      groupRef.current.rotation.y += delta * 0.25;
    }

    if (lidRef.current) {
      const targetAngle = -Math.PI * 0.62 * openAmount;
      lidRef.current.rotation.x = THREE.MathUtils.damp(
        lidRef.current.rotation.x,
        targetAngle,
        6,
        delta
      );
    }

    currentGlowColor.current.lerp(GLOW_COLORS[glow], Math.min(1, delta * 6));
    const targetGlowIntensity = glow === 'none' ? 2.5 : 5;

    glowFrontMaterial.emissive.copy(currentGlowColor.current);
    glowFrontMaterial.emissiveIntensity = THREE.MathUtils.damp(
      glowFrontMaterial.emissiveIntensity,
      targetGlowIntensity,
      5,
      delta
    );
    glowLidMaterial.emissive.copy(currentGlowColor.current);
    glowLidMaterial.emissiveIntensity = THREE.MathUtils.damp(
      glowLidMaterial.emissiveIntensity,
      targetGlowIntensity,
      5,
      delta
    );

    if (glowLightRef.current) {
      glowLightRef.current.color.copy(currentGlowColor.current);
      glowLightRef.current.intensity = THREE.MathUtils.damp(
        glowLightRef.current.intensity,
        glow === 'none' ? 0.6 : 2.2,
        5,
        delta
      );
    }

    if (shakeToken !== lastShakeTokenRef.current) {
      lastShakeTokenRef.current = shakeToken;
      shakeStartRef.current = frameState.clock.elapsedTime;
    }
    if (groupRef.current) {
      const elapsedSinceShake = frameState.clock.elapsedTime - shakeStartRef.current;
      const shakeDuration = 0.3;
      if (elapsedSinceShake >= 0 && elapsedSinceShake < shakeDuration) {
        const progress = elapsedSinceShake / shakeDuration;
        const amplitude = 0.05 * (1 - progress);
        groupRef.current.position.x = Math.sin(progress * Math.PI * 6) * amplitude;
      } else {
        groupRef.current.position.x = 0;
      }
    }
  });

  const pips = Array.from({ length: 5 }, (_, index) => {
    const x = (index - 2) * 0.09;
    const filled = index < filledSlots;
    return (
      <mesh key={index} position={[x, 0.02, 0.36]}>
        <sphereGeometry args={[0.025, 12, 12]} />
        <meshStandardMaterial
          color={filled ? '#af95e2' : '#767873'}
          emissive={filled ? '#af95e2' : '#000000'}
          emissiveIntensity={filled ? 1.2 : 0}
        />
      </mesh>
    );
  });

  return (
    <group ref={groupRef}>
      <pointLight ref={glowLightRef} position={[0, 0.4, 0.5]} distance={2.5} intensity={0.6} />

      {/*
        Explicit position: the Blender reorient step (tools/blender/build_chest.py)
        bakes this body's intended Y offset as a raw object translation, which the
        exporter's Y-up conversion maps onto Z instead of Y. Overriding it here
        restores the original [0, -0.1, 0] placement.
      */}
      <primitive object={bodyNode} position={[0, -0.1, 0]} />
      <primitive object={glowFrontNode} material={glowFrontMaterial} position={[0, 0.02, 0.37]} />
      {pips}

      {/* lid, hinged at the back-top edge */}
      <group ref={lidRef} position={[0, 0.17, -0.35]}>
        <primitive object={lidNode} position={[0, 0.1, 0.35]} />
        <primitive
          object={glowLidNode}
          material={glowLidMaterial}
          position={[0, 0.12, 0.6]}
        />
      </group>
    </group>
  );
};

useGLTF.preload(CHEST_MODEL_PATH);
