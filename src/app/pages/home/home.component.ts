import { Component, inject, OnInit, DestroyRef, signal, afterNextRender } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CarService } from '../../services/car/car.service';
import { Car } from '../../models/car/car';

@Component({selector:'app-home',templateUrl:'./home.component.html',styleUrls:['./home.component.css'],standalone:true,imports:[CommonModule,RouterLink]})
export class HomeComponent implements OnInit {
  private readonly service = inject(CarService);
  private readonly destroyRef = inject(DestroyRef);
  readonly markets = [
    {key:'domestic' as const,title:'خودروهای ایرانی',cars:signal<Car[]>([]),loading:signal(true),error:signal(false)},
    {key:'foreign' as const,title:'خودروهای خارجی',cars:signal<Car[]>([]),loading:signal(true),error:signal(false)}
  ];
  constructor(){afterNextRender(()=>this.markets.forEach(m=>this.load(m)));}
  ngOnInit():void {}
  load(m: typeof this.markets[number]):void {
    m.loading.set(true);m.error.set(false);
    this.service.getAllCarsWithFilter({pageSize:3,pageNumber:0,company:''},m.key).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next:r=>{m.cars.set(r.items ?? []);m.loading.set(false);},
      error:()=>{m.error.set(true);m.loading.set(false);}
    });
  }
  image(car:Car):string {
    try {const value=car.imageName?.trim() || car.details?.imageUrl?.trim();if(!value)return '/assets/images/car-placeholder.svg';const url=new URL(value,'https://api.mayakhodro.com');return ['https:','http:'].includes(url.protocol)?url.href:'/assets/images/car-placeholder.svg';}catch{return '/assets/images/car-placeholder.svg';}
  }
  recover(event:Event):void {
    const img = event.currentTarget as HTMLImageElement;
    const source = img.getAttribute('src');
    const placeholder = '/assets/images/car-placeholder.svg';
    if (!source || source === placeholder) return;
    try {
      const url = new URL(source, 'https://api.mayakhodro.com');
      if (url.origin === 'https://api.mayakhodro.com' && source.startsWith('https://api.mayakhodro.com/') && url.pathname.startsWith('/images/cars/')) {
        img.src = url.pathname + url.search;
        return;
      }
    } catch { /* Invalid source: use local placeholder. */ }
    img.src = placeholder;
  }
}
