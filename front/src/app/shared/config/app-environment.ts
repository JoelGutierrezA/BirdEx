import { InjectionToken } from '@angular/core';
import { environment } from '../../../environments/environment';

export interface AppEnvironment {
  readonly production: boolean;
  readonly mode: 'demo' | 'real';
  readonly realAuthEnabled?: boolean;
  readonly apiBaseUrl: string;
  readonly supabaseUrl: string;
  readonly supabasePublishableKey: string;
  readonly authRedirectOrigin?: string;
  readonly adminDemoEnabled: boolean;
  readonly demoAccessEnabled?: boolean;
}

export const APP_ENVIRONMENT = new InjectionToken<AppEnvironment>('APP_ENVIRONMENT', {
  providedIn: 'root',
  factory: () => environment,
});
