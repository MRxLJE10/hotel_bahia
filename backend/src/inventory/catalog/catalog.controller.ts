import { Controller, Get, Query } from '@nestjs/common';
import { CatalogItem } from './catalog-item';
import { CatalogService } from './catalog.service';
import { CatalogQueryDto } from './dto/catalog-query.dto';

@Controller('catalog')
export class CatalogController {
  constructor(private readonly service: CatalogService) {}

  @Get()
  search(@Query() query: CatalogQueryDto): Promise<CatalogItem[]> {
    return this.service.search(query);
  }
}