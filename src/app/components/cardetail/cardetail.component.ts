import { conditionLabel, mileageLabel } from '../../models/car/condition-label';
import { cleanVehicleLabel, colorLabel, vehicleName, vehicleCompanyName, vehicleYearLabel } from '../../models/car/vehicle-display';
import {
  Component,
  inject,
  OnInit
} from '@angular/core';

import {
  ActivatedRoute, RouterLink
} from '@angular/router';

import {
  CommonModule
} from '@angular/common';

import {
  CarService
} from '../../services/car/car.service';

import {
  Car
} from '../../models/car/car';

import {
  ThousandSeparatorPipe
}
from '../../../../pipes/ThousandSeparatorPipe.pipe';
import {
  ChangeDetectorRef
} from '@angular/core';

@Component({
  selector: 'app-cardetail',
  templateUrl: './cardetail.component.html',
  styleUrls: ['./cardetail.component.css'],
  standalone: true,
  imports: [
    CommonModule,
    ThousandSeparatorPipe, RouterLink
  ]
})
export class CardetailComponent implements OnInit {
  readonly conditionLabel = conditionLabel;
  readonly vehicleName = vehicleName;
  readonly companyName = vehicleCompanyName;
  readonly yearLabel = vehicleYearLabel;
  readonly cleanVehicleLabel = cleanVehicleLabel;
  readonly colorLabel = colorLabel;
  readonly mileageLabel = mileageLabel;
private readonly cdr =
  inject(ChangeDetectorRef);
  private readonly service =
    inject(CarService);

  private readonly route =
    inject(ActivatedRoute);

  // ================= DATA =================

  car: Car | null = null;

  isLoading = true;

  // ================= IMAGE =================

  //imageBaseUrl = 'http://localhost:8080';
  imageBaseUrl = 'https://api.mayakhodro.com/';

  getImageUrl(car: Car): string {
    const source = car.imageName?.trim() || car.details?.imageUrl?.trim();
    if (!source) return '/assets/images/car-placeholder.svg';
    try {
      const url = new URL(source, this.imageBaseUrl);
      return ['https:', 'http:'].includes(url.protocol) ? url.href : '/assets/images/car-placeholder.svg';
    } catch { return '/assets/images/car-placeholder.svg'; }
  }

  recoverImage(event: Event): void {
    const image = event.currentTarget as HTMLImageElement;
    const source = image.getAttribute('src');
    if (!source || source === '/assets/images/car-placeholder.svg') return;
    if (source.startsWith(this.imageBaseUrl + 'images/cars/')) {
      const url = new URL(source);
      image.src = url.pathname + url.search;
    } else image.src = '/assets/images/car-placeholder.svg';
  }

  // ================= INIT =================

  ngOnInit(): void {
          this.cdr.detectChanges();
    this.route.paramMap.subscribe({

      next: (params) => {

        const id =
          params.get('carId');

        const carId =
          Number(id);


        if (!carId || isNaN(carId)) {

          console.error('carId نامعتبر است');

          this.isLoading = false;

          return;

        }

        this.getCarDetail(carId);

      },

      error: (err) => {

        console.error(err);

        this.isLoading = false;

      }

    });

  }

  // ================= GET DETAIL =================

  getCarDetail(carId: number): void {

    this.isLoading = true;

    this.car = null;

    this.service
      .getCarDetail(carId)
      .subscribe({

        next: (res: any) => {


          if (res?.data) {

            this.car = res.data;

          }
          else {

            this.car = res;

          }


          this.isLoading = false;
          this.cdr.detectChanges();

        },

        error: (err) => {

          console.error('DETAIL ERROR =>', err);

          this.car = null;

          this.isLoading = false;
          this.cdr.detectChanges();

        },

        complete: () => {


        }

      });

  }

}
