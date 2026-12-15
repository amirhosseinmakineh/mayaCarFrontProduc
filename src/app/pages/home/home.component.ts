import { Component, inject, OnInit, DestroyRef, signal, afterNextRender } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CarService } from '../../services/car/car.service';
import { expand, reduce, EMPTY, forkJoin } from 'rxjs';
import { Car } from '../../models/car/car';

interface ModelSlider { key: string; modelId: number; companyId?: number; title: string; company: string; cars: Car[]; }

@Component({selector:'app-home',templateUrl:'./home.component.html',styleUrls:['./home.component.css'],standalone:true,imports:[CommonModule,RouterLink]})
export class HomeComponent implements OnInit {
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
    const page = (pageNumber:number) => this.service.getAllCarsWithFilter({pageSize:50,pageNumber,company:''},m.key);
    const cars$ = page(0).pipe(
      expand(r => r.pageNumber + 1 < r.totalPages ? page(r.pageNumber + 1) : EMPTY),
      reduce((all, r) => all.concat(r.items ?? []), [] as Car[])
    );
    forkJoin({cars:cars$,filters:this.service.getReferenceFilters(m.key)})
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next:({cars,filters})=>{
        const models = new Map((filters.models ?? []).map(x=>[x.id,x.name]));
        const companies = new Map((filters.companies ?? []).map(x=>[x.id,x.name]));
        const groups = new Map<string,ModelSlider>();
        for(const car of cars){
          if(car.carModelId == null) continue;
          const key = car.carModelId + ':' + (car.companyId ?? '');
          let group = groups.get(key);
          if(!group){
            group={key,modelId:car.carModelId,companyId:car.companyId ?? undefined,
              title:models.get(car.carModelId) ?? car.carModeName ?? car.name,
              company:companies.get(car.companyId ?? -1) ?? car.companyName ?? car.company ?? '',cars:[]};
            groups.set(key,group);
          }
          if(!group.cars.some(x=>x.id===car.id)) group.cars.push(car);
        }
        m.cars.set(cars);
        m.groups.set([...groups.values()].sort((a,b)=>a.company.localeCompare(b.company,'fa') || a.title.localeCompare(b.title,'fa')));
        m.loading.set(false);
      },
      error:()=>{m.error.set(true);m.loading.set(false);}
    });
  }
  slide(track:HTMLElement, direction:number):void {
    track.scrollBy({left:direction * Math.max(180,track.clientWidth * .85),behavior:'smooth'});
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
