'use client';

import { Component, Suspense, memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber';
import { ContactShadows, PerformanceMonitor, RoundedBox, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import Bear3D from '@/components/companions3d/Bear3D';
import Panda3D from '@/components/companions3d/Panda3D';
import type { Companion3DProps } from '@/components/companions3d/companion3d.types';

export type Mark = 'X' | 'O';
export type BoardCell = Mark | null;
export type SceneWinner = Mark | 'draw' | null;

export interface GameScene3DProps {
  board: BoardCell[];
  turn: Mark;
  winner: SceneWinner;
  lastMove: number | null;
  myMark: Mark;
  myTurn: boolean;
  started: boolean;
  reducedMotion?: boolean;
  roundId?: string;
  seq?: number;
  onCellSelect: (index: number) => void;
}

const CELL = 0.62;
const WIN_LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const cellPos = (i: number): [number, number] => [(i % 3 - 1) * CELL, (Math.floor(i / 3) - 1) * CELL];

function winLineFor(board: BoardCell[], winner: SceneWinner): number[] | null {
  if (!winner || winner === 'draw') return null;
  return WIN_LINES.find(([a,b,c]) => board[a] === winner && board[b] === winner && board[c] === winner) ?? null;
}

function easeOutBack(x: number): number {
  const c = 1.70158;
  const t = x - 1;
  return 1 + (c + 1) * t * t * t + c * t * t;
}

function Piece({ mark, winning, dimmed, isLast, reduced, ghost = false }: { mark: Mark; winning: boolean; dimmed: boolean; isLast: boolean; reduced: boolean; ghost?: boolean }) {
  const groupRef = useRef<any>(null);
  const ringRef = useRef<any>(null);
  const bornRef = useRef<number | null>(null);
  const color = mark === 'X' ? '#f43f5e' : '#0ea5e9';
  const opacity = ghost ? 0.42 : dimmed ? 0.42 : 1;
  useFrame((state) => {
    const group = groupRef.current;
    if (!group) return;
    if (bornRef.current === null) bornRef.current = state.clock.elapsedTime;
    const p = reduced || ghost ? 1 : Math.min(1, (state.clock.elapsedTime - bornRef.current) / 0.42);
    const e = easeOutBack(p);
    group.scale.setScalar(Math.max(0.01, e * (ghost ? 0.92 : 1)));
    group.position.y = (ghost ? 0.2 : 0.1) + (1 - p) * 0.34;
    group.rotation.y = (1 - p) * 0.55 * (mark === 'X' ? 1 : -1);
    if (ringRef.current) {
      const pulse = reduced ? 0 : Math.sin(state.clock.elapsedTime * 4) * 0.08;
      ringRef.current.scale.setScalar(1 + pulse);
      ringRef.current.material.opacity = 0.55 + pulse;
    }
  });
  const material = <meshStandardMaterial color={color} roughness={0.32} metalness={0.05} transparent opacity={opacity} emissive={winning ? '#f59e0b' : color} emissiveIntensity={winning ? 0.65 : isLast ? 0.28 : 0.08} depthWrite={!ghost} />;
  return (
    <group ref={groupRef} position={[0, ghost ? 0.2 : 0.1, 0]}>
      {mark === 'X' ? (<>
        <mesh castShadow={!ghost} rotation={[0, Math.PI / 4, 0]}><boxGeometry args={[0.44, 0.1, 0.12]} />{material}</mesh>
        <mesh castShadow={!ghost} rotation={[0, -Math.PI / 4, 0]}><boxGeometry args={[0.44, 0.1, 0.12]} />{material}</mesh>
      </>) : (
        <mesh castShadow={!ghost} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.17, 0.048, 14, 36]} />{material}</mesh>
      )}
      {isLast && !ghost && <mesh ref={ringRef} position={[0, -0.045, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.29, 0.014, 8, 40]} /><meshBasicMaterial color="#f59e0b" transparent opacity={0.6} depthWrite={false} /></mesh>}
    </group>
  );
}

