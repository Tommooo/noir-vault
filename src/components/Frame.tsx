"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { RoundedBox, useTexture } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, type RefObject } from "react";
import * as T from "three";
import { editions } from "./catalog";
type Props = {
  point: RefObject<{ x: number; y: number }>;
  active: boolean;
  ready: (v: boolean) => void;
};
function grain(material: T.WebGLProgramParametersWithUniforms) {
  material.fragmentShader = material.fragmentShader.replace(
    "#include <color_fragment>",
    `
#include <color_fragment>
vec2 wood = vUv;
float along = abs(wood.y-.5) > abs(wood.x-.5) ? wood.y : wood.x;
float grain = sin(1200.*along + 3.*sin(wood.x*15.+wood.y*23.));
diffuseColor.rgb *= 0.8 + .16*grain + .09*sin(5000.*along);
`,
  );
}
function Work({ point, ready }: Props) {
  const group = useRef<T.Group>(null!),
    light = useRef<T.SpotLight>(null!);
  const map = useTexture(editions[0].src, (texture) => {
    texture.colorSpace = T.SRGBColorSpace;
  });
  const { gl, viewport } = useThree();
  const shader = useRef<T.ShaderMaterial>(null!);
  const uniforms = useMemo(
    () => ({ art: { value: map }, aim: { value: new T.Vector2() } }),
    [map],
  );
  const seen = useRef(false);
  useEffect(() => {
    const canvas = gl.domElement;
    function lost() {
      seen.current = false;
      ready(false);
    }
    canvas.addEventListener("webglcontextlost", lost);
    return () => canvas.removeEventListener("webglcontextlost", lost);
  }, [gl, ready]);
  const phase = useRef(0);
  useFrame((_, dt) => {
    const p = point.current,
      g = group.current;
    const k = 1 - Math.exp(-dt * 6);
    g.rotation.y += (-0.11 + p.x * 0.26 - g.rotation.y) * k;
    g.rotation.x += (0.025 + p.y * 0.14 - g.rotation.x) * k;
    phase.current += Math.min(dt, 0.05);
    g.position.y = 0.025 * Math.sin(phase.current * 0.85);
    const a = shader.current.uniforms.aim.value as T.Vector2;
    a.x += (p.x - a.x) * k;
    a.y += (p.y - a.y) * k;
    light.current.position.set(3 * a.x, 2 - 2 * a.y, 3);
  });
  return (
    <>
      <ambientLight intensity={0.55} />
      <spotLight
        ref={light}
        intensity={90}
        angle={1.1}
        penumbra={0.85}
        color="#ffefd6"
      />
      <directionalLight position={[-4, 2, 1]} intensity={2} />
      <group
        ref={group}
        scale={Math.min(viewport.width / 2.55, viewport.height / 3.6)}
      >
        <RoundedBox args={[2.18, 3.18, 0.14]} radius={0.025} smoothness={3}>
          <meshStandardMaterial
            defines={{ USE_UV: 1 }}
            onBeforeCompile={grain}
            color="#201e1c"
            roughness={0.39}
          />
        </RoundedBox>
        <RoundedBox
          args={[2.035, 3.035, 0.04]}
          position-z={0.065}
          radius={0.012}
        >
          <meshStandardMaterial
            color="#b99a5a"
            metalness={0.55}
            roughness={0.32}
          />
        </RoundedBox>
        <mesh
          position-z={0.09}
          onAfterRender={() => {
            if (!seen.current && !gl.getContext().isContextLost()) {
              seen.current = true;
              queueMicrotask(() => ready(true));
            }
          }}
        >
          <planeGeometry args={[2, 3]} />
          <shaderMaterial
            ref={shader}
            uniforms={uniforms}
            vertexShader={`
varying vec2 v;
void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`}
            fragmentShader={`
varying vec2 v;
uniform sampler2D art;
uniform vec2 aim;
void main(){
 vec3 c=texture2D(art,v).rgb;
 float gold=smoothstep(.035,.26,c.r-c.b)*smoothstep(.02,.17,c.g);
 float d=v.x+.39*v.y-.68-.55*aim.x+.22*aim.y;
 float fleck=fract(sin(dot(floor(v*vec2(930.,1395.)),vec2(12.9898,78.233)))*43758.54);
 c+=gold*vec3(1.,.76,.32)*exp(-52.*d*d)*(.13+.55*fleck);
 float r=d-.3;
 c+=vec3(.065,.069,.075)*(exp(-24.*r*r)+.35*exp(-900.*r*r));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`}
          />
        </mesh>
      </group>
    </>
  );
}
export default function Frame(props: Props) {
  return (
    <Canvas
      aria-hidden="true"
      camera={{ position: [0, 0, 6], fov: 34 }}
      dpr={[1, 1.65]}
      frameloop={props.active ? "always" : "never"}
      gl={{ alpha: true, antialias: true }}
      fallback={null}
    >
      <Suspense fallback={null}>
        <Work {...props} />
      </Suspense>
    </Canvas>
  );
}
