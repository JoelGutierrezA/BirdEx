import { ChangeDetectionStrategy, Component } from '@angular/core';
import { AdminRealUsers } from './admin-real-users';
@Component({
  selector: 'app-admin-users',
  imports: [AdminRealUsers],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-admin-real-users />`,
})
export class AdminUsers {}
