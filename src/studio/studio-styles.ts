import { css } from 'lit';

/**
 * UC Studio styles. Everything reads Home Assistant theme variables, so Studio
 * follows the user's theme in light and dark.
 */
export const studioStyles = css`
  :host {
    display: block;
    height: 100%;
    min-height: 0;
    color: var(--primary-text-color);
    --st-rgb: var(--rgb-primary-color, 3, 169, 244);
    --st-surface: var(--ha-card-background, var(--card-background-color, #fff));
    --st-surface-2: var(--secondary-background-color, rgba(0, 0, 0, 0.04));
    --st-border: var(--divider-color, rgba(0, 0, 0, 0.1));
    --st-ease: cubic-bezier(0.2, 0.8, 0.2, 1);
    --st-spring: cubic-bezier(0.34, 1.4, 0.64, 1);
    --st-focus: 0 0 0 3px rgba(var(--st-rgb), 0.35);
    font-family: var(--ha-font-family-body, var(--paper-font-body1_-_font-family, inherit));
  }

  * {
    box-sizing: border-box;
  }

  button {
    font: inherit;
    color: inherit;
  }

  :where(button, input, textarea, [tabindex]):focus-visible {
    outline: none;
    box-shadow: var(--st-focus);
  }

  @media (prefers-reduced-motion: reduce) {
    *,
    *::before,
    *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
    }
  }

  /* ───────────── Home (dashboard gallery) ───────────── */

  .home {
    animation: st-rise 0.35s var(--st-ease) both;
  }

  .home-head {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
    margin-bottom: 20px;
  }

  .home-head h2 {
    margin: 0 0 4px;
    font-size: 24px;
    font-weight: 600;
    letter-spacing: -0.01em;
  }

  .home-head p {
    margin: 0;
    color: var(--secondary-text-color);
    font-size: 14px;
    max-width: 62ch;
    line-height: 1.5;
  }

  .gallery {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: 16px;
  }

  .dash {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: stretch;
    text-align: left;
    padding: 0;
    border: 1px solid var(--st-border);
    border-radius: 16px;
    background: var(--st-surface);
    cursor: pointer;
    overflow: hidden;
    transition:
      transform 0.25s var(--st-ease),
      box-shadow 0.25s var(--st-ease),
      border-color 0.2s ease;
    animation: st-rise 0.4s var(--st-ease) both;
    animation-delay: calc(var(--i, 0) * 40ms);
  }

  .dash:hover {
    transform: translateY(-3px);
    border-color: rgba(var(--st-rgb), 0.5);
    box-shadow: 0 12px 28px rgba(0, 0, 0, 0.12);
  }

  .dash:active {
    transform: translateY(-1px) scale(0.99);
  }

  .dash-art {
    height: 116px;
    display: flex;
    align-items: center;
    justify-content: center;
    background:
      radial-gradient(120% 120% at 0% 0%, rgba(var(--st-rgb), 0.22), transparent 60%),
      radial-gradient(120% 120% at 100% 100%, rgba(var(--st-rgb), 0.12), transparent 60%),
      var(--st-surface-2);
    color: var(--primary-color);
  }

  .dash-art ha-icon {
    --mdc-icon-size: 44px;
    transition: transform 0.35s var(--st-spring);
  }

  .dash:hover .dash-art ha-icon {
    transform: scale(1.12);
  }

  .dash-body {
    padding: 14px 16px 16px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .dash-title {
    font-size: 16px;
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .chips {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
    min-height: 22px;
  }

  .chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 600;
    background: var(--st-surface-2);
    color: var(--secondary-text-color);
  }

  .chip ha-icon {
    --mdc-icon-size: 12px;
  }

  .chip.accent {
    background: rgba(var(--st-rgb), 0.14);
    color: var(--primary-color);
  }

  .chip.warn {
    background: rgba(255, 152, 0, 0.16);
    color: var(--warning-color, #ff9800);
  }

  .dash-wrap {
    position: relative;
    display: grid;
  }

  .dash-more {
    position: absolute;
    z-index: 2;
    top: 8px;
    left: 8px;
    width: 36px;
    height: 36px;
    display: grid;
    place-items: center;
    border: 0;
    border-radius: 50%;
    background: var(--st-surface);
    color: var(--secondary-text-color);
    cursor: pointer;
    opacity: 0.85;
  }

  .dash-more:hover,
  .dash-more:focus-visible {
    opacity: 1;
    color: var(--primary-color);
  }

  :host([touch]) .dash-more {
    width: 44px;
    height: 44px;
  }

  .dash-new {
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 160px;
    border-style: dashed;
    background: none;
    color: var(--secondary-text-color);
    font: inherit;
    font-size: 14px;
    font-weight: 600;
  }

  .dash-new ha-icon {
    --mdc-icon-size: 32px;
    color: var(--primary-color);
  }

  .home-dialog .review-scrim,
  .home-dialog .review {
    position: fixed;
  }

  .dash-form {
    padding: 4px 20px 8px;
  }

  .dash-danger {
    margin-top: 14px;
    padding-top: 12px;
    border-top: 1px solid var(--st-border);
    font-size: 13px;
    color: var(--secondary-text-color);
  }

  .dash-danger p {
    margin: 0 0 8px;
  }

  .btn.danger {
    background: var(--error-color, #db4437);
    border-color: var(--error-color, #db4437);
    color: #fff;
  }

  .p-note.warn {
    color: var(--error-color, #db4437);
    font-size: 13px;
    margin-top: 8px;
  }

  .msg-actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
  }

  .canvas-msg .link {
    color: var(--secondary-text-color);
    font-size: 13px;
  }

  .canvas-msg .msg-actions ha-icon {
    --mdc-icon-size: 18px;
    opacity: 1;
    color: inherit;
  }

  .dash-open {
    position: absolute;
    top: 10px;
    right: 10px;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 4px 10px;
    border-radius: 999px;
    background: var(--primary-color);
    color: var(--text-primary-color, #fff);
    font-size: 12px;
    font-weight: 600;
    opacity: 0;
    transform: translateY(-4px);
    transition:
      opacity 0.2s ease,
      transform 0.25s var(--st-ease);
  }

  .dash:hover .dash-open,
  .dash:focus-visible .dash-open {
    opacity: 1;
    transform: none;
  }

  .skeleton {
    height: 196px;
    border-radius: 16px;
    background: linear-gradient(
      100deg,
      var(--st-surface-2) 30%,
      rgba(var(--st-rgb), 0.08) 50%,
      var(--st-surface-2) 70%
    );
    background-size: 200% 100%;
    animation: st-shimmer 1.2s linear infinite;
  }

  /* ───────────── Workspace frame ───────────── */

  .ws {
    position: relative;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    height: 100%;
    min-height: 0;
    background: var(--primary-background-color);
    animation: st-fade 0.3s ease both;
  }

  .top {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    background: var(--st-surface);
    border-bottom: 1px solid var(--st-border);
    min-width: 0;
    z-index: 5;
  }

  .top-title {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    flex: 0 0 auto;
    max-width: 30%;
    font-weight: 600;
    font-size: 15px;
  }

  .top-title span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 22ch;
  }

  .top-title ha-icon {
    --mdc-icon-size: 20px;
    color: var(--primary-color);
    flex-shrink: 0;
  }

  .pages {
    display: flex;
    align-items: center;
    gap: 2px;
    min-width: 0;
    flex: 1 1 0;
    overflow-x: auto;
    scrollbar-width: none;
    padding: 0 4px;
  }

  .pages.more-left {
    mask-image: linear-gradient(to right, transparent, #000 28px);
  }

  .pages.more-right {
    mask-image: linear-gradient(to left, transparent, #000 28px);
  }

  .pages.more-left.more-right {
    mask-image: linear-gradient(
      to right,
      transparent,
      #000 28px,
      #000 calc(100% - 28px),
      transparent
    );
  }

  .pages::-webkit-scrollbar {
    display: none;
  }

  .page-tab {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
    padding: 8px 12px;
    border: none;
    border-radius: 10px;
    background: none;
    color: var(--secondary-text-color);
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
    transition:
      color 0.15s ease,
      background 0.15s ease;
  }

  .page-tab ha-icon {
    --mdc-icon-size: 16px;
  }

  .page-tab:hover {
    background: var(--st-surface-2);
    color: var(--primary-text-color);
  }

  .page-tab.active {
    color: var(--primary-color);
    background: rgba(var(--st-rgb), 0.12);
    font-weight: 600;
  }

  .top-tools {
    display: flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }

  .sep {
    width: 1px;
    height: 22px;
    background: var(--st-border);
    margin: 0 4px;
    flex-shrink: 0;
  }

  .ib {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    flex-shrink: 0;
    padding: 0;
    border: none;
    border-radius: 10px;
    background: none;
    color: var(--secondary-text-color);
    cursor: pointer;
    transition:
      background 0.15s ease,
      color 0.15s ease,
      transform 0.15s var(--st-ease);
  }

  .ib ha-icon {
    --mdc-icon-size: 20px;
  }

  .ib:hover:not(:disabled) {
    background: var(--st-surface-2);
    color: var(--primary-text-color);
  }

  .ib:active:not(:disabled) {
    transform: scale(0.92);
  }

  .ib:disabled {
    opacity: 0.35;
    cursor: default;
  }

  .ib.on {
    background: rgba(var(--st-rgb), 0.14);
    color: var(--primary-color);
  }

  .ib.danger:hover:not(:disabled) {
    background: rgba(244, 67, 54, 0.12);
    color: var(--error-color, #f44336);
  }

  .seg {
    display: inline-flex;
    padding: 3px;
    border-radius: 12px;
    background: var(--st-surface-2);
    flex-shrink: 0;
  }

  .seg button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 30px;
    padding: 0 10px;
    border: none;
    border-radius: 9px;
    background: none;
    color: var(--secondary-text-color);
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    transition:
      background 0.2s ease,
      color 0.2s ease,
      box-shadow 0.2s ease;
  }

  .seg button ha-icon {
    --mdc-icon-size: 18px;
  }

  .seg button.on {
    background: var(--st-surface);
    color: var(--primary-color);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.14);
  }

  .draft {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 10px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 600;
    background: var(--st-surface-2);
    color: var(--secondary-text-color);
    white-space: nowrap;
    flex-shrink: 0;
    transition:
      background 0.25s ease,
      color 0.25s ease;
  }

  .draft i {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--success-color, #43a047);
    transition: background 0.25s ease;
  }

  .draft.dirty {
    background: rgba(255, 152, 0, 0.14);
    color: var(--warning-color, #ff9800);
  }

  .draft.dirty i {
    background: var(--warning-color, #ff9800);
    animation: st-pulse 1.6s ease-in-out infinite;
  }

  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 36px;
    padding: 0 16px;
    border: 1px solid var(--st-border);
    border-radius: 10px;
    background: var(--st-surface);
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
    flex-shrink: 0;
    transition:
      background 0.2s ease,
      border-color 0.2s ease,
      transform 0.15s var(--st-ease),
      box-shadow 0.2s ease,
      opacity 0.2s ease;
  }

  .btn ha-icon {
    --mdc-icon-size: 18px;
  }

  .btn:hover:not(:disabled) {
    border-color: rgba(var(--st-rgb), 0.5);
  }

  .btn:active:not(:disabled) {
    transform: scale(0.97);
  }

  .btn:disabled {
    opacity: 0.45;
    cursor: default;
  }

  .btn.primary {
    background: var(--primary-color);
    border-color: transparent;
    color: var(--text-primary-color, #fff);
  }

  .btn.primary:hover:not(:disabled) {
    box-shadow: 0 4px 14px rgba(var(--st-rgb), 0.4);
  }

  .btn.small {
    height: 30px;
    padding: 0 10px;
    font-size: 12px;
  }

  .btn.block {
    width: 100%;
  }

  .spin {
    animation: st-spin 0.9s linear infinite;
  }

  /* ───────────── Body: rail, flyout, canvas, panel ───────────── */

  .body {
    position: relative;
    display: flex;
    min-height: 0;
    min-width: 0;
  }

  .rail {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    width: 72px;
    flex-shrink: 0;
    padding: 10px 0;
    background: var(--st-surface);
    border-right: 1px solid var(--st-border);
    z-index: 4;
  }

  .rail-btn {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    width: 66px;
    height: 50px;
    padding: 0;
    border: none;
    border-radius: 12px;
    background: none;
    color: var(--secondary-text-color);
    font-size: 11px;
    letter-spacing: -0.01em;
    font-weight: 600;
    cursor: pointer;
    transition:
      background 0.15s ease,
      color 0.15s ease,
      transform 0.15s var(--st-ease);
  }

  .rail-btn ha-icon {
    --mdc-icon-size: 22px;
  }

  .rail-btn:hover {
    background: var(--st-surface-2);
    color: var(--primary-text-color);
  }

  .rail-btn:active {
    transform: scale(0.94);
  }

  .rail-btn.on {
    background: rgba(var(--st-rgb), 0.14);
    color: var(--primary-color);
  }

  .fly {
    width: 264px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    min-height: 0;
    background: var(--st-surface);
    border-right: 1px solid var(--st-border);
    overflow: hidden;
    transition:
      width 0.28s var(--st-ease),
      opacity 0.2s ease,
      transform 0.28s var(--st-ease);
    z-index: 3;
  }

  .fly.closed {
    width: 0;
    opacity: 0;
    border-right-color: transparent;
    pointer-events: none;
  }

  .fly-inner {
    width: 264px;
    display: flex;
    flex-direction: column;
    min-height: 0;
    flex: 1;
  }

  /* Layers tray: a recessed, tinted block with its own title bar, so it never
     reads as part of the settings below it. */
  .dock {
    position: relative;
    z-index: 1;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    min-height: 0;
    background:
      linear-gradient(rgba(var(--st-rgb), 0.07), rgba(var(--st-rgb), 0.07)),
      linear-gradient(rgba(0, 0, 0, 0.07), rgba(0, 0, 0, 0.07)), var(--st-surface);
    border-top: 2px solid var(--primary-color);
    border-bottom: 1px solid var(--st-border);
    box-shadow: 0 6px 14px -4px rgba(0, 0, 0, 0.32);
  }
  .dock.folded {
    box-shadow: 0 3px 8px -4px rgba(0, 0, 0, 0.28);
  }
  .dock-head {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    padding: 0 10px 0 12px;
    border: 0;
    background: rgba(var(--st-rgb), 0.06);
    color: var(--primary-text-color);
    font: inherit;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    text-align: left;
    cursor: pointer;
    transition: background 0.15s ease;
  }
  .dock:not(.folded) .dock-head {
    border-bottom: 1px solid var(--st-border);
  }
  .dock-head:hover {
    background: rgba(var(--st-rgb), 0.12);
  }
  .dock-head:focus-visible {
    outline: none;
    box-shadow: inset var(--st-focus);
  }
  .dock-head ha-icon {
    --mdc-icon-size: 18px;
  }
  .dock-head .dock-ic {
    color: var(--primary-color);
  }
  .dock-head .dock-caret {
    color: var(--secondary-text-color);
    transition: transform 0.2s var(--st-ease);
  }
  .dock.folded .dock-caret {
    transform: rotate(-90deg);
  }
  .dock-head .dock-name {
    flex: 1;
  }
  .dock-count {
    min-width: 20px;
    padding: 1px 7px;
    border-radius: 10px;
    background: rgba(var(--st-rgb), 0.18);
    color: var(--primary-text-color);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0;
    text-align: center;
  }
  .dock-body {
    max-height: var(--layers-h, 32vh);
    overflow-y: auto;
    overscroll-behavior: contain;
    padding-top: 6px;
  }
  .dock-body .fly-scroll {
    flex: none;
    overflow: visible;
    padding: 0 8px 6px;
  }
  .dock-body .fly-note {
    display: none;
  }
  .dock-size {
    height: 12px;
    cursor: row-resize;
    touch-action: none;
    position: relative;
  }
  .dock-size::after {
    content: '';
    position: absolute;
    left: 50%;
    top: 4px;
    width: 44px;
    height: 4px;
    margin-left: -22px;
    border-radius: 2px;
    background: var(--primary-color);
    opacity: 0.55;
    transition:
      opacity 0.15s ease,
      width 0.15s ease,
      margin-left 0.15s ease;
  }
  .dock-size:hover::after,
  .dock-size:active::after {
    opacity: 1;
    width: 64px;
    margin-left: -32px;
  }

  .fly-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 12px 8px 8px 16px;
    font-size: 13px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--secondary-text-color);
  }

  .fly-scroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 0 8px 16px;
  }

  .sec-label {
    padding: 12px 8px 4px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--secondary-text-color);
    opacity: 0.8;
  }

  .layer {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    min-height: 40px;
    padding: 6px 8px;
    padding-left: calc(8px + var(--depth, 0) * 16px);
    border: none;
    border-radius: 10px;
    background: none;
    text-align: left;
    cursor: pointer;
    transition: background 0.12s ease;
  }

  .layer ha-icon {
    --mdc-icon-size: 18px;
    color: var(--secondary-text-color);
    flex-shrink: 0;
  }

  .layer .l-text {
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  .layer .l-name {
    font-size: 13px;
    font-weight: 500;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .layer .l-type {
    font-size: 11px;
    color: var(--secondary-text-color);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .layer:hover,
  .layer.hover {
    background: var(--st-surface-2);
  }

  .layer.sel {
    background: rgba(var(--st-rgb), 0.14);
  }

  .layer.sel ha-icon,
  .layer.sel .l-name {
    color: var(--primary-color);
  }

  .empty {
    padding: 24px 16px;
    text-align: center;
    color: var(--secondary-text-color);
    font-size: 13px;
    line-height: 1.5;
  }

  .empty ha-icon {
    --mdc-icon-size: 36px;
    display: block;
    margin: 0 auto 8px;
    opacity: 0.5;
  }

  .search {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 4px 8px 8px;
    padding: 0 10px;
    height: 38px;
    border: 1px solid var(--st-border);
    border-radius: 10px;
    background: var(--st-surface-2);
  }

  .search ha-icon {
    --mdc-icon-size: 18px;
    color: var(--secondary-text-color);
  }

  .search input {
    flex: 1;
    min-width: 0;
    border: none;
    background: none;
    outline: none;
    box-shadow: none;
    font: inherit;
    font-size: 13px;
    color: var(--primary-text-color);
  }

  .add-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    padding: 0 0 8px;
  }

  .add-tile {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 76px;
    padding: 10px 6px;
    border: 1px solid var(--st-border);
    border-radius: 12px;
    background: var(--st-surface);
    font-size: 12px;
    font-weight: 600;
    text-align: center;
    cursor: pointer;
    transition:
      border-color 0.15s ease,
      transform 0.2s var(--st-ease),
      background 0.15s ease;
  }

  .add-tile ha-icon {
    --mdc-icon-size: 24px;
    color: var(--primary-color);
  }

  .add-tile:hover {
    border-color: rgba(var(--st-rgb), 0.6);
    background: rgba(var(--st-rgb), 0.06);
    transform: translateY(-2px);
  }

  .add-tile:active {
    transform: scale(0.96);
  }

  .add-tile {
    user-select: none;
    -webkit-user-select: none;
    cursor: grab;
  }

  .add-filter {
    display: flex;
    gap: 4px;
    margin: 0 0 10px;
    padding: 3px;
    border-radius: 10px;
    background: rgba(127, 127, 127, 0.12);
  }

  .add-filter button {
    flex: 1;
    padding: 6px 0;
    border: 0;
    border-radius: 8px;
    background: none;
    color: var(--secondary-text-color);
    font: inherit;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    transition:
      background 0.15s,
      color 0.15s;
  }

  .add-filter button.on {
    background: var(--st-surface);
    color: var(--primary-text-color);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.18);
  }

  .rail-gap {
    flex: 1 1 auto;
  }

  .pref {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 4px;
    cursor: pointer;
  }

  .pref > ha-icon {
    --mdc-icon-size: 20px;
    color: var(--secondary-text-color);
    flex: 0 0 auto;
  }

  .pref-text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    flex: 1 1 auto;
    min-width: 0;
    font-size: 13px;
  }

  .pref-text small {
    color: var(--secondary-text-color);
    font-size: 11.5px;
    line-height: 1.35;
  }

  .add-title {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 10px 2px 8px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--secondary-text-color);
  }

  .add-title ha-icon {
    --mdc-icon-size: 16px;
  }

  .add-title .add-count {
    margin-left: auto;
    font-weight: 600;
    opacity: 0.7;
  }

  .add-tile.free,
  .add-tile.pro {
    position: relative;
    padding-top: 22px;
    text-align: center;
    touch-action: none;
  }

  .add-tag {
    position: absolute;
    top: 6px;
    right: 6px;
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 1px 6px;
    border-radius: 999px;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: var(--secondary-text-color);
    background: rgba(127, 127, 127, 0.16);
  }

  .add-tag.pro {
    color: #fff;
    background: linear-gradient(135deg, #7c4dff, #e040fb);
  }

  .add-tag ha-icon,
  .add-tile .add-tag ha-icon {
    --mdc-icon-size: 10px;
    color: inherit;
  }

  .add-tile.wide {
    grid-column: 1 / -1;
    flex-direction: row;
    min-height: 56px;
    background: rgba(var(--st-rgb), 0.1);
    border-color: rgba(var(--st-rgb), 0.35);
  }

  .hist {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 10px 8px;
    border-bottom: 1px solid var(--st-border);
    font-size: 13px;
  }

  .hist small {
    display: block;
    color: var(--secondary-text-color);
    font-size: 11px;
  }

  /* Canvas */

  .canvas {
    position: relative;
    flex: 1 1 auto;
    min-width: 0;
    min-height: 0;
    overflow: auto;
    background:
      radial-gradient(rgba(127, 127, 127, 0.16) 1px, transparent 1px) 0 0 / 18px 18px,
      var(--secondary-background-color, #f3f3f3);
    -webkit-overflow-scrolling: touch;
  }

  .canvas.full {
    background: var(--lovelace-background, var(--primary-background-color));
  }

  .frame-wrap {
    position: relative;
    min-height: 100%;
    margin: 0 auto;
    width: 100%;
    max-width: var(--frame-w, 100%);
    transition:
      max-width 0.4s var(--st-ease),
      margin 0.4s var(--st-ease),
      border-radius 0.4s var(--st-ease),
      box-shadow 0.4s var(--st-ease);
    background: var(--lovelace-background, var(--primary-background-color));
  }

  .canvas:not(.full) .frame-wrap {
    margin: 20px auto;
    min-height: calc(100% - 40px);
    border-radius: 22px;
    overflow: hidden;
    box-shadow:
      0 0 0 1px var(--st-border),
      0 18px 50px rgba(0, 0, 0, 0.18);
  }

  .canvas {
    display: flex;
    flex-direction: column;
  }

  .canvas-inner {
    flex: 1 0 auto;
    display: flex;
    flex-direction: column;
  }

  .canvas-inner > .frame-wrap {
    flex: 1 0 auto;
  }

  .layer.fs {
    cursor: pointer;
    gap: 4px;
    padding-left: 2px;
    border-top: 2px solid transparent;
  }

  .layer.fs.drop {
    border-top-color: var(--primary-color);
  }
  .layer.fs {
    padding-left: calc(2px + var(--depth, 0) * 12px);
  }
  .layer.fs.drop-in {
    background: rgba(var(--st-rgb), 0.14);
    box-shadow: inset 0 0 0 2px var(--primary-color);
  }
  .layer.fs.group .l-name {
    font-weight: 600;
  }
  .mod-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 12px 14px 16px;
  }
  .mod-intro {
    font-size: 13px;
    color: var(--secondary-text-color);
    margin-bottom: 4px;
  }
  .mod-place {
    margin-top: 8px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--secondary-text-color);
  }
  .mod-row {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-left: calc(var(--depth, 0) * 14px);
  }
  .mod-open {
    flex: 1;
    min-width: 0;
    min-height: 48px;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 0 12px;
    border: 1px solid var(--st-border);
    border-radius: 12px;
    background: transparent;
    color: var(--primary-text-color);
    font: inherit;
    font-size: 14px;
    text-align: left;
    cursor: pointer;
    transition:
      background 0.15s ease,
      border-color 0.15s ease;
  }
  .mod-open:hover,
  .mod-open:focus-visible {
    background: var(--st-hover, rgba(127, 127, 127, 0.12));
    border-color: var(--primary-color);
    outline: none;
  }
  .mod-open ha-icon {
    --mdc-icon-size: 20px;
    color: var(--secondary-text-color);
    flex-shrink: 0;
  }
  .mod-name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .mod-add {
    min-height: 48px;
    margin-top: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    border: 1px dashed var(--st-border);
    border-radius: 12px;
    background: transparent;
    color: var(--primary-color);
    font: inherit;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
  }
  .mod-add:hover,
  .mod-add:focus-visible {
    border-color: var(--primary-color);
    background: var(--st-hover, rgba(127, 127, 127, 0.12));
    outline: none;
  }
  .add-target {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0 12px 8px;
    padding: 8px 10px;
    border-radius: 10px;
    background: var(--st-surface-2);
    font-size: 13px;
    color: var(--secondary-text-color);
  }
  .add-target span {
    flex: 1;
    min-width: 0;
  }
  .add-target b {
    color: var(--primary-text-color);
    font-weight: 600;
  }
  .mod-builder {
    margin-top: 10px;
    align-self: flex-start;
  }
  .mod-back {
    margin: 10px 14px 0;
  }

  /* Tall enough for the row's buttons, so the row does not grow when they appear. */
  .layer.fs.child {
    min-height: 40px;
    padding-top: 0;
    padding-bottom: 0;
  }
  /* Deep rows keep their room for the name: the row's buttons come on hover or when picked. */
  .layer.fs.child .ib.small:not(.caret) {
    display: none;
  }
  .layer.fs.child:hover .ib.small:not(.caret),
  .layer.fs.child.sel .ib.small:not(.caret) {
    display: inline-flex;
  }
  .layer.fs .kind-ic {
    --mdc-icon-size: 18px;
    opacity: 0.8;
    flex: none;
  }
  .layer.fs .caret {
    opacity: 0.8;
    flex: none;
  }
  .l-rename {
    width: 100%;
    box-sizing: border-box;
    font: inherit;
    font-weight: 600;
    color: var(--primary-text-color);
    background: var(--card-background-color, #fff);
    border: 1px solid var(--primary-color);
    border-radius: 6px;
    padding: 2px 6px;
    outline: none;
  }
  .layer-empty {
    padding: 6px 8px 8px calc(30px + var(--depth, 0) * 12px);
    font-size: 12px;
    color: var(--secondary-text-color);
  }
  .p-bar[hidden] {
    display: none;
  }
  .many-acts {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
    gap: 8px;
    margin-bottom: 12px;
  }
  .many-act {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 10px 6px;
    border: 1px solid var(--st-border);
    border-radius: 12px;
    background: var(--card-background-color, #fff);
    color: var(--primary-text-color);
    font: inherit;
    font-size: 12px;
    cursor: pointer;
    transition:
      background 0.12s ease,
      border-color 0.12s ease;
  }
  .many-act:hover:not([disabled]) {
    border-color: var(--primary-color);
    background: rgba(var(--st-rgb), 0.06);
  }
  .many-act[disabled] {
    opacity: 0.5;
    cursor: default;
  }
  .many-act.danger {
    color: var(--error-color, #db4437);
  }
  .many-name {
    display: block;
    margin-bottom: 12px;
    font-size: 12px;
    color: var(--secondary-text-color);
  }
  .many-name input {
    display: block;
    width: 100%;
    box-sizing: border-box;
    margin-top: 4px;
    padding: 9px 10px;
    font: inherit;
    font-size: 14px;
    color: var(--primary-text-color);
    background: var(--st-surface-2);
    border: 1px solid var(--st-border);
    border-radius: 10px;
    outline: none;
  }
  .many-name input:focus {
    border-color: var(--primary-color);
  }
  .layer.fs .grip-ic,
  .layer.fs .kind-ic {
    touch-action: none;
  }
  .many-look {
    margin: 14px 0 4px;
    padding: 12px;
    border: 1px solid var(--st-border);
    border-radius: 14px;
  }
  .many-look-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--secondary-text-color);
  }
  .many-look-head .link {
    border: 0;
    background: none;
    padding: 2px 4px;
    font: inherit;
    font-size: 12px;
    text-transform: none;
    letter-spacing: 0;
    color: var(--primary-color);
    cursor: pointer;
  }
  .many-look .hint {
    margin-top: 8px;
  }
  .layer-slot {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 8px 4px calc(10px + var(--depth, 0) * 12px);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--secondary-text-color);
    border-radius: 8px;
  }
  .layer-slot ha-icon {
    --mdc-icon-size: 14px;
  }
  .layer-slot .slot-count {
    margin-left: auto;
    font-weight: 500;
    opacity: 0.7;
  }
  .layer-slot.drop-in,
  .layer-empty.drop-in {
    background: rgba(var(--st-rgb), 0.14);
    box-shadow: inset 0 0 0 2px var(--primary-color);
    border-radius: 8px;
  }
  .p-note.deep {
    margin: 10px 12px 0;
  }
  .layers-group {
    margin: 0 0 8px;
    width: 100%;
    justify-content: center;
  }

  .layer.fs.faded .l-text {
    opacity: 0.5;
  }

  .layer.fs .grip-ic {
    cursor: grab;
    opacity: 0.5;
  }

  .layer.fs .l-text {
    flex: 1;
    min-width: 0;
  }

  .ib.small {
    width: 28px;
    height: 28px;
    --mdc-icon-size: 16px;
    opacity: 0.55;
  }

  .layer.fs:hover .ib.small,
  .ib.small.on {
    opacity: 1;
  }

  .ib.small.on ha-icon {
    color: var(--primary-color);
  }

  .fly-note {
    padding: 2px 10px 10px;
    font-size: 12px;
    line-height: 1.4;
    color: var(--secondary-text-color);
  }

  .frame-bg {
    position: absolute;
    inset: 0;
    z-index: 0;
    pointer-events: none;
  }

  #frame {
    position: relative;
    z-index: 1;
    min-height: 240px;
  }

  .menu-scrim {
    position: absolute;
    inset: 0;
    z-index: 40;
  }

  .menu {
    position: absolute;
    z-index: 41;
    width: 228px;
    max-height: calc(100% - 16px);
    overflow-y: auto;
    box-sizing: border-box;
    padding: 6px;
    border-radius: 14px;
    background: var(--st-surface);
    border: 1px solid var(--st-border);
    box-shadow: 0 16px 44px rgba(0, 0, 0, 0.28);
    transform-origin: top left;
    animation: st-pop 0.14s var(--st-ease) both;
  }

  .menu-item {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: 34px;
    padding: 6px 10px;
    border: 0;
    border-radius: 9px;
    background: none;
    color: inherit;
    font: inherit;
    font-size: 13px;
    text-align: left;
    cursor: pointer;
  }

  .menu-item span {
    flex: 1;
  }

  .menu-item ha-icon {
    --mdc-icon-size: 17px;
    color: var(--secondary-text-color);
  }

  .menu-item kbd {
    font: inherit;
    font-size: 11px;
    color: var(--secondary-text-color);
  }

  .menu-item:hover:not(:disabled),
  .menu-item:focus-visible {
    background: rgba(var(--st-rgb), 0.12);
    outline: none;
  }

  .menu-item:disabled {
    opacity: 0.4;
    cursor: default;
  }

  .menu-item.danger,
  .menu-item.danger ha-icon {
    color: var(--error-color, #db4437);
  }

  .menu-sep {
    height: 1px;
    margin: 5px 8px;
    background: var(--st-border);
  }

  @keyframes st-pop {
    from {
      opacity: 0;
      transform: scale(0.96);
    }
  }

  .btn.wide {
    width: 100%;
    justify-content: center;
    margin-top: 10px;
  }

  .dash-path {
    margin: 2px 0 6px;
    font-size: 12px;
    color: var(--secondary-text-color);
    font-family: var(--code-font-family, ui-monospace, monospace);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .menu-title {
    padding: 6px 12px 4px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--secondary-text-color);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  #frame.select {
    user-select: none;
    -webkit-user-select: none;
  }

  .drop-bar {
    position: absolute;
    z-index: 6;
    border-radius: 4px;
    background: var(--primary-color);
    box-shadow: 0 0 0 3px rgba(var(--st-rgb), 0.25);
    pointer-events: none;
    animation: st-pop 0.12s ease;
  }

  .ghost {
    position: absolute;
    z-index: 40;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    max-width: 240px;
    padding: 6px 10px;
    border-radius: 10px;
    background: var(--primary-color);
    color: var(--text-primary-color, #fff);
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    transform: translate(12px, 12px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3);
    pointer-events: none;
    --mdc-icon-size: 14px;
  }

  .layer.drop-before {
    box-shadow: inset 0 2px 0 var(--primary-color);
  }

  .layer.drop-after {
    box-shadow: inset 0 -2px 0 var(--primary-color);
  }

  .sec-label {
    cursor: context-menu;
  }

  .bg-kinds {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(78px, 1fr));
    gap: 6px;
    margin-bottom: 10px;
  }

  .bg-kind {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    min-height: 56px;
    padding: 8px 4px;
    border: 1px solid var(--st-border);
    border-radius: 12px;
    background: var(--st-surface);
    color: var(--secondary-text-color);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    transition:
      border-color 0.15s ease,
      color 0.15s ease,
      background 0.15s ease;
    --mdc-icon-size: 20px;
  }

  .bg-kind:hover {
    color: var(--primary-text-color);
    background: var(--st-surface-2);
  }

  .bg-kind.on {
    border-color: var(--primary-color);
    color: var(--primary-color);
    background: rgba(var(--st-rgb), 0.1);
    font-weight: 600;
  }

  .arrange {
    border-bottom: 1px solid var(--st-border);
    flex-shrink: 0;
  }

  .ar-head {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    min-height: 44px;
    padding: 6px 14px;
    border: none;
    background: none;
    color: var(--primary-text-color);
    font-size: 13px;
    font-weight: 600;
    text-align: left;
    cursor: pointer;
    --mdc-icon-size: 18px;
  }

  .ar-head > ha-icon:first-child {
    color: var(--primary-color);
  }

  .ar-title {
    flex: 1;
    min-width: 0;
  }

  .ar-sum {
    font-size: 12px;
    font-weight: 500;
    color: var(--secondary-text-color);
    white-space: nowrap;
  }

  .ar-caret {
    color: var(--secondary-text-color);
    transition: transform 0.18s ease;
  }

  .arrange.open .ar-caret {
    transform: rotate(180deg);
  }

  .ar-body {
    padding: 2px 14px 10px;
    animation: st-pop 0.14s ease;
  }

  .ar-grid {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 6px;
    margin-bottom: 8px;
  }

  .ar-num {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
    font-size: 11px;
    color: var(--secondary-text-color);
  }

  .ar-num input {
    width: 100%;
    min-width: 0;
    height: 34px;
    padding: 0 6px;
    box-sizing: border-box;
    border: 1px solid var(--st-border);
    border-radius: 8px;
    background: var(--st-surface-2);
    color: var(--primary-text-color);
    font: inherit;
    font-size: 13px;
  }

  .ar-num input:focus {
    outline: none;
    border-color: var(--primary-color);
  }

  .ar-num input:disabled {
    opacity: 0.5;
  }

  .ar-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 2px;
    min-height: 36px;
  }

  .ar-row.muted .ar-btn {
    opacity: 0.6;
  }

  .ar-label {
    flex: 1 1 96px;
    min-width: 96px;
    font-size: 12px;
    color: var(--secondary-text-color);
  }

  .ar-btn {
    width: 34px;
    height: 34px;
    --mdc-icon-size: 18px;
  }

  .ar-btn.on {
    background: rgba(var(--st-rgb), 0.14);
  }

  .ar-btn.on ha-icon {
    color: var(--primary-color);
  }

  @media (pointer: coarse) {
    .ar-btn {
      width: 44px;
      height: 44px;
    }
    .ar-num input {
      height: 44px;
    }
  }

  .hint {
    margin-top: 8px;
    font-size: 12px;
    line-height: 1.45;
    color: var(--secondary-text-color);
  }

  @media (pointer: coarse) {
    .menu-item {
      min-height: 44px;
    }
  }

  #frame.select * {
    cursor: default;
  }

  #frame > * {
    display: block;
    min-height: 240px;
    animation: st-fade 0.25s ease both;
  }

  .ring {
    position: absolute;
    pointer-events: none;
    border-radius: 14px;
    z-index: 2;
    transition:
      top 0.2s var(--st-ease),
      left 0.2s var(--st-ease),
      width 0.2s var(--st-ease),
      height 0.2s var(--st-ease),
      opacity 0.15s ease;
  }

  .ring.hover {
    border: 1.5px dashed rgba(var(--st-rgb), 0.75);
    background: rgba(var(--st-rgb), 0.05);
  }

  /* Rows and columns: blue is a row, amber is a column, everywhere they show. */
  :host {
    --st-row: var(--primary-color);
    --st-col: #d98a12;
  }
  .ring.part {
    border-radius: 10px;
    z-index: 3;
  }
  .ring.part.row {
    border: 2px solid var(--st-row);
    background: rgba(var(--st-rgb), 0.08);
  }
  .ring.part.col {
    border: 2px solid var(--st-col);
    background: rgba(217, 138, 18, 0.1);
  }
  .ring.part.hover {
    border-style: dashed;
    border-width: 1.5px;
    background: none;
  }
  .ring.part .ring-tag {
    position: absolute;
    top: -10px;
    left: 8px;
    padding: 1px 7px;
    border-radius: 6px;
    font-size: 10px;
    font-weight: 700;
    line-height: 16px;
    color: #fff;
    background: var(--st-row);
    white-space: nowrap;
  }
  .ring.part.col .ring-tag {
    background: var(--st-col);
  }
  .ring.part.hover .ring-tag {
    opacity: 0.85;
  }

  .cmap {
    padding: 10px 12px 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    position: relative;
    user-select: none;
    -webkit-user-select: none;
  }
  .cm-intro {
    font-size: 12px;
    line-height: 1.4;
    color: var(--secondary-text-color);
    margin: 0 2px 2px;
  }
  .cm-row {
    border: 1.5px solid rgba(var(--st-rgb), 0.38);
    background: rgba(var(--st-rgb), 0.06);
    border-radius: 12px;
    padding: 6px;
    cursor: pointer;
    transition:
      border-color 0.15s ease,
      box-shadow 0.15s ease,
      background 0.15s ease;
  }
  .cm-row:hover {
    border-color: rgba(var(--st-rgb), 0.7);
  }
  .cm-row.sel {
    border-color: var(--st-row);
    box-shadow: 0 0 0 3px rgba(var(--st-rgb), 0.2);
    background: rgba(var(--st-rgb), 0.1);
  }
  .cm-rh {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0 2px 6px;
    min-height: 26px;
  }
  .cm-tag,
  .cm-ctag,
  .layer-part .pt {
    font-style: normal;
    font-size: 10px;
    font-weight: 700;
    line-height: 16px;
    padding: 1px 7px;
    border-radius: 6px;
    color: #fff;
    background: var(--st-row);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 60%;
  }
  .cm-ctag,
  .layer-part .pt.col {
    background: var(--st-col);
  }
  .cm-ctag {
    align-self: flex-start;
    max-width: 100%;
  }
  .cm-sub,
  .layer-part .pt-sub {
    font-size: 11px;
    color: var(--secondary-text-color);
    white-space: nowrap;
  }
  .cm-rh {
    cursor: grab;
    touch-action: none;
  }
  .cm-grip {
    --mdc-icon-size: 16px;
    opacity: 0.55;
    flex: none;
    margin: 0 -4px 0 -2px;
  }
  .cm-ch {
    display: flex;
    align-items: center;
    gap: 4px;
    min-height: 28px;
    margin: -5px -5px 2px;
    padding: 2px 6px 2px 4px;
    border-radius: 7px 7px 0 0;
    background: rgba(217, 138, 18, 0.2);
    color: var(--primary-text-color);
    font-size: 11px;
    font-weight: 700;
    cursor: grab;
    touch-action: none;
    transition: background 0.15s ease;
  }
  .cm-ch span {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cm-ch .cm-grip {
    margin: 0;
    color: var(--st-col);
    opacity: 1;
  }
  .cm-ch .cm-open {
    --mdc-icon-size: 14px;
    opacity: 0.5;
    flex: none;
  }
  .cm-col:hover .cm-ch,
  .cm-ch:hover {
    background: rgba(217, 138, 18, 0.34);
  }
  .cm-col.sel .cm-ch {
    background: var(--st-col);
    color: #fff;
  }
  .cm-col.sel .cm-ch .cm-grip,
  .cm-col.sel .cm-ch .cm-open {
    color: #fff;
    opacity: 1;
  }
  .cm-col.ins-before {
    box-shadow: -5px 0 0 -1px var(--st-col);
  }
  .cm-col.ins-after {
    box-shadow: 5px 0 0 -1px var(--st-col);
  }
  .cm-row.ins-before {
    box-shadow: 0 -5px 0 -1px var(--st-row);
  }
  .cm-row.ins-after {
    box-shadow: 0 5px 0 -1px var(--st-row);
  }
  .cm-ghost.part {
    transform: translate(-85%, -60%) rotate(-2deg);
    color: #fff;
    border-color: transparent;
    background: var(--st-row);
  }
  .cm-ghost.part.col {
    background: var(--st-col);
  }
  .cm-ghost.part ha-icon {
    color: #fff;
  }
  :host([touch]) .cm-ch {
    min-height: 40px;
  }
  .cm-mini {
    margin-left: auto;
    width: 28px;
    height: 26px;
    border: 0;
    border-radius: 8px;
    background: none;
    color: var(--secondary-text-color);
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    --mdc-icon-size: 17px;
  }
  .cm-mini:hover:not([disabled]) {
    background: rgba(var(--st-rgb), 0.16);
    color: var(--primary-color);
  }
  .cm-mini[disabled] {
    opacity: 0.35;
    cursor: default;
  }
  .cm-cols {
    display: flex;
    gap: 6px;
    align-items: stretch;
  }
  .cm-col {
    min-width: 0;
    border: 1.5px dashed rgba(217, 138, 18, 0.55);
    background: rgba(217, 138, 18, 0.07);
    border-radius: 9px;
    padding: 5px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    cursor: pointer;
    transition:
      border-color 0.15s ease,
      box-shadow 0.15s ease;
  }
  .cm-col:hover {
    border-color: var(--st-col);
  }
  .cm-col.sel {
    border-style: solid;
    border-color: var(--st-col);
    box-shadow: 0 0 0 3px rgba(217, 138, 18, 0.22);
  }
  .cm-col.drop {
    border-style: solid;
    border-color: var(--primary-color);
    background: rgba(var(--st-rgb), 0.1);
  }
  .cm-chip {
    display: flex;
    align-items: center;
    gap: 5px;
    min-width: 0;
    min-height: 30px;
    padding: 4px 7px;
    border: 1px solid var(--st-border);
    border-radius: 8px;
    background: var(--st-surface);
    color: var(--primary-text-color);
    font: inherit;
    font-size: 12px;
    font-weight: 600;
    text-align: left;
    cursor: grab;
    touch-action: none;
    --mdc-icon-size: 15px;
    transition:
      border-color 0.15s ease,
      transform 0.15s var(--st-ease),
      opacity 0.15s ease;
  }
  .cm-chip ha-icon {
    color: var(--primary-color);
    flex: none;
  }
  .cm-chip span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cm-chip:hover {
    border-color: var(--primary-color);
  }
  .cm-chip.lifted {
    opacity: 0.35;
  }
  .cmap.dragging,
  .cmap.dragging .cm-chip,
  .cmap.dragging .cm-col,
  .cmap.dragging .cm-row {
    cursor: grabbing;
  }
  .cm-line {
    height: 3px;
    border-radius: 2px;
    background: var(--primary-color);
    margin: -1px 0;
  }
  .cm-plus {
    border: 1px dashed var(--st-border);
    border-radius: 8px;
    background: none;
    color: var(--secondary-text-color);
    min-height: 24px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    --mdc-icon-size: 15px;
  }
  .cm-plus:hover,
  .cm-addrow:hover {
    border-color: var(--primary-color);
    color: var(--primary-color);
    background: rgba(var(--st-rgb), 0.08);
  }
  .cm-addrow {
    border: 1.5px dashed var(--st-border);
    border-radius: 12px;
    background: none;
    color: var(--secondary-text-color);
    font: inherit;
    font-size: 12px;
    font-weight: 600;
    min-height: 36px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    --mdc-icon-size: 16px;
  }
  .cm-lays {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-top: 2px;
  }
  .cm-lab {
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--secondary-text-color);
  }
  .cm-lay-list {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .cm-lay {
    flex: 1 1 54px;
    max-width: 90px;
    height: 30px;
    padding: 4px;
    display: flex;
    gap: 3px;
    border: 1.5px solid var(--st-border);
    border-radius: 8px;
    background: none;
    cursor: pointer;
  }
  .cm-lay i {
    background: var(--secondary-text-color);
    opacity: 0.45;
    border-radius: 3px;
  }
  .cm-lay:hover {
    border-color: var(--primary-color);
  }
  .cm-lay.on {
    border-color: var(--primary-color);
    background: rgba(var(--st-rgb), 0.12);
  }
  .cm-lay.on i {
    background: var(--primary-color);
    opacity: 1;
  }
  .cm-ghost {
    position: fixed;
    z-index: 100;
    pointer-events: none;
    transform: translate(-30%, -60%) rotate(-3deg);
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 5px 9px;
    border-radius: 8px;
    border: 1px solid var(--primary-color);
    background: var(--st-surface);
    color: var(--primary-text-color);
    font-size: 12px;
    font-weight: 600;
    box-shadow: 0 8px 20px rgba(0, 0, 0, 0.3);
    --mdc-icon-size: 15px;
    white-space: nowrap;
  }
  .cm-ghost ha-icon {
    color: var(--primary-color);
  }
  :host([touch]) .cm-chip {
    min-height: 40px;
  }
  :host([touch]) .cm-plus {
    min-height: 36px;
  }
  :host([touch]) .cm-mini {
    width: 40px;
    height: 36px;
  }
  :host([touch]) .cm-addrow,
  :host([touch]) .cm-lay {
    min-height: 44px;
  }

  .layer-part {
    display: flex;
    align-items: center;
    gap: 7px;
    min-height: 30px;
    padding: 2px 8px 2px calc(10px + var(--depth, 0) * 12px);
    border-radius: 8px;
    cursor: pointer;
  }
  .layer-part:hover {
    background: rgba(var(--st-rgb), 0.08);
  }
  .layer-part.sel {
    background: rgba(var(--st-rgb), 0.16);
  }
  .layer-part.drop-in {
    background: rgba(var(--st-rgb), 0.14);
    box-shadow: inset 0 0 0 2px var(--primary-color);
  }
  :host([touch]) .layer-part {
    min-height: 40px;
  }

  .ring.drop-in {
    border: 2px solid var(--primary-color);
    background: rgba(var(--st-rgb), 0.12);
    box-shadow: 0 0 0 4px rgba(var(--st-rgb), 0.18);
    z-index: 4;
    animation: st-pop 0.2s var(--st-spring) both;
  }

  .ring.drop-in .ring-label ha-icon {
    --mdc-icon-size: 14px;
  }

  .ring.sel {
    border: 2px solid var(--primary-color);
    box-shadow:
      0 0 0 4px rgba(var(--st-rgb), 0.18),
      0 8px 24px rgba(var(--st-rgb), 0.18);
    animation: st-pop 0.28s var(--st-spring) both;
  }

  .ring-label {
    position: absolute;
    left: -2px;
    top: -26px;
    max-width: 100%;
    height: 24px;
    padding: 0 8px;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    border-radius: 8px 8px 0 0;
    background: var(--primary-color);
    color: var(--text-primary-color, #fff);
    font-size: 11px;
    font-weight: 700;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .ring-label.below {
    top: auto;
    bottom: -26px;
    border-radius: 0 0 8px 8px;
  }

  .ring-label.inside {
    top: 0;
    left: 0;
    border-radius: 12px 0 8px 0;
  }

  /* Sits on the ring's top edge, so it covers as little as possible of the card above. */
  .ring-tools {
    position: absolute;
    right: 8px;
    top: -21px;
    display: flex;
    gap: 2px;
    padding: 3px;
    border-radius: 12px;
    background: var(--st-surface);
    box-shadow:
      0 0 0 1px var(--st-border),
      0 6px 18px rgba(0, 0, 0, 0.2);
    pointer-events: auto;
    animation: st-rise 0.22s var(--st-ease) both;
  }

  .ring-tools.below {
    top: auto;
    bottom: -21px;
  }
  :host([touch]) .ring-tools {
    top: -27px;
  }
  :host([touch]) .ring-tools.below {
    top: auto;
    bottom: -27px;
  }

  .ring-tools .ib {
    width: 32px;
    height: 32px;
  }

  .ring-tools .ib ha-icon {
    --mdc-icon-size: 18px;
  }

  .canvas-msg {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    min-height: 320px;
    padding: 32px;
    text-align: center;
    color: var(--secondary-text-color);
    line-height: 1.5;
  }

  .canvas-msg ha-icon {
    --mdc-icon-size: 44px;
    color: var(--primary-color);
    opacity: 0.8;
  }

  .canvas-msg h3 {
    margin: 0;
    color: var(--primary-text-color);
    font-size: 18px;
  }

  .canvas-msg p {
    margin: 0;
    max-width: 52ch;
    font-size: 14px;
  }

  .banner {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    padding: 8px 14px;
    font-size: 13px;
    background: rgba(255, 152, 0, 0.14);
    border-bottom: 1px solid rgba(255, 152, 0, 0.3);
    animation: st-rise 0.25s var(--st-ease) both;
  }

  .banner ha-icon {
    --mdc-icon-size: 18px;
    color: var(--warning-color, #ff9800);
  }

  .banner span {
    flex: 1 1 200px;
  }

  /* FreeSpace canvas tools: a row above the page, never over the cards */

  .fs-bar {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 4px 10px;
    min-height: 44px;
    box-sizing: border-box;
    border-bottom: 1px solid var(--divider-color);
    background: var(--card-background-color, var(--primary-background-color));
    overflow-x: auto;
    scrollbar-width: none;
    flex: 0 0 auto;
  }
  .fs-bar::-webkit-scrollbar {
    display: none;
  }
  .ft {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-width: 36px;
    height: 36px;
    padding: 0 8px;
    border: 0;
    border-radius: 10px;
    background: transparent;
    color: var(--primary-text-color);
    font: inherit;
    font-size: 13px;
    cursor: pointer;
    white-space: nowrap;
    flex: 0 0 auto;
    transition: background 0.15s var(--st-ease);
  }
  .ft ha-icon {
    --mdc-icon-size: 20px;
  }
  .ft:hover:not([disabled]) {
    background: var(--secondary-background-color, rgba(127, 127, 127, 0.12));
  }
  .ft.on {
    background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.14);
    color: var(--primary-color);
  }
  .ft[disabled] {
    opacity: 0.38;
    cursor: default;
  }
  .ft.zoom {
    min-width: 56px;
    font-variant-numeric: tabular-nums;
  }
  .ft-sep {
    width: 1px;
    height: 22px;
    margin: 0 4px;
    background: var(--divider-color);
    flex: 0 0 auto;
  }
  .ft-seg {
    display: inline-flex;
    gap: 2px;
    padding: 2px;
    border-radius: 12px;
    background: var(--secondary-background-color, rgba(127, 127, 127, 0.1));
  }
  .ft-grow {
    flex: 1 1 auto;
  }
  .ft-hint {
    font-size: 12px;
    color: var(--secondary-text-color);
    white-space: nowrap;
  }
  :host([layout='narrow']) .fs-bar .ft {
    min-width: 44px;
    height: 44px;
  }

  /* Right panel */

  .panel {
    position: relative;
    width: var(--panel-w, 440px);
    max-width: 70%;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    min-height: 0;
    background: var(--st-surface);
    border-left: 1px solid var(--st-border);
    transition:
      width 0.28s var(--st-ease),
      opacity 0.2s ease,
      transform 0.3s var(--st-ease);
    z-index: 3;
  }

  .panel.closed {
    width: 0;
    opacity: 0;
    border-left-color: transparent;
    pointer-events: none;
    overflow: hidden;
  }

  .panel.dragging {
    transition: none;
  }

  .grip {
    position: absolute;
    left: -5px;
    top: 0;
    bottom: 0;
    width: 10px;
    cursor: col-resize;
    z-index: 6;
    touch-action: none;
  }

  .grip::after {
    content: '';
    position: absolute;
    left: 4px;
    top: 0;
    bottom: 0;
    width: 2px;
    background: var(--primary-color);
    opacity: 0;
    transition: opacity 0.15s ease;
  }

  .grip:hover::after,
  .panel.dragging .grip::after {
    opacity: 1;
  }

  .p-head {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 12px 12px 10px 16px;
    border-bottom: 1px solid var(--st-border);
    min-width: 0;
  }

  /* The settings title bar: the primary colour with contrasting text, so the panel for
     the thing you picked reads as its own area under Layers. */
  .p-head {
    background: var(--primary-color);
    color: var(--text-primary-color, #fff);
    border-bottom: 0;
    padding: 10px 10px 10px 14px;
  }
  .p-head .p-icon {
    background: rgba(255, 255, 255, 0.2);
    color: inherit;
  }
  .p-head ha-icon,
  .p-head .crumbs,
  .p-head .crumbs button:hover,
  .p-head .ib {
    color: inherit;
  }
  .p-head .crumbs {
    opacity: 0.86;
  }
  .p-head .ib:hover {
    background: rgba(255, 255, 255, 0.2);
  }
  .p-head .ib:focus-visible {
    box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.55);
  }

  .p-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    flex-shrink: 0;
    border-radius: 10px;
    background: rgba(var(--st-rgb), 0.14);
    color: var(--primary-color);
  }

  .p-icon ha-icon {
    --mdc-icon-size: 20px;
  }

  .p-titles {
    flex: 1;
    min-width: 0;
  }

  .p-name {
    font-size: 15px;
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .crumbs {
    display: flex;
    align-items: center;
    gap: 2px;
    min-width: 0;
    font-size: 12px;
    color: var(--secondary-text-color);
    overflow-x: auto;
    scrollbar-width: none;
    white-space: nowrap;
  }

  .crumbs::-webkit-scrollbar {
    display: none;
  }

  .crumbs button {
    flex: none;
    padding: 0 2px;
    border: none;
    border-radius: 4px;
    background: none;
    color: inherit;
    font-size: 12px;
    cursor: pointer;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 14ch;
  }

  .crumbs button:hover {
    color: var(--primary-color);
    text-decoration: underline;
  }

  .crumbs ha-icon {
    --mdc-icon-size: 14px;
    flex-shrink: 0;
  }

  .p-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 6px 8px;
    padding: 8px 12px 8px 16px;
    border-bottom: 1px solid var(--st-border);
  }

  /* Settings tabs: a sunken track with the active tab as a solid pill. */
  .p-tabs {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: stretch;
    gap: 2px;
    margin: 8px 6px 6px;
    padding: 4px;
    border-radius: 14px;
    background: var(--st-surface-2);
    box-shadow: inset 0 0 0 1px var(--st-border);
    overflow-x: auto;
    scrollbar-width: none;
    flex-shrink: 0;
  }

  .p-tabs::-webkit-scrollbar {
    display: none;
  }

  .p-tabs button {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    flex: 1 1 0;
    min-width: 44px;
    padding: 7px 2px;
    border: 0;
    border-radius: 10px;
    background: none;
    color: var(--secondary-text-color);
    font: inherit;
    font-size: 11.5px;
    font-weight: 600;
    cursor: pointer;
    transition:
      color 0.18s ease,
      background 0.18s ease,
      box-shadow 0.18s ease,
      transform 0.15s var(--st-ease);
  }

  .p-tabs button ha-icon {
    --mdc-icon-size: 20px;
  }

  .p-tabs button:hover {
    background: rgba(var(--st-rgb), 0.1);
    color: var(--primary-text-color);
  }

  .p-tabs button:active {
    transform: scale(0.96);
  }

  .p-tabs button:focus-visible {
    outline: none;
    box-shadow: var(--st-focus);
  }

  .p-tabs button.on,
  .p-tabs button.on:hover {
    background: var(--primary-color);
    color: var(--text-primary-color, #fff);
    box-shadow: 0 2px 6px rgba(var(--st-rgb), 0.45);
  }

  .p-tabs button.icon-only {
    flex: 0 0 34px;
    min-width: 34px;
    justify-content: center;
  }

  .p-bar.slim {
    padding: 4px 8px 4px 12px;
    min-height: 40px;
  }

  .p-hint {
    min-width: 0;
  }

  .p-hint .link,
  .keys-link,
  .mod-builder,
  .mod-back {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 6px;
    border: 0;
    border-radius: 8px;
    background: none;
    color: var(--secondary-text-color);
    font: inherit;
    font-size: 12px;
    cursor: pointer;
  }

  .keys-link {
    margin: 10px 0 0;
    font-size: 13px;
  }

  @media (pointer: coarse) {
    .keys-link,
    .add-filter button {
      min-height: 44px;
    }
  }

  .p-hint .link:hover,
  .keys-link:hover {
    color: var(--primary-color);
    background: rgba(var(--st-rgb), 0.06);
  }

  .p-hint .link ha-icon {
    --mdc-icon-size: 16px;
  }

  .p-body[hidden] {
    display: none;
  }

  .p-actions {
    display: flex;
    gap: 2px;
  }

  .p-body {
    flex: 1;
    min-height: 0;
    overflow: auto;
    padding: 12px 16px 24px;
    animation: st-fade 0.22s ease both;
  }

  .p-body.flush {
    padding: 0;
  }

  #editor-host {
    display: block;
    min-height: 40px;
  }

  #editor-host[hidden] {
    display: none;
  }

  .p-note {
    display: flex;
    gap: 10px;
    padding: 12px;
    margin-bottom: 12px;
    border-radius: 12px;
    background: var(--st-surface-2);
    font-size: 13px;
    line-height: 1.45;
    color: var(--secondary-text-color);
  }

  .p-note ha-icon {
    --mdc-icon-size: 18px;
    flex-shrink: 0;
    color: var(--primary-color);
  }

  .group-title {
    margin: 18px 0 8px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--secondary-text-color);
  }

  .group-title:first-child {
    margin-top: 0;
  }

  .row-btns {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }

  .code {
    display: block;
    width: 100%;
    min-height: 320px;
    height: 100%;
    padding: 12px;
    border: 1px solid var(--st-border);
    border-radius: 12px;
    background: var(--code-editor-background-color, var(--st-surface-2));
    color: var(--primary-text-color);
    font-family: var(
      --ha-font-family-code,
      ui-monospace,
      SFMono-Regular,
      Menlo,
      Consolas,
      monospace
    );
    font-size: 13px;
    line-height: 1.5;
    tab-size: 2;
    resize: vertical;
    white-space: pre;
    overflow: auto;
  }

  .code-box {
    min-height: 320px;
    border: 1px solid var(--st-border);
    border-radius: 12px;
    overflow: hidden;
    background: var(--code-editor-background-color, var(--st-surface-2));
  }

  .code-box ha-code-editor {
    display: block;
    --code-mirror-max-height: none;
    font-size: 13px;
  }

  .code-box.bad,
  .code.bad {
    border-color: var(--error-color, #f44336);
  }

  .code-err {
    margin-top: 8px;
    font-size: 12px;
    color: var(--error-color, #f44336);
    white-space: pre-wrap;
  }

  /* Toast */

  .toast {
    position: absolute;
    left: 50%;
    bottom: 24px;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 12px;
    max-width: min(92%, 520px);
    padding: 10px 14px;
    border-radius: 12px;
    background: var(--primary-text-color);
    color: var(--primary-background-color);
    font-size: 13px;
    font-weight: 500;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
    z-index: 30;
    animation: st-toast 0.32s var(--st-spring) both;
  }

  .toast button {
    border: none;
    background: none;
    color: var(--primary-color);
    font-weight: 700;
    cursor: pointer;
    padding: 4px 6px;
    border-radius: 6px;
  }

  .toast ha-icon {
    --mdc-icon-size: 18px;
  }

  .scrim {
    position: absolute;
    inset: 0;
    background: rgba(0, 0, 0, 0.4);
    z-index: 8;
    animation: st-fade 0.2s ease both;
  }

  /* "What changed" before publishing */
  .review-scrim {
    position: absolute;
    inset: 0;
    background: rgba(0, 0, 0, 0.4);
    z-index: 30;
    animation: st-fade 0.2s ease both;
  }

  .review {
    position: absolute;
    z-index: 31;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: min(460px, calc(100% - 24px));
    max-height: min(560px, calc(100% - 24px));
    display: flex;
    flex-direction: column;
    background: var(--st-surface, var(--card-background-color));
    color: var(--primary-text-color);
    border: 1px solid var(--st-border);
    border-radius: 16px;
    box-shadow: 0 18px 48px rgba(0, 0, 0, 0.28);
    animation: st-fade 0.18s ease both;
  }

  .size-pane .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 2px 0 10px;
  }

  .size-pane .chips button {
    min-width: 44px;
    min-height: 36px;
    padding: 6px 12px;
    border: 1px solid var(--st-border);
    border-radius: 18px;
    background: none;
    color: var(--primary-text-color);
    font: inherit;
    font-size: 13px;
    cursor: pointer;
  }

  .size-pane .chips button.on {
    border-color: var(--primary-color);
    background: rgba(var(--st-rgb), 0.12);
    color: var(--primary-color);
    font-weight: 600;
  }

  .size-rows {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0 0 10px;
    font-size: 13px;
  }

  .size-rows input {
    flex: 1;
    accent-color: var(--primary-color);
  }

  .review .size-pane {
    padding: 0 8px 8px;
  }

  .page-kinds {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
    gap: 6px;
    margin: 4px 0 6px;
  }

  .page-kinds button {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 10px 4px 8px;
    min-height: 60px;
    border: 1px solid var(--st-border);
    border-radius: 10px;
    background: none;
    color: var(--primary-text-color);
    font: inherit;
    font-size: 12px;
    cursor: pointer;
  }

  .page-kinds button:hover:not(:disabled) {
    border-color: var(--primary-color);
  }

  .page-kinds button.on {
    border-color: var(--primary-color);
    background: rgba(var(--st-rgb), 0.1);
    color: var(--primary-color);
    font-weight: 600;
  }

  .page-kinds button:disabled {
    opacity: 0.5;
    cursor: default;
  }

  .key-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 7px 8px;
    font-size: 13.5px;
    border-bottom: 1px solid var(--st-border);
  }

  .key-row kbd {
    font:
      12px/1.4 ui-monospace,
      SFMono-Regular,
      Menlo,
      monospace;
    padding: 2px 7px;
    border-radius: 6px;
    border: 1px solid var(--st-border);
    background: var(--secondary-background-color);
    white-space: nowrap;
  }

  .review-head {
    padding: 18px 20px 10px;
  }

  .review-title {
    font-size: 17px;
    font-weight: 600;
  }

  .review-sub,
  .review-where {
    font-size: 12.5px;
    color: var(--secondary-text-color);
    margin-top: 2px;
  }

  .review-list {
    overflow: auto;
    padding: 0 12px;
    flex: 1 1 auto;
    min-height: 0;
  }

  .review-row {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px;
    border-radius: 10px;
    font-size: 14px;
  }

  .review-row + .review-row {
    border-top: 1px solid var(--st-border);
  }

  .review-row > ha-icon {
    --mdc-icon-size: 20px;
    color: var(--secondary-text-color);
    flex: none;
  }

  .review-row.added > ha-icon {
    color: var(--success-color, #43a047);
  }

  .review-row.removed > ha-icon {
    color: var(--error-color, #f44336);
  }

  .review-text {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .review-row .btn {
    flex: none;
    min-height: 36px;
  }

  .review-foot {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    padding: 12px 16px 16px;
  }

  @media (pointer: coarse) {
    .review-row .btn,
    .review-foot .btn {
      min-height: 44px;
    }
  }

  .bottom {
    display: none;
  }

  .brk {
    display: none;
  }

  .sheet-handle {
    display: none;
  }

  :host([layout='mid']) .panel {
    width: min(var(--panel-w, 400px), 52%);
  }

  :host([layout='mid']) .top-title span {
    max-width: 12ch;
  }

  /* ───────────── Phone: bottom bar and sheets ───────────── */

  :host([layout='narrow']) .ws {
    grid-template-rows: auto minmax(0, 1fr) auto;
  }

  :host([layout='narrow']) .top {
    flex-wrap: wrap;
    padding: 6px 8px;
    gap: 4px;
  }

  :host([layout='narrow']) .top-title {
    flex: 1 1 0;
    max-width: none;
    order: 1;
  }

  :host([layout='narrow']) .top-tools {
    display: contents;
  }

  :host([layout='narrow']) .top-tools > * {
    order: 6;
  }

  :host([layout='narrow']) .top-tools > .draft {
    order: 2;
    padding: 6px;
  }

  :host([layout='narrow']) .top-tools > .btn {
    order: 3;
  }

  :host([layout='narrow']) .brk {
    display: block;
    order: 4;
    flex-basis: 100%;
    height: 0;
  }

  :host([layout='narrow']) .body {
    overflow: hidden;
  }

  :host([layout='narrow']) .top-title span {
    max-width: none;
  }

  :host([layout='narrow']) .pages {
    order: 5;
    flex: 1 1 0;
    padding: 0;
  }

  .mid-only {
    display: none;
  }
  :host([layout='mid']) .full-only,
  :host([layout='narrow']) .full-only,
  :host([layout='narrow']) .top-add {
    display: none;
  }

  /* ───────────── Top bar: Add, and the tools that used to sit in a left rail ───────────── */

  .top-add {
    height: 34px;
    padding: 0 14px 0 10px;
    border-color: transparent;
    background: rgba(var(--st-rgb), 0.14);
    color: var(--primary-color);
    font-weight: 700;
  }
  .top-add ha-icon {
    --mdc-icon-size: 20px;
  }
  .top-add:hover {
    background: rgba(var(--st-rgb), 0.22);
  }
  .top-add.on {
    background: var(--primary-color);
    color: var(--text-primary-color, #fff);
  }
  /* The two bars. The top bar says where you are and whether it is saved; the strip
     under it holds the tools, on a tinted surface so the two read as separate areas. */
  .head {
    position: relative;
    z-index: 10;
    min-width: 0;
  }
  .tools {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 48px;
    padding: 5px 12px;
    box-sizing: border-box;
    background:
      linear-gradient(rgba(var(--st-rgb), 0.06), rgba(var(--st-rgb), 0.06)),
      linear-gradient(rgba(0, 0, 0, 0.05), rgba(0, 0, 0, 0.05)), var(--st-surface);
    border-bottom: 1px solid var(--st-border);
    box-shadow: 0 4px 10px -6px rgba(0, 0, 0, 0.25);
    overflow-x: auto;
    scrollbar-width: none;
  }
  .tools::-webkit-scrollbar {
    display: none;
  }
  .tools .top-add,
  .tools .top-add.on {
    background: var(--primary-color);
    color: var(--text-primary-color, #fff);
    margin-right: 4px;
  }
  .tools .top-add:hover {
    filter: brightness(1.08);
  }
  .tools .top-add.on {
    box-shadow: 0 0 0 3px rgba(var(--st-rgb), 0.3);
  }
  /* A group of tools: one raised capsule. */
  .tg {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 2px;
    border-radius: 12px;
    background: var(--st-surface);
    box-shadow:
      0 1px 2px rgba(0, 0, 0, 0.14),
      inset 0 0 0 1px var(--st-border);
    flex: 0 0 auto;
  }
  .tg.bare {
    padding: 0;
  }
  .tg .seg {
    background: none;
  }
  .tg .seg button.on {
    background: rgba(var(--st-rgb), 0.16);
    box-shadow: none;
  }
  .tg .ft,
  .tg .ib {
    width: auto;
    min-width: 34px;
    height: 32px;
    border-radius: 9px;
  }
  .tg .ft-seg {
    background: var(--st-surface-2);
  }
  .tg .ft-sep {
    height: 18px;
    margin: 0 2px;
  }
  .tl {
    margin: 0 0 0 8px;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--secondary-text-color);
    white-space: nowrap;
    flex: 0 0 auto;
  }
  :host([layout='mid']) .tl,
  :host([layout='mid']) .tg .ft span {
    display: none;
  }
  :host([layout='mid']) .tools {
    gap: 5px;
    padding: 5px 8px;
  }
  :host([layout='mid']) .top-add {
    width: 36px;
    padding: 0;
  }
  :host([layout='mid']) .top-add span {
    display: none;
  }
  :host([touch]) .tg .ft,
  :host([touch]) .tg .ib,
  :host([touch]) .tg .seg button {
    min-width: 44px;
    height: 44px;
  }

  /* Away from phones the flyout (Add, History, Settings) drops down from the top bar
     and floats over the canvas, so the canvas keeps its full width. */
  :host(:not([layout='narrow'])) .fly {
    position: absolute;
    top: 8px;
    left: 8px;
    width: 320px;
    max-width: calc(100% - 16px);
    max-height: calc(100% - 16px);
    border: 1px solid var(--st-border);
    border-radius: 16px;
    box-shadow: 0 18px 48px rgba(0, 0, 0, 0.28);
    transform-origin: top left;
    z-index: 9;
    transition:
      opacity 0.16s ease,
      transform 0.2s var(--st-ease);
  }
  :host(:not([layout='narrow'])) .fly.at-end {
    left: auto;
    right: 8px;
    transform-origin: top right;
  }
  :host(:not([layout='narrow'])) .fly.closed {
    width: 320px;
    opacity: 0;
    transform: translateY(-8px) scale(0.98);
    border-color: var(--st-border);
    pointer-events: none;
  }
  :host(:not([layout='narrow'])) .fly.drag-away {
    opacity: 0;
    pointer-events: none;
  }
  :host(:not([layout='narrow'])) .fly-inner {
    width: 100%;
  }
  :host([layout='mid']) .mid-only {
    display: inline-flex;
  }
  :host([layout='mid']) .top-tools .seg,
  :host([layout='mid']) .top-tools .sep.wide-only {
    display: none;
  }
  :host([layout='narrow']) .wide-only {
    display: none;
  }

  :host([layout='narrow']) .rail {
    display: none;
  }

  :host([layout='narrow']) .ib,
  :host([layout='narrow']) .rail-btn,
  :host([layout='narrow']) .layer {
    min-width: 44px;
    min-height: 44px;
  }

  :host([layout='narrow']) .fly,
  :host([layout='narrow']) .panel {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    top: auto;
    width: 100%;
    max-width: none;
    height: var(--sheet-h, min(72%, 640px));
    max-height: 100%;
    border: none;
    border-radius: 20px 20px 0 0;
    box-shadow: 0 -12px 40px rgba(0, 0, 0, 0.28);
    z-index: 10;
    transform: none;
    opacity: 1;
  }

  :host([layout='narrow']) .panel {
    height: var(--sheet-h, min(64%, 620px));
  }

  :host([layout='narrow']) .sheet-drag {
    transition: none !important;
    user-select: none;
  }

  :host([layout='narrow']) .fly.closed,
  :host([layout='narrow']) .panel.closed {
    width: 100%;
    opacity: 1;
    transform: translateY(105%);
  }

  :host([layout='narrow']) .fly-inner {
    width: 100%;
  }

  :host([layout='narrow']) .grip {
    display: none;
  }

  :host([layout='narrow']) .sheet-handle {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 24px;
    flex-shrink: 0;
    cursor: grab;
    touch-action: none;
  }

  :host([layout='narrow']) .sheet-handle::before {
    content: '';
    width: 40px;
    height: 5px;
    border-radius: 3px;
    background: var(--secondary-text-color);
    opacity: 0.45;
  }

  :host([layout='narrow']) .sheet-drag .sheet-handle::before {
    opacity: 0.8;
  }

  :host([layout='narrow']) .bottom {
    display: flex;
    justify-content: space-around;
    padding: 4px 8px calc(4px + env(safe-area-inset-bottom, 0px));
    background: var(--st-surface);
    border-top: 1px solid var(--st-border);
    z-index: 4;
  }

  :host([layout='narrow']) .bottom .rail-btn {
    width: 68px;
    height: 48px;
  }

  :host([layout='narrow']) .canvas:not(.full) .frame-wrap {
    margin: 0 auto;
    min-height: 100%;
    border-radius: 0;
    box-shadow: none;
  }

  :host([layout='narrow']) .add-grid {
    grid-template-columns: repeat(3, 1fr);
  }

  /* On phones the sheets come up from the bottom: messages show at the top. */
  :host([layout='narrow']) .toast {
    bottom: auto;
    top: 118px;
  }

  :host([layout='narrow']) .gallery {
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 12px;
  }

  :host([layout='narrow']) .dash-art {
    height: 84px;
  }

  /* ───────────── Motion ───────────── */

  @keyframes st-rise {
    from {
      opacity: 0;
      transform: translateY(10px);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }

  @keyframes st-fade {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }

  @keyframes st-pop {
    from {
      opacity: 0;
      transform: scale(1.04);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }

  @keyframes st-toast {
    from {
      opacity: 0;
      transform: translate(-50%, 16px) scale(0.96);
    }
    to {
      opacity: 1;
      transform: translate(-50%, 0);
    }
  }

  @keyframes st-pulse {
    0%,
    100% {
      box-shadow: 0 0 0 0 rgba(255, 152, 0, 0.5);
    }
    50% {
      box-shadow: 0 0 0 5px rgba(255, 152, 0, 0);
    }
  }

  @keyframes st-shimmer {
    to {
      background-position: -200% 0;
    }
  }

  @keyframes st-spin {
    to {
      transform: rotate(360deg);
    }
  }

  /* Touch screens: every control at least 44px for a finger (Apple and Google
     guidance). The host gets [touch] when the device has a touch screen. */
  :host([touch]) .page-tab,
  :host([touch]) .seg button,
  :host([touch]) .ib,
  :host([touch]) .ib.small,
  :host([touch]) .btn,
  :host([touch]) .btn.small,
  :host([touch]) .p-tabs button,
  :host([touch]) .ring-tools .ib,
  :host([touch]) .menu-item,
  :host([touch]) .ar-btn,
  :host([touch]) .review-row .btn {
    min-height: 44px;
  }
  :host([touch]) .ib,
  :host([touch]) .ib.small,
  :host([touch]) .ring-tools .ib,
  :host([touch]) .seg button,
  :host([touch]) .ar-btn {
    min-width: 44px;
  }
  :host([touch]) .layer,
  :host([touch]) .layer.fs.child {
    min-height: 44px;
  }
  :host([touch]) .chips > *,
  :host([touch]) .chip-btn {
    min-height: 36px;
  }
  :host([touch]) .ft {
    min-width: 44px;
    height: 44px;
  }
  :host([touch]) .crumbs button,
  :host([touch]) .link {
    min-height: 44px;
  }
  :host([touch]) .p-tabs button.icon-only {
    min-width: 44px;
  }
  .many-colours {
    display: grid;
    gap: 12px;
    margin-top: 12px;
  }
`;
