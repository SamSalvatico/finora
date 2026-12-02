import { fileURLToPath } from 'node:url';

export const repositoryRoot = fileURLToPath(new URL('../../../', import.meta.url));
export const defaultDatabasePath = fileURLToPath(new URL('../../../data/financial-life.sqlite', import.meta.url));
export const uiDirectory = fileURLToPath(new URL('../../../dist/client/', import.meta.url));

export const accessDirectory = (databasePath:string):string => databasePath + '.access';
