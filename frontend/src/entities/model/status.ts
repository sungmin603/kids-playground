import { ModelStatus } from './types';

export function getModelStatusLabel(status: ModelStatus, isReady = false) {
  if (isReady) return 'Ready';
  if (status === 'processing') return 'Processing';
  if (status === 'error') return 'Needs review';
  if (status === 'inactive') return 'Hidden';
  return 'Unavailable';
}

export function getModelStatusTone(status: ModelStatus, isReady = false) {
  if (isReady) return 'ready';
  if (status === 'processing') return 'processing';
  if (status === 'error') return 'error';
  return 'neutral';
}
