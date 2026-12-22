'use client';

import { useRef } from 'react';
import type { Companion3DProps } from './companion3d.types';
import { BlushCheeks, Confetti, Eyes, HeartBurst, Mouth, TearDrops, useCompanionAnimation } from './companion3d.shared';

export default function Bear3D({ props }: { props: Companion3DProps }) {
  const groupRef = useRef<any>(null);
  const headRef = useRef<any>(null);
  const leftArmRef = useRef<any>(null);
  const rightArmRef = useRef<any>(null);
  useCompanionAnimation(props, groupRef, headRef, leftArmRef, rightArmRef);
  const geoQ = props.reduced ? 10 : 20;
  const fur = <meshStandardMaterial color='#a16b45' roughness={0.82} />;
  return (
    <group ref={groupRef}>
      <mesh castShadow receiveShadow><capsuleGeometry args={[0.32, 0.3, geoQ, geoQ * 2]} />{fur}</mesh>
      <mesh castShadow position={[0, -0.05, 0.22]}><sphereGeometry args={[0.22, geoQ, geoQ]} /><meshStandardMaterial color='#d9a878' roughness={0.85} /></mesh>
      <group ref={headRef} position={[0, 0.45, 0.1]}>
        <mesh castShadow receiveShadow><sphereGeometry args={[0.35, geoQ, geoQ]} />{fur}</mesh>
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.22, 0.35, 0]}>
            <mesh castShadow><sphereGeometry args={[0.12, 14, 14]} />{fur}</mesh>
            <mesh position={[0, 0, 0.075]}><circleGeometry args={[0.06, 16]} /><meshStandardMaterial color='#e8c4a2' roughness={0.9} /></mesh>
          </group>
        ))}
        <mesh position={[0, -0.03, 0.31]}><sphereGeometry args={[0.11, 16, 12]} /><meshStandardMaterial color='#d9a878' roughness={0.85} /></mesh>
        <mesh position={[0, 0.015, 0.405]}><sphereGeometry args={[0.04, 12, 12]} /><meshStandardMaterial color='#3d2b1f' roughness={0.45} /></mesh>
        <Eyes blink={props.blink} shy={props.shy} surprised={props.surprised} gazeX={props.gazeX} />
        <BlushCheeks hovered={props.hovered} />
        <Mouth mood={props.mood} surprised={props.surprised} color='#2c2416' />
        <TearDrops crying={props.crying} />
      </group>
      <group ref={leftArmRef} position={[-0.42, 0.14, 0.1]}><mesh castShadow position={[-0.06, -0.17, 0]}><capsuleGeometry args={[0.09, 0.24, 8, 14]} />{fur}</mesh></group>
      <group ref={rightArmRef} position={[0.42, 0.14, 0.1]}><mesh castShadow position={[0.06, -0.17, 0]}><capsuleGeometry args={[0.09, 0.24, 8, 14]} />{fur}</mesh></group>
      {[-1, 1].map((side) => <mesh key={side} castShadow position={[side * 0.18, -0.4, 0.08]}><sphereGeometry args={[0.12, 14, 14]} />{fur}</mesh>)}
      <mesh castShadow position={[0, 0.02, -0.34]}><sphereGeometry args={[0.08, 12, 12]} />{fur}</mesh>
      <group position={[0, 0.62, 0.28]}><HeartBurst clickTick={props.clickTick} /></group>
      <group position={[0, 0.72, 0]}><Confetti active={props.winBounce} /></group>
    </group>
  );
}
