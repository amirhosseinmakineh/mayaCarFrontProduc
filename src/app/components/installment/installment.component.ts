import { ChangeDetectorRef, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';

import { InstallmentService } from '../../services/instalMent/installMent.service';
import { NumberFormatDirective } from '../../../directives/number-format.directive';

@Component({
  selector: 'app-installment',
  standalone: true,
  imports: [CommonModule, FormsModule, NumberFormatDirective],
  templateUrl: './installment.component.html',
  styleUrls: ['./installment.component.css']
})
export class InstallmentComponent {
  private readonly service = inject(InstallmentService);
  private readonly cdr = inject(ChangeDetectorRef);

  public dto = {
    carPrice: '',
    prePayment: '',
    time: ''
  };

  constructor() {
    const price = inject(ActivatedRoute).snapshot.queryParamMap.get('price');
    if (price && /^\d+(?:\.\d+)?$/.test(price)) {
      const amount = Number(price);
      if (Number.isSafeInteger(amount) && amount > 0) this.dto.carPrice = amount.toLocaleString('en-US');
    }
  }

  public finalPrice: number | null = null;
  public isCalculating = false;
  public errorMessage = '';

  calculate(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();

    const carPrice = this.toNumber(this.dto.carPrice);
    const prePayment = this.toNumber(this.dto.prePayment);
    const time = this.toNumber(this.dto.time);

    if (this.isCalculating) return;
    this.finalPrice = null;
    this.errorMessage = '';
    this.isCalculating = true;
    this.service.calculate(carPrice, prePayment, time).subscribe({
      next: (res) => {
        this.isCalculating = false;
        this.finalPrice = Number(res);
        this.cdr.markForCheck();
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.isCalculating = false;
        this.errorMessage = 'محاسبه اقساط ناموفق بود. دوباره تلاش کنید.';
        this.cdr.markForCheck();
        console.error(err);
      }
    });
  }

  private toNumber(value: string | number | null | undefined): number {
    return Number(
      String(value ?? '')
        .replace(/,/g, '')
        .replace(/\s/g, '')
        .trim()
    );
  }
}
