import { Injectable } from '@nestjs/common';
import { readFileSync } from 'fs';
import { join } from 'path';

@Injectable()
export class VersionService {
  private readonly pkgVersion: string;

  constructor() {
    const pkg = JSON.parse(
      readFileSync(join(__dirname, '..', '..', 'package.json'), 'utf-8'),
    ) as { version: string };
    this.pkgVersion = pkg.version;
  }

  getVersion() {
    return {
      version: this.pkgVersion,
      commit: process.env.GIT_COMMIT ?? 'desconocido',
    };
  }
}