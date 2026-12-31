import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router, UrlTree } from '@angular/router';
import { of } from 'rxjs';
import { LivePriceComponent } from './live-price.component';
import { VehicleCardComponent } from '../vehicle-card/vehicle-card.component';
import { InstallmentComponent } from '../installment/installment.component';
import { InstallmentService } from '../../services/instalMent/installMent.service';
import { AuthService } from '../../services/auth/auth-service';
import { registeredUserGuard } from '../../app.routes';
import { environment } from '../../../environments/environment';

describe('Live Telegram pricing and installments', () => {
  const url = environment.apiUrl + '/telegram/live-price';
  it('starts a new in-memory lookup and polls until approved prices arrive', fakeAsync(() => {
    TestBed.configureTestingModule({
      imports:[LivePriceComponent],
      providers:[provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    const fixture = TestBed.createComponent(LivePriceComponent);
    const component = fixture.componentInstance;
    const http = TestBed.inject(HttpTestingController);
    component.name = 'تارا';
    component.search();
    const start = http.expectOne(url);
    expect(start.request.method).toBe('POST');
    expect(start.request.body).toEqual({name:'تارا'});
    start.flush({id:'job-1'});
    tick(0);
    http.expectOne(url + '/job-1').flush({status:'running'});
    expect(component.loading()).toBeTrue();
    tick(2000);
    http.expectOne(url + '/job-1').flush({status:'completed',result:{
      checkedAt:'2026-12-31T00:00:00Z',successfulChannels:80,failedChannels:4,
      prices:[{model:'تارا',trim:'v4',year:2026,persianYear:1405,priceToman:2500000000,sampleCount:2,independentSources:2}]
    }});
    expect(component.loading()).toBeFalse();
    expect(component.result()?.prices[0].priceToman).toBe(2500000000);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.result a').getAttribute('href')).toBe('/installment?price=2500000000');
    http.verify();
  }));

  it('redirects signed-out users to login and allows a signed-in user', () => {
    const auth = {getToken: jasmine.createSpy().and.returnValue(null)};
    TestBed.configureTestingModule({providers:[provideRouter([]),{provide:AuthService,useValue:auth}]});
    const route = {} as Parameters<typeof registeredUserGuard>[0];
    const state = {url:'/live-price'} as Parameters<typeof registeredUserGuard>[1];
    const run = () => TestBed.runInInjectionContext(() => registeredUserGuard(route,state));
    const tree = run() as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(tree)).toBe('/login?returnUrl=%2Flive-price');
    auth.getToken.and.returnValue('token');
    expect(run()).toBeTrue();
  });

  it('links only a valid displayed car price to the calculator', () => {
    TestBed.configureTestingModule({imports:[VehicleCardComponent],providers:[provideRouter([])]});
    const fixture = TestBed.createComponent(VehicleCardComponent);
    fixture.componentRef.setInput('car',{id:1,name:'تارا',marketPrice:2500000000});
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.installment-price').getAttribute('href')).toBe('/installment?price=2500000000');
    fixture.componentRef.setInput('car',{id:2,name:'تارا',marketPrice:0});
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.installment-price')).toBeNull();
  });

  it('prefills the calculator with the selected Toman price', () => {
    TestBed.configureTestingModule({imports:[InstallmentComponent],providers:[
      {provide:ActivatedRoute,useValue:{snapshot:{queryParamMap:convertToParamMap({price:'2500000000'})}}},
      {provide:InstallmentService,useValue:{calculate:()=>of(1000)}}
    ]});
    const fixture = TestBed.createComponent(InstallmentComponent);
    expect(fixture.componentInstance.dto.carPrice).toBe('2,500,000,000');
  });
});
