import { Component, inject, OnInit } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { AuthStore } from './core/state/auth-store';
import { PrimaryNavigation } from './navigation/primary-navigation';
import { toast, NgxSonnerToaster } from 'ngx-sonner';

@Component({
  imports: [RouterOutlet, RouterLink, PrimaryNavigation, NgxSonnerToaster],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App implements OnInit {
  protected readonly toast = toast;
  private readonly authStore = inject(AuthStore);
  private readonly router = inject(Router);

  protected readonly appName = 'Talent Intelligent Platform';
  protected readonly auth = this.authStore.authSession;
  protected readonly isAuthenticated = this.authStore.isAuthenticated;

  ngOnInit(): void {
    void this.authStore.ensureAuthenticated();
  }

  protected login(): void {
    this.authStore.login(this.router.url);
  }

  protected logout(): void {
    this.authStore.logout();
  }
}
