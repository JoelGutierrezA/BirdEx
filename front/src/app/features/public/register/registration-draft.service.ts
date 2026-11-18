import { Injectable } from '@angular/core';
/** Solo nombre/correo en memoria al leer documentos; nunca credenciales ni confirmaciones. */
@Injectable({ providedIn: 'root' })
export class RegistrationDraftService {
  private draft: { username: string; email: string } | null = null;
  save(value: { username: string; email: string }): void {
    this.draft = { username: value.username, email: value.email };
  }
  consume(): { username: string; email: string } | null {
    const draft = this.draft;
    this.draft = null;
    return draft;
  }
}
