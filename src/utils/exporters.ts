import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { BlueprintProject } from '../types/blueprint';

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportProjectJSON(project: BlueprintProject) {
  const json = JSON.stringify(project, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const safeName = project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  downloadBlob(blob, `${safeName}-blueprint.json`);
}

export function exportBlueprintSVG(svgElement: SVGSVGElement | null, projectName: string) {
  if (!svgElement) return;
  const serializer = new XMLSerializer();
  const source = serializer.serializeToString(svgElement);
  const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
  const safeName = projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  downloadBlob(blob, `${safeName}-2d-blueprint.svg`);
}

export function exportBlueprintPNG(svgElement: SVGSVGElement | null, projectName: string) {
  if (!svgElement) return;
  const serializer = new XMLSerializer();
  const source = serializer.serializeToString(svgElement);
  const svgBlob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    const rect = svgElement.getBoundingClientRect();
    const scale = 2;
    canvas.width = Math.max(1200, Math.round(rect.width * scale));
    canvas.height = Math.max(800, Math.round(rect.height * scale));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((pngBlob) => {
        if (pngBlob) {
          const safeName = projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
          downloadBlob(pngBlob, `${safeName}-2d-blueprint.png`);
        }
      }, 'image/png');
    }
    URL.revokeObjectURL(url);
  };
  img.src = url;
}

export function exportSceneGLB(group: THREE.Object3D | null, projectName: string) {
  if (!group) return;
  const exporter = new GLTFExporter();
  exporter.parse(
    group,
    (result) => {
      if (result instanceof ArrayBuffer) {
        const blob = new Blob([result], { type: 'model/gltf-binary' });
        const safeName = projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        downloadBlob(blob, `${safeName}-3d-model.glb`);
      }
    },
    (error) => {
      console.error('GLB export failed:', error);
    },
    { binary: true }
  );
}
