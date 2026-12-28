import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Car } from '../../models/car/car';
import { conditionLabel, mileageLabel } from '../../models/car/condition-label';
import { colorLabel, gearboxLabel, needsPurchaseContact, recoverVehicleImage, vehicleImageUrl, vehicleName, vehicleYearLabel, VehicleMarket } from '../../models/car/vehicle-display';

@Component({
  selector: 'app-vehicle-card',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './vehicle-card.component.html',
  styleUrls: ['./vehicle-card.component.css']
})
export class VehicleCardComponent {
  @Input({ required: true }) car!: Car;
  @Input() category: VehicleMarket = null;
  @Input() eager = false;

  readonly conditionLabel = conditionLabel;
  readonly mileageLabel = mileageLabel;
  readonly gearboxLabel = gearboxLabel;
  readonly colorLabel = colorLabel;
  readonly name = vehicleName;
  readonly yearLabel = vehicleYearLabel;
  readonly image = vehicleImageUrl;
  readonly recoverImage = recoverVehicleImage;
  readonly needsPurchaseContact = needsPurchaseContact;

  get marketPrice(): number {
    return this.car.marketPrice ?? this.car.price ?? 0;
  }
}
