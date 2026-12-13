import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs/operators';
import { Subscription, forkJoin } from 'rxjs';
import {
  Component,
  OnInit,
  OnDestroy,
  DestroyRef,
  inject,
  signal
} from '@angular/core';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { ModelImagePickerComponent } from '../model-image-picker/model-image-picker.component';
import { ToastrService } from 'ngx-toastr';
import { FormsModule } from '@angular/forms';

import { AdminService, CatalogModelImage }
from '../../../services/admin/admin.service';
import { apiErrorMessage } from '../../../services/api-error-message';
import { prepareImageForUpload } from '../../../services/admin/prepare-image-for-upload';
import { environment } from '../../../../environments/environment';

import { Car }
from '../../../models/car/car';

import { CreateCar }
from '../../../models/car/createCar';

import { Tip }
from '../../../models/tip/tip';

import { CarModel }
from '../../../models/carModel/carmodel';


import { Company }
from '../../../models/company/companyName';

import { ThousandSeparatorPipe }
from '../../../../../pipes/ThousandSeparatorPipe.pipe';

type ModalMode =
  | 'create'
  | 'edit'
  | 'delete'
  | null;

@Component({
  selector: 'app-carManagment',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ThousandSeparatorPipe,
    ModelImagePickerComponent
  ],
  templateUrl: './carManagment.component.html',
  styleUrls: ['./carManagment.component.css']
})

