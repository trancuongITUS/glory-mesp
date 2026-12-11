import type { MigrationInterface } from 'typeorm';

// Establish migration history before adding feature-specific schemas.
export class Baseline1796947200000 implements MigrationInterface {
  up(): Promise<void> {
    return Promise.resolve();
  }

  down(): Promise<void> {
    return Promise.resolve();
  }
}
