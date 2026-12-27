import { conditionLabel } from '../../models/car/condition-label';
import { Component, inject, OnInit, DestroyRef, signal, afterNextRender } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CarService } from '../../services/car/car.service';
import { Car } from '../../models/car/car';

interface ModelSlider { modelIds:number[]; key: string; modelId?: number; companyId?: number; title: string; company: string; cars: Car[]; }

@Component({selector:'app-home',templateUrl:'./home.component.html',styleUrls:['./home.component.css'],standalone:true,imports:[CommonModule,RouterLink]})
export class HomeComponent implements OnInit {
  readonly conditionLabel = conditionLabel;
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

  gearboxLabel(car: Car): string {
    // The scan's structured evidence is authoritative, including explicit Unknown.
    switch (car.transmission) {
      case 'Automatic': return 'اتوماتیک';
      case 'Manual': return 'دنده‌ای';
      case 'SingleSpeed': return 'تک‌سرعته برقی';
      case 'Unknown': return 'گیربکس نامشخص';
    }
    // Backward compatibility for responses generated before 21.5.
    // Codes such as V4 do not prove the gearbox.
    const identity = [car.name, car.tipName].filter(Boolean).join(' ')
      .replace(/ي/g, 'ی').replace(/ك/g, 'ک').toLowerCase();
    const automatic = /(?:^|\s)(?:اتومات(?:یک)?|اتو|cvt|dct|automatic|at)(?=\s|$)/i.test(identity);
    const manual = /(?:^|\s)(?:دنده(?:\s*ای)?|دستی|manual|mt)(?=\s|$)/i.test(identity);
    if (automatic === manual) return 'گیربکس نامشخص';
    return automatic ? 'اتوماتیک' : 'دنده‌ای';
  }

  slide(track:HTMLElement, direction:number):void {
    const card = track.querySelector<HTMLElement>('.market-card');
    const gap = Number.parseFloat(getComputedStyle(track).columnGap) || 0;
    const distance = card ? card.getBoundingClientRect().width + gap : track.clientWidth;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollBy({left:direction * distance,behavior:reduced ? 'auto' : 'smooth'});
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
