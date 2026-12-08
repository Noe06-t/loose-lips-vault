import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { Environment, Sparkles } from '@react-three/drei';
import { Chest, type ChestGlow } from './Chest.tsx';
import { CameraRig } from './CameraRig.tsx';

export type ChestSceneProps = {
  filledSlots: number;
  glow: ChestGlow;
  shakeToken: number;
  cameraZoom: number;
  lidOpenAmount: number;
  showParticles: boolean;
  autoRotate: boolean;
};

export const ChestScene = ({
  filledSlots,
  glow,
  shakeToken,
  cameraZoom,
  lidOpenAmount,
  showParticles,
  autoRotate,
}: ChestSceneProps) => (
  <Canvas
    className="h-full w-full"
    camera={{ position: [0, 0.3, 2.2], fov: 35 }}
    dpr={[1, 2]}
  >
    <Suspense fallback={null}>
      <Environment files="/hdri/studio_small_03_1k.hdr" />
      <ambientLight intensity={0.3} color="#af95e2" />
      <directionalLight position={[2, 3, 2]} intensity={0.6} color="#f5f2fa" />
      <Chest
        filledSlots={filledSlots}
        glow={glow}
        openAmount={lidOpenAmount}
        shakeToken={shakeToken}
        autoRotate={autoRotate}
      />
      {showParticles ? (
        <Sparkles count={60} scale={[1.4, 1, 1]} size={3} speed={0.4} color="#af95e2" />
      ) : null}
      <CameraRig zoom={cameraZoom} shakeToken={shakeToken} />
    </Suspense>
  </Canvas>
);