function Board(props: GameScene3DProps) {
  const [hovered, setHovered] = useState<{ index: number; seq: number | undefined } | null>(null);
  const groupRef = useRef<any>(null);
  const glowRefs = useRef<(any | null)[]>([]);
  const winBarMatRef = useRef<any>(null);
  const winLine = useMemo(() => winLineFor(props.board, props.winner), [props.board, props.winner]);
  const reduced = !!props.reducedMotion;
  useEffect(() => {
    if (!props.myTurn) document.body.style.cursor = '';
  }, [props.myTurn]);
  useEffect(() => () => { document.body.style.cursor = ''; }, []);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (groupRef.current) groupRef.current.position.y = reduced ? 0 : Math.sin(t * 0.9) * 0.014;
    glowRefs.current.forEach((m, i) => {
      if (!m) return;
      const active = !!winLine?.includes(i);
      m.visible = active;
      if (active) m.material.opacity = reduced ? 0.5 : 0.42 + Math.sin(t * 3.4 + i * 0.55) * 0.18;
    });
    if (winBarMatRef.current) winBarMatRef.current.opacity = reduced ? 0.85 : 0.72 + Math.sin(t * 3.4) * 0.2;
  });
  const winBar = useMemo(() => {
    if (!winLine) return null;
    const [x1,z1] = cellPos(winLine[0]);
    const [x2,z2] = cellPos(winLine[2]);
    return { mid: [(x1+x2)/2, 0.24, (z1+z2)/2] as [number,number,number], length: Math.hypot(x2-x1, z2-z1) + 0.34, angle: Math.atan2(z2-z1, x2-x1) };
  }, [winLine]);
  return (
    <group ref={groupRef}>
      <RoundedBox args={[2.18, 0.18, 2.18]} radius={0.09} smoothness={4} position={[0, -0.1, 0]} receiveShadow castShadow>
        <meshStandardMaterial color="#fff7ed" roughness={0.52} metalness={0.02} />
      </RoundedBox>
      {[-0.31, 0.31].map((v) => <mesh key={`x-${v}`} position={[v, 0.012, 0]}><boxGeometry args={[0.035, 0.035, 1.9]} /><meshStandardMaterial color="#f9a8d4" roughness={0.6} /></mesh>)}
      {[-0.31, 0.31].map((v) => <mesh key={`z-${v}`} position={[0, 0.012, v]}><boxGeometry args={[1.9, 0.035, 0.035]} /><meshStandardMaterial color="#f9a8d4" roughness={0.6} /></mesh>)}
      {props.board.map((cell, i) => {
        const [x,z] = cellPos(i);
        const playable = props.started && props.myTurn && cell === null && props.winner === null;
        const isHovered = hovered?.index === i && hovered.seq === props.seq && playable;
        const winning = !!winLine?.includes(i);
        return (
          <group key={i} position={[x, 0.02, z]}>
            <mesh receiveShadow position={[0, 0.025, 0]}><cylinderGeometry args={[0.275, 0.29, 0.055, 32]} /><meshStandardMaterial color={winning ? '#fef3c7' : isHovered ? '#ffe4e6' : i % 2 ? '#fdf2f8' : '#fff7ed'} roughness={0.48} emissive={isHovered ? '#fb7185' : '#000000'} emissiveIntensity={isHovered ? 0.22 : 0} /></mesh>
            <mesh ref={(el: any) => { glowRefs.current[i] = el; }} visible={false} position={[0, 0.062, 0]}><cylinderGeometry args={[0.3, 0.3, 0.018, 32]} /><meshBasicMaterial color="#fbbf24" transparent opacity={0.5} depthWrite={false} /></mesh>
            {isHovered && <mesh position={[0, 0.07, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.29, 0.016, 8, 40]} /><meshBasicMaterial color="#fb7185" transparent opacity={0.85} depthWrite={false} /></mesh>}
            {cell && <Piece key={`${props.roundId ?? 'round'}-${i}-${cell}`} mark={cell} winning={winning} dimmed={!!props.winner && props.winner !== 'draw' && !winning} isLast={props.lastMove === i} reduced={reduced} />}
            {isHovered && <Piece mark={props.myMark} winning={false} dimmed={false} isLast={false} reduced={reduced} ghost />}
            <mesh position={[0, 0.13, 0]} onPointerOver={(e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); if (playable) { setHovered({ index: i, seq: props.seq }); document.body.style.cursor = 'pointer'; } else setHovered(null); }} onPointerOut={(e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); setHovered((prev) => prev?.index === i ? null : prev); document.body.style.cursor = ''; }} onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); if (playable) props.onCellSelect(i); }}>
              <cylinderGeometry args={[0.31, 0.31, 0.26, 20]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          </group>
        );
      })}
      {winBar && <mesh position={winBar.mid} rotation={[0, -winBar.angle, 0]}><boxGeometry args={[winBar.length, 0.035, 0.075]} /><meshBasicMaterial ref={winBarMatRef} color="#f59e0b" transparent opacity={0.85} depthWrite={false} /></mesh>}
    </group>
  );
}

