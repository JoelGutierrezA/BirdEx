import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AdminDemoService } from '../../services/admin-demo.service';
import { CatalogService } from '../../../../../shared/catalog/services/catalog.service';
@Component({
  selector: 'app-admin-users',
  imports: [RouterLink],
  templateUrl: './admin-users.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminUsers {
  protected readonly demo = inject(AdminDemoService);
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.paramMap, {
    initialValue: this.route.snapshot.paramMap,
  });
  protected readonly id = computed(() => this.params().get('id'));
  protected readonly user = computed(() => this.demo.users.find((user) => user.id === this.id()));
  private readonly birds = toSignal(inject(CatalogService).allBirds(), { initialValue: [] });
  protected discoveredNames(): string {
    return (
      this.user()
        ?.discoveredBirdIds.map(
          (id) => this.birds().find((bird) => bird.id === id)?.commonName ?? id,
        )
        .join(', ') ?? ''
    );
  }
}
