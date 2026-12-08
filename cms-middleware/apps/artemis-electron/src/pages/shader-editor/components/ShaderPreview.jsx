/**
 * Shader Preview - WebGL Preview Canvas
 * Real-time shader preview with Three.js
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

export default function ShaderPreview({ shaderCode, shape = 'plane' }) {
  const containerRef = useRef(null);
  const rendererRef = useRef(null);
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const meshRef = useRef(null);
  const materialRef = useRef(null);
  const [error, setError] = useState(null);

  // Initialize Three.js scene
  useEffect(() => {
    if (!containerRef.current) return;

    const container = containerRef.current;
    const width = container.clientWidth;
    const height = container.clientHeight;

    // Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0f172a); // slate-900
    sceneRef.current = scene;

    // Camera
    const camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 1000);
    camera.position.z = 2;
    cameraRef.current = camera;

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(window.devicePixelRatio);
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Geometry based on shape
    let geometry;
    switch (shape) {
      case 'sphere':
        geometry = new THREE.SphereGeometry(1, 32, 32);
        break;
      case 'cube':
        geometry = new THREE.BoxGeometry(1, 1, 1);
        break;
      case 'plane':
      default:
        geometry = new THREE.PlaneGeometry(2, 2);
        break;
    }

    // Default material
    const material = new THREE.MeshBasicMaterial({
      color: 0x8b5cf6, // purple-500
      wireframe: false,
    });
    materialRef.current = material;

    // Mesh
    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);
    meshRef.current = mesh;

    // Animation loop
    let animationId;
    const animate = () => {
      animationId = requestAnimationFrame(animate);
      
      // Rotate mesh
      if (meshRef.current) {
        meshRef.current.rotation.x += 0.005;
        meshRef.current.rotation.y += 0.01;
      }

      renderer.render(scene, camera);
    };
    animate();

    // Cleanup
    return () => {
      cancelAnimationFrame(animationId);
      renderer.dispose();
      geometry.dispose();
      material.dispose();
      container.removeChild(renderer.domElement);
    };
  }, [shape]);

  // Update shader when code changes
  useEffect(() => {
    if (!shaderCode || !meshRef.current || shaderCode.trim() === '') {
      // No shader code yet - use default material
      return;
    }

    try {
      // Parse shader code to extract vertex and fragment shaders
      const vertexMatch = shaderCode.match(/\/\/ Vertex Shader\n([\s\S]*?)(?=\/\/ Fragment Shader|$)/);
      const fragmentMatch = shaderCode.match(/\/\/ Fragment Shader\n([\s\S]*?)$/);

      if (!vertexMatch || !fragmentMatch) {
        // Invalid format but don't show error - just use default
        setError(null);
        return;
      }

      const vertexShader = vertexMatch[1].trim();
      const fragmentShader = fragmentMatch[1].trim();

      if (!vertexShader || !fragmentShader) {
        setError(null);
        return;
      }

      // Create shader material
      const material = new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          time: { value: 0 },
          resolution: { value: new THREE.Vector2(512, 512) },
        },
      });

      // Update mesh material
      if (materialRef.current) {
        materialRef.current.dispose();
      }
      meshRef.current.material = material;
      materialRef.current = material;

      setError(null);

      // Animate uniforms
      const startTime = Date.now();
      const updateUniforms = () => {
        if (material.uniforms.time) {
          material.uniforms.time.value = (Date.now() - startTime) / 1000;
        }
        requestAnimationFrame(updateUniforms);
      };
      updateUniforms();

    } catch (err) {
      console.error('Shader error:', err);
      setError(err.message);
    }
  }, [shaderCode]);

  return (
    <div className="relative w-full h-full bg-slate-900">
      <div ref={containerRef} className="w-full h-full" />
      
      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900/90 p-4">
          <div className="bg-red-500/20 border border-red-500 rounded-lg p-4 max-w-sm">
            <p className="text-xs text-red-300 font-mono">{error}</p>
          </div>
        </div>
      )}

      {!shaderCode && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center text-slate-500">
            <p className="text-sm">No shader compiled yet</p>
            <p className="text-xs mt-1">Add nodes to see preview</p>
          </div>
        </div>
      )}
    </div>
  );
}
