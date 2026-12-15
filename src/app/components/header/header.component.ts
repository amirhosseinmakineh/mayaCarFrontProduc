import { Component, inject, OnInit, effect, signal } from '@angular/core';
import { Router, NavigationEnd, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth/auth-service';
import { filter } from 'rxjs/operators';
import { CommonModule } from '@angular/common';
import { CarService, CarFamily } from '../../services/car/car.service';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-header',
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.css'],
  standalone:true,
  imports: [CommonModule, FormsModule, RouterLink]
})
export class HeaderComponent implements OnInit {
  private router = inject(Router);
  private authService = inject(AuthService);

  private cars = inject(CarService);
  familyMenu = signal<'domestic'|'foreign'|null>(null);
  families = signal<CarFamily[]>([]);
  familyError = signal(false);
  familyLoading = signal(false);
  openFamilies(category:'domestic'|'foreign'){
    if(this.familyMenu()===category){this.familyMenu.set(null);return;}
    this.familyMenu.set(category);this.families.set([]);this.familyLoading.set(true);this.familyError.set(false);
    this.cars.getFamilies(category).subscribe({next:rows=>{if(this.familyMenu()===category){this.families.set(rows);this.familyLoading.set(false);}},error:()=>{if(this.familyMenu()===category){this.familyError.set(true);this.familyLoading.set(false);}}});
  }
  menuOpen = false;
  public finalPrice: number = 0;
  public isLogin: boolean = false;
  public fullName: string = '';

  // این متغیر برای مخفی کردن هدر در داشبوردهاست
  public showHeader: boolean = true;

constructor() {
  effect(() => { this.authService.getClaims(); this.getUserInfo(); });
  this.router.events.pipe(
    filter(event => event instanceof NavigationEnd)
  ).subscribe((event: any) => {
    // مخفی/نمایش هدر
    this.showHeader = !event.url.includes('userPannel') &&
                      !event.url.includes('adminDashboard');
    // مهم: بستن منو موقع تغییر روت
    this.menuOpen = false;this.familyMenu.set(null);
  });
}
  ngOnInit() {
    this.getUserInfo();
  }

  onGetToRegister() {
    this.router.navigate(['/register']);
  }

  onGetToLogin() {
    this.router.navigate(['/login']);
  }

  getUserInfo() {
    const token = this.authService.getToken();
    if (!token) {
      this.isLogin = false;
      return;
    }

    this.isLogin = true;

    try {
      const base64 = token.split('.')[1]
        .replace(/-/g, '+')
        .replace(/_/g, '/');

      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );

      const payload = JSON.parse(jsonPayload);
      this.fullName = `${payload.firstName} ${payload.lastName}`;
    } catch (e) {
      this.isLogin = false;
    }
  }

  logout() {
    this.authService.logout();
    this.isLogin = false;
    this.fullName = '';
    this.router.navigate(['/']);
  }
}
