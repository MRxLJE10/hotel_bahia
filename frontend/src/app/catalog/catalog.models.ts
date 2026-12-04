export interface CatalogItem {
  id: string;
  name: string;
  capacity: number;
  rate: number;
  amenities: string[];
  imageUrls: string[];
  availableRooms: number;
}

export interface CatalogFilters {
  guests?: number;
  type?: string;
  minPrice?: number;
  maxPrice?: number;
  checkIn?: string;
  checkOut?: string;
}