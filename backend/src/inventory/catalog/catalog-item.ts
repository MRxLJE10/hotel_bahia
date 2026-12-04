export interface CatalogItem {
  id: string;
  name: string;
  capacity: number;
  rate: number;
  amenities: string[];
  imageUrls: string[];
  availableRooms: number;
}