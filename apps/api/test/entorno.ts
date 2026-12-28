import { urlDePruebas } from './bases';

process.env.DATABASE_URL = urlDePruebas(process.env.VITEST_POOL_ID ?? 1);
