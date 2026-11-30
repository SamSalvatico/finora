import { DomainError } from '@financial-life/domain/contracts';
export function ErrorMessage(error: unknown): string {
  const text=error instanceof Error?error.message:String(error);
  if(/FOREIGN KEY/.test(text))return 'Other records depend on this record. Remove or correct those records before deleting it.';
  if(error instanceof DomainError){
    const details=[...new Set(error.errors.map(row=>(row.field?row.field+': ':'')+row.message))];
    if(details.length&&details.join('. ')!==text)return text+'. '+details.join('. ');
  }
  return text;
}
