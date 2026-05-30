import { env } from '../config/env';
import { trackEvent } from './analytics';

type LayoutShiftEntry = PerformanceEntry & {
  value?: number;
  hadRecentInput?: boolean;
};

type EventTimingEntry = PerformanceEntry & {
  duration?: number;
  interactionId?: number;
};

type NavigationTimingEntry = PerformanceEntry & {
  requestStart?: number;
  responseStart?: number;
};

export function startWebVitalsReporting() {
  if (!env.enableWebVitals || typeof PerformanceObserver === 'undefined') {
    return () => undefined;
  }

  const observers: PerformanceObserver[] = [];

  observe('largest-contentful-paint', (entry) => {
    trackEvent('web_vital_recorded', {
      metric: 'LCP',
      valueMs: Math.round(entry.startTime),
    });
  }, observers);

  let cumulativeLayoutShift = 0;
  observe('layout-shift', (entry) => {
    const shift = entry as LayoutShiftEntry;
    if (shift.hadRecentInput) return;
    cumulativeLayoutShift += shift.value ?? 0;
  }, observers);

  let longestInteraction = 0;
  observe('event', (entry) => {
    const eventEntry = entry as EventTimingEntry;
    if (!eventEntry.interactionId || !eventEntry.duration) return;
    longestInteraction = Math.max(longestInteraction, eventEntry.duration);
  }, observers);

  observe('navigation', (entry) => {
    const navigation = entry as NavigationTimingEntry;
    if (typeof navigation.responseStart !== 'number' || typeof navigation.requestStart !== 'number') return;
    trackEvent('web_vital_recorded', {
      metric: 'TTFB',
      valueMs: Math.round(navigation.responseStart - navigation.requestStart),
    });
  }, observers);

  const reportFinalValues = () => {
    trackEvent('web_vital_recorded', {
      metric: 'CLS',
      value: Number(cumulativeLayoutShift.toFixed(4)),
    });

    if (longestInteraction > 0) {
      trackEvent('web_vital_recorded', {
        metric: 'INP',
        valueMs: Math.round(longestInteraction),
      });
    }
  };

  window.addEventListener('visibilitychange', reportFinalValues, { once: true });
  window.addEventListener('pagehide', reportFinalValues, { once: true });

  return () => {
    observers.forEach((observer) => observer.disconnect());
    window.removeEventListener('visibilitychange', reportFinalValues);
    window.removeEventListener('pagehide', reportFinalValues);
  };
}

function observe(
  type: string,
  onEntry: (entry: PerformanceEntry) => void,
  observers: PerformanceObserver[],
) {
  try {
    const observer = new PerformanceObserver((list) => {
      list.getEntries().forEach(onEntry);
    });
    observer.observe({ type, buffered: true });
    observers.push(observer);
  } catch {
    // Unsupported metric types vary by browser. Missing vitals should not break the app.
  }
}
