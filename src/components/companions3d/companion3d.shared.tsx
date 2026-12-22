'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Companion3DProps } from './companion3d.types';

const clampDt = (dt: number) => Math.min(Math.max(dt, 0), 0.05);
const damp = (current: number, target: number, lambda: number, dt: number) =>
  current + (target - current) * (1 - Math.exp(-lambda * dt));

export function Eyes({ blink, shy, surprised, gazeX, panda = false }: { blink: boolean; shy: boolean; surprised: boolean; gazeX: number; panda?: boolean }) {
  const leftRef = useRef<any>(null);
  const rightRef = useRef<any>(null);
  const blinkStart = useRef(0);
  const wasBlinking = useRef(false);
  useFrame((state) => {
    const left = leftRef.current;
    const right = rightRef.current;
    if (!left || !right) return;
    const now = state.clock.elapsedTime;
    if (blink && !wasBlinking.current) blinkStart.current = now;
    wasBlinking.current = blink;
    const t = blink ? Math.min((now - blinkStart.current) / 0.15, 1) : 0;
    const blinkScale = blink ? (t < 0.5 ? 1 - t * 2 : (t - 0.5) * 2) : 1;
    const scaleY = surprised ? 1.3 : shy ? Math.min(0.55, Math.max(0.08, blinkScale)) : Math.max(0.06, blinkScale);
    const scaleX = surprised ? 1.2 : 1;
    left.scale.set(scaleX, scaleY, 1);
    right.scale.set(scaleX, scaleY, 1);
    left.position.x = -0.14 + gazeX * 0.025;
    right.position.x = 0.14 + gazeX * 0.025;
  });
  const eye = (side: -1 | 1, ref: any) => (
    <group ref={ref} position={[side * 0.14, 0.06, 0.32]}>
      {panda && <mesh position={[0, 0, -0.025]}><sphereGeometry args={[0.095, 14, 14]} /><meshStandardMaterial color='#1f2937' roughness={0.8} /></mesh>}
      <mesh><sphereGeometry args={[0.07, 14, 14]} /><meshStandardMaterial color='#ffffff' roughness={0.35} /></mesh>
      <mesh position={[0, 0, 0.05]}><sphereGeometry args={[0.04, 10, 10]} /><meshStandardMaterial color='#1a1a1a' roughness={0.25} /></mesh>
      <mesh position={[0.015, 0.02, 0.075]}><sphereGeometry args={[0.015, 8, 8]} /><meshBasicMaterial color='#ffffff' /></mesh>
    </group>
  );
  return <group>{eye(-1, leftRef)}{eye(1, rightRef)}</group>;
}

