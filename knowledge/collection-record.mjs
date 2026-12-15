// Common fields attached to each collected knowledge record.
export const COLLECTION_RECORD_FIELDS = ['source', 'method', 'date', 'targetRepo'];

export function normalizeCollectionRecord(record = {}) {
  return {
    ...record,
    source: record.source ?? '',
    method: record.method ?? '',
    date: record.date ?? '',
    targetRepo: record.targetRepo ?? '',
  };
}
