/** Shared Hub tab types (avoids circular imports). */
export type HubTab =
  | 'studio'
  | 'dashboard'
  | 'account'
  | 'favorites'
  | 'presets'
  | 'themes'
  | 'colors'
  | 'variables'
  | 'templates'
  | 'docs';

export interface HubTabDef {
  key: HubTab;
  labelKey: string;
  icon: string;
}
