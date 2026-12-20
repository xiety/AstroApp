import { Component, signal, computed, ElementRef, viewChild, afterNextRender, inject, DestroyRef, effect } from '@angular/core';
import * as d3 from 'd3';
import { SolarSystemService } from '../services/solar-system.service';
import { StarBackgroundRenderer } from '../renderers/star-background.renderer';
import { OrbitRenderer } from '../renderers/orbit.renderer';
import { TrailRenderer } from '../renderers/trail.renderer';
import { PlanetRenderer } from '../renderers/planet.renderer';
import { LabelRenderer } from '../renderers/label.renderer';

@Component({
  selector: 'app-solar-system',
  templateUrl: './solar-system.component.html',
  styleUrl: './solar-system.component.css'
})
export class SolarSystemComponent {
  readonly solarService = inject(SolarSystemService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly starRenderer = inject(StarBackgroundRenderer);
  private readonly orbitRenderer = inject(OrbitRenderer);
  private readonly trailRenderer = inject(TrailRenderer);
  private readonly planetRenderer = inject(PlanetRenderer);
  private readonly labelRenderer = inject(LabelRenderer);

  readonly canvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('mainCanvas');
  readonly wrapperRef = viewChild.required<ElementRef<HTMLDivElement>>('canvasWrapper');

  readonly hoveredBody = signal<string | null>(null);

  readonly zoom = signal<d3.ZoomTransform>(d3.zoomIdentity);
  private readonly canvasSize = signal({ width: 0, height: 0 });

  readonly cursorStyle = computed(() => {
    return this.hoveredBody() ? 'pointer' : 'default';
  });

  private d3ZoomBehavior: d3.ZoomBehavior<HTMLDivElement, unknown> | null = null;
  private d3Selection: d3.Selection<HTMLDivElement, unknown, null, undefined> | null = null;

  private animationFrameId: number | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private lastTime = 0;

  constructor() {
    afterNextRender(() => {
      this.initZoomBehavior();
      this.handleResize();
      this.startLoop();

      const wrapper = this.wrapperRef().nativeElement;
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(wrapper);
    });

    effect(() => {
      this.renderCurrentScene();
    });

    this.destroyRef.onDestroy(() => {
      this.stopLoop();
      this.resizeObserver?.disconnect();
      this.d3Selection?.on('.zoom', null);
    });
  }

  onCanvasMouseMove(event: MouseEvent) {
    const canvas = this.canvasRef().nativeElement;
    const rect = canvas.getBoundingClientRect();
    const mouseX = event.clientX - rect.left;
    const mouseY = event.clientY - rect.top;

    const currentZoom = this.zoom();
    const k = currentZoom.k;
    const tx = currentZoom.x;
    const ty = currentZoom.y;

    const worldX = (mouseX - tx) / k;
    const worldY = (mouseY - ty) / k;

    const state = this.solarService.state();

    const foundName = this.planetRenderer.getHitBody(
      state.planets,
      worldX,
      worldY,
      k
    );

    if (this.hoveredBody() !== foundName) {
      this.hoveredBody.set(foundName);
    }
  }

  onCanvasClick() {
    const hovered = this.hoveredBody();
    if (hovered) {
      this.solarService.setCenter(hovered);
    }
  }

  onCanvasLeave() {
    this.hoveredBody.set(null);
  }

  private startLoop() {
    if (this.animationFrameId !== null) return;
    this.lastTime = performance.now();

    const loop = (time: number) => {
      const delta = time - this.lastTime;
      this.lastTime = time;

      this.solarService.tick(delta);

      this.animationFrameId = requestAnimationFrame(loop);
    };

    this.animationFrameId = requestAnimationFrame(loop);
  }

  private stopLoop() {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  private initZoomBehavior() {
    const wrapper = this.wrapperRef().nativeElement;

    this.d3ZoomBehavior = d3.zoom<HTMLDivElement, unknown>()
      .scaleExtent([0.05, 50])
      .on('zoom', (event) => {
        this.zoom.set(event.transform);
      });

    this.d3Selection = d3.select(wrapper);
    this.d3Selection.call(this.d3ZoomBehavior);
  }

  private handleResize() {
    const wrapper = this.wrapperRef().nativeElement;
    const { width, height } = wrapper.getBoundingClientRect();

    if (width === 0 || height === 0) return;

    const canvas = this.canvasRef().nativeElement;
    const dpr = window.devicePixelRatio || 1;
    const targetW = Math.round(width * dpr);
    const targetH = Math.round(height * dpr);

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const currentSize = this.canvasSize();
    if (currentSize.width !== targetW || currentSize.height !== targetH) {
      this.canvasSize.set({ width: targetW, height: targetH });
    }

    this.starRenderer.resize();
    this.resetZoom(width, height);
    this.renderCurrentScene();
  }

  private resetZoom(w: number, h: number) {
    if (!this.d3Selection || !this.d3ZoomBehavior) return;

    const maxR = this.solarService.maxSchematicRadius;
    const sceneDiameter = maxR * 2.2;

    const scale = Math.max(0.05, Math.min(50, Math.min(w / sceneDiameter, h / sceneDiameter)));
    const transform = d3.zoomIdentity
      .translate(w / 2, h / 2)
      .scale(scale);

    this.d3Selection.call(this.d3ZoomBehavior.transform, transform);
  }

  private renderCurrentScene() {
    const size = this.canvasSize();
    if (size.width === 0 || size.height === 0) return;

    const canvas = this.canvasRef().nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const state = this.solarService.state();
    const zoom = this.zoom();
    const hoveredBody = this.hoveredBody();
    const dpr = window.devicePixelRatio || 1;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (this.solarService.showStars()) {
      this.starRenderer.draw(ctx, canvas.width, canvas.height, zoom);
    }

    ctx.scale(dpr, dpr);
    ctx.translate(zoom.x, zoom.y);
    ctx.scale(zoom.k, zoom.k);

    if (this.solarService.showOrbits()) {
      this.orbitRenderer.draw(ctx, state.orbits, zoom);
    }

    if (this.solarService.showTrails()) {
      this.trailRenderer.draw(ctx, state.planets, zoom);
    }

    this.planetRenderer.draw(
      ctx,
      state.planets,
      zoom,
      hoveredBody,
      this.solarService.showRetrograde()
    );

    if (this.solarService.showLabels()) {
      this.labelRenderer.draw(
        ctx,
        state.planets,
        zoom,
        hoveredBody
      );
    }
  }
}
