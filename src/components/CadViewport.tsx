import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { STLExporter } from "three/examples/jsm/exporters/STLExporter.js";
import { Camera, ChevronDown, ChevronUp, Layers, Package, Printer, RotateCcw, Usb } from "lucide-react";
import { CADComponentInfo, CADSpecs, PrintTelemetry } from "../types/cad";
import { buildCADAssembly, disposeObject3D } from "../three/cadModels";
import { downloadComponentStepFile, downloadStepFile } from "../utils/stepExporter";

export interface CadViewportHandle {
  exportSTL: (explodeReset?: boolean) => void;
  exportComponentSTL: (componentId: string) => void;
  exportAllComponentSTLs: () => void;
  exportAssemblySTEP: () => void;
  exportComponentSTEP: (componentId: string) => void;
  resetCamera: () => void;
}

interface CadViewportProps {
  specs: CADSpecs;
  telemetry: PrintTelemetry;
  onTelemetryChange: (telemetry: PrintTelemetry) => void;
  onComponentsChange?: (components: CADComponentInfo[]) => void;
  onAfterPrintDispatch?: () => void;
  onOpenTransferGuide?: () => void;
  onOpenExportPack?: () => void;
}

export const CadViewport = forwardRef<CadViewportHandle, CadViewportProps>(
  function CadViewport(
    {
      specs,
      telemetry,
      onTelemetryChange,
      onComponentsChange,
      onAfterPrintDispatch,
      onOpenTransferGuide,
      onOpenExportPack,
    },
    ref
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [wireframe, setWireframe] = useState(false);
    const [explode, setExplode] = useState(0);
    const [dockOpen, setDockOpen] = useState(true);
    const [contextLost, setContextLost] = useState(false);
    const [printState, setPrintState] = useState<"idle" | "slicing" | "dispatched">("idle");

    const sceneRef = useRef<THREE.Scene | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const controlsRef = useRef<OrbitControls | null>(null);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const assemblyGroupRef = useRef<THREE.Group | null>(null);
    const requestRenderRef = useRef<() => void>(() => {});
    const targetYRef = useRef<number>(30);
    const specsRef = useRef<CADSpecs>(specs);
    specsRef.current = specs;

    useEffect(() => {
      setPrintState("idle");
    }, [specs]);

    const exportSingleObjectSTL = useCallback((targetObj: THREE.Object3D, filename: string) => {
      const exporter = new STLExporter();
      const dataView = exporter.parse(targetObj, { binary: true });
      const bytes = new Uint8Array(dataView.buffer, dataView.byteOffset, dataView.byteLength);
      const blob = new Blob([bytes], { type: "model/stl" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, []);

    const exportSTLFile = useCallback(
      (resetExplodeForExport = true) => {
        let exportGroup = assemblyGroupRef.current;
        let tempBuilt = false;

        if (resetExplodeForExport && explode > 0) {
          const clean = buildCADAssembly(specsRef.current, { wireframe: false, explode: 0 });
          exportGroup = clean.group;
          tempBuilt = true;
        }

        if (!exportGroup) return;
        exportSingleObjectSTL(exportGroup, `yantra_scan3d_${specsRef.current.type}_assembly.stl`);

        if (tempBuilt && exportGroup) {
          disposeObject3D(exportGroup);
        }
      },
      [explode, exportSingleObjectSTL]
    );

    const exportComponentSTL = useCallback(
      (componentId: string) => {
        const clean = buildCADAssembly(specsRef.current, { wireframe: false, explode: 0 });
        const target = clean.group.getObjectByName(componentId);
        if (target) {
          exportSingleObjectSTL(target, `${componentId}.stl`);
        }
        disposeObject3D(clean.group);
      },
      [exportSingleObjectSTL]
    );

    const exportAllComponentSTLs = useCallback(() => {
      const clean = buildCADAssembly(specsRef.current, { wireframe: false, explode: 0 });
      const targets = clean.group.children.filter((c) => Boolean(c.name));
      targets.forEach((child, idx) => {
        window.setTimeout(() => {
          exportSingleObjectSTL(child, `${child.name}.stl`);
          if (idx === targets.length - 1) {
            disposeObject3D(clean.group);
          }
        }, idx * 140);
      });
      if (targets.length === 0) {
        disposeObject3D(clean.group);
      }
    }, [exportSingleObjectSTL]);

    const exportAssemblySTEP = useCallback(() => {
      const clean = buildCADAssembly(specsRef.current, { wireframe: false, explode: 0 });
      downloadStepFile(specsRef.current, clean.telemetry, clean.group);
      disposeObject3D(clean.group);
    }, []);

    const exportComponentSTEP = useCallback((componentId: string) => {
      const clean = buildCADAssembly(specsRef.current, { wireframe: false, explode: 0 });
      downloadComponentStepFile(componentId, specsRef.current, clean.telemetry, clean.group);
      disposeObject3D(clean.group);
    }, []);

    const resetCameraView = useCallback(() => {
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      if (!camera || !controls) return;
      const ty = targetYRef.current;
      camera.position.set(84, ty + 46, 108);
      controls.target.set(0, ty, 0);
      controls.update();
      requestRenderRef.current();
    }, []);

    const captureSnapshotPNG = useCallback(() => {
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const camera = cameraRef.current;
      if (!renderer || !scene || !camera) return;
      renderer.render(scene, camera);
      const dataUrl = renderer.domElement.toDataURL("image/png");
      const anchor = document.createElement("a");
      anchor.href = dataUrl;
      anchor.download = `yantra_scan3d_${specsRef.current.type}_render.png`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        exportSTL: exportSTLFile,
        exportComponentSTL,
        exportAllComponentSTLs,
        exportAssemblySTEP,
        exportComponentSTEP,
        resetCamera: resetCameraView,
      }),
      [
        exportSTLFile,
        exportComponentSTL,
        exportAllComponentSTLs,
        exportAssemblySTEP,
        exportComponentSTEP,
        resetCameraView,
      ]
    );

    // Initialize WebGL Scene once
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = (() => {
        try {
          const probe = document.createElement("canvas").getContext("webgl2");
          if (!probe) return true;
          const ext = probe.getExtension("WEBGL_debug_renderer_info");
          const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
          const gpu = String(probe.getParameter(param));
          probe.getExtension("WEBGL_lose_context")?.loseContext();
          return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
        } catch {
          return true;
        }
      })();

      const width = Math.max(container.clientWidth, 300);
      const height = Math.max(container.clientHeight, 260);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x090d14);
      scene.fog = new THREE.FogExp2(0x090d14, 0.0022);
      sceneRef.current = scene;

      const camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 1200);
      camera.position.set(84, 76, 108);
      cameraRef.current = camera;

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: "high-performance",
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      rendererRef.current = renderer;

      container.appendChild(renderer.domElement);

      const onContextLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const onContextRestored = () => {
        setContextLost(false);
        requestRender();
      };
      renderer.domElement.addEventListener("webglcontextlost", onContextLost);
      renderer.domElement.addEventListener("webglcontextrestored", onContextRestored);

      // Studio reflection environment
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
      scene.environment = envRT.texture;
      roomEnv.dispose();
      pmremGenerator.dispose();

      // Three-point lighting rig
      const hemiLight = new THREE.HemisphereLight(0xcbd5e1, 0x0f172a, 0.55);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.35);
      keyLight.position.set(65, 115, 75);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.camera.near = 10;
      keyLight.shadow.camera.far = 280;
      const d = 80;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.65);
      rimLight.position.set(-70, 50, -65);
      scene.add(rimLight);

      // Build plate & precision millimeter grid
      const plateGeo = new THREE.PlaneGeometry(200, 200);
      plateGeo.rotateX(-Math.PI / 2);
      const plateMat = new THREE.MeshStandardMaterial({
        color: 0x0d131d,
        roughness: 0.88,
        metalness: 0.12,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      });
      const plateMesh = new THREE.Mesh(plateGeo, plateMat);
      plateMesh.position.y = -0.05;
      plateMesh.receiveShadow = true;
      scene.add(plateMesh);

      const grid = new THREE.GridHelper(180, 18, 0x1e293b, 0x131b26);
      grid.position.y = 0.02;
      scene.add(grid);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.07;
      controls.maxPolarAngle = Math.PI * 0.49;
      controls.minDistance = 42;
      controls.maxDistance = 260;
      controls.target.set(0, 30, 0);
      controlsRef.current = controls;

      let frameId = 0;
      let renderBusy = false;
      let renderDirty = false;
      let disposed = false;

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== "function") {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }

      function requestRender() {
        if (disposed) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame(() => {
          if (disposed) return;
          renderDirty = false;
          const needsMore = controls.update();
          renderer.render(scene, camera);
          const done = () => {
            renderBusy = false;
            if (!disposed && (renderDirty || needsMore)) {
              requestRender();
            }
          };
          if (isSoftwareGl) afterDraw(done);
          else done();
        });
      }

      requestRenderRef.current = requestRender;
      controls.addEventListener("change", requestRender);

      const resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const w = Math.max(entry.contentRect.width, 100);
        const h = Math.max(entry.contentRect.height, 100);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      });
      resizeObserver.observe(container);

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        resizeObserver.disconnect();
        controls.removeEventListener("change", requestRender);
        controls.dispose();
        renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
        renderer.domElement.removeEventListener("webglcontextrestored", onContextRestored);

        if (assemblyGroupRef.current) {
          scene.remove(assemblyGroupRef.current);
          disposeObject3D(assemblyGroupRef.current);
          assemblyGroupRef.current = null;
        }

        plateGeo.dispose();
        plateMat.dispose();
        grid.geometry.dispose();
        if (Array.isArray(grid.material)) {
          grid.material.forEach((m) => m.dispose());
        } else {
          grid.material.dispose();
        }
        envRT.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    }, []);

    // Rebuild CAD assembly whenever specs, wireframe, or explode factor changes
    useEffect(() => {
      const scene = sceneRef.current;
      if (!scene) return;

      if (assemblyGroupRef.current) {
        scene.remove(assemblyGroupRef.current);
        disposeObject3D(assemblyGroupRef.current);
        assemblyGroupRef.current = null;
      }

      const built = buildCADAssembly(specs, { wireframe, explode });
      assemblyGroupRef.current = built.group;
      targetYRef.current = built.recommendedTargetY;
      scene.add(built.group);

      if (controlsRef.current) {
        controlsRef.current.target.y = built.recommendedTargetY;
      }

      onTelemetryChange(built.telemetry);
      onComponentsChange?.(built.components);
      requestRenderRef.current();
    }, [specs, wireframe, explode, onTelemetryChange, onComponentsChange]);

    const handleSliceAndPrint = () => {
      if (printState === "slicing") return;
      setPrintState("slicing");
      window.setTimeout(() => {
        exportSTLFile(true);
        setPrintState("dispatched");
        onAfterPrintDispatch?.();
      }, 650);
    };

    const printHours = Math.floor(telemetry.estimatedMinutes / 60);
    const printMins = telemetry.estimatedMinutes % 60;
    const timeLabel = printHours > 0 ? `${printHours}h ${printMins}m` : `${printMins}m`;

    return (
      <div className="flex flex-col h-full bg-[#090d14]">
        <div className="relative flex-1 min-h-0 overflow-hidden">
          {/* Isolated WebGL Canvas Container */}
          <div
            ref={mountRef}
            className="w-full h-full cursor-grab active:cursor-grabbing"
            aria-label="Interactive 3D CAD viewport"
          />

          {contextLost && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#090d14] p-6 text-center z-20">
              <p className="text-sm font-medium text-slate-200">3D WebGL context paused</p>
              <p className="mt-1 text-xs text-slate-400">
                Your browser temporarily reclaimed GPU memory. Reload or export STL directly.
              </p>
            </div>
          )}

          {/* Top Telemetry Strip (No backdrop-blur over WebGL, zero pills) */}
          <div className="pointer-events-none absolute top-3 left-3 right-3 z-10 flex items-start justify-between gap-3">
            <div className="bg-[#0d131d]/92 border border-white/10 rounded-lg px-3 py-2 text-xs leading-relaxed max-w-[85%] sm:max-w-md">
              <div className="font-display font-semibold text-white">{telemetry.partName}</div>
              <div className="font-mono text-[11px] text-cyan-300 tabular-nums">
                {telemetry.specSummary}
              </div>
              <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                {telemetry.boundingMm.x}×{telemetry.boundingMm.z}×{telemetry.boundingMm.y} mm ·{" "}
                {telemetry.volumeCm3} cm³ · {telemetry.weightGrams} g · {timeLabel}
              </div>
              <div
                className={`text-[11px] mt-0.5 ${
                  telemetry.printAdvisory.includes("alert") || telemetry.printAdvisory.includes("Thin-wall")
                    ? "text-amber-300"
                    : "text-emerald-300"
                }`}
              >
                {telemetry.printAdvisory}
              </div>
            </div>

            <div className="hidden sm:block bg-[#0d131d]/92 border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-emerald-300 font-medium whitespace-nowrap shrink-0">
              Universal .STL Ready
            </div>
          </div>

          {/* Collapsible Bottom Viewport Controls Dock */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center">
            <button
              type="button"
              onClick={() => setDockOpen((prev) => !prev)}
              className="mb-1.5 flex items-center gap-1.5 rounded-md bg-[#0d131d]/95 border border-white/10 px-2.5 py-1 text-[11px] text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-cyan-400"
            >
              {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
              <span>{dockOpen ? "Hide View Controls" : "View Controls"}</span>
            </button>

            {dockOpen && (
              <div className="flex items-center gap-3 rounded-xl bg-[#0d131d]/95 border border-white/10 px-3 py-2 shadow-lg">
                <button
                  type="button"
                  onClick={() => setWireframe((w) => !w)}
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    wireframe
                      ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
                      : "text-slate-300 hover:text-white hover:bg-white/5 border border-transparent"
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Wireframe</span>
                </button>

                <label className="flex items-center gap-2 text-xs text-slate-300 whitespace-nowrap shrink-0">
                  <span>Explode</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(explode * 100)}
                    onChange={(e) => setExplode(Number(e.target.value) / 100)}
                    className="w-20 accent-cyan-400 cursor-pointer"
                    aria-label="Exploded view separation"
                  />
                </label>

                <button
                  type="button"
                  onClick={captureSnapshotPNG}
                  className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors whitespace-nowrap shrink-0"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Snapshot</span>
                </button>

                <button
                  type="button"
                  onClick={resetCameraView}
                  className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset View</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Popcorn Mode Auto-Print Dispatch Bar */}
        <div className="border-t border-white/10 bg-[#121822] px-3 sm:px-4 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 shrink-0">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-white truncate">
              Popcorn Mode Auto-Print Dispatch
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {printState === "slicing"
                ? "Checking manifold geometry and exporting water-tight mesh..."
                : printState === "dispatched"
                  ? "STL downloaded. Load in Cura, PrusaSlicer, or Bambu Studio."
                  : `Prepares printable .STL for ${specs.material}`}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenExportPack && (
              <button
                type="button"
                onClick={onOpenExportPack}
                className="flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/15 hover:bg-amber-500/25 px-3 py-2 min-h-[36px] text-xs font-medium text-amber-200 transition-colors whitespace-nowrap shrink-0"
              >
                <Package className="w-3.5 h-3.5 text-amber-300" />
                <span>Parts &amp; .STEP</span>
              </button>
            )}

            {onOpenTransferGuide && (
              <button
                type="button"
                onClick={onOpenTransferGuide}
                className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#161e2b] hover:bg-[#1d2838] px-3 py-2 min-h-[36px] text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                <Usb className="w-3.5 h-3.5 text-cyan-400" />
                <span>Print Guide</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSliceAndPrint}
              disabled={printState === "slicing"}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 min-h-[36px] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                printState === "dispatched"
                  ? "bg-cyan-600 hover:bg-cyan-500 text-white"
                  : "bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-60"
              }`}
            >
              <Printer className="w-3.5 h-3.5" />
              <span>
                {printState === "slicing"
                  ? "Preparing .STL..."
                  : printState === "dispatched"
                    ? "Exported .STL"
                    : "Slice & Print Now"}
              </span>
            </button>
          </div>
        </div>
      </div>
    );
  }
);
