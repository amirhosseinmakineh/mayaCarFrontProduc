import { Routes, CanActivateFn, Router } from "@angular/router";
import { inject } from "@angular/core";
import { AuthService } from "./services/auth/auth-service";
import { LivePriceComponent } from './components/live-price/live-price.component';

export const registeredUserGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  return auth.getToken() ? true : inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

export const adminGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.getToken() && auth.hasRole("Admin")
    ? true : router.createUrlTree(["/login"], { queryParams: { returnUrl: state.url } });
};
import { CatalogComponent } from "./components/admin/catalog/catalog.component";
import { TelegramRawMessagesComponent } from "./components/admin/telegramRawMessages/telegramRawMessages.component";
import { TelegramManagementComponent } from "./components/admin/telegramManagement/telegramManagement.component";
import { RegisterComponent } from "./components/register/register.component";
import { LoginComponent } from "./components/login/login.component";
import { AdminDashboardComponent } from "./components/adminDashboard/adminDashboard.component";
import { UserManagementComponent } from "./components/admin/userManagement/userManagement.component";
import { CarManagmentComponent } from './components/admin/carManagment/carManagment.component';
import { HomeComponent } from "./pages/home/home.component";
import { CompanyComponent } from "./components/admin/company/company.component";
import { CarModelComponent } from "./components/admin/carModel/carModel.component";
import { TipComponent } from "./components/admin/tip/tip.component";
import { OrderComponent } from "./components/admin/order/order.component";
import { OrderItemComponent } from "./components/admin/orderItem/orderItem.component";
import { CarListComponent } from "./components/carList/carList.component";
import { UserPannelComponent } from "./components/userPannel/userPannel/userPannel.component";
import { InstallmentComponent } from "./components/installment/installment.component";
import { CardetailComponent } from "./components/cardetail/cardetail.component";
import { AboutUsComponent } from "./pages/about-us/about-us.component";
import { ContactUsComponent } from "./pages/contact-us/contact-us.component";

import { ScanLabComponent } from "./components/admin/scanLab/scanLab.component";
export const routes: Routes = [
  { path: 'register', component: RegisterComponent },
  { path: '', component: HomeComponent },
  { path: 'about-us', component: AboutUsComponent },
  { path: 'contact-us', component: ContactUsComponent },
  {path : 'login',component : LoginComponent},
   {
    path: 'adminDashboard',
    canActivate: [adminGuard],
    canActivateChild: [adminGuard],
    component: AdminDashboardComponent,
    children: [
      { path: 'userManagment', component: UserManagementComponent },
      { path: '', redirectTo: 'userManagment', pathMatch: 'full' },
      {path : 'carManagement',component:CarManagmentComponent},
      {path: 'catalog', component: CatalogComponent},
      {path : 'company',component : CompanyComponent},
      {path : 'model',component:CarModelComponent},
      {path : 'tip', component:TipComponent},
      {path : 'order',component:OrderComponent},
      {path: 'telegram', component: TelegramManagementComponent},
      {path: 'telegram-messages', component: TelegramRawMessagesComponent},
      {path: 'scan-lab', component: ScanLabComponent},
      {path : 'orderItem',component:OrderItemComponent}
    ],
  },
   {path : 'carList',component : CarListComponent},
    {path:'userPannel', component:UserPannelComponent},
    {path:'installment',component:InstallmentComponent},
    {path:'live-price',component:LivePriceComponent,canActivate:[registeredUserGuard]},
  { path: 'carDetail/:carId', component: CardetailComponent },

];
