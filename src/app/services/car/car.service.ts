import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, Observable, throwError, timeout, TimeoutError, shareReplay, tap } from 'rxjs';
import { Car } from '../../models/car/car';
import { CarFilter } from '../../models/car/carFilter';
import { Company } from '../../models/company/companyName';
import { Result } from '../../models/result';
import { environment } from '../../../environments/environment';

export interface CarFamily { companyId:number; company:string; title:string; modelIds:number[]; count:number; cars:Car[]; }
export interface CarReferencePage {
  items: Car[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  totalPages: number;
  approvedReferenceCount: number;
  missingCatalogMatches: number;
}

@Injectable({
  providedIn: 'root'
})
export class CarService {

  private readonly http = inject(HttpClient);

  private readonly baseUrl = environment.apiUrl;
  constructor() { }

  private families = new Map<string, {expires:number; data:Observable<CarFamily[]>}>();
  getFamilies(category:'domestic'|'foreign'):Observable<CarFamily[]> {
    const cached=this.families.get(category);
    if(cached && cached.expires>Date.now()) return cached.data;
    const data=this.http.get<CarFamily[]>(this.baseUrl+'/car/families/'+category).pipe(shareReplay({bufferSize:1,refCount:true}));
    this.families.set(category,{expires:Date.now()+60000,data}); return data;
  }
  getFamilyCars(filter:CarFilter,category:'domestic'|'foreign',ids:number[]):Observable<CarReferencePage>{
    let params=new HttpParams().set('companyId',filter.companyId!).set('pageSize',filter.pageSize??10).set('pageNumber',filter.pageNumber??0);
    for(const id of ids) params=params.append('modelIds',id);
    if(filter.minPrice!=null) params=params.set('minPrice',filter.minPrice);
    if(filter.maxPrice!=null) params=params.set('maxPrice',filter.maxPrice);
    return this.http.get<CarReferencePage>(this.baseUrl+'/car/family-references/'+category,{params});
  }
  getAllCarsWithFilter(filter: CarFilter, category?: 'domestic' | 'foreign' | null): Observable<CarReferencePage> {

    let params = new HttpParams();

    if (filter.minPrice != null)
      params = params.set('minPrice', filter.minPrice.toString());

    if (filter.maxPrice != null)
      params = params.set('maxPrice', filter.maxPrice.toString());

    if (filter.company)
      params = params.set('company', filter.company);

    if (filter.companyId != null)
      params = params.set('companyId', filter.companyId.toString());
    if (filter.modelId != null)
      params = params.set('modelId', filter.modelId.toString());

    if (filter.pageSize != null)
      params = params.set('pageSize', filter.pageSize.toString());

    if (filter.pageNumber != null)
      params = params.set('pageNumber', filter.pageNumber.toString());

    const proxyUrl = `${this.baseUrl}/car/references${category ? '/' + category : ''}`;
    const directUrl = `${environment.publicCatalogApiUrl}/car/references${category ? '/' + category : ''}`;
    const initialRequest = this.http.get<CarReferencePage>(directUrl, { params });
    if (directUrl === proxyUrl) return initialRequest;

    return initialRequest.pipe(
      timeout({ first: 6_000 }),
      catchError((error: unknown) => {
        const unavailable = error instanceof HttpErrorResponse
          && (error.status === 0 || error.status >= 500);
        if (!unavailable && !(error instanceof TimeoutError)) return throwError(() => error);
        return this.http.get<CarReferencePage>(proxyUrl, { params });
      }),
    );
  }
getReferenceFilters(category?: 'domestic' | 'foreign' | null): Observable<{ companies: Company[]; models: Company[] }> {
  return this.http.get<{ companies: Company[]; models: Company[] }>(this.baseUrl + '/car/filters' + (category ? '/' + category : ''));
}
getAllCompanies(): Observable<any> {
  return this.http.get(this.baseUrl + '/Company');
}

getCarDetail(carId: number): Observable<Result<Car>> {
  return this.http.get<Result<Car>>(`${this.baseUrl}/car/GetCarDetail/${carId}`);
}


}
