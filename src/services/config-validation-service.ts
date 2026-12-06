import { UltraCardConfig, CardModule, CardRow, CardColumn, isResponsiveDesign, ResponsiveDesignProperties, SharedDesignProperties } from '../types';
import { getModuleRegistry } from '../modules/module-registry';
import {
  autoMigrateCardModuleTree,
  migrateLayoutVisibilityTemplates,
  migrateModuleDefaultMargins,
} from '../utils/template-migration';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  correctedConfig?: UltraCardConfig | undefined;
}

export interface ModuleValidationResult {
  valid: boolean;
  errors: string[];
  correctedModule?: CardModule | undefined;
}

export class ConfigValidationService {
  private static instance: ConfigValidationService;

  static getInstance(): ConfigValidationService {
    if (!ConfigValidationService.instance) {
      ConfigValidationService.instance = new ConfigValidationService();
    }
    return ConfigValidationService.instance;
  }

  /**
   * Fast structural check, synchronous so `setConfig` can throw from it.
   *
   * HA's contract is that `setConfig` throws synchronously; that is how the editor
   * shows a config error instead of rendering a broken card. The full pass is async
   * because it waits on module handlers, and a throw from inside that promise
   * reaches nobody.
   *
   * Deliberately narrow. It reports only values of the wrong shape, never missing
   * ones: `validateAndCorrectConfig` fills in an absent type, layout or rows with a
   * warning, and that auto-correction is worth keeping. Unknown module types are
   * also left alone, since third-party modules may not have registered yet.
   */
  validateConfigStructure(config: unknown): string[] {
    const errors: string[] = [];

    if (typeof config !== 'object' || config === null || Array.isArray(config)) {
      return ['Configuration must be an object'];
    }

    const root = config as Record<string, unknown>;

    if (root.type !== undefined) {
      if (typeof root.type !== 'string') {
        errors.push('Card type must be a string');
      } else if (root.type !== 'custom:ultra-card') {
        errors.push(`Invalid card type: ${root.type}`);
      }
    }

    if (root.layout !== undefined) {
      if (typeof root.layout !== 'object' || root.layout === null || Array.isArray(root.layout)) {
        errors.push('Layout must be an object');
      } else {
        const rows = (root.layout as Record<string, unknown>).rows;
        if (rows !== undefined) {
          if (!Array.isArray(rows)) {
            errors.push('Layout rows must be an array');
          } else {
            rows.forEach((row, index) => this._checkRowStructure(row, index, errors));
          }
        }
      }
    }

    // One message per problem area is enough to explain the failure without
    // producing an unreadable wall of text from a badly mangled config.
    return errors.slice(0, 10);
  }

  private _checkRowStructure(row: unknown, index: number, errors: string[]): void {
    if (typeof row !== 'object' || row === null || Array.isArray(row)) {
      errors.push(`Row ${index + 1} must be an object`);
      return;
    }
    const columns = (row as Record<string, unknown>).columns;
    if (columns === undefined) return;
    if (!Array.isArray(columns)) {
      errors.push(`Row ${index + 1}: columns must be an array`);
      return;
    }
    columns.forEach((column, columnIndex) => {
      if (typeof column !== 'object' || column === null || Array.isArray(column)) {
        errors.push(`Row ${index + 1}, column ${columnIndex + 1} must be an object`);
        return;
      }
      this._checkModulesStructure(
        (column as Record<string, unknown>).modules,
        `Row ${index + 1}, column ${columnIndex + 1}`,
        errors,
        0
      );
    });
  }

  /** Layout modules nest (horizontal, vertical, slider), so recurse with a depth cap. */
  private _checkModulesStructure(
    modules: unknown,
    where: string,
    errors: string[],
    depth: number
  ): void {
    if (modules === undefined || depth > 10) return;
    if (!Array.isArray(modules)) {
      errors.push(`${where}: modules must be an array`);
      return;
    }
    for (const module of modules) {
      if (typeof module !== 'object' || module === null || Array.isArray(module)) {
        errors.push(`${where}: every module must be an object`);
        continue;
      }
      const record = module as Record<string, unknown>;
      if (record.type !== undefined && typeof record.type !== 'string') {
        errors.push(`${where}: module type must be a string`);
      }
      this._checkModulesStructure(record.modules, where, errors, depth + 1);
    }
  }

  /**
   * Validates and corrects a complete Ultra Card config.
   * Ensures module handlers are loaded before validating so implementation-backed validation runs correctly.
   */
  async validateAndCorrectConfig(config: any): Promise<ValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    let correctedConfig: UltraCardConfig;

