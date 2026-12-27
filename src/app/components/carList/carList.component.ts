import { conditionLabel, mileageLabel } from '../../models/car/condition-label';
import { CommonModule } from '@angular/common';
import { Component, OnInit, OnDestroy, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { ThousandSeparatorPipe } from '../../../../pipes/ThousandSeparatorPipe.pipe';
import { Car } from '../../models/car/car';
import { CarFilter } from '../../models/car/carFilter';
import { Company } from '../../models/company/companyName';
import { CarService } from '../../services/car/car.service';

const vehicleImageOrigin = 'https://api.mayakhodro.com';
const vehicleImagePlaceholder = '/assets/images/car-placeholder.svg';

@Component({
  selector: 'app-car-list',
  templateUrl: './carList.component.html',
  styleUrls: ['./carList.component.css'],
  standalone: true,
  imports: [FormsModule, CommonModule, RouterLink, ThousandSeparatorPipe]
})
export class CarListComponent implements OnInit, OnDestroy {
  readonly conditionLabel = conditionLabel;
  readonly mileageLabel = mileageLabel;
  private readonly carService = inject(CarService);

  private readonly route = inject(ActivatedRoute, { optional: true });
  familyIds:number[]=[];
  category: 'domestic' | 'foreign' | null = null;
  private categoryRequest?: Subscription;
  cars = signal<Car[]>([]);
  companyList = signal<Company[]>([]);
  modelList = signal<Company[]>([]);
  isLoading = signal(false);
  isFilterOpen = false;
  error = signal('');
  totalCount = signal(0);
  totalPages = signal(0);
  approvedReferenceCount = signal(0);
  missingCatalogMatches = signal(0);
  private requestId = 0;
  private carsRequest?: Subscription;
  private filtersRequest?: Subscription;
  ngOnDestroy(): void {
    this.categoryRequest?.unsubscribe();
    this.carsRequest?.unsubscribe();
    this.filtersRequest?.unsubscribe();
  }
  get hasNextPage(): boolean { return this.currentPage < this.totalPages(); }
  get currentPage(): number { return (this.carFilter().pageNumber ?? 0) + 1; }
  changePage(direction: number): void {
    const page = Math.max(0, (this.carFilter().pageNumber ?? 0) + direction);
    if (direction > 0 && !this.hasNextPage) return;
    this.carFilter.update(f => ({ ...f, pageNumber: page }));
    this.applyFilter();
  }
  applyNewFilter(): void {
    this.carFilter.update(f => ({ ...f, pageNumber: 0 }));
    this.applyFilter();
  }

  carFilter = signal<CarFilter>({
    minPrice: undefined,
    maxPrice: undefined,
    company: '',
    pageSize: 10,
    pageNumber: 0
  });

  ngOnInit(): void {
    if (!this.route) { this.loadCompanies(); this.applyFilter(); return; }
    this.categoryRequest = this.route.queryParamMap.subscribe(params => {
      const value = params.get('category');
      this.category = value === 'domestic' || value === 'foreign' ? value : null;
      this.loadCompanies();
      this.familyIds=(params.get('modelIds')??'').split(',').map(Number).filter(x=>Number.isSafeInteger(x)&&x>0).slice(0,500);
      const modelId = Number(params.get('modelId'));
      const companyId = Number(params.get('companyId'));
      this.carFilter.set({company:'',pageSize:10,pageNumber:0,
        modelId:Number.isSafeInteger(modelId)&&modelId>0?modelId:undefined,
        companyId:Number.isSafeInteger(companyId)&&companyId>0?companyId:undefined});
      this.applyFilter();
    });
  }

  loadCompanies(): void {
    this.filtersRequest?.unsubscribe();
    this.filtersRequest = this.carService.getReferenceFilters(this.category).subscribe({
      next: (res) => { this.companyList.set(res.companies ?? []); this.modelList.set(res.models ?? []); },
      error: () => { this.companyList.set([]); this.modelList.set([]); }
    });
  }

  applyFilter(): void {
    const requestId = ++this.requestId;
    this.error.set('');
    this.isLoading.set(true);
    this.carsRequest?.unsubscribe();
    this.carsRequest = (this.familyIds.length && this.category && this.carFilter().companyId ? this.carService.getFamilyCars(this.carFilter(),this.category,this.familyIds) : this.carService.getAllCarsWithFilter(this.carFilter(), this.category)).subscribe({
      next: (res) => {
        if (requestId !== this.requestId) return;
        this.cars.set(res.items ?? []);
        this.totalCount.set(res.totalCount ?? 0);
        this.totalPages.set(res.totalPages ?? 0);
        this.approvedReferenceCount.set(res.approvedReferenceCount ?? 0);
        this.missingCatalogMatches.set(res.missingCatalogMatches ?? 0);
        this.isLoading.set(false);
      },
      error: () => {
        if (requestId !== this.requestId) return;
        this.error.set('دریافت لیست خودروها ناموفق بود. دوباره تلاش کنید.');
        this.cars.set([]);
        this.totalCount.set(0);
        this.totalPages.set(0);
        this.isLoading.set(false);
      }
    });
  }

  resetFilter(): void {
    this.familyIds=[];
    this.carFilter.set({
      minPrice: undefined,
      maxPrice: undefined,
      company: '',
      pageSize: 10,
      pageNumber: 0
    });
    this.applyFilter();
  }

  updateCompany(value: number | undefined): void {
    this.familyIds=[];
    this.carFilter.update(filter => ({ ...filter, companyId: value }));
  }

  updateModel(value: number | undefined): void {
    this.familyIds=[];
    this.carFilter.update(filter => ({ ...filter, modelId: value }));
  }

  updateMinPrice(value: string | number): void {
    this.carFilter.update(filter => ({
      ...filter,
      minPrice: value === '' ? undefined : Number(value)
    }));
  }

  updateMaxPrice(value: string | number): void {
    this.carFilter.update(filter => ({
      ...filter,
      maxPrice: value === '' ? undefined : Number(value)
    }));
  }

  getCompany(car: Car): string {
    return car.companyName || car.company || 'برند ثبت نشده';
  }

  showPurchaseContact(car: Car): boolean {
    const brand = (car.companyName || car.company || '').normalize('NFKC')
      .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[\s\u200c\u200d-]/g, '').toLowerCase();
    return !!brand && !['ایرانخودرو', 'سایپا', 'ikco', 'irankhodro', 'saipa', 'برندثبتنشده'].includes(brand);
  }

  getModel(car: Car): string {
    return car.carModeName || car.name;
  }

  getMarketPrice(car: Car): number {
    return car.marketPrice ?? car.price ?? 0;
  }

  getFactoryPrice(car: Car): number {
    return car.factoryPrice ?? 0;
  }

  getImageUrl(car: Car): string {
    const image = car.imageName?.trim() || car.details?.imageUrl?.trim();
    if (!image) return vehicleImagePlaceholder;
    try {
      const url = new URL(image, vehicleImageOrigin);
      return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : vehicleImagePlaceholder;
    } catch {
      return vehicleImagePlaceholder;
    }
  }

  recoverImage(event: Event): void {
    const image = event.currentTarget as HTMLImageElement;
    const source = image.getAttribute('src');
    if (!source || source === vehicleImagePlaceholder) return;

    const url = new URL(source, vehicleImageOrigin);
    if (source.startsWith(vehicleImageOrigin + '/') && url.pathname.startsWith('/images/cars/')) {
      // Runflare's frontend also proxies stored photos under /images.
      image.src = url.pathname + url.search;
      return;
    }
    image.src = vehicleImagePlaceholder;
  }

  trackByCompany(index: number, item: Company): number {
    return item.id;
  }

  trackByCar(index: number, item: Car): string {
    return `${item.id}:${item.startDate ?? ''}`;
  }

  hasActiveFilter(): boolean {
    const filter = this.carFilter();
    return Boolean(filter.companyId || filter.modelId || filter.company || filter.minPrice != null || filter.maxPrice != null);
  }
}
