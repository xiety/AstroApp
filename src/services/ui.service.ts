import { Service, signal } from '@angular/core';

export type SidebarState = 'auto' | 'open' | 'closed';

@Service()
export class UiService {
  readonly sidebarState = signal<SidebarState>('auto');

  closeSidebar() {
    this.sidebarState.set('closed');
  }

  openSidebar() {
    this.sidebarState.set('open');
  }
}