export function BlushCheeks({ hovered }: { hovered: boolean }) {
  const matRefs = useRef<(any | null)[]>([]);
  useFrame((_, dtRaw) => {
    const dt = clampDt(dtRaw);
    const target = hovered ? 0.78 : 0.34;
    matRefs.current.forEach((mat) => {
      if (mat) mat.opacity = damp(mat.opacity, target, 9, dt);
    });
  });
  return (
    <group>
      {[-1, 1].map((side, i) => (
        <mesh key={side} position={[side * 0.22, -0.04, 0.305]}>
          <circleGeometry args={[0.055, 18]} />
          <meshBasicMaterial ref={(el: any) => { matRefs.current[i] = el; }} color='#f4a7b9' transparent opacity={0.34} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

export function Mouth({ mood, surprised, color }: { mood: string; surprised: boolean; color: string }) {
  const showO = surprised || mood === 'surprised';
  const showPout = mood === 'pouting' && !showO;
  const showOpen = ['cheering', 'celebrating', 'peeking'].includes(mood) && !showO;
  const showSmile = !showO && !showPout && !showOpen && mood !== 'drowsy' && mood !== 'shy';
  const mat = <meshStandardMaterial color={color} roughness={0.6} />;
  return (
    <group position={[0, -0.08, 0.345]}>
      <mesh visible={showSmile} rotation={[0, 0, Math.PI]}><torusGeometry args={[0.06, 0.012, 8, 16, Math.PI]} />{mat}</mesh>
      <mesh visible={showPout}><torusGeometry args={[0.05, 0.01, 8, 16, Math.PI]} />{mat}</mesh>
      <mesh visible={showOpen} rotation={[Math.PI / 2, 0, 0]}><sphereGeometry args={[0.04, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />{mat}</mesh>
      <mesh visible={showO}><circleGeometry args={[0.03, 18]} />{mat}</mesh>
    </group>
  );
}

export function TearDrops({ crying }: { crying: boolean }) {
  const refs = useRef<(any | null)[]>([]);
  const vels = useRef([0.35, 0.28]);
  useFrame((_, dtRaw) => {
    const dt = clampDt(dtRaw);
    refs.current.forEach((m, i) => {
      if (!m) return;
      if (!crying) { m.visible = false; m.position.y = 0.12; vels.current[i] = i === 0 ? 0.35 : 0.28; return; }
      m.visible = true;
      vels.current[i] += 1.4 * dt;
      m.position.y -= vels.current[i] * dt;
      m.material.opacity = Math.max(0, Math.min(0.75, 0.45 + m.position.y));
      if (m.position.y < -0.28) { m.position.y = 0.12; vels.current[i] = i === 0 ? 0.35 : 0.28; }
    });
  });
  return <group>{[-1, 1].map((side, i) => <mesh key={side} ref={(el: any) => { refs.current[i] = el; }} visible={false} position={[side * 0.13, 0.12, 0.36]}><sphereGeometry args={[0.028, 10, 10]} /><meshBasicMaterial color='#7ec8f8' transparent opacity={0.7} depthWrite={false} /></mesh>)}</group>;
}

export function HeartBurst({ clickTick }: { clickTick: number }) {
  const COUNT = 7;
  const meshRefs = useRef<(any | null)[]>([]);
  const lastTick = useRef(clickTick);
  const vels = useMemo(() => Array.from({ length: COUNT }, (_, i) => ({ vx: Math.sin(i * 2.39) * 0.75, vy: 0.85 + ((i * 37) % 10) / 9, vz: Math.cos(i * 1.71) * 0.6 })), []);
  useFrame((_, dtRaw) => {
    const dt = clampDt(dtRaw);
    if (clickTick !== lastTick.current) {
      lastTick.current = clickTick;
      meshRefs.current.forEach((m) => { if (m) { m.visible = true; m.position.set((Math.random() - 0.5) * 0.12, 0, (Math.random() - 0.5) * 0.12); m.scale.setScalar(0.55 + Math.random() * 0.5); m.material.opacity = 0.92; } });
    }
    meshRefs.current.forEach((m, i) => {
      if (!m?.visible) return;
      const v = vels[i];
      m.position.x += v.vx * dt; m.position.y += v.vy * dt; m.position.z += v.vz * dt;
      v.vy -= 2.4 * dt;
      m.material.opacity = Math.max(0, m.material.opacity - dt * 1.15);
      if (m.position.y < -0.55 || m.material.opacity <= 0) m.visible = false;
    });
  });
  return <group>{Array.from({ length: COUNT }).map((_, i) => <mesh key={i} ref={(el: any) => { meshRefs.current[i] = el; }} visible={false}><sphereGeometry args={[0.04, 10, 10]} /><meshBasicMaterial color='#ff6b8a' transparent opacity={0.9} depthWrite={false} /></mesh>)}</group>;
}

export function Confetti({ active }: { active: boolean }) {
  const COUNT = 12;
  const meshRefs = useRef<(any | null)[]>([]);
  const lastSpawn = useRef(-10);
  const pieces = useMemo(() => {
    const palette = ['#ff6b8a', '#ffdd57', '#7ec8f8', '#a78bfa', '#34d399'];
    return Array.from({ length: COUNT }, (_, i) => ({ vx: Math.sin(i * 2.17) * 1.05, vy: 1.15 + ((i * 29) % 10) / 6, vz: Math.cos(i * 1.83) * 1.05, rot: 2 + ((i * 17) % 10) / 2, color: palette[i % palette.length] }));
  }, []);
  useFrame((state, dtRaw) => {
    const dt = clampDt(dtRaw);
    const now = state.clock.elapsedTime;
    if (active && now - lastSpawn.current > 2.4) {
      lastSpawn.current = now;
      pieces.forEach((p) => { p.vy = 1 + Math.random() * 1.9; });
      meshRefs.current.forEach((m) => { if (m) { m.visible = true; m.position.set(0, 0, 0); m.scale.setScalar(0.45 + Math.random() * 0.45); m.material.opacity = 0.92; } });
    }
    meshRefs.current.forEach((m, i) => {
      if (!m?.visible) return;
      const p = pieces[i];
      m.position.x += p.vx * dt; m.position.y += p.vy * dt; m.position.z += p.vz * dt;
      p.vy -= 2.1 * dt;
      m.rotation.x += p.rot * dt; m.rotation.y += p.rot * 0.7 * dt;
      m.material.opacity = Math.max(0, m.material.opacity - dt * 0.55);
      if (m.position.y < -0.7 || m.material.opacity <= 0) m.visible = false;
    });
  });
  return <group>{pieces.map((p, i) => <mesh key={i} ref={(el: any) => { meshRefs.current[i] = el; }} visible={false}><octahedronGeometry args={[0.04, 0]} /><meshBasicMaterial color={p.color} transparent opacity={0.9} depthWrite={false} /></mesh>)}</group>;
}

/** All time-based character motion lives here and is evaluated inside useFrame. */
export function useCompanionAnimation(props: Companion3DProps, groupRef: any, headRef: any, leftArmRef: any, rightArmRef: any) {
  const breathePhase = useRef(0);
  const walkPhase = useRef(0);
  const gaze = useRef(0);
  const actionStart = useRef(0);
  const prevActionKey = useRef<string | null>(null);
  useFrame((state, dtRaw) => {
    const group = groupRef.current;
    if (!group) return;
    const dt = clampDt(dtRaw);
    const t = state.clock.elapsedTime;
    const motion = props.reduced ? 0.25 : 1;
    const action = props.action;
    const actionKey = action ? `${action.kind}-${action.tick}` : null;
    if (actionKey !== prevActionKey.current) { prevActionKey.current = actionKey; actionStart.current = t; }
    const ae = action ? t - actionStart.current : 99;
    breathePhase.current += dt * (props.reduced ? 0.9 : 1.7);
    if (props.walkDir !== 0) walkPhase.current += dt * 9.5;
    const walking = props.walkDir !== 0;
    const walkBob = walking ? Math.abs(Math.sin(walkPhase.current)) * 0.075 * motion : 0;
    const walkSwing = walking ? Math.sin(walkPhase.current) * 0.38 * motion : 0;
    const jump = action?.kind === 'jump' && ae < 0.9 ? Math.sin((ae / 0.9) * Math.PI) * 0.38 * motion : 0;
    const danceEnv = action?.kind === 'dance' ? Math.min(1, ae * 5) * Math.max(0, 1 - ae / 3.2) : 0;
    const danceRot = Math.sin(ae * 8) * 0.32 * danceEnv * motion;
    const danceBob = Math.abs(Math.sin(ae * 8)) * 0.08 * danceEnv * motion;
    const waveEnv = action?.kind === 'wave' ? Math.min(1, ae * 6) * Math.max(0, 1 - ae / 2.3) : 0;
    const wave = Math.sin(ae * 7) * 0.65 * waveEnv * motion;
    const headbutt = action?.kind === 'headbutt' && ae < 1.3 ? Math.sin((ae / 1.3) * Math.PI) * 0.38 * motion : 0;
    const peek = action?.kind === 'peekup' && ae < 1.4 ? Math.sin((ae / 1.4) * Math.PI) * 0.12 * motion : 0;
    const nodY = props.nod ? Math.sin(t * 13) * 0.032 * motion : 0;
    const nodRot = props.nod ? Math.sin(t * 13) * 0.13 * motion : 0;
    const winBounce = props.winBounce ? Math.abs(Math.sin(t * 7.5)) * 0.22 * motion : 0;
    const dozy = props.mood === 'drowsy' ? 0.94 + Math.sin(t * 0.9) * 0.025 * motion : 1;
    const breath = 1 + Math.sin(breathePhase.current) * 0.018 * motion;
    gaze.current = damp(gaze.current, props.gazeX * 0.3, 7, dt);
    group.scale.setScalar(dozy * breath);
    group.position.y = jump + walkBob + danceBob + winBounce + peek;
    group.rotation.y = gaze.current + danceRot;
    group.rotation.z = damp(group.rotation.z, props.walkDir * 0.045 * motion, 8, dt);
    group.rotation.x = headbutt * 0.35;
    const head = headRef.current;
    if (head) {
      head.position.y = 0.45 + nodY - (props.shy ? 0.035 : 0);
      head.rotation.z = damp(head.rotation.z, props.tilt * (Math.PI / 180), 8, dt);
      head.rotation.x = nodRot + headbutt + (props.shy ? 0.16 : 0);
      head.rotation.y = gaze.current * 0.45;
    }
    const leftArm = leftArmRef.current;
    const rightArm = rightArmRef.current;
    if (leftArm) leftArm.rotation.z = damp(leftArm.rotation.z, -0.24 - props.pawShift * 0.16 - walkSwing + (props.winBounce ? -0.55 * motion : 0), 12, dt);
    if (rightArm) rightArm.rotation.z = damp(rightArm.rotation.z, 0.24 + props.pawShift * 0.1 + walkSwing + wave + (props.winBounce ? 0.55 * motion : 0), 14, dt);
    if (leftArm) leftArm.rotation.x = walking ? Math.sin(walkPhase.current) * 0.25 * motion : 0;
    if (rightArm) rightArm.rotation.x = walking ? -Math.sin(walkPhase.current) * 0.25 * motion : 0;
  });
}
