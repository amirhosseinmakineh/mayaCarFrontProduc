import { Component, computed, input, model, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

const persianCollator = new Intl.Collator('fa', { numeric: true, sensitivity: 'base' });

function modelSearchKey(text: string): string {
  return text.normalize('NFKC').toLowerCase()
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[۰-۹٠-٩]/g, digit => String(digit.charCodeAt(0) % 16))
    .replace(/[\s\u200c\u200d]+/g, '');
}

@Component({
  selector: 'app-model-image-picker',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="picker" dir="rtl">
      <label>
        جست‌وجوی مدل
        <input type="search" placeholder="نام یا کد مدل خودرو"
          [ngModel]="search()" (ngModelChange)="search.set($event)">
      </label>
      <label>
        مدل خودرو
        <select [ngModel]="selectedModelId()" (ngModelChange)="selectedModelId.set($event)">
          <option [ngValue]="0">انتخاب مدل خودرو</option>
          @if (selectedOutsideSearch(); as current) {
            <option [ngValue]="current.id">{{ current.name }} (انتخاب فعلی)</option>
          }
          @for (model of results(); track model.id) {
            <option [ngValue]="model.id">{{ model.name }}</option>
          }
        </select>
      </label>
      @if (searchTerm() && !results().length) {
        <p role="status">مدلی مطابق جست‌وجو پیدا نشد.</p>
      }
    </div>
  `,
  styles: [`
    .picker { display: grid; gap: .75rem; max-width: 32rem; margin-block: .75rem; }
    label { display: grid; gap: .25rem; min-width: 0; }
    input, select {
      box-sizing: border-box;
      width: 100%;
      padding: .6rem .75rem;
      border: 1px solid var(--maya-border);
      border-radius: .6rem;
      background: var(--maya-surface-raised);
      color: var(--maya-text);
      font: inherit;
    }
    p { margin: 0; color:var(--maya-muted); } label{color:var(--maya-muted)} input,select{min-height:44px}
  `],
})
export class ModelImagePickerComponent {
  readonly models = input.required<readonly { id: number; name: string }[]>();
  readonly selectedModelId = model(0);
  readonly search = signal('');
  readonly searchTerm = computed(() => modelSearchKey(this.search()));

  private readonly sortedModels = computed(() => this.models()
    .map(model => ({ ...model, searchKey: modelSearchKey(model.name) }))
    .sort((left, right) => persianCollator.compare(left.name, right.name) || left.id - right.id));

  readonly results = computed(() => {
    const term = this.searchTerm();
    return this.sortedModels().filter(model => model.searchKey.includes(term));
  });

  readonly selectedOutsideSearch = computed(() => {
    const selectedId = this.selectedModelId();
    if (!selectedId || this.results().some(model => model.id === selectedId)) return undefined;
    return this.sortedModels().find(model => model.id === selectedId);
  });
}
