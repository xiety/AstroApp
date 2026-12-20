import { Component, inject } from '@angular/core';
import { SolarSystemService } from '../services/solar-system.service';
import { UiService } from '../services/ui.service';

@Component({
  selector: 'app-sidebar',
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.css',
  host: {
    '[class]': '"state-" + uiService.sidebarState()'
  }
})
export class SidebarComponent {
  readonly solarService = inject(SolarSystemService);
  readonly uiService = inject(UiService);

  onCenterClick(name: string) {
    this.solarService.setCenter(name);
  }
}