    try {
      correctedConfig = JSON.parse(JSON.stringify(config));
    } catch (e) {
      return {
        valid: false,
        errors: ['Invalid JSON structure'],
        warnings: [],
      };
    }

    this._migrateDesignToResponsive(correctedConfig);
    migrateLayoutVisibilityTemplates(correctedConfig);
    migrateModuleDefaultMargins(correctedConfig);

    if (!correctedConfig.type) {
      correctedConfig.type = 'custom:ultra-card';
      warnings.push('Added missing card type');
    }

    if (correctedConfig.type !== 'custom:ultra-card') {
      errors.push(`Invalid card type: ${correctedConfig.type}`);
    }

    if (!correctedConfig.layout) {
      correctedConfig.layout = { rows: [] };
      warnings.push('Added missing layout structure');
    }

    if (!correctedConfig.layout.rows) {
      correctedConfig.layout.rows = [];
      warnings.push('Added missing rows array');
    }

    const rowResults = await Promise.all(
      correctedConfig.layout.rows.map((row, rowIndex) =>
        this.validateAndCorrectRow(row, rowIndex)
      )
    );

    rowResults.forEach((rowResult, i) => {
      errors.push(...rowResult.errors);
      warnings.push(...rowResult.warnings);
      correctedConfig.layout.rows[i] = rowResult.correctedRow;
    });

    correctedConfig.layout.rows = correctedConfig.layout.rows.filter(row => row !== null);