function TurnIndicator({ turn, winner, started, reduced }: { turn: Mark; winner: SceneWinner; started: boolean; reduced: boolean }) {
  const groupRef = useRef<any>(null);
  const matRef = useRef<any>(null);
  const targetColor = useMemo(() => new THREE.Color(winner && winner !== 'draw' ? '#f59e0b' : turn === 'X' ? '#f43f5e' : '#0ea5e9'), [turn, winner]);
  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const group = groupRef.current;
    if (!group) return;
    const targetX = !started || winner ? 0 : turn === 'X' ? -1.38 : 1.38;
    group.position.x = THREE.MathUtils.damp(group.position.x, targetX, 5.5, dt);
    group.position.y = 1.08 + (reduced ? 0 : Math.sin(state.clock.elapsedTime * 2.4) * 0.045);
    group.rotation.y += dt * (reduced ? 0.25 : 1.1);
    if (matRef.current) { matRef.current.color.lerp(targetColor, 1 - Math.exp(-7 * dt)); matRef.current.emissive.copy(matRef.current.color); }
  });
  return (
    <group ref={groupRef} position={[0, 1.08, -0.25]}>
      <mesh castShadow><sphereGeometry args={[0.075, 20, 20]} /><meshStandardMaterial ref={matRef} color="#f43f5e" emissive="#f43f5e" emissiveIntensity={0.75} roughness={0.25} transparent opacity={0.95} /></mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.13, 0.014, 8, 36]} /><meshBasicMaterial color="#fda4af" transparent opacity={0.75} depthWrite={false} /></mesh>
    </group>
  );
}

function CameraRig({ turn, winner, reduced }: { turn: Mark; winner: SceneWinner; reduced: boolean }) {
  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const targetX = reduced || winner ? 0 : turn === 'X' ? -0.22 : 0.22;
    state.camera.position.x = THREE.MathUtils.damp(state.camera.position.x, targetX, 2.8, dt);
    state.camera.position.y = THREE.MathUtils.damp(state.camera.position.y, 2.55, 2.8, dt);
    state.camera.position.z = THREE.MathUtils.damp(state.camera.position.z, 4.35, 2.8, dt);
    state.camera.lookAt(0, 0.02, 0);
  });
  return null;
}

function companionProps(mark: Mark, props: GameScene3DProps, blink: boolean): Companion3DProps {
  const isWinner = props.winner === mark;
  const isLoser = !!props.winner && props.winner !== 'draw' && !isWinner;
  const lastMark = props.lastMove !== null ? props.board[props.lastMove] : null;
  return {
    mood: isWinner ? 'celebrating' : isLoser ? 'pouting' : props.started && props.turn === mark ? 'cheering' : 'idle',
    action: isWinner || lastMark === mark ? { kind: 'jump', tick: props.seq ?? 0 } : null,
    gazeX: mark === 'X' ? 1 : -1,
    blink,
    crying: isLoser,
    nod: props.started && props.turn === mark && !props.winner,
    shy: false,
    surprised: false,
    winBounce: isWinner,
    hovered: props.myTurn && props.myMark === mark,
    walkDir: 0,
    pawShift: props.turn === mark ? 1 : 0,
    tilt: props.turn === mark ? (mark === 'X' ? 4 : -4) : 0,
    reduced: !!props.reducedMotion,
    clickTick: lastMark === mark ? (props.seq ?? 0) : 0,
    clock: 0,
  };
}

