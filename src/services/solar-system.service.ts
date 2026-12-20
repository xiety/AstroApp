import { Service, signal, computed, inject } from '@angular/core';
import { AstronomyService } from './astronomy.service';
import { MS_PER_DAY } from '../types';

@Service()
export class SolarSystemService {
  private readonly astronomyService = inject(AstronomyService);

  private readonly DAYS_PER_YEAR = 365.25;
  private readonly REALTIME_MS_PER_YEAR = 3000;

  readonly availableBodies = this.astronomyService.availableBodies;
  readonly maxSchematicRadius = this.astronomyService.maxSchematicRadius;

  private readonly INITIAL_START_DATE = new Date(Date.UTC(1970, 0, 1));
  private readonly INITIAL_END_DATE = (() => {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  })();

  readonly startDate = signal<Date>(this.INITIAL_START_DATE);
  readonly endDate = signal<Date>(this.INITIAL_END_DATE);

  readonly currentDate = signal<Date>(new Date(this.INITIAL_START_DATE.getTime()));

  readonly selectedCenter = signal<string>('Earth');
  readonly isHeliocentric = signal<boolean>(false);
  readonly showOrbits = signal<boolean>(false);
  readonly showTrails = signal<boolean>(true);
  readonly showRetrograde = signal<boolean>(true);
  readonly showLabels = signal<boolean>(true);
  readonly showStars = signal<boolean>(true);

  readonly alignEcliptic = signal<boolean>(true);

  readonly isPlaying = signal<boolean>(false);
  readonly simulationSpeed = signal<number>(1);

  readonly totalDays = computed(() => {
    const start = this.startDate().getTime();
    const end = this.endDate().getTime();
    return Math.floor((end - start) / MS_PER_DAY);
  });

  readonly daysElapsed = computed(() => {
    const start = this.startDate().getTime();
    const current = this.currentDate().getTime();
    return (current - start) / MS_PER_DAY;
  });

  readonly focusIndex = computed(() => {
    const name = this.selectedCenter();
    const idx = this.astronomyService.bodies.findIndex(b => b.name === name);
    return idx === -1 ? 0 : idx;
  });

  readonly state = computed(() => {
    return this.astronomyService.computeState(
      this.currentDate(),
      this.focusIndex(),
      this.isHeliocentric(),
      this.showTrails(),
      this.alignEcliptic()
    );
  });


  togglePlay() {
    this.isPlaying.update(v => !v);
  }

  setSpeed(speed: number) {
    this.simulationSpeed.set(speed);
  }

  setCenter(name: string) {
    this.selectedCenter.set(name);
  }

  toggleHeliocentric() {
    this.isHeliocentric.update(v => !v);
  }

  toggleOrbits() {
    this.showOrbits.update(v => !v);
  }

  toggleTrails() {
    this.showTrails.update(v => !v);
  }

  toggleRetrograde() {
    this.showRetrograde.update(v => !v);
  }

  toggleLabels() {
    this.showLabels.update(v => !v);
  }

  toggleStars() {
    this.showStars.update(v => !v);
  }

  toggleAlignEcliptic() {
    this.alignEcliptic.update(v => !v);
  }

  setStartDate(d: Date) {
    if (d.getTime() > this.endDate().getTime()) {
      this.endDate.set(d);
    }

    this.startDate.set(d);

    if (this.currentDate().getTime() < d.getTime()) {
      this.currentDate.set(d);
    }
  }

  setEndDate(d: Date) {
    if (d.getTime() < this.startDate().getTime()) {
      this.startDate.set(d);
    }

    this.endDate.set(d);

    if (this.currentDate().getTime() > d.getTime()) {
      this.currentDate.set(d);
    }
  }

  setCurrentDate(d: Date) {
    const startMs = this.startDate().getTime();
    const endMs = this.endDate().getTime();
    const clampedMs = Math.min(Math.max(d.getTime(), startMs), endMs);
    this.currentDate.set(new Date(clampedMs));
  }

  setDaysElapsed(days: number) {
    const startMs = this.startDate().getTime();
    const targetMs = startMs + (days * MS_PER_DAY);
    const endMs = this.endDate().getTime();

    const clampedMs = Math.min(Math.max(targetMs, startMs), endMs);
    this.currentDate.set(new Date(clampedMs));
  }

  tick(deltaMs: number) {
    if (!this.isPlaying() || deltaMs <= 0) return;

    const clampedDelta = Math.min(deltaMs, 100);
    const daysPerMs = (this.DAYS_PER_YEAR / this.REALTIME_MS_PER_YEAR) * this.simulationSpeed();
    const simMsToAdd = clampedDelta * daysPerMs * MS_PER_DAY;

    const nextTime = this.currentDate().getTime() + simMsToAdd;
    const endTime = this.endDate().getTime();
    const startTime = this.startDate().getTime();

    if (nextTime > endTime) {
      this.currentDate.set(new Date(startTime));
    } else {
      this.currentDate.set(new Date(nextTime));
    }
  }
}
