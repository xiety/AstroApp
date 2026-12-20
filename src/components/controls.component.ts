import { Component, inject } from '@angular/core';
import { SolarSystemService } from '../services/solar-system.service';
import { DateInputComponent } from './date-input.component';
import { TimeSliderComponent } from './time-slider.component';

@Component({
  selector: 'app-controls',
  imports: [DateInputComponent, TimeSliderComponent],
  templateUrl: './controls.component.html',
  styleUrl: './controls.component.css'
})
export class ControlsComponent {
  readonly solarService = inject(SolarSystemService);

  readonly SPEED_OPTIONS = [0.1, 0.5, 1, 2, 5];
}
