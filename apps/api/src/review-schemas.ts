export const reviewQuerySchema={type:'object',additionalProperties:false,properties:{today:{type:'string',pattern:'^\\d{4}-\\d{2}-\\d{2}$'},staleDays:{type:'string',maxLength:20}}};