function SceneInner(props: GameScene3DProps) {
  const [blink, setBlink] = useState(false);
  const reduced = !!props.reducedMotion;
  useEffect(() => {
    if (reduced) return;
    let off: number | undefined;
    const timer = window.setInterval(() => { setBlink(true); off = window.setTimeout(() => setBlink(false), 145); }, 2850);
    return () => { window.clearInterval(timer); if (off) window.clearTimeout(off); };
  }, [reduced]);
  return (
    <>
      <CameraRig turn={props.turn} winner={props.winner} reduced={reduced} />
      <hemisphereLight args={['#fff7ed', '#fbcfe8', 0.8]} />
      <ambientLight intensity={0.32} />
      <directionalLight position={[2.6, 4.6, 3.2]} intensity={2.35} color="#fff5e6" castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-camera-left={-3} shadow-camera-right={3} shadow-camera-top={3} shadow-camera-bottom={-3} shadow-bias={-0.0002} />
      <pointLight position={[-2.7, 1.7, 2.4]} intensity={7} color="#fda4af" />
      <pointLight position={[2.7, 1.4, -1.8]} intensity={5} color="#7dd3fc" />
      <Sparkles count={reduced ? 12 : 38} scale={[4.4, 1.9, 1.7]} position={[0, 0.78, -0.45]} size={2.1} speed={reduced ? 0.08 : 0.32} color="#fb7185" opacity={0.5} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.2, 0]} receiveShadow><circleGeometry args={[3.25, 48]} /><meshStandardMaterial color="#fff1f2" roughness={1} transparent opacity={0.68} /></mesh>
      <ContactShadows position={[0, -0.18, 0]} opacity={0.3} scale={5.2} blur={2.5} far={2.2} resolution={512} color="#881337" />
      <Board {...props} />
      <TurnIndicator turn={props.turn} winner={props.winner} started={props.started} reduced={reduced} />
      <group position={[-1.38, 0.03, -0.25]} rotation={[0, Math.PI / 7, 0]} scale={0.82}><Bear3D props={companionProps('X', props, blink)} /></group>
      <group position={[1.38, 0.03, -0.25]} rotation={[0, -Math.PI / 7, 0]} scale={0.82}><Panda3D props={companionProps('O', props, blink)} /></group>
    </>
  );
}

class SceneErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) { console.error('GameScene3D failed', error); }
  render() {
    if (this.state.failed) return <div className="flex h-full items-center justify-center px-6 text-center text-sm font-bold text-rose-700">The 3D board could not load on this device. Use the accessible board controls below.</div>;
    return this.props.children;
  }
}

function GameScene3D(props: GameScene3DProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [dpr, setDpr] = useState<[number, number]>([1, 1.75]);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const update = () => setVisible(!document.hidden && (wrapRef.current ? wrapRef.current.getBoundingClientRect().bottom > 0 : true));
    const observer = typeof IntersectionObserver !== 'undefined' && wrapRef.current ? new IntersectionObserver((entries) => setVisible(!document.hidden && !!entries[0]?.isIntersecting), { threshold: 0.04 }) : null;
    if (observer && wrapRef.current) observer.observe(wrapRef.current);
    document.addEventListener('visibilitychange', update);
    return () => { observer?.disconnect(); document.removeEventListener('visibilitychange', update); };
  }, []);
  const overlay = !props.started ? 'Bear plays X · Panda plays O' : props.winner ? (props.winner === 'draw' ? 'A perfect draw' : `${props.winner} wins`) : props.myTurn ? 'Your turn — tap a glowing cell' : `Waiting for ${props.turn}`;
  return (
    <div ref={wrapRef} className="relative h-[340px] w-full overflow-hidden rounded-2xl bg-gradient-to-br from-pink-100 via-rose-50 to-sky-100 sm:h-[420px]" aria-label="3D tic-tac-toe board. Bear plays X and Panda plays O.">
      <SceneErrorBoundary>
        <Canvas shadows dpr={dpr} frameloop={visible ? 'always' : 'never'} camera={{ position: [0, 2.55, 4.35], fov: 38, near: 0.1, far: 30 }} gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.08, outputColorSpace: THREE.SRGBColorSpace }} onCreated={({ gl }) => { gl.shadowMap.type = THREE.PCFSoftShadowMap; }}>
          <Suspense fallback={null}>
            <PerformanceMonitor flipflops={3} onDecline={() => setDpr([1, 1.25])} onIncline={() => setDpr([1, 1.75])} onFallback={() => setDpr([1, 1])}>
              <SceneInner {...props} />
            </PerformanceMonitor>
          </Suspense>
        </Canvas>
      </SceneErrorBoundary>
      <div className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-white/85 px-3 py-1.5 text-[11px] font-black text-rose-700 shadow-sm backdrop-blur">{overlay}</div>
    </div>
  );
}

// Presence/connection transitions in the room must not rebuild the 3D board;
// only an actual board/turn/winner change should re-render the scene.
export default memo(GameScene3D);