export class CarManagmentComponent
implements OnInit, OnDestroy {

  // ======================
  // INJECT
  // ======================

  private adminService =
    inject(AdminService);
  private readonly toastr = inject(ToastrService);
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  private destroyed = false;
  private previewReader?: FileReader;
  private modelImagesRequest?: Subscription;
  modelCars = signal<{id: number; name: string; tip: string | null; imageName: string | null; isReferenceApproved: boolean}[]>([]);
  loadingModelCars = signal(false);
  modelCarsError = signal('');
  private modelCarsRequest?: Subscription;
  saving = false;
  savingModelImage = false;
  selectedModelId = 0;
  selectedModelFile: File | null = null;
  modelImages = signal<CatalogModelImage[]>([]);
  private carsRequest?: Subscription;
  private searchTimer?: ReturnType<typeof setTimeout>;
  deleting = false;
  totalCars = 0;
  referenceOnly = true;
  loadingCars = false;

  // ======================
  // CONSTANTS
  // ======================

  imageBaseUrl = 'https://api.mayakhodro.com/';
  getImageUrl(path?: string): string {
    if (!path) return '/assets/images/car-placeholder.svg';
    return /^https?:\/\//i.test(path) ? path : `${this.imageBaseUrl}${path.replace(/^\//, '')}`;
  }

  recoverImage(event: Event): void {
    const image = event.currentTarget as HTMLImageElement;
    const source = image.getAttribute('src') ?? '';
    const placeholder = '/assets/images/car-placeholder.svg';
    if (source === placeholder) return;

    const storedImagePrefix = `${this.imageBaseUrl}images/cars/`;
    image.src = environment.production && source.startsWith(storedImagePrefix)
      ? source.slice(this.imageBaseUrl.length - 1)
      : placeholder;
  }
  search = '';
  page = 0;
  readonly pageSize = 10;
  get visibleCars(): Car[] { return this.cars(); }
  get totalPages(): number { return Math.max(1, Math.ceil(this.totalCars / this.pageSize)); }
  changePage(delta: number): void {
    const next = Math.max(0, Math.min(this.totalPages - 1, this.page + delta));
    if (next !== this.page) { this.page = next; this.loadCars(); }
  }
  onSearchChanged(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => { this.page = 0; this.loadCars(); }, 300);
  }
  goToPage(page: number): void {
    const next = Math.max(0, Math.min(this.totalPages - 1, page));
    if (next !== this.page) { this.page = next; this.loadCars(); }
  }
  get pageNumbers(): number[] {
    const start = Math.max(0, Math.min(this.page - 2, this.totalPages - 5));
    return Array.from({ length: Math.min(5, this.totalPages) }, (_, i) => start + i);
  }
  get firstVisible(): number { return this.totalCars ? this.page * this.pageSize + 1 : 0; }
  get lastVisible(): number { return Math.min((this.page + 1) * this.pageSize, this.totalCars); }
  trackByCar(_index: number, car: Car): number { return car.id; }

  // ======================
  // SIGNALS
  // ======================

  cars = signal<Car[]>([]);
  carModels = signal<CarModel[]>([]);
  companies = signal<Company[]>([]);
  tips = signal<Tip[]>([]);

  selectedCar =
    signal<Car | null>(null);

  activeModal =
    signal<ModalMode>(null);

  dto =
    signal<CreateCar>(this.createEmptyDto());

  // ======================
  // FILE
  // ======================

  selectedFile: File | null = null;

  imagePreview:
    string | ArrayBuffer | null = null;

  // ======================
  // LIFECYCLE
  // ======================

  ngOnInit(): void {

    this.loadInitialData();

  }

  // ======================
  // INIT
  // ======================

  ngOnDestroy(): void {
    this.destroyed = true;
    clearTimeout(this.searchTimer);
    this.carsRequest?.unsubscribe();
    this.modelCarsRequest?.unsubscribe();
    this.modelImagesRequest?.unsubscribe();
    this.resetFileState();
    this.selectedModelFile = null;
  }

  private loadInitialData(): void {

    this.loadCars();
    this.loadCarModels();
    this.loadModelImages();
    this.loadCompanies();
    this.loadTips();

  }

  private createEmptyDto(): CreateCar {

    return {

      carModelName: 0,
      tipName: 0,
      companyName: 0,

      name: '',
      startDate: '',
      price: 0,

      imageName: '',
      description: ''

    };
  }

  // ======================
  // LOAD DATA
  // ======================

  changeReferenceFilter(referenceOnly: boolean): void {
    this.referenceOnly = referenceOnly;
    this.page = 0;
    this.loadCars();
  }

  loadCars(): void {
    if (this.destroyed) return;
    this.carsRequest?.unsubscribe();
    this.loadingCars = true;
    this.carsRequest = this.adminService.getCars(this.search, this.page, this.pageSize, this.referenceOnly)
      .pipe(finalize(() => this.loadingCars = false))
      .subscribe({
        next: res => {
          this.totalCars = res.filteredCount;
          if (this.page >= this.totalPages && this.page > 0) {
            this.page = this.totalPages - 1;
            this.loadCars();
            return;
          }
          this.cars.set(res.items.map(item => ({
            id: item.id,
            carModelId: item.carModelId,
            tipId: item.tipId,
            companyId: item.companyId,
            name: item.name,
            imageName: item.imageName,
            description: item.description,
            company: item.company,
            companyName: item.company,
            carModeName: item.model,
            tipName: item.tip,
            startDate: item.startDate,
            price: item.marketPrice,
            marketPrice: item.marketPrice,
            factoryPrice: item.factoryPrice
          })));
        },
        error: () => this.toastr.error('دریافت فهرست خودروها ناموفق بود.')
      });
  }

  loadModelImages(): void {
    if (this.destroyed) return;
    this.modelImagesRequest?.unsubscribe();
    this.modelImagesRequest = forkJoin({
      images: this.http.get<CatalogModelImage[]>(`${environment.adminCatalogApiUrl}/admin/catalog/model-images`),
      filters: this.http.get<{ models: { id: number }[] }>(`${environment.publicCatalogApiUrl}/car/filters`)
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ images, filters }) => {
        const ids = new Set(filters.models.map(model => model.id));
        this.modelImages.set(images.filter(model => ids.has(model.id)));
        if (this.selectedModelId && !ids.has(this.selectedModelId)) this.selectModel(0);
      },
      error: () => this.toastr.error('دریافت تصاویر مدل‌ها ناموفق بود.')
    });
  }

  selectModel(id: number): void {
    this.selectedModelId = id;
    this.selectedModelFile = null;
    this.loadModelCars();
  }

  loadModelCars(): void {
    if (this.destroyed) return;
    this.modelCarsRequest?.unsubscribe();
    this.modelCars.set([]);
    this.modelCarsError.set('');
    this.loadingModelCars.set(false);
    if (!this.selectedModelId) return;
    this.loadingModelCars.set(true);
    this.modelCarsRequest = this.http.get<ReturnType<typeof this.modelCars>>(
      `${environment.adminCatalogApiUrl}/admin/catalog/model-images/${this.selectedModelId}/cars`)
      .pipe(finalize(() => this.loadingModelCars.set(false)))
      .subscribe({
        next: cars => this.modelCars.set(cars.filter(car => car.isReferenceApproved)),
        error: () => this.modelCarsError.set('دریافت خودروهای مدل ناموفق بود.')
      });
  }

  uploadGroupCarImage(carId: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.savingModelImage) return;
    this.savingModelImage = true;
    this.adminService.uploadCatalogCarImage(carId, file, crypto.randomUUID())
      .pipe(finalize(() => this.savingModelImage = false))
      .subscribe({
        next: () => { this.toastr.success('عکس خودرو ذخیره شد.'); this.loadModelCars(); this.loadCars(); },
        error: error => this.toastr.error(apiErrorMessage(error))
      });
  }

  onModelFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.selectedModelFile = input.files?.[0] ?? null;
  }

  saveModelImage(): void {
    if (!this.selectedModelId || !this.selectedModelFile || this.savingModelImage) return;
    this.savingModelImage = true;
    this.adminService.fillMissingModelImages(this.selectedModelId, this.selectedModelFile)
      .pipe(finalize(() => this.savingModelImage = false))
      .subscribe({
        next: result => {
          this.toastr.success(`تصویر مدل ثبت یا بازیابی شد؛ ${result.updatedCars} خودروی فاقد تصویر به‌روزرسانی شد.`);
          this.selectedModelFile = null;
          this.loadModelImages();
          this.loadModelCars();
          this.loadCars();
        },
        error: error => this.toastr.error(apiErrorMessage(error))
      });
  }

  loadCarModels(): void {

    this.adminService.getCarModels()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({

        next: res => {

          if (res.isSuccess) {
            this.carModels.set(res.data);
          }

        },

        error: err => {
          console.error(
            'Load car models error',
            err
          );
        }

      });
  }


  loadCompanies(): void {

    this.adminService.getCompanyies()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({

        next: res => {

          if (res.isSuccess) {
            this.companies.set(res.data);
          }

        },

        error: err => {
          console.error(
            'Load companies error',
            err
          );
        }

      });
  }

  loadTips(): void {

    this.adminService.getTipes()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({

        next: res => {

          if (res.isSuccess) {
            this.tips.set(res.data);
          }

        },

        error: err => {
          console.error(
            'Load tips error',
            err
          );
        }

      });
  }

  // ======================
  // MODAL
  // ======================

  openCreate(): void {

    this.selectedCar.set(null);

    this.dto.set(
      this.createEmptyDto()
    );

    this.resetFileState();

    this.activeModal.set('create');
  }

  openEdit(car: Car): void {

    this.selectedCar.set(car);

    this.dto.set({

      carModelName:
        car.carModelId ?? 0,


      tipName:
        car.tipId ?? 0,

      companyName:
        car.companyId ?? 0,

      name:
        car.name || '',

      startDate:
        car.startDate || '',

      price:
        Number(car.price) || 0,

      imageName:
        car.imageName || '',

      description:
        car.description || ''

    });

    this.resetFileState();

    this.activeModal.set('edit');
  }

  openDelete(car: Car): void {

    this.selectedCar.set(car);

    this.activeModal.set('delete');
  }

  closeModal(): void {

    this.activeModal.set(null);

    this.resetFileState();
  }

  // ======================
  // FILE
  // ======================

  private resetFileState(): void {

    if (this.previewReader) {
      this.previewReader.onload = null;
      if (this.previewReader.readyState === FileReader.LOADING) this.previewReader.abort();
      this.previewReader = undefined;
    }
    this.selectedFile = null;

    this.imagePreview = null;

  }

  onFileSelected(event: Event): void {

    const input =
      event.target as HTMLInputElement;

    const file =
      input.files?.[0];

    if (!file) {
      return;
    }

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      this.toastr.error('فرمت عکس باید JPEG، PNG یا WebP باشد.');
      input.value = '';
      return;
    }
    if (file.size > 8 * 1024 * 1024 || file.size < 12) {
      this.toastr.error('حجم عکس باید کمتر از ۸ مگابایت باشد.');
      input.value = '';
      return;
    }
    this.resetFileState();
    this.selectedFile = file;

    const reader = this.previewReader = new FileReader();

    reader.onload = () => {

      if (this.destroyed || this.previewReader !== reader) return;
      this.imagePreview = reader.result;
      this.previewReader = undefined;

    };

    reader.readAsDataURL(file);
  }

  // ======================
  // SAVE
  // ======================

  async saveCar(): Promise<void> {

    if (this.saving) return;
    const dto = this.dto();
    if (!dto.name?.trim() || !dto.carModelName || !dto.tipName || !dto.companyName) {
      this.toastr.error('نام، مدل، تیپ و شرکت الزامی هستند.');
      return;
    }
    const mode = this.activeModal();
    if (mode !== 'create' && mode !== 'edit') return;
    this.saving = true;

    let file = this.selectedFile;
    try {
      if (file) file = await prepareImageForUpload(file);
    } catch {
      this.saving = false;
      this.toastr.error('خواندن فایل عکس ممکن نشد. عکس را دوباره انتخاب کنید.');
      return;
    }

    if (this.destroyed || this.activeModal() !== mode || this.dto() !== dto) {
      this.saving = false;
      return;
    }
    const formData = this.buildFormData(file);
    if (mode === 'create') this.createCar(formData);
    else this.updateCar(formData);
  }

  private buildFormData(file: File | null): FormData {

    const dto =
      this.dto();

    const formData =
      new FormData();

    formData.append(
      'Name',
      dto.name
    );

    formData.append(
      'CarModelId',
      dto.carModelName.toString()
    );


    formData.append(
      'TipId',
      dto.tipName.toString()
    );

    formData.append(
      'CompanyId',
      dto.companyName.toString()
    );

    formData.append(
      'StartDate',
      dto.startDate
    );

    formData.append(
      'Price',
      dto.price.toString()
    );

    formData.append(
      'Description',
      dto.description
    );

    if (file) {
      formData.append(this.activeModal() === 'create' ? 'ImageName' : 'Image', file);
    }

    return formData;
  }

  private createCar(
    formData: FormData
  ): void {

    this.adminService.createCar(formData)
      .subscribe({

        next: result => {
          this.saving = false;
          if (!result.isSuccess) { this.toastr.error(result.message || 'ثبت خودرو ناموفق بود'); return; }
          this.toastr.success('خودرو ذخیره شد');
          this.afterSave();

        },

        error: err => {

          this.saving = false;
          this.toastr.error('خطا در ایجاد خودرو');

        }

      });
  }

  private updateCar(
    formData: FormData
  ): void {

    const car =
      this.selectedCar();

    if (!car) {
      this.saving = false;
      return;
    }

    formData.append(
      'Id',
      car.id.toString()
    );

    const uploadRequestId = formData.has('Image') ? crypto.randomUUID() : undefined;
    this.adminService.updateCar(formData, uploadRequestId)
      .subscribe({

        next: result => {
          if (!result.isSuccess) {
            this.saving = false;
            this.toastr.error(result.message || 'ویرایش خودرو ناموفق بود');
            return;
          }
          this.saving = false;
          this.toastr.success('خودرو ویرایش شد');
          this.afterSave();

        },

        error: (error: HttpErrorResponse) => {
          this.saving = false;
          const message = error.status === 413
            ? 'حجم فایل بیش از محدودیت سرور است (حداکثر ۸ مگابایت).'
            : apiErrorMessage(error);
          const requestId = error.headers.get('X-Request-Id') ?? uploadRequestId;
          this.toastr.error(requestId ? `${message} شناسه پیگیری: ${requestId}` : message);
        }

      });
  }

  private afterSave(): void {

    this.loadCars();

    this.closeModal();

  }

  // ======================
  // DELETE
  // ======================

  deleteCar(): void {
    if (this.deleting) return;

    const car =
      this.selectedCar();

    if (!car) {
      return;
    }

    this.deleting = true;
    this.adminService
      .deleteCar(car.id)
      .pipe(finalize(() => this.deleting = false))
      .subscribe({

        next: () => {
          this.toastr.success('خودرو حذف شد.');
          this.loadCars();

          this.closeModal();

        },

        error: err => {

          this.toastr.error('خطا در حذف خودرو');

        }

      });
  }

}
