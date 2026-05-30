import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, useGLTF, useTexture } from '@react-three/drei';
import {
  Box3,
  BufferAttribute,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  SRGBColorSpace,
  Texture,
  Vector3,
  MOUSE,
} from 'three';
import { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { Compass, Pause, Play } from 'lucide-react';
import { ModelProject } from '../../entities/model/types';
import { Button } from '../../shared/ui/Button';
import { Panel } from '../../shared/ui/Panel';

type ViewerPanelProps = {
  project: ModelProject;
  textureUrl?: string;
  refreshToken: number;
};

export function ViewerPanel({ project, textureUrl, refreshToken }: ViewerPanelProps) {
  const [autoRotate, setAutoRotate] = useState(true);
  const [resetToken, setResetToken] = useState(0);
  const resolvedTextureUrl = textureUrl ? withRefreshToken(textureUrl, refreshToken) : undefined;

  return (
    <Panel
      title="3D Preview"
      action={
        <div className="viewer-actions">
          <Button
            icon={autoRotate ? <Pause size={16} /> : <Play size={16} />}
            onClick={() => setAutoRotate((value) => !value)}
            variant={autoRotate ? 'primary' : 'secondary'}
          >
            {autoRotate ? 'Stop rotate' : 'Auto rotate'}
          </Button>
          <Button
            icon={<Compass size={16} />}
            onClick={() => setResetToken((value) => value + 1)}
            variant="secondary"
          >
            Reset view
          </Button>
        </div>
      }
      className="viewer"
    >
      <div className="viewer__canvas">
        <Canvas camera={{ position: [0, 1.75, 3.5], fov: 55, near: 0.001, far: 10000 }} gl={{ antialias: true }}>
          <color attach="background" args={['#17201d']} />
          <ambientLight intensity={0.6} />
          <directionalLight position={[1, 2, 2]} intensity={1.2} />
          <directionalLight position={[-2, 1, -1]} intensity={0.4} />
          <Suspense fallback={null}>
            {project.modelUrl ? (
              resolvedTextureUrl ? (
                <LoadedTexturedModel
                  autoRotate={autoRotate}
                  resetToken={resetToken}
                  url={project.modelUrl}
                  textureUrl={resolvedTextureUrl}
                  axis={project.axis}
                />
              ) : (
                <LoadedModel autoRotate={autoRotate} resetToken={resetToken} url={project.modelUrl} />
              )
            ) : (
              <TexturePreview textureUrl={textureUrl ?? project.textureUrl} refreshToken={refreshToken} />
            )}
          </Suspense>
        </Canvas>
      </div>
      <p className="viewer__hint">Drag to rotate. Right-drag or Shift-drag to move. Wheel to zoom.</p>
    </Panel>
  );
}

function LoadedModel({ url, autoRotate, resetToken }: { url: string; autoRotate: boolean; resetToken: number }) {
  const gltf = useGLTF(url);
  const scene = useMemo(() => prepareModelScene(gltf.scene), [gltf.scene]);
  return <ModelStage autoRotate={autoRotate} resetToken={resetToken} scene={scene} />;
}

function LoadedTexturedModel({
  url,
  textureUrl,
  axis,
  autoRotate,
  resetToken,
}: {
  url: string;
  textureUrl: string;
  axis: ModelProject['axis'];
  autoRotate: boolean;
  resetToken: number;
}) {
  const gltf = useGLTF(url);
  const texture = useTexture(textureUrl);
  const scene = useMemo(() => {
    configureTexture(texture);
    return prepareModelScene(gltf.scene, texture, axis);
  }, [axis, gltf.scene, texture]);

  return <ModelStage autoRotate={autoRotate} resetToken={resetToken} scene={scene} />;
}

function ModelStage({ scene, autoRotate, resetToken }: { scene: Object3D; autoRotate: boolean; resetToken: number }) {
  const groupRef = useRef<Group | null>(null);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();

  useEffect(() => {
    camera.position.set(0, 1.75, 3.5);
    camera.lookAt(0, 0, 0);
    controlsRef.current?.target.set(0, 0, 0);
    controlsRef.current?.update();
  }, [camera, resetToken]);

  useFrame(() => {
    if (autoRotate && groupRef.current) {
      groupRef.current.rotation.y += 0.01;
    }
  });

  return (
    <>
      <group ref={groupRef}>
        <primitive object={scene} />
      </group>
      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.05}
        enablePan
        screenSpacePanning
        minDistance={0.1}
        maxDistance={500}
        mouseButtons={{
          LEFT: MOUSE.ROTATE,
          MIDDLE: MOUSE.DOLLY,
          RIGHT: MOUSE.PAN,
        }}
      />
    </>
  );
}

function TexturePreview({ textureUrl, refreshToken }: { textureUrl?: string; refreshToken: number }) {
  const cacheBustedUrl = textureUrl ? withRefreshToken(textureUrl, refreshToken) : undefined;

  return cacheBustedUrl ? <TextureMesh url={cacheBustedUrl} /> : <FallbackMesh />;
}

function TextureMesh({ url }: { url: string }) {
  const texture = useTexture(url);

  return (
    <mesh rotation={[0.2, -0.55, 0]} scale={1.55}>
      <boxGeometry args={[1.4, 1.4, 1.4]} />
      <meshStandardMaterial map={texture} />
    </mesh>
  );
}

