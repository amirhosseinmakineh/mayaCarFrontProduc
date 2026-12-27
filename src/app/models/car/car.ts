export interface Car {
  id: number;
  carModelId?: number | null;
  tipId?: number | null;
  companyId?: number | null;
  tipName?: string;
  condition?: 'Zero' | 'Used' | 'Unknown' | null;
  minMileage?: number | null;
  maxMileage?: number | null;
  transmission?: 'Automatic' | 'Manual' | 'SingleSpeed' | 'Unknown' | null;
  transmissionSource?: 'ArchiveEvidence' | 'ModelSpecification' | 'Conflict' | 'Unknown' | null;
  color?: string | null;
  colorSource?: 'ArchiveEvidence' | 'MultipleColors' | 'DefaultWhite' | null;
  availableColors?: string[] | null;
  carModeName?: string;
  company?: string;
  companyName?: string;
  name: string;
  startDate?: string;
  price?: number;
  marketPrice?: number;
  factoryPrice?: number;
  imageName?: string;
  description?: string;
  sourceUrl?: string;
  lastUpdated?: string;
  details?: {
    title?: string;
    description?: string;
    imageUrl?: string;
    images?: string[];
    sections?: Array<{
      name: string;
      specifications: Array<{ name: string; value: string }>;
      paragraphs: string[];
    }>;
  };
}
