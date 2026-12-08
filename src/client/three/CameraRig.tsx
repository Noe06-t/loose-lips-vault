import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

export type CameraRigProps = {
  /** 0 = resting distance, 1 = fully zoomed in on the chest. */
  zoom: number;
  shakeToken: number;
};

const REST_POSITION = new THREE.Vector3(0, 0.3, 2.2);
const ZOOMED_POSITION = new THREE.Vector3(0, 0.15, 1.1);

export const CameraRig = ({ zoom, shakeToken }: CameraRigProps) => {
  const { camera } = useThree();
  const shakeStartRef = useRef(0);
  const lastShakeTokenRef = useRef(shakeToken);
  const target = useRef(new THREE.Vector3());

  // eslint-disable-next-line react-hooks/immutability -- r3f's useFrame mutates the Three.js camera object every frame outside React's render cycle; this is the standard react-three-fiber pattern.
  useFrame((frameState, delta) => {
    target.current.copy(REST_POSITION).lerp(ZOOMED_POSITION, zoom);

    if (shakeToken !== lastShakeTokenRef.current) {
      lastShakeTokenRef.current = shakeToken;
      shakeStartRef.current = frameState.clock.elapsedTime;
    }
    const elapsedSinceShake = frameState.clock.elapsedTime - shakeStartRef.current;
    const shakeDuration = 0.4;
    let offsetX = 0;
    let offsetY = 0;
    if (elapsedSinceShake >= 0 && elapsedSinceShake < shakeDuration) {
      const progress = elapsedSinceShake / shakeDuration;
      const amplitude = 0.04 * (1 - progress);
      offsetX = Math.sin(progress * Math.PI * 10) * amplitude;
      offsetY = Math.cos(progress * Math.PI * 8) * amplitude * 0.5;
    }

    // eslint-disable-next-line react-hooks/immutability -- mutating the Three.js camera is expected inside useFrame
    camera.position.x = THREE.MathUtils.damp(camera.position.x, target.current.x + offsetX, 6, delta);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, target.current.y + offsetY, 6, delta);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, target.current.z, 6, delta);
    camera.lookAt(0, 0, 0);
  });

  return null;
};
