import * as React from 'react';
import { useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { Points, PointMaterial } from '@react-three/drei';
import type { StarFieldProps } from './types';

function Stars({ count = 5000, speed = 0.5, depth = 50, size = 0.005, color = '#ffffff' }: StarFieldProps) {
    const ref = useRef<THREE.Points>(null!);

    const [positions] = useState(() => {
        const arr = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            const r = depth * Math.cbrt(Math.random());
            const theta = Math.random() * 2 * Math.PI;
            const phi = Math.acos(2 * Math.random() - 1);

            arr[i * 3] = r * Math.sin(phi) * Math.cos(theta); // x
            arr[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta); // y
            arr[i * 3 + 2] = r * Math.cos(phi); // z
        }
        return arr;
    });

    useFrame((state, delta) => {
        if (ref.current) {
            ref.current.rotation.x -= delta / 10 * speed;
            ref.current.rotation.y -= delta / 15 * speed;
        }
    });

    return (
        <group rotation={[0, 0, Math.PI / 4]}>
            <Points ref={ref} positions={positions} stride={3} frustumCulled={false}>
                <PointMaterial
                    transparent
                    color={color}
                    size={size}
                    sizeAttenuation={true}
                    depthWrite={false}
                />
            </Points>
        </group>
    );
}

/**
 * StarField - Animated 3D star background
 * Wraps Stars in its own Canvas for standalone use
 */
export default function StarField(props: StarFieldProps) {
    return (
        <div className="absolute inset-0 w-full h-full -z-10 bg-black">
            <Canvas camera={{ position: [0, 0, 1] }}>
                <Stars {...props} />
            </Canvas>
        </div>
    );
}

export { Stars };