    const result = {
      valid: errors.length === 0,
      errors,
      warnings,
      correctedConfig,
    };
    return result;
  }

  /**
   * Validates and corrects a single row
   */
  private async validateAndCorrectRow(
    row: any,
    rowIndex: number
  ): Promise<{
    correctedRow: CardRow;
    errors: string[];
    warnings: string[];
  }> {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Ensure row has required properties
    if (!row.id) {
      row.id = `row-${Date.now()}-${rowIndex}`;
      warnings.push(`Row ${rowIndex}: Added missing ID`);
    }

    if (!row.columns || !Array.isArray(row.columns)) {
      row.columns = [
        {
          id: `col-${Date.now()}-0`,
          modules: [],
        },
      ];
      warnings.push(`Row ${rowIndex}: Added missing columns array`);
    }

    const columnResults = await Promise.all(
      row.columns.map((column: any, columnIndex: number) =>
        this.validateAndCorrectColumn(column, rowIndex, columnIndex)
      )
    );
    columnResults.forEach((columnResult, i) => {
      errors.push(...columnResult.errors);
      warnings.push(...columnResult.warnings);
      row.columns[i] = columnResult.correctedColumn;
    });
    row.columns = row.columns.filter((column: any) => column !== null);

    // Ensure at least one column exists
    if (row.columns.length === 0) {
      row.columns = [
        {
          id: `col-${Date.now()}-fallback`,
          modules: [],
        },
      ];
      warnings.push(`Row ${rowIndex}: Added fallback column`);
    }

    return {
      correctedRow: row as CardRow,
      errors,
      warnings,
    };
  }

  /**
   * Validates and corrects a single column
   */
  private async validateAndCorrectColumn(
    column: any,
    rowIndex: number,
    columnIndex: number
  ): Promise<{
    correctedColumn: CardColumn;
    errors: string[];
    warnings: string[];
  }> {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Ensure column has required properties
    if (!column.id) {
      column.id = `col-${Date.now()}-${rowIndex}-${columnIndex}`;
      warnings.push(`Row ${rowIndex}, Column ${columnIndex}: Added missing ID`);
    }

    if (!column.modules || !Array.isArray(column.modules)) {
      column.modules = [];
      warnings.push(`Row ${rowIndex}, Column ${columnIndex}: Added missing modules array`);
    }

    const moduleResults = await Promise.all(
      column.modules.map((module: any, moduleIndex: number) =>
        this.validateAndCorrectModule(module, rowIndex, columnIndex, moduleIndex)
      )
    );
    column.modules = column.modules
      .map((module: any, moduleIndex: number) => {
        const moduleResult = moduleResults[moduleIndex];
        if (moduleResult.valid) {
          if (moduleResult.correctedModule) {
            warnings.push(...(moduleResult.warnings || []));
            return moduleResult.correctedModule;
          }
          return module;
        } else {
          errors.push(...moduleResult.errors);
          // A known module that only fails its own checks (e.g. no entity picked yet)
          // stays in the layout so it can show its own setup hint; only unknown or
          // typeless modules are dropped.
          return moduleResult.correctedModule ?? null;
        }
      })
      .filter((module: any) => module !== null);

    return {
      correctedColumn: column as CardColumn,
      errors,
      warnings,
    };
  }

  /**
   * Validates and corrects a single module.
   * Ensures the module type is loaded before calling handler validate/createDefault.
   */
  async validateAndCorrectModule(
    module: any,
    rowIndex?: number,
    columnIndex?: number,
    moduleIndex?: number
  ): Promise<ModuleValidationResult & { warnings?: string[] }> {
    const errors: string[] = [];
    const warnings: string[] = [];
    const registry = getModuleRegistry();

    if (!module.id) {
      module.id = `${module.type || 'unknown'}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      warnings.push(`Module: Added missing ID`);
    }

    if (!module.type) {
      errors.push(`Module ${module.id}: Missing type`);
      return { valid: false, errors, warnings };
    }

    // Migrate first: a migration can change the type (Drawer becomes a Popup),
    // and the new type's handler must validate and fill defaults.
    const migratedModule = autoMigrateCardModuleTree(module as CardModule);
    if (migratedModule.type !== module.type) {
      warnings.push(`Module ${module.id}: Converted ${module.type} to ${migratedModule.type}`);
      module = migratedModule;
    }

    if (!registry.isModuleRegistered(module.type)) {
      errors.push(`Module ${module.id}: Unknown module type "${module.type}"`);
      return { valid: false, errors, warnings };
    }

    await registry.ensureModuleLoaded(module.type);
    const moduleHandler = registry.getModule(module.type);
    if (moduleHandler) {
      const validationResult = moduleHandler.validate(migratedModule);
      if (!validationResult.valid) {
        errors.push(...validationResult.errors.map(err => `Module ${module.id}: ${err}`));
        return { valid: false, errors, warnings, correctedModule: migratedModule };
      }

      const defaultModule = moduleHandler.createDefault(module.id);
      const correctedModule = this.mergeWithDefaults(migratedModule, defaultModule);

      return {
        valid: true,
        errors: [],
        warnings,
        correctedModule,
      };
    }

    return {
      valid: false,
      errors: [`Module ${module.id}: No handler found for type "${module.type}"`],
      warnings,
    };
  }

  /**
   * Merges a module with its defaults to ensure all properties are present
   */
  private mergeWithDefaults(module: any, defaultModule: CardModule): CardModule {
    // Deep merge while preserving existing values
    const merged = { ...defaultModule } as any;

    Object.keys(module).forEach(key => {
      if (module[key] !== undefined && module[key] !== null) {
        if (
          typeof module[key] === 'object' &&
          !Array.isArray(module[key]) &&
          typeof (defaultModule as any)[key] === 'object'
        ) {
          // Deep merge objects
          merged[key] = {
            ...(defaultModule as any)[key],
            ...module[key],
          };
        } else {
          // Direct assignment for primitives, arrays, etc.
          merged[key] = module[key];
        }
      }
    });

    return merged as CardModule;
  }

  /**
   * Counts total modules in a config (useful for logging)
   */
  private countTotalModules(config: UltraCardConfig): number {
    return config.layout.rows.reduce((total, row) => {
      return (
        total +
        row.columns.reduce((rowTotal, column) => {
          return rowTotal + column.modules.length;
        }, 0)
      );
    }, 0);
  }

  /**
   * Validates that module IDs are unique across the entire config
   */
  validateUniqueModuleIds(config: UltraCardConfig): { valid: boolean; duplicates: string[] } {
    const moduleIds = new Set<string>();
    const duplicates: string[] = [];

    for (const row of config.layout.rows) {
      for (const column of row.columns) {
        for (const module of column.modules) {
          if (moduleIds.has(module.id)) {
            duplicates.push(module.id);
          } else {
            moduleIds.add(module.id);
          }
        }
      }
    }

    return {
      valid: duplicates.length === 0,
      duplicates,
    };
  }

  /**
   * Collect every module ID in a config, including modules nested inside
   * layout containers (horizontal/vertical/accordion/etc.).
   */
  collectAllModuleIds(config: UltraCardConfig): Set<string> {
    const ids = new Set<string>();
    const walkModules = (modules: any[] | undefined): void => {
      if (!Array.isArray(modules)) return;
      for (const module of modules) {
        if (module && typeof module.id === 'string') {
          ids.add(module.id);
        }
        walkModules(module?.modules);
      }
    };
    for (const row of config?.layout?.rows || []) {
      for (const column of row?.columns || []) {
        walkModules(column?.modules);
      }
    }
    return ids;
  }

  /**
   * Regenerate the given module IDs (recursively, including nested layout
   * modules) and rewrite intra-config references to them (`popup_id` on
   * open-popup actions, `trigger_module_id` on popup modules). Used to heal
   * cross-card duplicate module IDs created by HA's "Duplicate card"
   * (issue #103).
   */
  regenerateModuleIds(config: UltraCardConfig, idsToRegenerate: Set<string>): UltraCardConfig {
    const correctedConfig = JSON.parse(JSON.stringify(config));
    const idMap = new Map<string, string>();

    const newIdFor = (module: any): string => {
      const existing = idMap.get(module.id);
      if (existing) return existing;
      const generated = `${module.type || 'module'}-${Date.now()}-${Math.random()
        .toString(36)
        .substr(2, 9)}`;
      idMap.set(module.id, generated);
      return generated;
    };

    const walkModules = (modules: any[] | undefined): void => {
      if (!Array.isArray(modules)) return;
      for (const module of modules) {
        if (module && typeof module.id === 'string' && idsToRegenerate.has(module.id)) {
          module.id = newIdFor(module);
        }
        walkModules(module?.modules);
      }
    };
    for (const row of correctedConfig?.layout?.rows || []) {
      for (const column of row?.columns || []) {
        walkModules(column?.modules);
      }
    }

    if (idMap.size > 0) {
      // Rewrite references to the regenerated IDs anywhere in the config.
      const rewriteRefs = (node: any): void => {
        if (!node || typeof node !== 'object') return;
        if (Array.isArray(node)) {
          node.forEach(rewriteRefs);
          return;
        }
        for (const key of Object.keys(node)) {
          const value = node[key];
          if (
            (key === 'popup_id' || key === 'trigger_module_id') &&
            typeof value === 'string' &&
            idMap.has(value)
          ) {
            node[key] = idMap.get(value);
          } else {
            rewriteRefs(value);
          }
        }
      };
      rewriteRefs(correctedConfig);
    }

    return correctedConfig;
  }

  /**
   * Fixes duplicate module IDs by generating new ones
   */
  fixDuplicateModuleIds(config: UltraCardConfig): UltraCardConfig {
    const usedIds = new Set<string>();
    const correctedConfig = JSON.parse(JSON.stringify(config));

    for (const row of correctedConfig.layout.rows) {
      for (const column of row.columns) {
        for (const module of column.modules) {
          if (usedIds.has(module.id)) {
            // Generate new unique ID
            let newId = `${module.type}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            while (usedIds.has(newId)) {
              newId = `${module.type}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            }
            // silent correction
            module.id = newId;
          }
          usedIds.add(module.id);
        }
      }
    }

    return correctedConfig;
  }

  /**
   * Migrate flat design structures to responsive format.
   * Converts old `design: { color: '...', ... }` format to include a `base` key
   * while PRESERVING root-level properties for backwards compatibility.
   * This ensures both `design.border_radius` AND `design.base.border_radius` work.
   */
  private _migrateDesignToResponsive(config: UltraCardConfig): void {
    if (!config.layout?.rows) return;

    for (const row of config.layout.rows) {
      // Migrate row design - if it's a flat structure (no base/device keys), add base
      // while keeping root-level properties for backwards compatibility
      if (row.design && !isResponsiveDesign(row.design)) {
        const flatDesign = row.design as SharedDesignProperties;
        // Keep flat properties at root AND copy to base for responsive support
        (row as any).design = { ...flatDesign, base: { ...flatDesign } };
      }

      // Migrate columns
      if (row.columns) {
        for (const column of row.columns) {
          if (column.design && !isResponsiveDesign(column.design)) {
            const flatDesign = column.design as SharedDesignProperties;
            (column as any).design = { ...flatDesign, base: { ...flatDesign } };
          }

          // Migrate modules
          if (column.modules) {
            for (const module of column.modules) {
              const moduleDesign = (module as any).design;
              if (moduleDesign && !isResponsiveDesign(moduleDesign)) {
                // Keep flat properties at root AND copy to base
                (module as any).design = { ...moduleDesign, base: { ...moduleDesign } };
              }
            }
          }
        }
      }
    }
  }
}

// Export singleton instance
export const configValidationService = ConfigValidationService.getInstance();
