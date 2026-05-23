import React, { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, MeshDistortMaterial, MeshWobbleMaterial, Stars } from '@react-three/drei';

function AnimatedSphere({ color, position, scale }) {
  const meshRef = useRef();

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (meshRef.current) {
      meshRef.current.rotation.x = Math.cos(t / 4) / 2;
      meshRef.current.rotation.y = Math.sin(t / 4) / 2;
      meshRef.current.position.y = position[1] + Math.sin(t / 1.5) * 0.5;
    }
  });

  return (
    <Float speed={2} rotationIntensity={1.5} floatIntensity={2}>
      <mesh ref={meshRef} position={position} scale={scale}>
        <sphereGeometry args={[1, 64, 64]} />
        <MeshDistortMaterial
          color={color}
          envMapIntensity={0.5}
          clearcoat={0.8}
          clearcoatRoughness={0}
          metalness={0.8}
          roughness={0.2}
          distort={0.4}
          speed={2}
          transparent
          opacity={0.3}
        />
      </mesh>
    </Float>
  );
}

function AnimatedTorus({ color, position, scale }) {
  return (
    <Float speed={1.5} rotationIntensity={2} floatIntensity={1}>
      <mesh position={position} scale={scale}>
        <torusGeometry args={[1, 0.3, 32, 100]} />
        <MeshWobbleMaterial
          color={color}
          factor={0.5}
          speed={1}
          metalness={0.6}
          roughness={0.2}
          transparent
          opacity={0.4}
        />
      </mesh>
    </Float>
  );
}

export default function ThreeBackground({ primaryColor = '#00f3ff', secondaryColor = '#bc13fe' }) {
  return (
    <div 
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        zIndex: 0,
        pointerEvents: 'none',
        opacity: 0.5,
        overflow: 'hidden'
      }}
    >
      <Canvas camera={{ position: [0, 0, 10], fov: 45 }}>
        <ambientLight intensity={0.5} />
        <directionalLight position={[10, 10, 5]} intensity={1} />
        <directionalLight position={[-10, -10, -5]} intensity={0.5} color={secondaryColor} />
        
        <Stars radius={100} depth={50} count={2000} factor={4} saturation={0} fade speed={1} />

        <AnimatedSphere color={primaryColor} position={[-4, 2, -2]} scale={2} />
        <AnimatedSphere color={secondaryColor} position={[5, -3, -4]} scale={2.5} />
        <AnimatedTorus color={primaryColor} position={[6, 3, -5]} scale={1.5} />
        <AnimatedTorus color={secondaryColor} position={[-5, -4, -3]} scale={1.2} />
      </Canvas>
    </div>
  );
}
