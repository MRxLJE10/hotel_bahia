import { Test } from '@nestjs/testing';
import { CatalogItem } from './catalog-item';
import { CatalogController } from './catalog.controller';
import { CatalogService } from './catalog.service';
import { CatalogQueryDto } from './dto/catalog-query.dto';

const items: CatalogItem[] = [
  {
    id: 'id-1',
    name: 'Sencilla',
    capacity: 1,
    rate: 150000,
    amenities: [],
    imageUrls: [],
    availableRooms: 5,
  },
];
let lastQuery: CatalogQueryDto | undefined;

const fakeService = {
  search: (query: CatalogQueryDto) => {
    lastQuery = query;
    return Promise.resolve(items);
  },
};

describe('CatalogController', () => {
  let controller: CatalogController;

  beforeEach(async () => {
    lastQuery = undefined;
    const moduleRef = await Test.createTestingModule({
      controllers: [CatalogController],
      providers: [{ provide: CatalogService, useValue: fakeService }],
    }).compile();
    controller = moduleRef.get(CatalogController);
  });

  it('devuelve el catálogo y pasa los filtros al servicio', async () => {
    const query = { guests: 2 };
    await expect(controller.search(query)).resolves.toEqual(items);
    expect(lastQuery).toBe(query);
  });
});