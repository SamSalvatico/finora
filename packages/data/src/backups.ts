export type BackupConfiguration = { staleDays:number; priceDateGapDays:number };
export type BackupRow = Record<string,string|number|null>;
export type PortableBackup = { application:'Financial Life'; formatVersion:1; applicationVersion:string; createdAt:string; configuration:BackupConfiguration; data:Record<string,BackupRow[]>; checksum:string };
export type BackupSummary = {createdAt:string;applicationVersion:string;counts:Record<string,number>};
export type RestorePreview = {token:string;incoming:BackupSummary;current:BackupSummary;empty:boolean;compatibility:string;conversion:string;warnings:string[];configurationDifferences:string[]};
export type RestoreOperation = {id:string;status:'succeeded'|'not-applied';at:string;message:string;generation:string};
export type BackupStatus = {generation:string;recovery:BackupSummary|null;operation:RestoreOperation|null};
