import { VehicleCardComponent } from '../../components/vehicle-card/vehicle-card.component';
import { vehicleImageUrl, recoverVehicleImage, cleanVehicleLabel } from '../../models/car/vehicle-display';
import { Component, inject, OnInit, DestroyRef, signal, afterNextRender } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CarService } from '../../services/car/car.service';
import { Car } from '../../models/car/car';

interface ModelSlider { modelIds:number[]; key: string; modelId?: number; companyId?: number; title: string; company: string; cars: Car[]; }

@Component({selector:'app-home',templateUrl:'./home.component.html',styleUrls:['./home.component.css'],standalone:true,imports:[CommonModule,RouterLink,VehicleCardComponent]})
export class HomeComponent implements OnInit {
  readonly cleanVehicleLabel = cleanVehicleLabel;
  readonly image = vehicleImageUrl;
  readonly recover = recoverVehicleImage;
  private readonly service = inject(CarService);
  private readonly destroyRef = inject(DestroyRef);
  readonly markets = [
    {key:'domestic' as const,title:'خودروهای ایرانی',cars:signal<Car[]>([]),groups:signal<ModelSlider[]>([]),loading:signal(true),error:signal(false)},
    {key:'foreign' as const,title:'خودروهای خارجی',cars:signal<Car[]>([]),groups:signal<ModelSlider[]>([]),loading:signal(true),error:signal(false)}
  ];
  constructor(){afterNextRender(()=>this.markets.forEach(m=>this.load(m)));}
  ngOnInit():void {}
  load(m: typeof this.markets[number]):void {
    m.loading.set(true);m.error.set(false);
    this.service.getFamilies(m.key).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next:families=>{
        const groups= [...families].sort((a,b)=>b.count-a.count || a.title.localeCompare(b.title,'fa')).slice(0,4)
          .map(g=>({...g,key:JSON.stringify([g.companyId,g.title])}));
        m.groups.set(groups);m.cars.set(groups.flatMap(g=>g.cars));m.loading.set(false);
      },
      error:()=>{m.error.set(true);m.loading.set(false);}
    });
  }

  slide(track:HTMLElement, direction:number):void {
    const card = track.querySelector<HTMLElement>('app-vehicle-card');
    const gap = Number.parseFloat(getComputedStyle(track).columnGap) || 0;
    const distance = card ? card.getBoundingClientRect().width + gap : track.clientWidth;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollBy({left:direction * distance,behavior:reduced ? 'auto' : 'smooth'});
  }
}