function FallbackMesh() {
  return (
    <mesh rotation={[0.2, -0.55, 0]} scale={1.55}>
      <boxGeometry args={[1.4, 1.4, 1.4]} />
      <meshStandardMaterial color="#f7d57f" roughness={0.55} />
    </mesh>
  );
}

function withRefreshToken(url: string, refreshToken: number) {
  if (url.startsWith('data:')) {
    return url;
  }

  return `${url}${url.includes('?') ? '&' : '?'}r=${refreshToken}`;
}

function prepareModelScene(source: Object3D, texture?: Texture, axis: ModelProject['axis'] = 'front') {
  const scene = source.clone(true);
  const boxBeforeScale = new Box3().setFromObject(scene);
  const sizeBeforeScale = boxBeforeScale.getSize(new Vector3());
  const maxDimension = Math.max(sizeBeforeScale.x, sizeBeforeScale.y, sizeBeforeScale.z) || 1;
  scene.scale.setScalar(2 / maxDimension);

  const boxAfterScale = new Box3().setFromObject(scene);
  const center = boxAfterScale.getCenter(new Vector3());
  scene.position.sub(center);

  if (texture) {
    ensurePlanarUvsForMissingUv(scene, axis);
  }

  scene.traverse((child) => {
    const mesh = child as Mesh;
    if (!mesh.isMesh) return;

    if (texture) {
      mesh.material = new MeshStandardMaterial({
        map: texture,
        side: DoubleSide,
        metalness: 0.1,
        roughness: 0.6,
      });
      mesh.material.needsUpdate = true;
      return;
    }

    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    materials.forEach((material) => {
      if (material) {
        material.side = DoubleSide;
        material.needsUpdate = true;
      }
    });
  });

  return scene;
}

function ensurePlanarUvsForMissingUv(scene: Object3D, axis: ModelProject['axis']) {
  const meshPositions: Array<{ mesh: Mesh; projected: Array<[number, number]> }> = [];
  const allProjected: Array<[number, number]> = [];

  scene.updateMatrixWorld(true);
  scene.traverse((child) => {
    const mesh = child as Mesh;
    if (!mesh.isMesh || hasMeaningfulUv(mesh)) return;
    const position = mesh.geometry.getAttribute('position');
    if (!position) return;

    const projected: Array<[number, number]> = [];
    for (let index = 0; index < position.count; index += 1) {
      const point = new Vector3(position.getX(index), position.getY(index), position.getZ(index));
      mesh.localToWorld(point);
      const pair = projectPointForAxis(point, axis);
      projected.push(pair);
      allProjected.push(pair);
    }
    meshPositions.push({ mesh, projected });
  });

  if (!allProjected.length) return;

  const minX = Math.min(...allProjected.map(([x]) => x));
  const maxX = Math.max(...allProjected.map(([x]) => x));
  const minY = Math.min(...allProjected.map(([, y]) => y));
  const maxY = Math.max(...allProjected.map(([, y]) => y));
  const rangeX = maxX - minX || 1;
  const rangeY = maxY - minY || 1;
  const maxRange = Math.max(rangeX, rangeY);
  const padding = 0.06;
  const scale = (1 - 2 * padding) / maxRange;
  const offsetX = (1 - rangeX * scale) / 2 - minX * scale;
  const offsetY = (1 - rangeY * scale) / 2 - minY * scale;

  for (const { mesh, projected } of meshPositions) {
    const uv = new Float32Array(projected.length * 2);
    projected.forEach(([x, y], index) => {
      const normalizedX = x * scale + offsetX;
      const normalizedY = y * scale + offsetY;
      uv[index * 2] = Math.min(Math.max(normalizedX, 0), 1);
      uv[index * 2 + 1] = Math.min(Math.max(1 - normalizedY, 0), 1);
    });
    const uvAttribute = new BufferAttribute(uv, 2);
    mesh.geometry.setAttribute('uv', uvAttribute);
    uvAttribute.needsUpdate = true;
  }
}

function projectPointForAxis(point: Vector3, axis: ModelProject['axis']): [number, number] {
  if (axis === 'side') return [point.z, -point.y];
  if (axis === 'top') return [point.x, -point.z];
  return [point.x, -point.y];
}

function hasMeaningfulUv(mesh: Mesh) {
  const uv = mesh.geometry.getAttribute('uv');
  if (!uv || uv.count === 0) return false;
  let minU = Number.POSITIVE_INFINITY;
  let maxU = Number.NEGATIVE_INFINITY;
  let minV = Number.POSITIVE_INFINITY;
  let maxV = Number.NEGATIVE_INFINITY;
  for (let index = 0; index < uv.count; index += 1) {
    const u = uv.getX(index);
    const v = uv.getY(index);
    if (!Number.isFinite(u) || !Number.isFinite(v)) return false;
    minU = Math.min(minU, u);
    maxU = Math.max(maxU, u);
    minV = Math.min(minV, v);
    maxV = Math.max(maxV, v);
  }
  return Math.max(maxU - minU, maxV - minV) > 1e-5;
}

function configureTexture(texture: Texture) {
  texture.flipY = false;
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
}
