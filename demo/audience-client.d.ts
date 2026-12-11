export interface AudienceConfig {
  enabled: boolean;
  site: string;
  origins: readonly string[];
  paths: readonly string[];
  referrers: readonly string[];
  suppressed?: () => boolean;
}
export interface AudienceLabels {
  active: string;
  disabled: string;
  browser: string;
  storage: string;
  inactive: string;
  disable: string;
  enable: string;
}
export function createAudienceMeasurement(
  config: AudienceConfig,
  environment?: Window,
): {
  state(): string;
  pageview(path: string): boolean;
  attachControl(host: HTMLElement, labels: AudienceLabels): void;
  setDisabled(disabled: boolean): void;
  destroy(): void;
};
export const AUDIENCE_LABELS: AudienceLabels;
